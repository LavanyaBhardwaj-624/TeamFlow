import './src/config/env.ts';
import express from 'express';
import { createServer } from 'node:http';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import redis from './src/config/redis.ts';
import { logRequests, logUnhandledErrors } from './src/logging/http-logging.ts';
import { logger } from './src/logging/index.ts';
import activityRouter from './src/modules/activity/activity.routes.ts';
import authRouter from './src/modules/auth/auth.routes.ts';
import channelRouter from './src/modules/channels/channel.routes.ts';
import messageRouter from './src/modules/messages/message.routes.ts';
import taskRouter from './src/modules/tasks/task.routes.ts';
import workspaceInvitationRouter from './src/modules/workspaces/workspace-invitation.routes.ts';
import workspaceRouter from './src/modules/workspaces/workspace.routes.ts';
import { initRealtime } from './src/realtime/socket.ts';

const app = express();
const server = createServer(app);
const log = logger.child({ component: 'server' });
initRealtime(server);

app.use(logRequests);
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
  exposedHeaders: ['x-access-token', 'x-request-id'],
}));

app.use('/api/auth', authRouter);
app.use('/api', workspaceInvitationRouter);
app.use('/api', workspaceRouter);
app.use('/api/Task', taskRouter);
app.use('/api/activity', activityRouter);
app.use('/api/channel', channelRouter);
app.use('/api/message', messageRouter);
app.use(logUnhandledErrors);

const port = process.env.Server_Port || 3000;

server.on('error', (err) => {
  log.error({ err, port }, 'HTTP server error');
  process.exitCode = 1;
  if (redis.isOpen) redis.destroy();
});

async function startServer(): Promise<void> {
  try {
    await redis.connect();
    server.listen(port, () => {
      const address = server.address();
      log.info({ port: typeof address === 'object' && address ? address.port : port }, 'HTTP server listening');
    });
  } catch (err) {
    log.error({ err }, 'Backend startup failed');
    process.exitCode = 1;
    if (redis.isOpen) redis.destroy();
  }
}

void startServer();
