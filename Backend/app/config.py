from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator
import sys


class Settings(BaseSettings):
    PROJECT_NAME: str = "Women Safety Companion Platform"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # MongoDB Settings
    MONGO_URI: str = "mongodb://localhost:27017"
    DATABASE_NAME: str = "women_safety_db"

    # JWT Settings
    SECRET_KEY: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # WhatsApp Settings
    WHATSAPP_ACCESS_TOKEN: str = ""
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    WHATSAPP_BUSINESS_ACCOUNT_ID: str = ""
    WHATSAPP_GRAPH_API_VERSION: str = "v25.0"
    WHATSAPP_TEST_MODE: bool = True
    WHATSAPP_SOS_TEMPLATE_NAME: str = "hello_world"
    WHATSAPP_TEMPLATE_LANGUAGE: str = "en_US"

    # CORS Settings
    CORS_ORIGINS: str = ""

    # Live Location Tracking Settings
    TRACKING_MAX_DURATION_HOURS: int = 12

    # Demo Mode Setting
    DEMO_MODE: bool = False

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def validate_secrets(self) -> "Settings":
        # Allow fallback strictly during testing
        is_testing = "pytest" in sys.modules or any("test" in arg for arg in sys.argv)
        if not self.SECRET_KEY:
            if is_testing:
                self.SECRET_KEY = "dummy-testing-secret-key-do-not-use-in-production"
            else:
                raise ValueError("SECRET_KEY environment variable is missing and must be set.")
        
        # Validate WhatsApp config if test mode is disabled
        if not self.WHATSAPP_TEST_MODE and (not self.WHATSAPP_ACCESS_TOKEN or not self.WHATSAPP_PHONE_NUMBER_ID):
            if not is_testing:
                raise ValueError("WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID must be set when test mode is disabled.")
        return self


settings = Settings()
