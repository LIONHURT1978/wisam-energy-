from __future__ import annotations
from datetime import timedelta
from pathlib import Path
import os
import uuid
import boto3
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from xgboost import XGBRegressor
from .config import settings

FEATURES = ["lag_1", "lag_24", "lag_168", "hour", "dayofweek", "month", "temperature_c", "supply_hours"]

def make_frame(records: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(records)
    if df.empty:
        raise ValueError("Dataset is empty")
    df["measurement_at"] = pd.to_datetime(df["measurement_at"], utc=True)
    # Aggregate multiple meters reporting at the same timestamp into system load.
    df["consumption_kwh"] = pd.to_numeric(df["consumption_kwh"], errors="coerce")
    df["temperature_c"] = pd.to_numeric(df.get("temperature_c"), errors="coerce")
    df["supply_hours"] = pd.to_numeric(df.get("supply_hours"), errors="coerce")
    df = df.groupby("measurement_at", as_index=True).agg(
        consumption_kwh=("consumption_kwh", "sum"),
        temperature_c=("temperature_c", "mean"),
        supply_hours=("supply_hours", "mean"),
    ).sort_index().asfreq("h")
    df["consumption_kwh"] = df["consumption_kwh"].interpolate(limit=3)
    df["temperature_c"] = df["temperature_c"].ffill().bfill().fillna(25)
    df["supply_hours"] = df["supply_hours"].ffill().bfill().fillna(12)
    df["lag_1"] = df["consumption_kwh"].shift(1)
    df["lag_24"] = df["consumption_kwh"].shift(24)
    df["lag_168"] = df["consumption_kwh"].shift(168)
    df["hour"] = df.index.hour
    df["dayofweek"] = df.index.dayofweek
    df["month"] = df.index.month
    return df.dropna(subset=FEATURES + ["consumption_kwh"])

def metrics(y_true, y_pred):
    y=np.asarray(y_true,dtype=float); p=np.asarray(y_pred,dtype=float)
    nonzero=np.abs(y)>1e-9
    return {
        "mae":float(mean_absolute_error(y,p)),
        "mse":float(mean_squared_error(y,p)),
        "rmse":float(np.sqrt(mean_squared_error(y,p))),
        "mape":float(np.mean(np.abs((y[nonzero]-p[nonzero])/y[nonzero]))*100) if nonzero.any() else None,
        "r2":float(r2_score(y,p)) if len(y)>1 else None,
        "zero_skipped_count":int((~nonzero).sum())
    }

def train(records: list[dict], algorithm: str, params: dict, artifact_path: str):
    frame=make_frame(records)
    if len(frame)<220:
        raise ValueError("At least 220 valid hourly observations are required for lag-168 training and evaluation.")
    split=max(168,int(len(frame)*(1-float(params.get("test_ratio",0.2)))))
    if split>=len(frame):
        split=len(frame)-1
    train_df=frame.iloc[:split]; test_df=frame.iloc[split:]
    x_train=train_df[FEATURES]; y_train=train_df["consumption_kwh"]
    x_test=test_df[FEATURES]; y_test=test_df["consumption_kwh"]
    if algorithm=="random_forest":
        model=RandomForestRegressor(n_estimators=int(params.get("n_estimators",200)),max_depth=int(params.get("max_depth",8)),random_state=42,n_jobs=-1)
    elif algorithm=="xgboost":
        model=XGBRegressor(n_estimators=int(params.get("n_estimators",300)),max_depth=int(params.get("max_depth",6)),learning_rate=float(params.get("learning_rate",0.05)),objective="reg:squarederror",random_state=42,n_jobs=2)
    elif algorithm=="linear_regression":
        model=LinearRegression()
    else:
        raise ValueError("Unsupported algorithm")
    model.fit(x_train,y_train)
    pred=model.predict(x_test)
    residual=float(np.std(y_test.to_numpy()-pred)) if len(y_test)>1 else 0.0
    if hasattr(model, "feature_importances_"):
        importance=np.asarray(model.feature_importances_,dtype=float)
    elif hasattr(model, "coef_"):
        importance=np.abs(np.asarray(model.coef_,dtype=float))
    else:
        importance=np.zeros(len(FEATURES))
    total=float(importance.sum())
    if total>0: importance=importance/total
    feature_importance=[{"feature":name,"importance":float(value)} for name,value in zip(FEATURES,importance)]
    artifact=Path(artifact_path); artifact.parent.mkdir(parents=True,exist_ok=True)
    joblib.dump({"model":model,"features":FEATURES,"residual_std":residual,"algorithm":algorithm},artifact)
    return {"metrics":metrics(y_test,pred),"train_count":len(train_df),"test_count":len(test_df),"train_start":str(train_df.index.min()),"train_end":str(train_df.index.max()),"test_start":str(test_df.index.min()),"test_end":str(test_df.index.max()),"residual_std":residual,"feature_names":FEATURES,"feature_importance":feature_importance}, str(artifact)

def upload_artifact(local_path: str, key: str) -> str:
    if not settings.s3_bucket:
        if settings.environment == "production":
            raise RuntimeError("Persistent object storage is required: configure S3_BUCKET and S3 credentials.")
        return local_path
    client=boto3.client("s3",endpoint_url=settings.s3_endpoint_url,aws_access_key_id=settings.s3_access_key_id,aws_secret_access_key=settings.s3_secret_access_key)
    client.upload_file(local_path,settings.s3_bucket,key)
    return f"s3://{settings.s3_bucket}/{key}"

def download_artifact(uri: str, local_path: str):
    if uri.startswith("s3://"):
        bucket,key=uri[5:].split("/",1)
        client=boto3.client("s3",endpoint_url=settings.s3_endpoint_url,aws_access_key_id=settings.s3_access_key_id,aws_secret_access_key=settings.s3_secret_access_key)
        Path(local_path).parent.mkdir(parents=True,exist_ok=True)
        client.download_file(bucket,key,local_path)
    else:
        if not Path(uri).exists():
            raise FileNotFoundError("Model artifact is not available in persistent storage")
        return uri
    return local_path

def forecast(records: list[dict], artifact_uri: str, horizon: int, temp_path: str):
    path=download_artifact(artifact_uri,temp_path)
    bundle=joblib.load(path); model=bundle["model"]
    frame=pd.DataFrame(records)
    frame["measurement_at"]=pd.to_datetime(frame["measurement_at"],utc=True)
    frame["consumption_kwh"]=pd.to_numeric(frame["consumption_kwh"],errors="coerce")
    frame["temperature_c"]=pd.to_numeric(frame.get("temperature_c"),errors="coerce")
    frame["supply_hours"]=pd.to_numeric(frame.get("supply_hours"),errors="coerce")
    frame=frame.groupby("measurement_at",as_index=True).agg(
        consumption_kwh=("consumption_kwh","sum"),
        temperature_c=("temperature_c","mean"),
        supply_hours=("supply_hours","mean")
    ).sort_index().asfreq("h")
    frame["consumption_kwh"]=frame["consumption_kwh"].interpolate(limit=3)
    frame["temperature_c"]=frame["temperature_c"].ffill().bfill().fillna(25)
    frame["supply_hours"]=frame["supply_hours"].ffill().bfill().fillna(12)
    history=list(frame["consumption_kwh"].dropna().tail(168).astype(float))
    if len(history)<168: raise ValueError("168 consecutive hourly observations are required for forecasting.")
    temp=float(frame["temperature_c"].iloc[-1]); supply=float(frame["supply_hours"].iloc[-1])
    when=frame.index[-1]
    sigma=float(bundle.get("residual_std",0))
    points=[]
    for step in range(1,horizon+1):
        when=when+timedelta(hours=1)
        row=pd.DataFrame([{"lag_1":history[-1],"lag_24":history[-24],"lag_168":history[-168],"hour":when.hour,"dayofweek":when.dayofweek,"month":when.month,"temperature_c":temp,"supply_hours":supply}],columns=FEATURES)
        value=max(0.0,float(model.predict(row)[0]))
        points.append({"timestamp":when.isoformat(),"predicted_kwh":value,"lower_kwh":max(0.0,value-1.96*sigma),"upper_kwh":value+1.96*sigma})
        history.append(value)
    return points
