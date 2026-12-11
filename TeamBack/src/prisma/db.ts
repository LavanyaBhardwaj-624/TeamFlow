import '../config/env.ts';
import postgres from '@prisma/orm-postgres/runtime';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };
import { logger } from '../logging/index.ts';

const log = logger.child({ component: 'postgres' });

function logRuntimeEvent(level: 'debug' | 'info' | 'warn' | 'error', diagnostic: unknown): void {
  const event = typeof diagnostic === 'object' && diagnostic !== null
    ? diagnostic as { code?: unknown; event?: unknown; error?: unknown }
    : {};

  log[level]({
    code: typeof event.code === 'string' ? event.code : undefined,
    event: typeof event.event === 'string' ? event.event : undefined,
    err: event.error,
  }, 'PostgreSQL runtime diagnostic');
}

export const db = postgres<Contract>({
  contractJson,
  url: process.env['DATABASE_URL']!,
  log: {
    debug: (event) => logRuntimeEvent('debug', event),
    info: (event) => logRuntimeEvent('info', event),
    warn: (event) => logRuntimeEvent('warn', event),
    error: (event) => logRuntimeEvent('error', event),
  },
});
