# TeamFlow

TeamFlow gives project teams a workspace for assigning tasks, tracking due dates, and discussing work in real-time chat.

![Language TypeScript](https://img.shields.io/badge/language-TypeScript-3178C6)

## Demo

- **Screenshot** · Kanban board preview pending.
- **GIF** · Chat-to-task walkthrough pending.
- **Live demo** · URL pending. Use [Getting started](#getting-started) to run TeamFlow locally.

## Features

- Create workspaces, switch between them, and invite registered users as admins or members. Invitees respond inside TeamFlow.
- Assign tasks to workspace members, set priorities and due dates, and move cards between To Do, In Progress, and Done.
- Filter the board by search, priority, and assignee. See dated tasks in the workspace calendar.
- Join public chat channels or request access to private ones. Socket.IO delivers new messages and deletions to connected channel members.
- Turn a message from a joined public channel into an editable task draft. Gemini can suggest fields, and the saved task links to the source message.
- Review recorded task and membership changes in activity feeds.

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 5, React Router 6, Tailwind CSS 3, TanStack Query 5, Zustand 5, dnd-kit |
| Backend | Node.js, TypeScript, Express 5, Socket.IO 4, JWT, Argon2id |
| Database and session storage | PostgreSQL, Prisma ORM 8 release candidates, Redis |
| DevOps | Separate npm lockfiles, Vite static build, Render deployment instructions |

## Architecture

```mermaid
flowchart LR
    Client["React browser app"] -->|HTTP requests| API["Express API"]
    Client <-->|Socket.IO events| Socket["Socket.IO server"]
    API -->|Emits updates| Socket
    API -->|Prisma ORM| PG[("PostgreSQL")]
    Socket -->|Room membership checks| PG
    API -->|Refresh token state| Redis[("Redis")]
    API -.->|Task draft request| Gemini["Gemini API"]
    API -.->|Profile image upload| Cloudinary["Cloudinary"]
```

The browser reads and writes workspace data through the Express API. PostgreSQL stores users, workspaces, tasks, activities, and messages. Redis tracks refresh tokens for session rotation. Express and Socket.IO share one HTTP server, and Socket.IO checks workspace or channel membership before joining a client to a room.

Gemini and Cloudinary are optional. A draft request sends the selected message and date context to Gemini. The backend matches assignees against workspace members locally. Cloudinary receives profile images and returns URLs that TeamFlow stores in PostgreSQL. Google may use free-tier Gemini inputs and outputs to improve its services. [Gemini API data terms](https://aistudio.google.com/docs/terms#data-use-unpaid)

### Database schema

Defined in [TeamBack/src/prisma/contract.prisma](TeamBack/src/prisma/contract.prisma) across 12 PostgreSQL models:

```mermaid
erDiagram
    User {
        uuid id PK
        string email UK
        string name "nullable"
        string passwordHash
        string title "nullable"
        string description "nullable"
        string imageUrl "nullable"
        timestamptz createdAt
    }

    Workspace {
        uuid id PK
        string name
        string slug UK
        string description "nullable"
        uuid createdBy FK
        timestamptz createdAt
    }

    WorkspaceMember {
        uuid id PK
        uuid workspaceId FK "UK(workspaceId, userId)"
        uuid userId FK "UK(workspaceId, userId)"
        WorkspaceRole role
        timestamptz joinedAt
    }

    WorkspaceInvitation {
        uuid id PK
        uuid workspaceId FK
        uuid invitedBy FK
        string email
        WorkspaceRole role
        InvitationStatus status
        string tokenHash UK
        timestamptz expiresAt
        timestamptz acceptedAt "nullable"
        timestamptz declinedAt "nullable"
        timestamptz revokedAt "nullable"
        timestamptz createdAt
    }

    Task {
        uuid id PK "UK(id, workspaceId)"
        uuid workspaceId FK "UK(id, workspaceId)"
        uuid createdBy FK
        string title
        string description "nullable"
        TaskStatus status
        TaskPriority priority
        string_array tags
        timestamptz dueAt "nullable"
        timestamptz createdAt
        timestamptz updatedAt
    }

    TaskAssignee {
        uuid taskId PK "FK -> Task"
        uuid userId PK "FK -> WorkspaceMember"
        uuid workspaceId FK
        timestamptz assignedAt
    }

    TaskComment {
        uuid id PK
        uuid taskId FK
        uuid userId FK
        string content
        timestamptz createdAt
    }

    TaskActivity {
        uuid id PK
        uuid workspaceId FK
        uuid taskId FK "nullable"
        uuid actorId FK "nullable"
        ActivityType type
        string description "nullable"
        json metadata "nullable"
        timestamptz createdAt
    }

    ChatChannel {
        uuid id PK "UK(id, workspaceId)"
        uuid workspaceId FK "UK(workspaceId, name)"
        uuid createdBy FK
        string name
        string description "nullable"
        ChannelType type
        boolean isDefault
        timestamptz createdAt
    }

    ChannelMember {
        uuid channelId PK "FK -> ChatChannel"
        uuid memberId PK "FK -> WorkspaceMember"
        uuid workspaceId FK
        ChannelRole role
        timestamptz joinedAt
    }

    JoinRequest {
        uuid id PK
        uuid channelId FK
        uuid senderId FK
        uuid responseBy FK "nullable"
        RequestStatus status
        timestamptz createdAt
        timestamptz responseAt "nullable"
    }

    Message {
        uuid id PK
        uuid channelId FK
        uuid senderId FK "nullable"
        string content
        timestamptz createdAt
        timestamptz editedAt "nullable"
        timestamptz deletedAt "nullable"
    }

    User ||--o{ Workspace : "creates"
    User ||--o{ WorkspaceMember : "holds"
    Workspace ||--o{ WorkspaceMember : "has"
    User ||--o{ WorkspaceInvitation : "sends"
    Workspace ||--o{ WorkspaceInvitation : "scopes"
    Workspace ||--o{ Task : "contains"
    User ||--o{ Task : "creates"
    Task ||--o{ TaskAssignee : "assigned via"
    WorkspaceMember ||--o{ TaskAssignee : "assigned to"
    Task ||--o{ TaskComment : "has"
    User ||--o{ TaskComment : "writes"
    Workspace ||--o{ TaskActivity : "logs"
    Task |o--o{ TaskActivity : "referenced by"
    User |o--o{ TaskActivity : "acts in"
    Workspace ||--o{ ChatChannel : "has"
    User ||--o{ ChatChannel : "creates"
    ChatChannel ||--o{ ChannelMember : "includes"
    WorkspaceMember ||--o{ ChannelMember : "joins"
    ChatChannel ||--o{ JoinRequest : "receives"
    User ||--o{ JoinRequest : "requests"
    User |o--o{ JoinRequest : "responds to"
    ChatChannel ||--o{ Message : "contains"
    User |o--o{ Message : "sends"
```

Note that `TaskAssignee` and `ChannelMember` use composite foreign keys referencing `(id, workspaceId)` on `Task` and `(workspaceId, userId)` on `WorkspaceMember` so assignments and channel memberships cannot cross workspace boundaries.

## Project structure

```text
TeamFlow/                      # Repository root
├── TeamBack/                  # Express API and Socket.IO server (app.ts)
│   ├── migrations/            # Checked-in migration operations and contract snapshots
│   └── src/                   # Backend application code
│       ├── config/            # Environment, browser origin, and Redis configuration
│       ├── logging/           # Structured logs and HTTP request IDs
│       ├── middleware/        # Request middleware, including bearer authentication
│       ├── modules/           # Routes and controllers grouped by feature
│       ├── prisma/            # Prisma schema, generated contract, and database client
│       ├── realtime/          # Socket.IO connections and room events
│       └── utils/             # Password, token, and date helpers
└── TeamFront/                 # Vite app (src/main.tsx)
    ├── public/                # Static icons
    └── src/                   # React application code
        ├── assets/            # Bundled images and icons
        ├── components/        # Shared interface and layout components
        ├── config/            # UI constants and route paths
        ├── lib/               # API, Socket.IO, query cache, and theme setup
        ├── modules/           # Feature components, schemas, and state
        ├── pages/             # Route screens
        ├── routes/            # Router setup and protected routes
        ├── services/          # HTTP calls grouped by feature
        └── types/             # Shared application types
```

## Getting started

### Prerequisites

- Git, **Node.js 26 LTS** (use **26.15.0** for the deployment below), and npm. The backend uses Node's native TypeScript support and Prisma's timestamp codecs need global `Temporal`. [Node.js 26 release notes](https://nodejs.org/en/blog/release/v26.0.0)
- PostgreSQL **15 or later** and a Redis server such as **Redis 8.0**. The API connects to Redis before it starts listening. [PostgreSQL requirements](TeamBack/prisma-8.md#requirements)

### Clone and install

```bash
git clone https://github.com/LavanyaBhardwaj-624/TeamFlow.git
cd TeamFlow
npm --prefix TeamBack ci --include=dev
npm --prefix TeamFront ci --include=dev
```

Use Bash for the command blocks, including Git Bash on Windows. In Windows PowerShell, `npm.cmd` and `npx.cmd` can run npm commands when script execution is restricted.

### Environment variables

Use `TeamBack/.env` for local API settings and `TeamFront/.env` for local Vite settings. Set deployment values in each service's environment.

| Name | Purpose | Example | Required? |
| --- | --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection used by the API and Prisma CLI | `postgresql://postgres:postgres@127.0.0.1:5432/teamflow` | Yes |
| `REDIS_URL` | Redis connection for refresh token state. Accepts `redis://` and `rediss://`. | `redis://127.0.0.1:6379` | Yes, or use the legacy Redis settings below |
| `ACCESS_KEY` | Signs access JWTs. Also accepts `Access_Key`. | `replace_with_access_secret` | Yes |
| `REFRESH_KEY` | Signs refresh JWTs. Also accepts `Refresh_Key`. | `replace_with_refresh_secret` | Yes |
| `NODE_ENV` | Enables production cookie and browser-origin behavior for the backend | `development` locally, `production` for deployment | Set for production |
| `FRONTEND_ORIGINS` | Comma-separated browser origins for API and Socket.IO access. Also accepts `Frontend_URL`. | `https://app.example.com` | For browser access in production. Development allows `http://localhost:5173` and `http://localhost:3000` by default. |
| `PORT` | HTTP and Socket.IO port. Also accepts `Server_Port`. | `3000` | No, defaults to 3000 |
| `SSite` | Production refresh-cookie `SameSite` policy | `lax` for HTTPS subdomains of one site | No, defaults to `none` in production and uses `lax` in development |
| `LOG_LEVEL` | Backend log threshold | `info` | No, defaults to `info`. Also accepts `debug`, `warn`, `error`, and `silent`. |
| `GEMINI_API_KEY` | Enables Gemini task drafts | `your_gemini_api_key` | Only for AI drafting |
| `GEMINI_TASK_DRAFT_MODEL` | Overrides the Gemini model | `gemini-3.5-flash-lite` | No, the example is the default |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET` | Cloudinary cloud name and unsigned preset for profile image uploads | `my-cloud`, `profile-uploads` | Both required for profile picture uploads |
| `redis_url`, `redis_port`, `redis_password` | Legacy Redis host, port, and password fields | `127.0.0.1`, `6379`, `your_redis_password` | Only when using the legacy Redis connection |
| `VITE_API_BASE_URL` | Frontend build-time HTTP and Socket.IO origin, without an `/api` suffix | `http://localhost:3000` or `https://api.example.com` | Required when the production API is on a separate origin. Defaults to localhost in dev and same-origin in production. |

Create `TeamBack/.env` with these local values and adjust the PostgreSQL credentials for your server.

```dotenv
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/teamflow
REDIS_URL=redis://127.0.0.1:6379
ACCESS_KEY=replace_with_access_secret
REFRESH_KEY=replace_with_refresh_secret
```

Run this command twice and use a different output for each signing key.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Database setup and migrations

Start PostgreSQL and Redis. Create an empty PostgreSQL database named `teamflow` and make sure the account in `DATABASE_URL` can create tables in it. From the repository root, initialize it with the checked-in contract.

```bash
cd TeamBack
npx prisma db init
npx prisma migration status
```

For an existing TeamFlow database, inspect its status and apply reviewed migrations with `npx prisma db migrate` from `TeamBack`. The generated contract files are already checked in. Run `npm run contract:emit` there after changing `src/prisma/contract.prisma`. Create the first account through sign-up. The repository contains no seed script.

### Run in development

Open two terminals at the repository root. Start the API in the first terminal and the Vite server in the second.

```bash
npm --prefix TeamBack start
```

```bash
npm --prefix TeamFront run dev
```

Open [http://localhost:5173](http://localhost:5173). The API listens on port `3000` by default.

### Run in production

Set `NODE_ENV=production` in the backend service and configure the production database, Redis, signing keys, and allowed frontend origin. Set `VITE_API_BASE_URL` in the frontend build environment if the API is on a separate origin.

```bash
NODE_ENV=production npm --prefix TeamFront run build
npm --prefix TeamBack start
```

Serve `TeamFront/dist` from a static host with a fallback to `index.html` for browser routes. The backend runs TypeScript directly through its `start` script. See [Deployment](#deployment) for the Render settings.

## Usage

1. Sign up with email and password, then create a workspace. TeamFlow creates a public `general` channel for it.
2. Invite another registered user. Open Tasks to add and assign a card, move it across the board, and check its due date in Calendar.
3. Open Chat and join a public channel. Use **Create task from message**, review the fields, choose an assignee, and save. The task detail panel links back to the message.

### API reference

Use `Authorization: Bearer <access-token>` for bearer routes. Sign-up, login, and refresh return the access token in `data.accesstoken`. Refresh reads the `refreshToken` cookie and rotates it.

| Method | Route | Auth? | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | No | Create an account and issue session tokens |
| POST | `/api/auth/login` | No | Sign in with email and password |
| POST | `/api/auth/refresh`, `/api/auth/refreshPoint` | Cookie | Rotate the refresh token and issue a new access token |
| POST | `/api/auth/logout` | Cookie, if present | Revoke the supplied refresh token and clear the cookie |
| GET | `/api/auth/getAllUsers` | Bearer | List users for the member picker |
| PATCH | `/api/auth/profile` | Bearer | Update the signed-in user's profile |
| POST | `/api/workspace/create` | Bearer | Create a workspace and its default channel |
| GET | `/api/workspace/get-all-workspaces` | Bearer | List the caller's workspaces |
| GET | `/api/workspace/get-workspace/:workspaceId` | Bearer | Get a workspace the caller belongs to |
| GET | `/api/workspace/:workspaceId/get-all-members` | Bearer | List workspace members |
| GET | `/api/invitations` | Bearer | List pending invitations addressed to the caller |
| POST | `/api/workspaces/:workspaceId/sendinvitations` | Bearer | Send an invitation to a registered user (workspace admin only) |
| POST | `/api/invitations/:invitationId/respond` | Bearer | Accept or decline the caller's invitation |
| GET, POST | `/api/workspace/:workspaceId/invitations` | Bearer | List pending outgoing invitations as a workspace admin |
| POST | `/api/Task/workspace/create` | Bearer | Create a workspace task |
| GET | `/api/Task/:workspaceId/get-tasks` | Bearer | List a workspace's tasks |
| GET | `/api/Task/:taskId` | Bearer | Get task details and source message metadata when present |
| PATCH | `/api/Task/:taskId/updatetask` | Bearer | Edit a task |
| PATCH | `/api/Task/:taskId/updateTaskStatus` | Bearer | Move a task to the requested `status` |
| DELETE | `/api/Task/:taskId/Delete` | Bearer | Delete a task |
| GET | `/api/activity/user` | Bearer | List activity for the signed-in user |
| GET | `/api/activity/:workspaceId` | Bearer | List workspace activity |
| POST | `/api/channel/:workspaceId/create` | Bearer | Create a public or private channel |
| GET | `/api/channel/:workspaceId/list` | Bearer | List channels and the caller's memberships |
| PATCH | `/api/channel/:channelId/edit` | Bearer | Edit channel metadata |
| GET | `/api/channel/:channelId/member` | Bearer | List members of a joined channel |
| POST | `/api/channel/:channelId/public/join` | Bearer | Join a public channel |
| POST | `/api/channel/:channelId/private/join/request` | Bearer | Request access to a private channel |
| GET | `/api/channel/request` | Bearer | List pending requests for private channels the caller owns |
| POST | `/api/channel/private/:requestId/response` | Bearer | Approve or decline a private-channel request as owner |
| POST | `/api/channel/:channelId/direct/add` | Bearer | Add a workspace member to a channel |
| POST | `/api/channel/:channelId/transfer/owner/:memberId` | Bearer | Ownership transfer route with a current role-check limitation |
| DELETE | `/api/channel/:channelId/delete` | Bearer | Delete a channel as its owner |
| DELETE | `/api/channel/:channelId/remove/:memberId` | Bearer | Remove a member using channel management permissions |
| DELETE | `/api/channel/:channelId/leave` | Bearer | Leave a channel as a non-owner |
| POST | `/api/message/:channelId/post` | Bearer | Post a message to a joined channel |
| GET | `/api/message/:channelId/get` | Bearer | Read message history for a joined channel |
| PATCH | `/api/message/:channelId/edit/:messageId` | Bearer | Message edit route with a current validation limitation |
| DELETE | `/api/message/:channelId/delete/:messageId` | Bearer | Delete a message as the sender or channel owner |
| POST | `/api/message/:channelId/:messageId/task-draft` | Bearer | Generate a draft from a message in a joined public channel |

### Example requests

**Sign up.** The response is HTTP `201 Created` and sets an `HttpOnly` refresh cookie. IDs, timestamps, and tokens below are examples.

```http
POST /api/auth/signup HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{"email":"alex@example.com","name":"Alex Chen","password":"example-password","title":"Developer","description":"Works on TeamFlow"}
```

```json
{
  "success": true,
  "status": 201,
  "message": "User Sign Up successfully",
  "data": {
    "user": {
      "id": "9cb55bcf-7993-461d-9378-e28911e1a719",
      "email": "alex@example.com",
      "name": "Alex Chen",
      "createdAt": "2026-12-13T00:00:00Z",
      "title": "Developer",
      "description": "Works on TeamFlow",
      "image": null
    },
    "accesstoken": "<access-token>"
  }
}
```

**Draft from chat.** Substitute a message in a public channel you have joined. With no Gemini key and no related open tasks, the API returns HTTP `200 OK` with a manual draft.

```http
POST /api/message/<channelId>/<messageId>/task-draft HTTP/1.1
Host: localhost:3000
Authorization: Bearer <access-token>
Content-Type: application/json

{"timeZone":"UTC"}
```

```json
{
  "success": true,
  "data": {
    "title": "",
    "description": "",
    "assigneeId": null,
    "dueDate": null,
    "mode": "manual",
    "possibleDuplicates": []
  }
}
```

## Testing

The repository has no automated test suite or `test` script. Run `npm --prefix TeamFront run build` from the root to check frontend types and build output. For a manual smoke test, sign up, reload to test session restoration, create and move a task, and post to a shared channel from two browser profiles with separate accounts. Sign out and reload to confirm the session stays signed out.

The API writes JSON logs to stdout and stderr. Use the response's `x-request-id` header to find the corresponding log records.

## Deployment

The following settings can be used with a [Render Web Service](https://render.com/docs/web-services) and a [Render Static Site](https://render.com/docs/static-sites).

| Service | Root directory | Build command | Start command or publish directory |
| --- | --- | --- | --- |
| Backend web service | `TeamBack` | `npm ci` | `npm start` |
| Frontend static site | `TeamFront` | `npm ci --include=dev && npm run build` | `dist` |

- Set the backend's Render `NODE_VERSION` to `26.15.0` and `NODE_ENV` to `production`. Use Node 26 for the frontend build as well. Render supplies the backend's `PORT`. [Render Node versions](https://render.com/docs/node-version)
- Initialize an empty production database or apply reviewed migrations as a separate step using the Prisma CLI from the database setup section. Set the backend's `DATABASE_URL`, `REDIS_URL`, signing keys, and `FRONTEND_ORIGINS` in Render. Add `GEMINI_API_KEY` to enable AI drafts.
- Set the frontend's `VITE_API_BASE_URL` to the public HTTPS API origin before building. Add a rewrite from `/*` to `/index.html` for browser routes. [Render static site rewrites](https://render.com/docs/redirects-rewrites)
- Production refresh cookies are `Secure`, `HttpOnly`, and host-only. For HTTPS frontend and API subdomains of one site, set `SSite=lax`. If the frontend and API are on unrelated sites, browsers can block refresh cookies even with `SameSite=None`. You can also proxy both `/api` and `/socket.io` through the frontend origin and omit `VITE_API_BASE_URL`. [MDN on credentialed CORS and cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS#third-party_cookies)

## Design decisions

- Group API routes and controllers by feature so workspace, task, and chat logic can be traced from the router to the database call.
- Check in the Prisma contract and its generated artifacts so a fresh checkout can start the API after dependencies and the database are ready.
- Keep access tokens in browser memory and rotate refresh tokens through an `HttpOnly` cookie and Redis-backed token state.
- Use HTTP for reads and writes and membership-scoped Socket.IO rooms to deliver updates to connected clients.
- Keep chat-to-task creation usable without Gemini by opening a manual draft when suggestions are unavailable.

## Known limitations and roadmap

- Google sign-in is currently unconfigured. Email and password sign-in is implemented.
- Workspace settings edits only update client-side state.
- The task API accepts `IN_REVIEW`, while the board has three columns for `TODO`, `IN_PROGRESS`, and `DONE`.
- Message edits and channel ownership transfers currently fail request validation and the owner-role check, respectively.
- Socket.IO rooms are local to one backend process.

There is no published roadmap. Use the [issue tracker](https://github.com/LavanyaBhardwaj-624/TeamFlow/issues) to propose changes.

## Contributing

Open an issue or pull request with the affected flow, how to reproduce it, and the checks you ran. Include screenshots for changes to the interface.

## License

`TeamBack/package.json` declares ISC for the backend package. Repository-wide licensing is unspecified.

## Author and contact

Lavanya Bhardwaj · [GitHub profile](https://github.com/LavanyaBhardwaj-624) · [Repository](https://github.com/LavanyaBhardwaj-624/TeamFlow)
