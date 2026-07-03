FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Railway injects $PORT. Default to 9001 locally / in examples for consistency with the rest of the project.
EXPOSE 9001

HEALTHCHECK --interval=15s --timeout=5s --retries=5 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-9001}/health" || exit 1

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-9001}"]
