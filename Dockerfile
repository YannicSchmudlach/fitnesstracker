FROM ghcr.io/astral-sh/uv:0.9.30-python3.13-bookworm-slim
WORKDIR /app
ENV UV_CACHE_DIR=/tmp/uv-cache UV_PYTHON_DOWNLOADS=never
RUN useradd --system --uid 10001 app && mkdir /data && chown app /data
COPY pyproject.toml uv.lock ./
RUN uv sync --locked && rm -rf "$UV_CACHE_DIR"
COPY app app
COPY tests tests
# Nach dem Build darf "uv run" nichts mehr synchronisieren: /app gehört root.
ENV UV_NO_SYNC=1 PATH=/app/.venv/bin:$PATH
USER app
EXPOSE 8000
CMD ["/app/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
