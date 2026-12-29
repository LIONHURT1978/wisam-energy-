from __future__ import annotations
from datetime import datetime, timezone
from uuid import uuid4
from pathlib import Path
import json
from fastapi import FastAPI, Depends, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select, desc
from .config import settings
from .db import Base, engine, get_db
from .models import ConsumptionRecord, TrainingRun, Forecast
from .schemas import RecordIn, RecordOut, TrainingIn, ForecastIn
from .security import current_uid

app=FastAPI(title=settings.app_name,version="1.0.0",description="Electricity demand forecasting and energy analytics API")
origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()]
app.add_middleware(CORSMiddleware,allow_origins=origins or ["*"],allow_credentials=False,allow_methods=["*"],allow_headers=["*"])

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)

@app.get("/health")
def health():
    return {"status":"ok","service":"wisam-energy-ai-api","time":datetime.now(timezone.utc).isoformat()}

@app.get("/api/v1/records",response_model=list[RecordOut])
def list_records(dataset_id:str=Query(...),limit:int=Query(5000,ge=1,le=20000),uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    rows=db.scalars(select(ConsumptionRecord).where(ConsumptionRecord.owner_uid==uid,ConsumptionRecord.dataset_id==dataset_id).order_by(ConsumptionRecord.measurement_at).limit(limit)).all()
    return rows

@app.post("/api/v1/records",response_model=RecordOut,status_code=201)
def create_record(payload:RecordIn,uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    row=ConsumptionRecord(id=payload.id or str(uuid4()),owner_uid=uid,**payload.model_dump(exclude={"id"}))
    db.add(row); db.commit(); db.refresh(row); return row

@app.patch("/api/v1/records/{record_id}")
def patch_record(record_id: str, payload: dict = Body(...), uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    allowed = {
        "customer_id", "meter_id", "provider_id", "province", "district", "neighborhood",
        "measurement_at", "consumption_kwh", "supply_hours", "interruption_hours",
        "tariff_iqd", "temperature_c", "humidity_pct", "customer_category", "provider_type"
    }
    changes = {key: value for key, value in payload.items() if key in allowed}
    if not changes:
        raise HTTPException(400, "No supported fields supplied")
    if "measurement_at" in changes and isinstance(changes["measurement_at"], str):
        changes["measurement_at"] = datetime.fromisoformat(changes["measurement_at"].replace("Z", "+00:00"))
    if "consumption_kwh" in changes and float(changes["consumption_kwh"]) < 0:
        raise HTTPException(422, "Consumption cannot be negative")
    row = db.scalar(select(ConsumptionRecord).where(ConsumptionRecord.id == record_id, ConsumptionRecord.owner_uid == uid))
    if not row:
        raise HTTPException(404, "Record not found")
    for key, value in changes.items():
        setattr(row, key, value)
    db.commit()
    return {"updated": True, "id": row.id}

@app.delete("/api/v1/records/{record_id}")
def remove_record(record_id: str, uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    row = db.scalar(select(ConsumptionRecord).where(ConsumptionRecord.id == record_id, ConsumptionRecord.owner_uid == uid))
    if not row:
        raise HTTPException(404, "Record not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": record_id}

@app.post("/api/v1/records/bulk")
def bulk_records(payload:list[RecordIn],uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    if not payload or len(payload)>10000: raise HTTPException(400,"Upload between 1 and 10000 records per batch")
    rows=[ConsumptionRecord(id=x.id or str(uuid4()),owner_uid=uid,**x.model_dump(exclude={"id"})) for x in payload]
    db.add_all(rows); db.commit()
    return {"inserted":len(rows)}

@app.post("/api/v1/training",status_code=202)
def queue_training(payload:TrainingIn,uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    count=db.scalar(select(ConsumptionRecord.id).where(ConsumptionRecord.owner_uid==uid,ConsumptionRecord.dataset_id==payload.dataset_id).limit(1))
    if count is None: raise HTTPException(400,"Dataset has no records")
    job=TrainingRun(id=str(uuid4()),owner_uid=uid,dataset_id=payload.dataset_id,algorithm=payload.algorithm,params=payload.model_dump(),status="queued")
    db.add(job); db.commit()
    return {"id":job.id,"status":job.status,"algorithm":job.algorithm}

@app.get("/api/v1/training")
def list_training(uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    rows = db.scalars(select(TrainingRun).where(TrainingRun.owner_uid == uid).order_by(desc(TrainingRun.created_at)).limit(100)).all()
    return [{"id": row.id, "dataset_id": row.dataset_id, "status": row.status, "algorithm": row.algorithm, "result": row.result, "error": row.error, "artifact_uri": row.artifact_uri, "created_at": row.created_at.isoformat()} for row in rows]

@app.get("/api/v1/training/{run_id}")
def get_training(run_id:str,uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    job=db.scalar(select(TrainingRun).where(TrainingRun.id==run_id,TrainingRun.owner_uid==uid))
    if not job: raise HTTPException(404,"Training run not found")
    return {"id":job.id,"status":job.status,"algorithm":job.algorithm,"result":job.result,"error":job.error,"artifact_uri":job.artifact_uri}

@app.post("/api/v1/forecasts",status_code=202)
def create_forecast(payload:ForecastIn,uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    job=db.scalar(select(TrainingRun).where(TrainingRun.id==payload.training_run_id,TrainingRun.owner_uid==uid))
    if not job or job.status!="completed" or not job.artifact_uri: raise HTTPException(400,"A completed model training run is required")
    query = select(ConsumptionRecord).where(ConsumptionRecord.owner_uid==uid,ConsumptionRecord.dataset_id==job.dataset_id)
    if payload.scope != "all":
        field = {"province":"province","district":"district","neighborhood":"neighborhood","customer":"customer_id","meter":"meter_id"}.get(payload.scope)
        if not field or not payload.target_value:
            raise HTTPException(400,"A target value is required for the selected forecast scope")
        query = query.where(getattr(ConsumptionRecord, field) == payload.target_value)
    records=db.scalars(query.order_by(ConsumptionRecord.measurement_at)).all()
    if len(records)<168: raise HTTPException(400,"At least 168 hourly records are required for the selected scope")
    from .ml import forecast
    data=[{"measurement_at":r.measurement_at.isoformat(),"consumption_kwh":r.consumption_kwh,"temperature_c":r.temperature_c,"supply_hours":r.supply_hours} for r in records]
    local=f"{settings.artifact_dir}/{job.id}.joblib"
    try: points=forecast(data,job.artifact_uri,payload.horizon_hours,local)
    except Exception as exc: raise HTTPException(422,str(exc))
    result=Forecast(id=str(uuid4()),owner_uid=uid,training_run_id=job.id,horizon_hours=payload.horizon_hours,points=points)
    db.add(result); db.commit()
    return {"id":result.id,"horizon_hours":result.horizon_hours,"points":points}

@app.get("/api/v1/forecasts")
def list_forecasts(uid:str=Depends(current_uid),db:Session=Depends(get_db)):
    rows=db.scalars(select(Forecast).where(Forecast.owner_uid==uid).order_by(desc(Forecast.created_at)).limit(100)).all()
    return [{"id":r.id,"training_run_id":r.training_run_id,"horizon_hours":r.horizon_hours,"points":r.points,"created_at":r.created_at.isoformat()} for r in rows]
