<h1 align="center">NLP Playground</h1>

<p align="center">
  A React + TypeScript web interface for exploring practical NLP tasks.
</p>

<p align="center">
  <a href="#tasks">Tasks</a> ·
  <a href="https://phnguyencs-nlp-playground.hf.space/docs">API</a> ·
  <a href="#models">Models</a>
</p>

---

## Tasks

- English → Vietnamese translation
- English Part-of-speech tagging
- Vietnamese medical named-entity recognition

## API

The backend API is available at [🤗 phnguyencs/nlp-playground](https://huggingface.co/spaces/phnguyencs/nlp-playground/tree/main) space.

<<<<<<< HEAD
## Models

This repository provides the web experience and API integration. For model details, training notes, and releases, visit each model repository:

- [English–Vietnamese NMT](https://github.com/phnguyen26/en-vi-nmt)
- [Vietnamese Medical NER](https://github.com/phnguyen26/Vietnamese-Medical-NER)
- [Vietnamese POS Tagging](https://github.com/phnguyen26/pos-tagging)
=======
## Run with Docker Compose

Build and start the frontend, Nginx reverse proxy, and API:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). Set `HTTP_PORT` to change the host port. Downloaded models are stored in the `model-data` volume.

## Models

This repository provides the web experience and API integration. For model details, training notes, and releases, visit each model repository:

- [English–Vietnamese NMT](https://github.com/phnguyen26/en-vi-nmt)
- [Vietnamese Medical NER](https://github.com/phnguyen26/Vietnamese-Medical-NER)
- [Vietnamese POS Tagging](https://github.com/phnguyen26/pos-tagging)
>>>>>>> 7c6f6fe (update: refactoring project)
