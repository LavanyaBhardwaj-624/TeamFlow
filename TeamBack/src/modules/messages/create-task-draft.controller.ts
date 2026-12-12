import type { Request, Response } from 'express';
import { Temporal } from '@js-temporal/polyfill';
import { or } from '@prisma/orm-postgres/orm-client';
import { logger } from '../../logging/index.ts';
import { db } from '../../prisma/db.ts';
import { extractTaskDraft } from './task-draft.provider.ts';
import { findTaskSourceMessage, isChatId, readTaskSource } from './task-source.ts';

const log = logger.child({ component: 'task-draft' });

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ success: false, error: { code, message, status } });

const normalizedTitle = (title: string) =>
  title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export async function createTaskDraft(
  req: Request<{ channelId: string; messageId: string }>,
  res: Response,
): Promise<void> {
  const { userId } = req;
  if (!userId) return void fail(res, 401, 'UNAUTHENTICATED', 'Authentication required');

  const { channelId, messageId } = req.params;
  if (!isChatId(channelId) || !isChatId(messageId)) {
    return void fail(res, 400, 'VALIDATION_ERROR', 'A valid channel and message are required');
  }

  const timeZone: unknown = req.body?.timeZone ?? 'UTC';
  if (typeof timeZone !== 'string' || timeZone.length > 100) {
    return void fail(res, 400, 'VALIDATION_ERROR', 'Invalid time zone');
  }
  let today: string;
  try {
    today = Temporal.Now.plainDateISO(timeZone).toString();
  } catch {
    return void fail(res, 400, 'VALIDATION_ERROR', 'Invalid time zone');
  }

  try {
    const message = await findTaskSourceMessage(userId, messageId, { channelId });
    if (!message) {
      return void fail(res, 404, 'MESSAGE_UNAVAILABLE', 'Select a message from a public channel you have joined');
    }

    const workspaceId = message.channel.workspaceId;
    const memberships = await db.orm.public.WorkspaceMember.where({ workspaceId }).include('user').all();
    const draft = await extractTaskDraft({
      message: message.content,
      today,
      messageDate: Temporal.Instant.from(message.createdAt.toString()).toZonedDateTimeISO(timeZone).toPlainDate().toString(),
      senderId: message.senderId,
      members: memberships.map((member) => ({ id: member.userId, name: member.user.name ?? '' })),
    });

    const openTasks = await db.orm.public.Task.where({ workspaceId })
      .where((task) => or(task.status.eq('TODO'), task.status.eq('IN_PROGRESS'), task.status.eq('IN_REVIEW')))
      .include('activities', (activity) => activity.where({ type: 'TASK_CREATED' }))
      .orderBy((task) => task.updatedAt.desc())
      .limit(100)
      .all();
    const title = normalizedTitle(draft?.title ?? '');
    const possibleDuplicates = openTasks.filter((task) =>
      (title && normalizedTitle(task.title) === title)
      || task.activities.some(({ metadata }) => readTaskSource(metadata)?.messageId === message.id),
    ).slice(0, 5).map(({ id, title }) => ({ id, title }));

    res.json({
      success: true,
      data: {
        ...(draft ?? { title: '', description: '', assigneeId: null, dueDate: null }),
        mode: draft ? 'ai' : 'manual',
        possibleDuplicates,
      },
    });
  } catch (err) {
    log.error({ err }, 'Failed to prepare a task draft');
    fail(res, 500, 'INTERNAL_SERVER_ERROR', 'Could not prepare a task draft');
  }
}
