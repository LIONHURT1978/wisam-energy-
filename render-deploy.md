# Render deployment notes

The Render Blueprint in `render.yaml` defines:
- Managed PostgreSQL database
- FastAPI backend
- Python ML worker
- Existing Vite/React static frontend

The backend foundation has been merged into `main`, and GitHub Actions completed successfully for both frontend and backend checks.

## Deploy from Render

1. In Render, choose **New → Blueprint**.
2. Select repository `LIONHURT1978/wisam-energy-` and branch `main`.
3. Review the proposed resources and current prices before applying the Blueprint.
4. Add the required secret values listed below to the API and worker services.
5. Set `CORS_ORIGINS` on the API to the exact public frontend origin, including `https://`.
6. Apply the Blueprint and wait for the database, API, worker, and frontend to finish provisioning.
7. Verify the API at `https://YOUR-API-HOST/health` and inspect `/docs` for the OpenAPI interface.
8. Confirm that `VITE_API_BASE_URL` is populated with the API hostname and that the frontend can reach it.

## Required secrets

Set these as Render environment variables. Never commit their values:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON` — complete Firebase Admin service-account JSON
- `CORS_ORIGINS` — exact deployed frontend origin (API service only)
- `S3_ENDPOINT_URL`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`

Render supplies `DATABASE_URL` from the managed PostgreSQL resource. The frontend's `VITE_API_BASE_URL` is mapped from the API service host by the Blueprint.

## Integration status and limitations

The existing React UI and Firebase Authentication are retained. Operational manual record create/update/delete, Python training submission/history, and model-based forecasting have API integration. Some existing application data and workflows still use Firebase/Firestore, including parts of dataset and bulk-import management; they have not yet all been migrated to PostgreSQL.

Therefore, a successful Render deployment means the cloud foundation is running, not that every module has completed its PostgreSQL migration. End-to-end validation with a real Firebase user, real consumption data, and configured object storage is required before production use.

Model artifacts must be stored in persistent S3-compatible storage, not on Render's ephemeral local filesystem. Do not upload sensitive customer or meter data until access controls, retention, backups, and operational security have been reviewed.
