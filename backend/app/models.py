from datetime import datetime, timezone
from sqlalchemy import String, Float, DateTime, Integer, Boolean, JSON, Text, Index
from sqlalchemy.orm import Mapped, mapped_column
from .db import Base

def utcnow():
    return datetime.now(timezone.utc)

class ConsumptionRecord(Base):
    __tablename__ = "consumption_records"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    owner_uid: Mapped[str] = mapped_column(String(128), index=True)
    dataset_id: Mapped[str] = mapped_column(String(128), index=True)
    customer_id: Mapped[str] = mapped_column(String(128), default="")
    meter_id: Mapped[str] = mapped_column(String(128), default="")
    provider_id: Mapped[str] = mapped_column(String(128), default="")
    province: Mapped[str] = mapped_column(String(100), index=True)
    district: Mapped[str] = mapped_column(String(100), default="")
    neighborhood: Mapped[str] = mapped_column(String(150), default="")
    measurement_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    consumption_kwh: Mapped[float] = mapped_column(Float)
    supply_hours: Mapped[float] = mapped_column(Float, default=0)
    interruption_hours: Mapped[float] = mapped_column(Float, default=0)
    tariff_iqd: Mapped[float] = mapped_column(Float, default=0)
    temperature_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    customer_category: Mapped[str] = mapped_column(String(40), default="residential")
    provider_type: Mapped[str] = mapped_column(String(40), default="government")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

Index("ix_consumption_scope_time", ConsumptionRecord.owner_uid, ConsumptionRecord.dataset_id, ConsumptionRecord.measurement_at)

class TrainingRun(Base):
    __tablename__ = "training_runs"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    owner_uid: Mapped[str] = mapped_column(String(128), index=True)
    dataset_id: Mapped[str] = mapped_column(String(128), index=True)
    algorithm: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(30), default="queued", index=True)
    params: Mapped[dict] = mapped_column(JSON, default=dict)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    artifact_uri: Mapped[str | None] = mapped_column(String(500), nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

class Forecast(Base):
    __tablename__ = "forecasts"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    owner_uid: Mapped[str] = mapped_column(String(128), index=True)
    training_run_id: Mapped[str] = mapped_column(String(64), index=True)
    horizon_hours: Mapped[int] = mapped_column(Integer)
    points: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
