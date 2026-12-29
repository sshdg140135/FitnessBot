class ConfigurationError(Exception):
    """Server configuration is invalid without exposing its values."""


class DatabaseNotConfigured(Exception):
    """A database operation cannot run without explicit connection configuration."""


class DatabaseUnavailable(Exception):
    """A Data API operation failed; details are not exposed to callers."""


class DatabaseAccessDenied(DatabaseUnavailable):
    """The configured Data API request was rejected."""


class DatabaseWriteOutcomeUnknown(DatabaseUnavailable):
    """A write may be committed; query the same operation before attempting another write."""
