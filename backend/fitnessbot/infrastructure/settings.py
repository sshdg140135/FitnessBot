import os
from collections.abc import Mapping
from pathlib import Path
from typing import Literal, Protocol

from dotenv import dotenv_values
from pydantic import BaseModel, ConfigDict, Field, SecretStr, ValidationError

from fitnessbot.domain.errors import ConfigurationError


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True)

    environment: Literal["development", "test", "production"] = "production"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    origin: str | None = None
    lifetime: int = Field(default=604800, ge=60, le=2592000)
    offset: int = Field(default=480, ge=-720, le=840)
    pg_url: str | None = None
    pg_secret_key: SecretStr | None = None
    validation_enabled: bool = False
    validation_token: SecretStr | None = Field(default=None, min_length=32)
    validation_marker: str | None = Field(default=None, max_length=80)


class SettingsSource(Protocol):
    def load(self) -> Settings: ...


class EnvironmentSettingsSource:
    """Local process/.env.local source; Makers ASGI injection remains a platform check."""

    def __init__(
        self,
        environment: Mapping[str, str] | None = None,
        env_file: Path | None = None,
    ) -> None:
        self.environment = environment if environment is not None else os.environ
        # In the generated package this points inside api/, where no .env is shipped.
        self.env_file = env_file or Path(__file__).resolve().parents[2] / ".env.local"

    def load(self) -> Settings:
        values: dict[str, str | None] = {}
        if self.env_file.is_file():
            values.update(dotenv_values(self.env_file, interpolate=False))
        values.update(self.environment)
        fields = {
            "environment": values.get("FITNESS_ENV") or "production",
            "log_level": values.get("FITNESS_LOG_LEVEL") or "INFO",
            "origin": values.get("FITNESS_ORIGIN") or None,
            "lifetime": values.get("FITNESS_SESSION_SECONDS") or 604800,
            "offset": values.get("FITNESS_OFFSET_MINUTES") or 480,
            "pg_url": values.get("FITNESS_PG_URL") or None,
            "pg_secret_key": values.get("FITNESS_PG_SECRET_KEY") or None,
            "validation_enabled": values.get("FITNESS_VALIDATION_ENABLED") or False,
            "validation_token": values.get("FITNESS_VALIDATION_TOKEN") or None,
            "validation_marker": values.get("FITNESS_VALIDATION_MARKER") or None,
        }
        try:
            return Settings.model_validate(fields)
        except ValidationError:
            raise ConfigurationError(
                "Invalid server configuration; check environment values."
            ) from None
