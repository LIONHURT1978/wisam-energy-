# Render deployment notes

The repository contains a Render Blueprint in `render.yaml` defining PostgreSQL, FastAPI, a Python worker, and the existing Vite frontend.

## Before deployment
1. Push this branch to GitHub and create a pull request into `main` after review.
2. In Render, choose **New → Blueprint** and select this repository and branch.
3. Review the database and service plans and estimated costs before applying.
4. Set the Firebase Admin service-account JSON and project ID as secrets on both API and worker.
5. Configure an S3-compatible bucket and set its endpoint, bucket, access key and secret on API and worker. Model artifacts must not be stored on ephemeral local disks.
6. Set `CORS_ORIGINS` to the deployed frontend origin.
7. Confirm API health at `/health`.

## Frontend integration status
The existing React application still uses Firebase/Firestore in its current context. The backend API foundation has been added, but the React data and ML workflows must be migrated to the new API before the full system can be considered complete. Set `VITE_API_BASE_URL` to the API service URL (including https://) after Render provisions it.

Never commit service-account JSON, S3 credentials, database passwords, or API secrets.
