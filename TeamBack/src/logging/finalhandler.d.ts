declare module 'finalhandler' {
  import type { IncomingMessage, ServerResponse } from 'node:http';

  export default function finalhandler(
    req: IncomingMessage,
    res: ServerResponse,
    options?: { env?: string },
  ): (err?: unknown) => void;
}
