import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import finalhandler from 'finalhandler';
import { logger } from './index.ts';
import { requestContext } from './request-context.ts';

const log = logger.child({ component: 'http' });

export const logRequests: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  const start = performance.now();
  const requestLog = log.child({ requestId });
  res.setHeader('x-request-id', requestId);

  const requestFields = () => ({
    method: req.method,
    route: typeof req.route?.path === 'string' ? req.route.path : undefined,
    durationMs: Math.round(performance.now() - start),
  });

  res.once('finish', () => {
    const fields = { ...requestFields(), statusCode: res.statusCode };
    if (res.statusCode >= 500) {
      requestLog.error(fields, 'HTTP request failed');
      return;
    }
    requestLog.info(fields, 'HTTP request completed');
  });

  res.once('close', () => {
    if (!res.writableFinished) requestLog.warn(requestFields(), 'HTTP request aborted');
  });

  requestContext.run(requestId, next);
};

export const logUnhandledErrors: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const { status, statusCode } = (err ?? {}) as { status?: number; statusCode?: number };
  const errorStatus = [status, statusCode, res.statusCode].find((code) => (
    typeof code === 'number' && Number.isInteger(code) && code >= 400 && code <= 599
  )) ?? 500;
  if (errorStatus >= 500) {
    log.error({ err }, 'Unhandled HTTP request error');
  }
  finalhandler(req, res, { env: req.app.get('env') })(err);
};
