# Instagram Clone

A React and Vite frontend with an Express and Socket.IO API, MongoDB/Mongoose persistence, and Cloudinary media storage.

## Features in this repository

- JWT registration and sign-in, profile editing, password changes, and optional email-backed password recovery.
- Public and private profiles, follow requests, accepted follows, block controls, and access-controlled posts.
- Cursor-paginated home feed and Explore, user/caption/hashtag search, and saved posts.
- Posts with up to 10 images, captions, hashtags, likes, comments, replies, edits, and deletion.
- Image and video stories with a 24-hour expiration, eligible-follow visibility, viewer tracking, and owner deletion.
- Direct-message history and Socket.IO messaging, typing/presence events, delivery/read state, and notifications.
- Responsive React pages and a persisted light/dark appearance preference.

Feature behavior and authorization live on the backend; frontend visibility is not an access-control boundary. Tests use mocked models and local HTTP handlers. They do not establish that live MongoDB, Cloudinary, browser, or deployed Socket.IO integration works.

## Repository layout

```text
backend/   Express API, Mongoose models, upload middleware, Socket.IO, tests
frontend/  React/Vite app, routes, pages, API/socket clients, tests
```

## Requirements

- Node.js 22.12 or newer and npm (Vite 8 requires a modern Node release).
- MongoDB, either local or MongoDB Atlas.
- A Cloudinary account for profile, post, and story uploads.

## Local development

### Backend

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Set the values in `backend/.env` locally. Keep this file private and do not commit it. `MONGO_URI` must point to the database you intend to use. The example URI is for a local development database; do not use it as an Atlas credential.

