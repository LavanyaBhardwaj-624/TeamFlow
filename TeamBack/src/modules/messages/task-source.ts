import { db } from '../../prisma/db.ts';

export interface TaskSourceMessage {
  channelId: string;
  messageId: string;
}

export const isChatId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export function readTaskSource(metadata: unknown): TaskSourceMessage | null {
  if (typeof metadata !== 'object' || metadata === null || !('sourceMessage' in metadata)) return null;
  const { sourceMessage } = metadata;
  if (typeof sourceMessage !== 'object' || sourceMessage === null) return null;
  if (!('channelId' in sourceMessage) || !isChatId(sourceMessage.channelId)) return null;
  if (!('messageId' in sourceMessage) || !isChatId(sourceMessage.messageId)) return null;
  return { channelId: sourceMessage.channelId, messageId: sourceMessage.messageId };
}

export async function findTaskSourceMessage(
  userId: string,
  messageId: string,
  scope: { channelId: string } | { workspaceId: string },
  orm = db.orm.public,
) {
  const where = 'channelId' in scope ? { id: messageId, channelId: scope.channelId } : { id: messageId };
  const message = await orm.Message.where(where).include('channel').first();
  if (!message || message.deletedAt || message.channel.type !== 'PUBLIC') return null;
  if ('workspaceId' in scope && message.channel.workspaceId !== scope.workspaceId) return null;

  const membership = await orm.ChannelMember.where({
    channelId: message.channelId,
    workspaceId: message.channel.workspaceId,
    memberId: userId,
  }).first();
  return membership ? message : null;
}
