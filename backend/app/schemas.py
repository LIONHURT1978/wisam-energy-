from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

class RecordIn(BaseModel):
    id: str | None = None
    dataset_id: str = Field(min_length=1, max_length=128)
    customer_id: str = ""
    meter_id: str = ""
    provider_id: str = ""
    province: str = Field(min_length=1, max_length=100)
    district: str = ""
    neighborhood: str = ""
    measurement_at: datetime
    consumption_kwh: float = Field(ge=0)
    supply_hours: float = Field(default=0, ge=0, le=24)
    interruption_hours: float = Field(default=0, ge=0, le=24)
    tariff_iqd: float = Field(default=0, ge=0)
    temperature_c: float | None = None
    humidity_pct: float | None = Field(default=None, ge=0, le=100)
    customer_category: str = "residential"
    provider_type: str = "government"
    is_demo: bool = False

class RecordOut(RecordIn):
    id: str
    owner_uid: str
    model_config = ConfigDict(from_attributes=True)

class TrainingIn(BaseModel):
    dataset_id: str
    algorithm: str = Field(pattern="^(random_forest|xgboost|linear_regression)$")
    test_ratio: float = Field(default=0.2, gt=0.05, lt=0.5)
    n_estimators: int = Field(default=200, ge=50, le=1000)
    max_depth: int = Field(default=8, ge=2, le=30)
    learning_rate: float = Field(default=0.05, gt=0, le=1)

class TrainingOut(BaseModel):
    id: str
    status: str
    algorithm: str
    result: dict | None = None
    error: str | None = None

class ForecastIn(BaseModel):
    training_run_id: str
    horizon_hours: int = Field(default=24, ge=1, le=8760)
    scope: str = Field(default="all", pattern="^(all|province|district|neighborhood|customer|meter)$")
    target_value: str = ""
