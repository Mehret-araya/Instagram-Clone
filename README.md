# Instagram Clone

A full stack social application built as a portfolio project by **Mehret Araya**. The project continues the existing React and Express implementation and uses MongoDB for application data, Cloudinary for uploaded media, and Socket.IO for live messaging.

## Features

- Email and password registration/login with bcrypt password hashing and JWT protected API routes.
- User profiles with biography, website, profile photo, private-account setting, followers, and following.
- Follow requests for private accounts and block/unblock controls.
- Image posts with captions and hashtags, likes, comments, replies, and saved posts.
- Authenticated home feed with the user's own posts, accepted follows, and public posts, ordered newest first with cursor pagination.
- Username, caption, and hashtag search; suggested users and popular posts.
- Expiring image stories and viewer tracking.
- Direct message history and real-time Socket.IO messages, typing indicators, online status events, and read state.
- Notifications for likes, comments, follows, follow requests, and messages.
- Responsive navigation and persisted light/dark appearance preference.

Some requested features are still in development. In particular, password recovery needs an email provider, post uploads currently use one image, story video is not yet supported, and notification delivery is not yet end-to-end real time. See the current repository state and open issues before presenting those as finished functionality.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React 19, React Router, Axios, Vite |
| Backend | Node.js, Express 5, Socket.IO |
| Database | MongoDB with Mongoose |
| Media | Cloudinary and Multer |
| Security | bcrypt, JSON Web Tokens, Helmet, CORS, express-rate-limit |

## Architecture

The frontend calls the REST API under `/api`; Axios attaches the JWT from browser local storage. Socket.IO authenticates from the same token. Express routes apply authentication middleware before protected controllers. Mongoose models store users, posts, stories, messages, and notifications. Media is uploaded to Cloudinary; the application database stores media URLs and identifiers.

```text
frontend/src/{pages,components,context,routes,services}
backend/{config,controllers,middleware,models,routes,socket,utils}
```

## Repository layout

```text
backend/
  config/          MongoDB and Cloudinary setup
  controllers/     HTTP request handlers
  middleware/      Authentication, uploads, and error handling
  models/          Mongoose schemas
  routes/          REST API routes
  socket/          Socket.IO server
  server.js        Express application and startup
frontend/
  src/components/  Shared UI components
  src/context/     Authentication state
  src/pages/       Application pages
  src/routes/      Client-side routes
  src/services/    API and Socket.IO clients
```

## Screenshots

Add real, current screenshots under `docs/screenshots/` and link them here. Do not use mock screenshots as evidence of implemented functionality.

```markdown
![Home feed](docs/screenshots/home.png)
![Profile](docs/screenshots/profile.png)
```

## Requirements

- Node.js 20 or newer and npm.
- MongoDB local instance or hosted MongoDB connection string.
- Cloudinary account credentials for image uploads.

## Local setup

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set the values in `backend/.env` on your own machine. Never commit this file.

```dotenv
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/instagram-clone
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Run the API:

```powershell
npm run dev
```

For email-backed password recovery, configure `RESEND_API_KEY` and `EMAIL_FROM` in the backend environment. Resend must authorize the sender address/domain. Password reset is unavailable until those values are configured.

### Frontend

In another terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

The default API URL is `http://localhost:5000/api`. Configure `VITE_API_URL` when the backend uses another address. `VITE_SOCKET_URL` is optional and defaults to the API origin. Vite variables are public browser configuration; never put credentials or secrets in them.

The frontend dev server prints its local URL, normally `http://localhost:5173`.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `PORT` | Backend | HTTP listener port (default `5000`) |
| `NODE_ENV` | Backend | Runtime environment |
| `MONGO_URI` | Backend | MongoDB connection string |
| `JWT_SECRET` | Backend | Secret used to sign and verify JWTs |
| `CLIENT_URL` | Backend | Allowed frontend origin(s) for HTTP and Socket.IO |
| `CLOUDINARY_CLOUD_NAME` | Backend | Cloudinary account name |
| `CLOUDINARY_API_KEY` | Backend | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Backend | Cloudinary API secret |
| `RESEND_API_KEY` | Backend, optional | Resend API key for password reset email |
| `EMAIL_FROM` | Backend, optional | Verified sender address for reset emails |
| `VITE_API_URL` | Frontend | Backend API base URL including `/api` |
| `VITE_SOCKET_URL` | Frontend | Optional Socket.IO server origin |

