"""Application settings. Only credentials and paths are configurable."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    openai_api_key: str = ""
    openai_model: str = "gpt-4.1-mini"
    # Local Qdrant data folder, used when qdrant_url is empty.
    qdrant_path: str = "./data/qdrant"
    # Optional Qdrant server, for example http://localhost:6333.
    qdrant_url: str = ""
    max_upload_mb: int = 10

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
