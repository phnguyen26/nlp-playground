FROM python:3.14-slim


WORKDIR /app

COPY  requirements.txt /app/


RUN RUN pRUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir -r requirements.txtip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu -r requirements.txt

COPY . /app/

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
 

