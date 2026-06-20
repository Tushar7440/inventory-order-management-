"""Application configuration loaded from environment variables.

No credentials are hardcoded. All values come from the environment so the same
image can run in local, docker, and hosted environments.
"""
import os
from pathlib import Path


def _load_dotenv(dotenv_path: Path) -> None:
    if not dotenv_path.exists():
        return

    with dotenv_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


class Settings:
    def __init__(self) -> None:
        # Load the project .env file if it exists, so local runs inherit the
        # same values used by Docker Compose and other local tooling.
        project_root = Path(__file__).resolve().parents[2]
        _load_dotenv(project_root / ".env")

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
            host = os.getenv("POSTGRES_HOST", "127.0.0.1")
            port = os.getenv("POSTGRES_PORT", "5432")
            db = os.getenv("POSTGRES_DB", "inventory")
            self.database_url = (
                f"postgresql://{user}:{password}@{host}:{port}/{db}"
            )

        # Comma-separated list of allowed CORS origins. "*" allows all.
        origins = os.getenv("CORS_ORIGINS", "*")
        self.cors_origins = [o.strip() for o in origins.split(",") if o.strip()]


settings = Settings()
