from pathlib import Path
import numpy as np
import onnxruntime as ort
import yaml
import py_vncorenlp
from py_vncorenlp import VnCoreNLP
from transformers import AutoTokenizer


class NER:
    def __init__(self, model_path, vncorenlp_dir):
        ROOT = Path(__file__).resolve().parents[1]
        TOKENIZER_DIR = ROOT / "tokenizers" / "ner"
        with open(ROOT / "config" / "ner_config.yaml", "r", encoding="utf-8") as f:
            config = yaml.safe_load(f)
        self.model_cfg = config['model']
        self.idx2label = config['idx2label']
        self.label2idx = config['label2idx']
        self.tokenizer = AutoTokenizer.from_pretrained(str(TOKENIZER_DIR))
        self.segmenter = VnCoreNLP(annotators=['wseg'], save_dir=str(vncorenlp_dir))
        session_options = ort.SessionOptions()
        session_options.enable_mem_pattern = False
        self.session = ort.InferenceSession(
            str(model_path),
            sess_options=session_options,
            providers=["CPUExecutionProvider"]
        )
    def align_tokens(self, tokens, tags):
        current_word = []
        aligned_tokens = []
        aligned_tags = []
        current_tag = None
        for token, tag in zip(tokens, tags):
            if token.endswith("@@"):
                current_word.append(token)
                if current_tag is None:
                    current_tag = tag
            else:
                if current_word:
                    current_word.append(token)
                    aligned_tokens.append(self.tokenizer.convert_tokens_to_string(current_word))
                    aligned_tags.append(current_tag)
                else:
                    aligned_tokens.append(token)
                    aligned_tags.append(tag)
                current_word = []
                current_tag = None
        return aligned_tokens, aligned_tags
    
    def inference(self, text):
    
        words = self.segmenter.word_segment(text)
        segmented = " ".join(words)
        words = segmented.split()
        # words = text.split()
        tokenized = self.tokenizer(words, is_split_into_words=True, return_tensors="np", padding="max_length", max_length=self.model_cfg['max_len'])
        input_ids = tokenized.input_ids
        attention_mask = tokenized.attention_mask
        input_ids = input_ids
        attention_mask = attention_mask

        outputs = self.session.run(
            None,
            {
                "input_ids": input_ids,
                "attention_mask": attention_mask
            }
        )[0]
        preds = outputs.argmax(axis=1)[0]
        tags = [self.idx2label[pred] for pred in preds]
        tokens = self.tokenizer.convert_ids_to_tokens(input_ids[0])
        tokens, tags = self.align_tokens(tokens, tags)
        current_tag = None
        current_words = []
        from collections import defaultdict
        output_tags = defaultdict(list)
        for i, (token, tag) in enumerate(zip(tokens, tags)):
            if token == '<pad>' or token == '<s>' or token == '</s>':
                continue
            if tag == 'O':
                current_tag = None
                continue
            suffix = tag.split('-')[-1]
            
            if current_tag is None:
                current_tag = suffix
                current_words = [token]
            elif current_tag == suffix:
                current_words.append(token)
            else:
                output_tags[current_tag].append(' '.join(current_words))
                current_tag = suffix
                current_words = [token]
        return segmented, dict(output_tags)

