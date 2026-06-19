"""Database engine, session factory, and the FastAPI session dependency."""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """Yield a session and guarantee it is closed.

    Closing without an explicit commit rolls back any pending transaction, so a
    request that raises mid-way never leaves a partial write behind.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
