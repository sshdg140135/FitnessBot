import sys
from pathlib import Path

from fastapi import FastAPI

# Makers loads this entry by filename without adding its directory to sys.path.
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fitnessbot.bootstrap import configure_app  # noqa: E402
from fitnessbot.infrastructure.settings import EnvironmentSettingsSource  # noqa: E402

settings = EnvironmentSettingsSource().load()
app = FastAPI(
    title="FitnessBot API",
    docs_url="/docs" if settings.environment == "development" else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.environment == "development" else None,
)
configure_app(app, settings)
