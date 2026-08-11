"""
Detonex Local AI Engine — self-hosted, OpenAI-compatible inference server.

Purpose
-------
Backs the Ballistics page's three AI features (AI Analysis panel, infeasibility
explanation, and Composition Optimiser Pro's formulation-design generator) with
a model that runs entirely on this machine, so no formulation or simulation
data ever leaves the environment for those features.

This module never fabricates a response. When no real model backend is
configured, every request honestly reports that the local model is
unavailable rather than silently degrading, so the Ballistics AI UI can
surface an accurate status instead of a false "connected" state.

Backends
--------
- "stub" (default): no model is loaded. `/health` and `/v1/chat/completions`
  report/return an explicit "unavailable" status. This is what runs by
  default in a resource-constrained sandbox where a real model cannot safely
  stay resident alongside the rest of the stack (see services/local-ai-engine/README.md).
- "llama_cpp": loads a local GGUF model file via llama-cpp-python and serves
  real completions (streaming and non-streaming) in OpenAI wire format.
  Enable by setting LOCAL_AI_BACKEND=llama_cpp, LOCAL_AI_MODEL_PATH to a
  downloaded .gguf file, and installing llama-cpp-python — see the README for
  model recommendations sized to available RAM/GPU on the deployment host.

Because the wire format matches OpenAI's chat completions API exactly (both
streaming and non-streaming), callers only need to point an `openai` SDK
client's `baseURL` at this service — no other call-site changes are required.
"""

import asyncio
import json
import os
import queue
import threading
import time
import uuid
from typing import Any, Callable, Iterable, Optional

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

BACKEND = os.environ.get("LOCAL_AI_BACKEND", "stub").strip().lower()
MODEL_PATH = os.environ.get("LOCAL_AI_MODEL_PATH", "").strip()
MODEL_NAME = os.environ.get("LOCAL_AI_MODEL_NAME", "").strip()
N_CTX = int(os.environ.get("LOCAL_AI_CTX_SIZE", "8192"))
N_THREADS = int(os.environ.get("LOCAL_AI_N_THREADS", str(os.cpu_count() or 4)))
# 0 = CPU only. Set > 0 to offload layers to a GPU on deployment hardware.
N_GPU_LAYERS = int(os.environ.get("LOCAL_AI_N_GPU_LAYERS", "0"))

app = FastAPI(title="Detonex Local AI Engine", docs_url="/docs")

_llm: Optional[Any] = None
_load_error: Optional[str] = None
_load_lock = threading.Lock()


def _ensure_llama_loaded() -> None:
    """Lazily load the llama.cpp model on first use so importing this module
    never requires llama-cpp-python to be installed unless it's actually needed."""
    global _llm, _load_error
    if _llm is not None or _load_error is not None:
        return
    with _load_lock:
        if _llm is not None or _load_error is not None:
            return
        if not MODEL_PATH:
            _load_error = (
                "LOCAL_AI_BACKEND=llama_cpp but LOCAL_AI_MODEL_PATH is not set. "
                "Point it at a downloaded .gguf model file."
            )
            return
        if not os.path.isfile(MODEL_PATH):
            _load_error = f"LOCAL_AI_MODEL_PATH does not point to an existing file: {MODEL_PATH!r}"
            return
        try:
            from llama_cpp import Llama
        except ImportError:
            _load_error = (
                "llama-cpp-python is not installed. Install it on the deployment "
                "host (see services/local-ai-engine/README.md) to enable local inference."
            )
            return
        try:
            _llm = Llama(
                model_path=MODEL_PATH,
                n_ctx=N_CTX,
                n_threads=N_THREADS,
                n_gpu_layers=N_GPU_LAYERS,
                verbose=False,
            )
        except Exception as exc:  # noqa: BLE001 - surface any load failure verbatim
            _load_error = f"Failed to load local model at {MODEL_PATH!r}: {exc}"


def backend_status() -> dict:
    if BACKEND != "llama_cpp":
        return {
            "backend": "stub",
            "model_loaded": False,
            "model": None,
            "detail": (
                "Local inference backend is not configured in this environment. "
                "Set LOCAL_AI_BACKEND=llama_cpp and LOCAL_AI_MODEL_PATH on "
                "deployment hardware with enough RAM/GPU to enable it."
            ),
        }
    _ensure_llama_loaded()
    if _llm is None:
        return {
            "backend": "llama_cpp",
            "model_loaded": False,
            "model": None,
            "detail": _load_error,
        }
    return {
        "backend": "llama_cpp",
        "model_loaded": True,
        "model": MODEL_NAME or os.path.basename(MODEL_PATH),
        "detail": None,
    }


@app.get("/health")
def health() -> dict:
    return backend_status()


async def _drain_sync_generator_to_async(factory: Callable[[], Iterable[dict]]):
    """Bridge llama_cpp's blocking generator into an async generator without
    blocking the event loop, using a worker thread + queue."""
    q: "queue.Queue[Any]" = queue.Queue()
    sentinel = object()

    def worker() -> None:
        try:
            for item in factory():
                q.put(item)
        except Exception as exc:  # noqa: BLE001
            q.put(exc)
        finally:
            q.put(sentinel)

    threading.Thread(target=worker, daemon=True).start()
    loop = asyncio.get_event_loop()
    while True:
        item = await loop.run_in_executor(None, q.get)
        if item is sentinel:
            return
        if isinstance(item, Exception):
            raise item
        yield item


def _unavailable_body(detail: str) -> dict:
    return {"error": {"message": detail, "type": "local_model_unavailable"}}


@app.post("/v1/chat/completions")
async def chat_completions(request: Request):
    body = await request.json()
    messages = body.get("messages", [])
    stream = bool(body.get("stream", False))
    max_tokens = body.get("max_completion_tokens") or body.get("max_tokens") or 1024
    response_format = body.get("response_format")

    status = backend_status()
    if not status["model_loaded"]:
        detail = status["detail"] or "Local model backend unavailable."
        if stream:
            async def _err_stream():
                yield f"data: {json.dumps(_unavailable_body(detail))}\n\n"
                yield "data: [DONE]\n\n"
            return StreamingResponse(_err_stream(), media_type="text/event-stream", status_code=503)
        return JSONResponse(_unavailable_body(detail), status_code=503)

    kwargs: dict = {}
    if response_format and response_format.get("type") == "json_object":
        kwargs["response_format"] = {"type": "json_object"}

    if not stream:
        loop = asyncio.get_event_loop()
        try:
            result = await loop.run_in_executor(
                None,
                lambda: _llm.create_chat_completion(messages=messages, max_tokens=max_tokens, **kwargs),
            )
        except Exception as exc:  # noqa: BLE001
            return JSONResponse(_unavailable_body(f"Local inference failed: {exc}"), status_code=500)
        return JSONResponse(result)

    async def _stream():
        try:
            async for chunk in _drain_sync_generator_to_async(
                lambda: _llm.create_chat_completion(messages=messages, max_tokens=max_tokens, stream=True, **kwargs)
            ):
                yield f"data: {json.dumps(chunk)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as exc:  # noqa: BLE001
            yield f"data: {json.dumps(_unavailable_body(f'Local inference failed: {exc}'))}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(_stream(), media_type="text/event-stream")


@app.get("/v1/models")
def list_models() -> dict:
    status = backend_status()
    model_id = status["model"] or "local-model"
    return {
        "object": "list",
        "data": [{"id": model_id, "object": "model", "created": int(time.time()), "owned_by": "local"}],
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("LOCAL_AI_ENGINE_PORT", os.environ.get("PORT", "8002")))
    uvicorn.run(app, host="0.0.0.0", port=port)
