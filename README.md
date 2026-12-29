# WISAM ENERGY AI

منصة ذكية للتنبؤ بأحمال الكهرباء وتحليل سوق الطاقة في العراق باستخدام الذكاء الاصطناعي.

## Architecture

- **Frontend:** React + TypeScript + Vite (existing Arabic RTL / English LTR UI).
- **Identity:** Firebase Authentication; the API verifies Firebase ID tokens on the server.
- **Backend:** FastAPI + SQLAlchemy.
- **Database:** PostgreSQL with Alembic schema migration.
- **ML:** Python, pandas, scikit-learn, XGBoost.
- **Worker:** PostgreSQL-backed training queue.
- **Artifacts:** S3-compatible object storage (Cloudflare R2 or another provider).
- **Cloud:** Render Blueprint in \`render.yaml\`.

## Repository layout

- \`src/\` — existing WISAM ENERGY AI React interface.
- \`backend/app/\` — API, database models, security, ML pipeline and worker.
- \`backend/migrations/\` — database migration scripts.
- \`render.yaml\` — Render services for frontend, API, worker and PostgreSQL.
- \`render-deploy.md\` — deployment checklist.

## Development branch

The backend and API integration work is being prepared on \`backend-foundation\`. Review and merge the branch into \`main\` before deploying the complete stack.

## Required production secrets

Configure these in Render; never commit their values:

- \`FIREBASE_PROJECT_ID\`
- \`FIREBASE_SERVICE_ACCOUNT_JSON\` (complete service-account JSON)
- \`S3_ENDPOINT_URL\`
- \`S3_BUCKET\`
- \`S3_ACCESS_KEY_ID\`
- \`S3_SECRET_ACCESS_KEY\`
- \`CORS_ORIGINS\` (the exact deployed frontend origin)

Render supplies \`DATABASE_URL\` from the managed PostgreSQL resource and \`VITE_API_BASE_URL\` from the API service hostname.

## Important implementation notes

1. Demo mode remains local and separate from operational data.
2. Operational consumption records are written to PostgreSQL through the authenticated API.
3. The existing Firebase Authentication UI is retained; the API validates ID tokens using Firebase Admin.
4. Python model training is queued in PostgreSQL and processed by the background worker.
5. Trained model files are uploaded to S3-compatible persistent storage. Configure storage before training in production.
6. Training uses hourly aggregate load, lag features (1, 24 and 168 hours), chronological holdout testing, and MAE/MSE/RMSE/MAPE/R² metrics.
7. Forecasts are model-based estimates, not measured grid telemetry. Use real, quality-checked data for scientific conclusions.

## Integration status

The backend foundation is merged into `main`. Operational manual record CRUD, Python model training/history, and model-based forecasting are connected to the FastAPI service. Some dataset and bulk-import workflows and other application data still use Firebase/Firestore; the PostgreSQL migration is not yet complete across every module. See `render-deploy.md` before production deployment.

## API documentation

After deployment, open \`https://YOUR-API-HOST/docs\` for the interactive OpenAPI documentation and \`/health\` for service health.
