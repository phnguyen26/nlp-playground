FROM python:3.14-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    default-jre \
    procps \
    curl \
    wget \
    unzip \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    JAVA_HOME=/usr/lib/jvm/default-java

WORKDIR $HOME/app
RUN mkdir -p "$HOME/app/models" && chown -R user:user "$HOME/app"

COPY --chown=user requirements.txt $HOME/app/

USER user

RUN pip install --no-cache-dir --user torch --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir --user -r requirements.txt

COPY --chown=user . $HOME/app/

EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
 

