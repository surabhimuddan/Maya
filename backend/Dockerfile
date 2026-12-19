FROM python:3.11-slim
WORKDIR /srv/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY database /srv/database
COPY backend/app app
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
