import { requestContext } from './request-context.ts';

const priorities = { debug: 10, info: 20, warn: 30, error: 40, silent: Infinity } as const;
type LogLevel = keyof typeof priorities;
type LogFields = Record<string, unknown>;

export class Logger {
  private readonly level: LogLevel;
  private readonly context: LogFields;

  constructor(level: string | undefined, context: LogFields = {}) {
    const configuredLevel = level?.trim().toLowerCase();
    this.level = configuredLevel && Object.hasOwn(priorities, configuredLevel)
      ? configuredLevel as LogLevel
      : 'info';
    this.context = context;
  }

  child(context: LogFields): Logger {
    return new Logger(this.level, { ...this.context, ...context });
  }

  debug(fields: LogFields, message: string): void {
    this.write('debug', fields, message);
  }

  info(fields: LogFields, message: string): void {
    this.write('info', fields, message);
  }

  warn(fields: LogFields, message: string): void {
    this.write('warn', fields, message);
  }

  error(fields: LogFields, message: string): void {
    this.write('error', fields, message);
  }

  private write(level: Exclude<LogLevel, 'silent'>, fields: LogFields, message: string): void {
    if (priorities[level] < priorities[this.level]) return;

    const { err, ...metadata } = { ...this.context, ...fields };
    const scalarFields = Object.fromEntries(Object.entries(metadata).filter(([, value]) => (
      value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    )));
    const record = {
      requestId: requestContext.getStore(),
      ...scalarFields,
      timestamp: new Date().toISOString(),
      level,
      message,
      err: err === undefined ? undefined : formatError(err),
    };
    const stream = level === 'warn' || level === 'error' ? process.stderr : process.stdout;
    stream.write(`${JSON.stringify(record)}\n`);
  }
}

function formatError(err: unknown): LogFields {
  if (!(err instanceof Error)) return { type: typeof err };

  const code = 'code' in err ? err.code : undefined;
  const name = err.name;
  // Error messages can include SQL values, request data, and credentials.
  const header = err.message ? `${name}: ${err.message}\n` : `${name}\n`;
  const stack = err.stack?.startsWith(header) ? err.stack.slice(header.length) : undefined;

  return {
    name,
    code: typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : undefined,
    stack,
  };
}
