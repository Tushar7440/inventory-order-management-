"""Application configuration loaded from environment variables.

No credentials are hardcoded. All values come from the environment so the same
image can run in local, docker, and hosted environments.
"""
import os


class Settings:
    def __init__(self) -> None:
        # Full SQLAlchemy URL takes precedence if provided (handy for hosted
        # Postgres providers that hand you a single connection string).
        url = os.getenv("DATABASE_URL")
        if url:
            # SQLAlchemy expects postgresql:// (some providers give postgres://).
            if url.startswith("postgres://"):
                url = url.replace("postgres://", "postgresql://", 1)
            self.database_url = url
        else:
            user = os.getenv("POSTGRES_USER", "postgres")
            password = os.getenv("POSTGRES_PASSWORD", "postgres")
            host = os.getenv("POSTGRES_HOST", "localhost")
            port = os.getenv("POSTGRES_PORT", "5432")
            db = os.getenv("POSTGRES_DB", "inventory")
            self.database_url = (
                f"postgresql://{user}:{password}@{host}:{port}/{db}"
            )

        # Comma-separated list of allowed CORS origins. "*" allows all.
        origins = os.getenv("CORS_ORIGINS", "*")
        self.cors_origins = [o.strip() for o in origins.split(",") if o.strip()]


settings = Settings()
