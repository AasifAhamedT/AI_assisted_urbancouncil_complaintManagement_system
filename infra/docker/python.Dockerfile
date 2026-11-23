FROM python:3.12-slim-bookworm
ARG SERVICE
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY services/${SERVICE}/pyproject.toml ./pyproject.toml
COPY services/${SERVICE}/app ./app
RUN python -m pip install --upgrade "pip==26.2" \
    && python -m pip install . \
    && useradd --uid 10001 --create-home appuser \
    && mkdir -p /data/chroma /data/documents \
    && chown -R appuser:appuser /data
USER appuser
# Compose sets the service-specific port. One RAG worker owns the embedded store.
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--no-access-log"]
