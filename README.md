# TeamFlow
TeamFlow is a full-stack team collaboration and project management platform designed to help teams organize workspaces, manage tasks, track progress, and collaborate in real time. Built with a modern, scalable tech stack, it aims to bring task management, team communication, and productivity tools together in one place.

## Backend logging

Backend routes and controllers are grouped by feature in `TeamBack/src/modules`. The shared logger and HTTP logging middleware live in `TeamBack/src/logging`.

The backend writes one JSON record per event to stdout or stderr. Set `LOG_LEVEL` in `TeamBack/.env` to `debug`, `info`, `warn`, `error`, or `silent`. The default is `info`. Use the `x-request-id` response header to find logs for a specific HTTP request.

## Create a task from chat

Choose **Create task from message** on a message in a public channel you've joined. Review the editable draft and choose an assignee before saving. The task details link back to the message.

To use Gemini for AI drafting, create a key in Google AI Studio and set `GEMINI_API_KEY` in `TeamBack/.env` locally or in the backend service environment for deployment. Restart the backend after setting the key. `GEMINI_TASK_DRAFT_MODEL` is optional and defaults to `gemini-3.5-flash-lite`, which is available on the free tier. [Google AI Studio keys](https://aistudio.google.com/api-keys) · [Model pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

If the Gemini key is missing, Gemini is unavailable, or the quota is exhausted, the form opens for manual entry.

AI drafting sends the selected message and calendar dates to Gemini. TeamFlow matches names to workspace members locally. Use sample messages when testing on Gemini's free tier. Google may use free-tier inputs and outputs to improve its products. [Gemini API data terms](https://aistudio.google.com/docs/terms#data-use-unpaid)

## Deploying the backend on Render

Create a Render Web Service using the `TeamBack` root directory, `npm ci` as the build command, and `npm start` as the start command. Set `NODE_VERSION=24.24.0` and `NODE_ENV=production`. The app listens on Render's `PORT` and serves HTTP and Socket.IO on the same port. [Render web service documentation](https://render.com/docs/web-services)

| Render environment variable | Value |
| --- | --- |
| `FRONTEND_ORIGINS` | The frontend origin, such as `https://app.example.com`. Use a comma-separated list for multiple frontends. Include each scheme, host, and port where applicable. `Frontend_URL` is accepted as a fallback. |
| `ACCESS_KEY`, `REFRESH_KEY` | Separate private JWT signing secrets. Existing `Access_Key` and `Refresh_Key` values are also supported. |
| `DATABASE_URL` | The connection string for a PostgreSQL database with the TeamFlow schema applied. |
| `REDIS_URL` | A Redis-compatible connection URL, such as the internal URL from Render Key Value. Existing `redis_url`, `redis_port`, and `redis_password` settings are also supported. |
| `SSite` | Use `lax` when both frontend and API are on HTTPS subdomains of the same site. Production defaults to `none` for frontend and API on different sites. |

Set `VITE_API_BASE_URL` to your public HTTPS API origin in the **frontend build environment**, for example `https://teamflow-api.onrender.com`, and rebuild the frontend. Use the origin without `/api` so Axios and Socket.IO can share it. When your frontend already proxies `/api` and `/socket.io` on its own origin, omit the variable and list the public frontend origin in `FRONTEND_ORIGINS`.

Production issues a host-only, `HttpOnly`, `Secure` refresh cookie. Login and signup set it, session refresh rotates it, and logout expires it. Browsers that restrict third-party cookies can block the session on unrelated sites even with `SameSite=None`. For browser compatibility, use HTTPS origins such as `app.example.com` and `api.example.com` with `SSite=lax` or proxy the API and Socket.IO through the frontend origin. [MDN CORS and third-party cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS#third-party_cookies)

After deployment, sign in from the frontend, reload the page, and confirm that the session is restored and protected data and chat load. Sign out and reload again to confirm the session stays signed out. In browser DevTools, check the login and refresh responses for `Set-Cookie`, and the refresh request for the `refreshToken` cookie.
