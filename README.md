# TeamFlow
TeamFlow is a full-stack team collaboration and project management platform designed to help teams organize workspaces, manage tasks, track progress, and collaborate in real time. Built with a modern, scalable tech stack, it aims to bring task management, team communication, and productivity tools together in one place.

## Backend logging

Backend routes and controllers are grouped by feature in `TeamBack/src/modules`. The shared logger and HTTP logging middleware live in `TeamBack/src/logging`.

The backend writes one JSON record per event to stdout or stderr. Set `LOG_LEVEL` in `TeamBack/.env` to `debug`, `info`, `warn`, `error`, or `silent`. The default is `info`. Use the `x-request-id` response header to find logs for a specific HTTP request.
