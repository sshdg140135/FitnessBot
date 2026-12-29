from pathlib import Path

import pytest

from fitnessbot.domain.errors import ConfigurationError
from fitnessbot.infrastructure.settings import EnvironmentSettingsSource


def test_defaults_do_not_claim_database_configuration(tmp_path: Path) -> None:
    settings = EnvironmentSettingsSource({}, tmp_path / ".env.local").load()
    assert settings.environment == "production"
    assert settings.pg_url is None
    assert settings.pg_secret_key is None


def test_only_explicit_local_file_is_loaded_and_environment_wins(tmp_path: Path) -> None:
    (tmp_path / ".env").write_text("FITNESS_ENV=production", encoding="utf-8")
    local = tmp_path / ".env.local"
    local.write_text("FITNESS_ENV=development\nFITNESS_LOG_LEVEL=DEBUG", encoding="utf-8")
    settings = EnvironmentSettingsSource({"FITNESS_LOG_LEVEL": "WARNING"}, local).load()
    assert settings.environment == "development"
    assert settings.log_level == "WARNING"


def test_secret_repr_and_invalid_configuration_do_not_expose_values(tmp_path: Path) -> None:
    settings = EnvironmentSettingsSource(
        {"FITNESS_PG_SECRET_KEY": "test-only-secret"}, tmp_path / "absent"
    ).load()
    assert "test-only-secret" not in repr(settings)
    with pytest.raises(ConfigurationError) as error:
        EnvironmentSettingsSource(
            {"FITNESS_ENV": "invalid", "FITNESS_PG_SECRET_KEY": "test-only-secret"},
            tmp_path / "absent",
        ).load()
    assert "test-only-secret" not in str(error.value)
