import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import { browserCors, isAllowedFrontendOrigin } from '../config/browser.ts';
import { db } from '../prisma/db.ts';
import { logger } from '../logging/index.ts';
import { verifyAccessToken } from '../utils/tokens.ts';

let io: Server | null = null;
const log = logger.child({ component: 'realtime' });

export const initRealtime = (server: HttpServer): Server => {
  io = new Server(server, {
    cors: browserCors,
    allowRequest: (req, callback) => callback(null, isAllowedFrontendOrigin(req.headers.origin)),
  });
  io.use((socket, next) => {
    const token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
    try {
      socket.data.userId = verifyAccessToken(token);
      next();
    } catch {
      log.debug({}, 'Socket authentication failed');
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
    socket.on('workspace:join', async (workspaceId: string) => {
      if (typeof workspaceId !== 'string' || !workspaceId) return;
      try {
        if (await isWorkspaceMember(workspaceId, socket.data.userId)) {
          await socket.join(`ws:${workspaceId}`);
        }
      } catch (error) {
        log.error({ err: error }, 'Socket could not join workspace room');
      }
    });
    socket.on('workspace:leave', (workspaceId: string) => { 
      if (typeof workspaceId === 'string') void
       socket.leave(`ws:${workspaceId}`); });
    socket.on('channel:join', async (channelId: string) => {
      if (typeof channelId !== 'string') return;
      try {
        const member = await db.orm.public.ChannelMember.where({ channelId, memberId: socket.data.userId }).first();
        if (member) await socket.join(`ch:${channelId}`);
      } catch (error) {
        log.error({ err: error }, 'Socket could not join channel room');
      }
    });
    socket.on('channel:leave', (channelId: string) => {
      if (typeof channelId === 'string') void socket.leave(`ch:${channelId}`);
    });
  });
  return io;
};

export const emitWorkspaceEvent = (workspaceId: string, event: string, payload: unknown): void => {
   io?.to(`ws:${workspaceId}`).emit(event, payload); 
  };

export const emitChannelEvent = (channelId: string, event: string, payload: unknown): void => {
  io?.to(`ch:${channelId}`).emit(event, payload);
};

export const emitUserEvent = (userId: string, event: string, payload: unknown): void => {
  io?.to(`user:${userId}`).emit(event, payload);
};

async function isWorkspaceMember(workspaceId: string, userId: string): Promise<boolean> {
  return Boolean(await db.orm.public.WorkspaceMember.where({ workspaceId, userId }).first());
}
