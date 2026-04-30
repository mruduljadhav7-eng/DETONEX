"""
MJ Labs Ballistics Engine — FastAPI microservice.

Provides physics-grounded ballistics evaluation endpoints:
  GET  /health
  POST /api/ballistics/fit-regression
  POST /api/ballistics/evaluate
"""

import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.ballistics import router as ballistics_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

app = FastAPI(
    title="MJ Labs Ballistics Engine",
    version="1.0.0",
    description=(
        "Physics-grounded propellant ballistics microservice. "
        "Provides RocketCEA thermochemistry (with heuristic fallback), "
        "Vieille regression fitting, 0-D Noble-Abel interior ballistics, "
        "and sensitivity heuristics."
    ),
    docs_url="/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ballistics_router)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ballistics-engine",
        "version": "1.0.0",
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8001))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=False)