```dotenv
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/instagram-clone
JWT_SECRET=<long-random-secret>
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
```

Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:5000`. `GET /health` reports `200` only while MongoDB is connected, otherwise it returns `503`. The server binds before the first MongoDB connection attempt and retries failed connections; database-backed `/api/*` requests return `503` while disconnected.

### Frontend

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`. The default API base URL is `http://localhost:5000/api`; `VITE_API_URL` can override it. `VITE_SOCKET_URL` is optional and defaults to the origin derived from `VITE_API_URL`. These `VITE_*` values are public browser configuration; never put secrets in them.

## Environment variables

| Variable | Where | Required | Classification | Purpose |
|---|---|---:|---|---|
| `PORT` | Backend | Render provides it; local default 5000 | Non-secret | HTTP and Socket.IO listener |
| `NODE_ENV` | Backend | Yes in production | Non-secret | Runtime mode |
| `MONGO_URI` | Backend | Yes | **Secret** | Atlas connection string using the dedicated application database user |
| `JWT_SECRET` | Backend | Yes | **Secret** | Signs and verifies bearer tokens |
| `CLIENT_URL` | Backend | Yes in production | Non-secret server config | Comma-separated exact frontend origins allowed by HTTP CORS and Socket.IO |
| `CLOUDINARY_CLOUD_NAME` | Backend | For uploads | Public identifier; keep server-side | Cloudinary account name |
| `CLOUDINARY_API_KEY` | Backend | For uploads | Private server config | Cloudinary API key; never expose in frontend code |
| `CLOUDINARY_API_SECRET` | Backend | For uploads | **Secret** | Cloudinary API secret |
| `RESEND_API_KEY` | Backend | Optional | **Secret** | Enables password-recovery email |
| `EMAIL_FROM` | Backend | Optional | Non-secret | Verified Resend sender; needed with `RESEND_API_KEY` |
| `VITE_API_URL` | Vercel build | Yes | **Public** | Full API base URL, including `/api` |
| `VITE_SOCKET_URL` | Vercel build | Optional | **Public** | Socket.IO origin; defaults to the origin derived from `VITE_API_URL` |

The example files contain placeholders. Backend secrets belong only in the backend host's secret/environment settings. Vite variables are embedded in browser assets at build time and must never contain credentials.

## Deploy the backend to Render

1. Use the root [`render.yaml`](render.yaml) as a Render Blueprint, or create a Render **Web Service** manually. The Blueprint sets runtime `node`, root directory `backend`, build `npm ci`, start `npm start`, and health path `/health`; [`backend/.node-version`](backend/.node-version) pins Node for the service. Do not select any database creation/reset action in Render.
2. At first Blueprint setup, provide the prompted values for `MONGO_URI`, `CLIENT_URL`, and `CLOUDINARY_*`; Render generates `JWT_SECRET` without writing it into the repository. For an existing Render service, add values through its private environment settings because Blueprint `sync: false` values are prompted only during initial creation. Render supplies `PORT`.
3. Use the existing dedicated Instagram Atlas database user in `MONGO_URI`; do not replace or elevate its credentials for deployment. Set `NODE_ENV=production`. Include all exact production Vercel origins in `CLIENT_URL` (comma-separated, no trailing slash). Add `RESEND_API_KEY` and `EMAIL_FROM` in Render only if password recovery email is configured.
4. Deploy once and copy the Render service origin, such as `https://<service>.onrender.com`. Confirm `https://<service>.onrender.com/health` returns `200` and reports a connected database.

Render's current Node/Express deployment flow uses a web service with configured root, build, and start commands; Render's health checks accept only a 2xx/3xx response. See [Render's Express deployment guide](https://render.com/docs/deploy-node-express-app), [web service port requirements](https://render.com/docs/web-services), and [health checks](https://render.com/docs/health-checks).

## Deploy the frontend to Vercel

1. Create a Vercel project connected to this repository and branch. Set **Root Directory** to `frontend`, framework preset to **Vite**, build command to `npm run build`, output directory to `dist`, and Node.js version to 24.x (Vercel normally detects the build/output values).
2. Set the Vercel **Production** build environment variable `VITE_API_URL` to `https://<service>.onrender.com/api`. Set `VITE_SOCKET_URL` to `https://<service>.onrender.com` if you want to configure the socket origin explicitly. Redeploy after changing build-time variables.
3. Add the final Vercel production origin, including scheme and no trailing slash (for example `https://<project>.vercel.app`), to Render's `CLIENT_URL`. If using more than one production frontend origin, provide a comma-separated list of exact origins.
4. If you attach a custom frontend domain, add that exact HTTPS origin to `CLIENT_URL` too. Avoid opening the production app through preview domains unless those origins are deliberately allowed.
5. Test direct loads and refreshes on nested routes such as `/login`, `/explore`, and `/messages`; the included `frontend/vercel.json` rewrites client-side routes to `index.html`.

Vercel documents the SPA rewrite used here in its [configuration reference](https://vercel.com/docs/project-configuration/vercel-json). Render supports WebSocket connections; the browser connects directly to the Render origin using Socket.IO.

## MongoDB Atlas setup

1. In Atlas, select or create the intended cluster and database. Create a database user with only the permissions the application needs; database usernames/passwords are separate from Atlas website login credentials.
2. Configure Atlas **Network Access** to allow connections from the Render backend's current outbound IP ranges. Obtain the ranges from the Render service details and keep the allowlist narrow. Avoid a broad `0.0.0.0/0` production rule.
3. Copy Atlas's application connection string and set it as Render's private `MONGO_URI`, using the existing dedicated Instagram database user's credentials. Keep the intended existing database name, privately replace Atlas placeholders, and percent-encode reserved characters in the URI. Never paste the completed URI into source files or logs. Do not change database credentials as part of this setup.
4. Keep existing MongoDB data intact; no database reset is required. Check `/health` and Render logs for successful connection without printing the URI.

## Cloudinary setup

Use the Cloudinary account's cloud name, API key, and API secret as the three backend `CLOUDINARY_*` environment values in Render. Do not add them to Vercel or any `VITE_*` variable. Upload routes validate declared media type and size, then store assets in Cloudinary folders for profiles, posts, and stories. Confirm the Cloudinary account's limits and allowed formats before production use.

## API and service behavior

- API routes are under `/api`; protected requests use `Authorization: Bearer <token>`.
- `GET /` is a simple process response. `GET /health` is the database readiness check.
- `/health` returns `503` until MongoDB is connected and required backend configuration keys are present. Its response lists missing variable names only, never values.
- Production rate limits use the validated `CF-Connecting-IP` header when deployed behind Render's managed Cloudflare ingress; local development uses the socket IP. Keep the Render service behind that ingress, verify rate-limit behavior in staging, and configure a shared store before running multiple backend instances.
- HTTP and Socket.IO CORS use `CLIENT_URL`. Keep it to exact trusted frontend origins. Authentication is JWT-based; the app does not use cookie sessions.
- Cross-origin authentication uses a bearer token in the `Authorization` header, not cookies. There are no `SameSite`, `Secure`, or credentialed-CORS cookie settings to configure. The token is stored in browser local storage; keep dependencies current and avoid unsafe HTML because an XSS flaw could expose it.
- Email reset is unavailable until Resend and a verified `EMAIL_FROM` sender are configured.
- Story records use MongoDB TTL plus query-time expiration filters. TTL deletion is asynchronous; it is not an exact-time media cleanup mechanism. Expired Cloudinary story files may need a separate retention/cleanup process.
- Delivery/read and online presence depend on the live Socket.IO connection. Unit tests do not prove behavior across deployed origins, proxy timeouts, sleeping instances, or multiple backend instances.

## Checks

Run from the repository root in PowerShell:

```powershell
Push-Location backend
npm test
Pop-Location

Push-Location frontend
npm test
npm run lint
npm run build
Pop-Location

git diff --check
```

Backend tests use mocked models; frontend tests mostly render pages through Vite's SSR pipeline. They are useful regression checks, not end-to-end production verification. Before launch, test two real accounts in a browser against staging Atlas and Cloudinary, including registration, private follow access, blocking, uploads/deletion, story expiration/viewers, messaging/receipts, and notification ownership.

After deployment, test in this order: (1) `GET /health` returns 200; (2) load and refresh `/login`, `/explore`, and `/messages` directly; (3) register two controlled staging users and verify login/logout; (4) test profile edits, private follow request/approval, blocking, posts/comments/likes/saves, and media deletion; (5) upload image and video stories, verify viewer privacy and expiration; (6) test messaging, online/typing/read state, and notification delivery in two browser sessions; (7) inspect browser console, Render logs, and Vercel build output for API, CORS, socket, or media failures. Do not run these tests against a production database containing real user data.

## Security and operational checklist

- Keep `.env` files, Atlas URIs, JWT secrets, Cloudinary secrets, and email provider keys out of Git and client bundles.
- Use HTTPS, least-privilege database credentials, Atlas IP allowlisting, a unique production JWT secret, and exact CORS origins.
- Back up existing MongoDB data before any schema/data maintenance. Do not run destructive reset commands against an existing database.
- Review tracked test artifacts before public deployment. Rotate any credentials found in source control and remove them from Git history through a separately planned history cleanup; deleting a current file alone does not remove its previous revisions.
- Configure Render/Vercel deployment alerts, log retention, backups, and rollback access.

**History cleanup:** `backend/test-user.json` has been removed from the GitHub `main`, `phase-3`, and `phase-6-ui-polish` branch histories. Keep pre-cleanup backups private because they retain the old history, and rotate the previously exposed test-account credential. Use `backend/test-user.example.json` as a placeholder template. Do not republish old refs or merge from pre-cleanup clones.

## Known verification limits

The automated checks do not connect to live MongoDB Atlas, Cloudinary, Vercel, or Render, and do not run browser-based end-to-end scenarios. Do not treat a green build or mocked test suite as confirmation that production credentials, CORS, network access, WebSockets, email delivery, or Cloudinary cleanup work.
