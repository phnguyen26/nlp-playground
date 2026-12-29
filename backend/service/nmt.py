from pathlib import Path
import numpy as np
import onnxruntime as ort
import yaml
from tokenizers import Tokenizer




class Translater:
    def __init__(self, model_path):
        ROOT = Path(__file__).resolve().parents[1]
        TOKENIZER_DIR = ROOT / "tokenizers" / "nmt"
        with open(ROOT / "config" / "nmt_config.yaml", "r", encoding="utf-8") as f:
            config = yaml.safe_load(f)
        self.model_cfg = config['model']
        self.en_tokenizer = Tokenizer.from_file(str(TOKENIZER_DIR / "en_tokenizer.json"))
        self.vi_tokenizer = Tokenizer.from_file(str(TOKENIZER_DIR / "vi_tokenizer.json"))
        
        session_options = ort.SessionOptions()
        session_options.enable_mem_pattern = False
        self.session = ort.InferenceSession(
            str(model_path),
            sess_options=session_options,
            providers=["CPUExecutionProvider"]
        )
    def create_mask(self, seq_len):
        mask = np.triu(np.full((seq_len, seq_len), -np.inf, dtype=np.float32), k=1)
        return mask
    
    def greedy_decode(self, src_string):
        max_len = self.model_cfg["max_len"]
        en_pad_token_id = self.en_tokenizer.token_to_id("[PAD]")
        vi_pad_token_id = self.vi_tokenizer.token_to_id("[PAD]")
        vi_bos_token_id = self.vi_tokenizer.token_to_id("[BOS]")
        vi_eos_token_id = self.vi_tokenizer.token_to_id("[EOS]")
        en_encoded = self.en_tokenizer.encode(src_string)
        src = np.full((1, max_len), en_pad_token_id, dtype=np.int64)
        src_ids = en_encoded.ids[:max_len]
        src[0, : len(src_ids)] = np.array(src_ids, dtype=np.int64)
        src_key_padding_mask = src == en_pad_token_id
        
        ys = np.full((1, max_len), vi_pad_token_id, dtype=np.int64)
        ys[0, 0] = vi_bos_token_id
        tgt_mask = self.create_mask(max_len)

        for step in range(max_len - 1):
            tgt_key_padding_mask = ys == vi_pad_token_id

            output = self.session.run(
                None,
                {
                    "src": src,
                    "src_key_padding_mask": src_key_padding_mask,
                    "tgt_input": ys,
                    "tgt_mask": tgt_mask,
                    "tgt_key_padding_mask": tgt_key_padding_mask,
                    "memory_key_padding_mask": src_key_padding_mask,
                },
            )[0]

            next_token = int(output[:, :, step].argmax(axis=1)[0])
            ys[0, step + 1] = next_token
            if next_token == vi_eos_token_id:
                break

        return  self.vi_tokenizer.decode(ys[0].tolist(), skip_special_tokens=True)


    def translate(self, src_string):
        return self.greedy_decode(src_string.lower())


if __name__ == "__main__":
    pass
