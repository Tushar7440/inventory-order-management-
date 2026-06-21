"""FastAPI application entrypoint."""
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from .config import settings
from .database import Base, engine
from .routers import customers, orders, products


def _init_db(retries: int = 10, delay: float = 2.0) -> None:
    """Wait for Postgres to accept connections, then create tables.

    In Docker Compose the DB container may not be ready the instant the API
    starts, so we retry the initial connection before creating the schema.
    """
    last_error: Exception | None = None
    for _ in range(retries):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            Base.metadata.create_all(bind=engine)
            return
        except OperationalError as exc:  # DB not ready yet
            last_error = exc
            time.sleep(delay)
    raise RuntimeError(f"Database not reachable after retries: {last_error}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    _init_db()
    yield


app = FastAPI(title="Inventory & Order Management API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(customers.router)
app.include_router(orders.router)

@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/api/health")

@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok"}
