export interface BlueprintFile {
  path: string;
  labelAr: string;
  labelEn: string;
  language: string;
  content: string;
}

export const RENDER_DEPLOYMENT_FILES: BlueprintFile[] = [
  {
    path: 'render.yaml',
    labelAr: 'إعداد النشر السحابي (Render Blueprint)',
    labelEn: 'Render Blueprint',
    language: 'yaml',
    content: `services:
  - type: web
    name: wisam-energy-ai-frontend
    env: static
    buildCommand: npm ci && npm run build
    staticPublishPath: ./dist
    routes:
      - type: rewrite
        source: /*
        destination: /index.html

  - type: web
    name: wisam-energy-ai-backend
    env: python
    buildCommand: pip install -r backend/requirements.txt
    startCommand: uvicorn backend.main:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /api/health
    envVars:
      - key: DATABASE_URL
        fromDatabase:
          name: wisam-energy-postgres
          property: connectionString
      - key: JWT_SECRET_KEY
        generateValue: true
      - key: S3_BUCKET_NAME
        sync: false
      - key: S3_ENDPOINT_URL
        sync: false
      - key: ALLOWED_ORIGINS
        sync: false

  - type: worker
    name: wisam-energy-ml-worker
    env: python
    buildCommand: pip install -r backend/requirements.txt
    startCommand: python ml_engine/worker.py
    envVars:
      - key: DATABASE_URL
        fromDatabase:
          name: wisam-energy-postgres
          property: connectionString

databases:
  - name: wisam-energy-postgres
    plan: starter
    databaseName: wisam_energy
    user: wisam_app
`,
  },
  {
    path: 'backend/requirements.txt',
    labelAr: 'اعتمادات Python (FastAPI + ML + Reporting)',
    labelEn: 'Python Dependencies',
    language: 'text',
    content: `fastapi==0.115.6
uvicorn[standard]==0.34.0
pydantic==2.10.4
sqlalchemy==2.0.36
alembic==1.14.0
psycopg2-binary==2.9.10
passlib[bcrypt]==1.7.4
python-jose[cryptography]==3.3.0
python-multipart==0.0.20
slowapi==0.1.9
scikit-learn==1.6.1
xgboost==2.1.3
pandas==2.2.3
numpy==2.2.1
scipy==1.15.0
joblib==1.4.2
reportlab==4.2.5
arabic-reshaper==3.0.0
python-bidi==0.6.3
openpyxl==3.1.5
boto3==1.35.90
pytest==8.3.4
httpx==0.28.1
`,
  },
  {
    path: 'database/schema.sql',
    labelAr: 'مخطط قاعدة بيانات PostgreSQL',
    labelEn: 'PostgreSQL Relational Schema',
    language: 'sql',
    content: `CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar VARCHAR(160) NOT NULL,
  name_en VARCHAR(160) NOT NULL,
  provider_type VARCHAR(32) NOT NULL CHECK (provider_type IN ('government','private_generator','private_company','solar','alternative')),
  province VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(180) UNIQUE NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN ('super_admin','system_admin','researcher','energy_analyst','data_entry','provider_manager','viewer')),
  organization_id UUID REFERENCES organizations(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE datasets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  operating_tier VARCHAR(24) NOT NULL CHECK (operating_tier IN ('tier1_demo','tier2_research','tier3_enterprise')),
  source_type VARCHAR(16) NOT NULL,
  quality_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  organization_id UUID REFERENCES organizations(id),
  owner_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consumption_records (
  id BIGSERIAL PRIMARY KEY,
  dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  customer_id VARCHAR(80) NOT NULL,
  meter_id VARCHAR(80) NOT NULL,
  provider_id VARCHAR(80) NOT NULL,
  provider_type VARCHAR(32) NOT NULL,
  province VARCHAR(80) NOT NULL,
  district VARCHAR(80),
  neighborhood VARCHAR(120),
  measured_at TIMESTAMPTZ NOT NULL,
  consumption_kwh NUMERIC(12,3) NOT NULL,
  supply_hours NUMERIC(4,2) NOT NULL,
  interruption_hours NUMERIC(4,2) NOT NULL,
  customer_category VARCHAR(32) NOT NULL,
  tariff NUMERIC(10,2) NOT NULL,
  temperature NUMERIC(5,2) NOT NULL,
  humidity NUMERIC(5,2) NOT NULL,
  season VARCHAR(16) NOT NULL,
  is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  solar_generation NUMERIC(10,3),
  generator_consumption NUMERIC(10,3)
);

CREATE INDEX idx_records_dataset_ts ON consumption_records (dataset_id, measured_at);
CREATE INDEX idx_records_province ON consumption_records (province, provider_type);

CREATE TABLE model_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id UUID NOT NULL REFERENCES datasets(id),
  algorithm VARCHAR(32) NOT NULL CHECK (algorithm IN ('random_forest','xgboost','linear_regression')),
  model_version VARCHAR(40) NOT NULL,
  hyperparameters JSONB NOT NULL,
  train_period VARCHAR(80) NOT NULL,
  val_period VARCHAR(80) NOT NULL,
  test_period VARCHAR(80) NOT NULL,
  mae NUMERIC(10,4) NOT NULL,
  mse NUMERIC(12,4) NOT NULL,
  rmse NUMERIC(10,4) NOT NULL,
  mape NUMERIC(8,3) NOT NULL,
  r2 NUMERIC(8,4) NOT NULL,
  artifact_s3_key TEXT NOT NULL,
  trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES users(id),
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`,
  },
  {
    path: 'ml_engine/pipelines.py',
    labelAr: 'خطوط تدريب ML (scikit-learn + XGBoost)',
    labelEn: 'ML Training Pipelines',
    language: 'python',
    content: `import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor

def zero_safe_mape(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    mask = np.abs(y_true) > 1e-6
    if not np.any(mask):
        return 0.0
    return float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100.0)

def chronological_split(df: pd.DataFrame, train_ratio=0.70, val_ratio=0.15):
    df = df.sort_values("measured_at").reset_index(drop=True)
    n = len(df)
    t_end = int(n * train_ratio)
    v_end = int(n * (train_ratio + val_ratio))
    return df.iloc[:t_end], df.iloc[t_end:v_end], df.iloc[v_end:]

def evaluate(y_true, y_pred):
    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    return {
        "mae": round(mae, 4),
        "mse": round(mse, 4),
        "rmse": round(float(np.sqrt(mse)), 4),
        "mape": round(zero_safe_mape(np.asarray(y_true), np.asarray(y_pred)), 3),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
    }

def train_model(algorithm: str, X_train, y_train, X_val, y_val, X_test, y_test, artifact_path: str):
    if algorithm == "random_forest":
        model = RandomForestRegressor(n_estimators=200, max_depth=12, random_state=42, n_jobs=-1)
        model.fit(X_train, y_train)
    elif algorithm == "xgboost":
        model = XGBRegressor(
            n_estimators=400, learning_rate=0.05, max_depth=6,
            subsample=0.85, colsample_bytree=0.85,
            early_stopping_rounds=25, random_state=42
        )
        model.fit(X_train, y_train, eval_set=[(X_val, y_val)], verbose=False)
    elif algorithm == "linear_regression":
        model = Pipeline([("scaler", StandardScaler()), ("reg", LinearRegression())])
        model.fit(X_train, y_train)
    else:
        raise ValueError(f"Unsupported algorithm: {algorithm}")

    preds = model.predict(X_test)
    metrics = evaluate(y_test, preds)
    joblib.dump(model, artifact_path)
    return {"metrics": metrics, "artifact_path": artifact_path}
`,
  },
  {
    path: 'backend/main.py',
    labelAr: 'واجهة FastAPI الرئيسية',
    labelEn: 'FastAPI Entrypoint',
    language: 'python',
    content: `import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="WISAM ENERGY AI API", version="1.0.0")

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "wisam-energy-ai-backend"}

class ForecastRequest(BaseModel):
    dataset_id: str
    algorithm: str
    horizon: str
    scope: str = "all"

@app.post("/api/forecasts")
def create_forecast(req: ForecastRequest):
    if req.algorithm not in {"random_forest", "xgboost", "linear_regression"}:
        raise HTTPException(status_code=400, detail="Unsupported algorithm")
    return {"queued": True, "dataset_id": req.dataset_id, "algorithm": req.algorithm, "horizon": req.horizon}
`,
  },
];

export function downloadBlueprintFile(file: BlueprintFile) {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.path.split('/').pop() ?? 'file.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
