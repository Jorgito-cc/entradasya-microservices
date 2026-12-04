# Imagen base
FROM python:3.14-slim-bookworm

# Preparar la aplicación
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o 10001 -g 10001 /data/tickets
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ ./app/

# Configuración de ejecución
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 TICKETS_DIR=/data/tickets
EXPOSE 8005
USER 10001:10001
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8005"]
