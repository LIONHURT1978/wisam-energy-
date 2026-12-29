# WISAM ENERGY AI Backend

FastAPI + PostgreSQL + Python ML worker.

## Local setup
1. Create a Python 3.11+ virtual environment.
2. Install: `pip install -r requirements.txt`
3. Set `DATABASE_URL`, Firebase Admin credentials and S3-compatible storage variables.
4. Run API: `uvicorn app.main:app --reload`
5. Run worker in another process: `python -m app.worker`

## Required production environment
- `DATABASE_URL`: PostgreSQL connection string.
- `FIREBASE_PROJECT_ID`: Firebase project ID.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: full service-account JSON as a secret.
- `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: persistent S3-compatible model storage.
- `CORS_ORIGINS`: comma-separated frontend origins.

The API verifies Firebase ID tokens. It does not accept client-supplied user IDs.

## API
- `GET /health`
- `GET /api/v1/records?dataset_id=...`
- `POST /api/v1/records`
- `POST /api/v1/records/bulk`
- `POST /api/v1/training`
- `GET /api/v1/training/{run_id}`
- `POST /api/v1/forecasts`
- `GET /api/v1/forecasts`

Training jobs are queued in PostgreSQL and claimed by the worker. Forecasts use the persisted model artifact.

## Important
The first API foundation is isolated under `backend/` so the existing React UI remains intact. Frontend API integration and end-to-end deployment verification are a separate required phase. The current Firebase client must be configured for browser authentication. Do not expose the Firebase service-account JSON in frontend variables.
