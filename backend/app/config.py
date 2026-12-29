from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "WISAM ENERGY AI API"
    environment: str = "production"
    database_url: str = "sqlite:///./wisam_energy_dev.db"
    cors_origins: str = "*"
    firebase_project_id: str | None = None
    firebase_service_account_json: str | None = None
    artifact_dir: str = "/var/data/model-artifacts"
    s3_endpoint_url: str | None = None
    s3_bucket: str | None = None
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