`backend/.env.example` and `frontend/.env.example` contain placeholders only.

## API overview

All API endpoints are under `/api`. Most application endpoints require `Authorization: Bearer <token>`.

| Resource | Routes |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login` |
| Posts | `GET /posts?limit=10&cursor=<nextCursor>`, `GET /posts/:id`, `POST /posts`, `PUT /posts/:id`, `DELETE /posts/:id` |
| Likes/comments | `/likes/:postId`, `/comments/:postId`, `/comments/:postId/:commentId` |
| Profiles | `GET /users/:id`, `GET /users/profile/:id`, `PUT /users/profile` |
| Follows/privacy | `/follow/:id`, `/follow/requests`, `/follow/block/:id` |
| Search/explore | `/search/users`, `/search/posts`, `/search/hashtags`, `/explore/*` |
| Stories | `GET/POST /stories`, `PUT /stories/:id/view` |
| Messages | `GET /messages`, `GET /messages/:userId`, `POST /messages` plus Socket.IO events |
| Notifications | `GET /notifications`, `PUT /notifications/:id/read` |
| Saved posts | `GET /saved`, `POST /saved/:postId`, `DELETE /saved/:postId` |

## Testing and quality checks

Run the backend unit tests and current frontend static checks and production build:

```powershell
cd frontend
npm test
npm run lint
npm run build
cd ../backend
npm test
```

The feed accepts a page size from 1 to 30 (default 10), returns `hasMore` and `nextCursor`, and rejects offset pagination. The cursor orders by `createdAt` and `_id` so posts with equal timestamps have a stable order. Visibility is shared with search and explore: owners, accepted followers of private accounts, and any viewer of public accounts can see posts, except when either account has blocked the other.

Backend tests cover account visibility, feed authentication and access rules, cursor pagination and validation, private post ownership, registration/password hashing, and JWT middleware using mocked database models. Frontend tests use the existing Vite SSR pipeline to check feed loading markup and request parameters; they do not simulate browser clicks or layout. A live MongoDB explain plan and browser interaction tests remain unavailable without a development database/browser setup. Do not use production data for development tests.

## Deployment notes

1. Provision MongoDB and Cloudinary accounts; create private backend environment variables in the deployment platform.
2. Deploy `backend` with `npm install` and start command `npm start`; set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, the Cloudinary credentials, `PORT`, and the frontend origin in `CLIENT_URL`.
3. Deploy `frontend` as a static Vite site. Build with `npm install && npm run build`, publish `frontend/dist`, and set `VITE_API_URL` and, if needed, `VITE_SOCKET_URL` at build time.
4. Configure the frontend host to serve `index.html` for client-side routes. Restrict CORS to the deployed frontend origin.
5. Configure provider-specific HTTPS, health checks, log retention, backups, and database network access. The API root responds with a basic status message; `/health` reports database connection state.
6. Use platform secret storage. Never put server credentials into frontend variables or source control.

There is no deployment manifest or configured production service in this repository. Verify the selected host's current Node, MongoDB, WebSocket, and static-site requirements before deploying.

## Security notes

- Keep `.env` files out of version control and use long, unique JWT secrets.
- Use HTTPS in production and restrict `CLIENT_URL` to trusted origins.
- Configure MongoDB network access and credentials for least privilege.
- Configure Cloudinary upload limits and review allowed media types.
- Review authorization and privacy rules before exposing user data publicly.
- Never log passwords, tokens, environment variables, or full user records.

## Future work

- Email-backed password reset and password changes.
- Multi-image posts, video stories, and complete story privacy/viewer UI.
- End-to-end testing for authorization and privacy, plus component tests.
- Conversation/message pagination, delivery acknowledgments, and real-time notification UI.
- Deployment manifests and automated CI checks.

## Author

**Mehret Araya**
