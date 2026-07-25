from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from pathlib import Path
from threading import Lock, Thread
from typing import List
import py_vncorenlp
from tqdm import tqdm
import urllib.request
from service.nmt import Translater
from service.ner import NER
from service.pos import Tagging


ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "models"
if not MODEL_DIR.exists():
    MODEL_DIR.mkdir(exist_ok=True)
MODEL_NAMES = ("nmt", "ner", "pos")


model_lock = Lock()
model_status = {
    "state": "loading",
    "models": {name: {"state": "pending", "error": None} for name in MODEL_NAMES},
    "error": None,
}
services = {
    "nmt": None,
    "ner": None,
    "pos": None,
}
loader_started = False
    

class DownloadProgressBar(tqdm):
    def update_to(self, b=1, bsize=1, tsize=None):
        if tsize is not None:
            self.total = tsize
        self.update(b * bsize - self.n)

def download_file(url, output_path):
    print(f"Downloading {output_path.name} ...")
    with DownloadProgressBar(unit='B', unit_scale=True, miniters=1, desc=output_path.name) as t:
        urllib.request.urlretrieve(url, filename=output_path, reporthook=t.update_to)
    print(f"Downloaded {output_path.name}")
        


def load_nmt_model():
    nmt_model_path = MODEL_DIR / "nmt_model.onnx"
    files_to_dowload = [
        ("https://github.com/phnguyen26/en-vi-nmt/releases/download/1.0/nmt_model.onnx",
         MODEL_DIR / "nmt_model.onnx"),
        ("https://github.com/phnguyen26/en-vi-nmt/releases/download/1.0/nmt_model.onnx.data",
         MODEL_DIR / "nmt_model.onnx.data")
    ]
    for url, path in files_to_dowload:
        if not path.exists():
            download_file(url, path)
    return nmt_model_path

def load_ner_model():
    ner_model_path = MODEL_DIR / "ner_model.onnx"
    vncorenlp_dir = MODEL_DIR / "vncorenlp"
    if not vncorenlp_dir.exists():
        vncorenlp_dir.mkdir(exist_ok=True)
        py_vncorenlp.download_model(save_dir=str(vncorenlp_dir))
    files_to_dowload = [
        ("https://github.com/phnguyen26/Vietnamese-Medical-NER/releases/download/1.0/ner_model.onnx",
         MODEL_DIR / "ner_model.onnx"),
        ("https://github.com/phnguyen26/Vietnamese-Medical-NER/releases/download/1.0/ner_model.onnx.data",
         MODEL_DIR / "ner_model.onnx.data")
    ]
    for url, path in files_to_dowload:
        if not path.exists():
            download_file(url, path)
    return ner_model_path, vncorenlp_dir

def load_pos_model():
    pos_model_path = MODEL_DIR / "pos_model.onnx"
    files_to_dowload = [
        ("https://github.com/phnguyen26/pos-tagging/releases/download/1.0/model.onnx",
         MODEL_DIR / "pos_model.onnx")
    ]
    for url, path in files_to_dowload:
        if not path.exists():
            download_file(url, path)
    return pos_model_path


def set_model_state(name, state, error=None):
    with model_lock:
        model_status["models"][name] = {
            "state": state,
            "error": error,
        }


def set_global_state(state, error=None):
    with model_lock:
        model_status["state"] = state
        model_status["error"] = error


def load_all_models():
    loaders = {
        "nmt": lambda: Translater(load_nmt_model()),
        "ner": lambda: NER(*load_ner_model()),
        "pos": lambda: Tagging(load_pos_model()),
    }

    set_global_state("loading")

    for name, loader in loaders.items():
        set_model_state(name, "loading")

        try:
            services[name] = loader()
            set_model_state(name, "ready")
        except Exception as exc:
            error_message = f"{type(exc).__name__}: {exc}"
            set_model_state(name, "error", error_message)
            set_global_state("error", f"{name} failed to load: {error_message}")
            # return

    set_global_state("ready")


def ensure_loader_started():
    global loader_started

    with model_lock:
        if loader_started:
            return
        loader_started = True

    Thread(target=load_all_models, daemon=True).start()


def get_service(name):
    current_state = model_status["state"]
    service_state = model_status["models"][name]

    if service_state["state"] != "ready":
        if current_state == "error":
            raise HTTPException(
                status_code=503,
                detail={
                    "error": model_status["error"] or service_state["error"] or "Model loading failed",
                    "status": current_state,
                },
            )

        raise HTTPException(
            status_code=503,
            detail={
                "error": f"{name} model is still loading",
                "status": current_state,
            },
        )

    return services[name]

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    ensure_loader_started()

@app.get("/api/health")
def health() -> dict[str, object]:
    with model_lock:
        return {
            "status": "ok",
            "models": {
                "state": model_status["state"],
            },
        }


@app.get("/api/status")
def status() -> dict[str, object]:
    with model_lock:
        return {
            "status": model_status["state"],
            "error": model_status["error"],
            "models": model_status["models"],
        }


@app.post("/api/translate")
def translate(text: str) -> dict[str, str]:
    try:
        translater = get_service("nmt")
        translation = translater.translate(text)
        return {"translation": translation}
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail={"error": f"{type(e).__name__}: {str(e)}"}
        )

@app.post("/api/ner")
def extract_entities(text: str):
    try:
        ner = get_service("ner")
        segmented, entities = ner.inference(text)
        return {"entities": entities,
                "segmented": segmented}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={"error": f"{type(e).__name__}: {str(e)}"}
        )

@app.post("/api/pos")
def pos_tagging(text: str):
    try:
        pos_tagger = get_service("pos")
        return pos_tagger.predict(text)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={"error": f"{type(e).__name__}: {str(e)}"}
        )