import type { Request, Response } from 'express';
import { clearRefreshCookie, revokeRefreshToken } from '../../utils/tokens.ts';

export default async function LogOut(req: Request, res: Response): Promise<void> {
  const token: string | undefined = req.cookies?.refreshToken;
  clearRefreshCookie(res);
  if (token) await revokeRefreshToken(token);
  res.sendStatus(204);
}
