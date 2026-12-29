from __future__ import annotations
import time, traceback
from pathlib import Path
from sqlalchemy import select
from .db import SessionLocal, Base, engine
from .models import TrainingRun, ConsumptionRecord
from .config import settings
from .ml import train, upload_artifact

POLL_SECONDS=5

def run_once():
    with SessionLocal() as db:
        job=db.scalar(select(TrainingRun).where(TrainingRun.status=="queued").order_by(TrainingRun.created_at).with_for_update(skip_locked=True).limit(1))
        if not job: return False
        job.status="running"; db.commit()
        try:
            rows=db.scalars(select(ConsumptionRecord).where(ConsumptionRecord.owner_uid==job.owner_uid,ConsumptionRecord.dataset_id==job.dataset_id).order_by(ConsumptionRecord.measurement_at)).all()
            records=[{"measurement_at":r.measurement_at.isoformat(),"consumption_kwh":r.consumption_kwh,"temperature_c":r.temperature_c,"supply_hours":r.supply_hours} for r in rows]
            Path(settings.artifact_dir).mkdir(parents=True,exist_ok=True)
            local=f"{settings.artifact_dir}/{job.id}.joblib"
            result,_=train(records,job.algorithm,job.params,local)
            uri=upload_artifact(local,f"models/{job.owner_uid}/{job.id}.joblib")
            job.result=result; job.artifact_uri=uri; job.status="completed"; job.error=None
        except Exception as exc:
            job.status="failed"; job.error=str(exc)[:4000]
            traceback.print_exc()
        db.commit()
    return True

def main():
    Base.metadata.create_all(bind=engine)
    print("WISAM ENERGY AI worker started",flush=True)
    while True:
        worked=run_once()
        if not worked: time.sleep(POLL_SECONDS)

if __name__=="__main__": main()
