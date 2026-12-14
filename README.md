# ResourceHub

A single-community platform for sharing and discovering educational and professional resources.

## Backend setup

1. Open a terminal in `backend/` and run `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a private `AUTH_SECRET` (at least 32 characters).
3. Run `npm run db:generate`, then `npm run db:migrate` and `npm run db:seed`.
4. Start the API with `npm run dev`.

The API uses `BASE_URL` (default `http://localhost:5000`) and allows the browser origin in `FRONTEND_URL` (default `http://localhost:5173`). Both origins are trusted by Better Auth. Configure `RESEND_API_KEY` and a verified `MAIL_FROM` address to deliver password recovery emails; in development without them, the reset link is printed to the API terminal. When deployed behind a reverse proxy, set `TRUST_PROXY` to the exact proxy hop count or trusted proxy addresses. The health endpoint checks PostgreSQL and returns `503` when it cannot connect. The frontend is being rebuilt separately.

For file resources, configure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME`. Use a private R2 bucket and an API token limited to that bucket. Uploads are limited to 25 MB and supported PDF, PNG, JPEG, WEBP, GIF, and ZIP files. Before a file is sent to R2 or recorded in PostgreSQL, the API scans it with ClamAV through `clamd`; a detected threat is rejected, and an unavailable scanner causes the upload to fail closed. Start the scanner with `docker compose -f docker-compose.clamav.yml up -d` from `backend/`, then set `CLAMAV_HOST=127.0.0.1` and `CLAMAV_PORT=3310` in `backend/.env`. ClamAV needs an up-to-date virus signature database and a `StreamMaxLength` above the 25 MiB upload limit. Files are submitted as pending; authenticated members download published files through `GET /api/resources/:id/download`.
# ResourceHub
