import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../auth/jwt.js';
import { findUserByUsername } from '../storage/appUsersStore.js';

export type AuthedRequest = Request & { user?: { id: string; username: string; isAdmin: boolean } };

export function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Token ausente' });
    return;
  }
  try {
    const payload = verifyToken(token);
    const isAdminFromToken = typeof payload.isAdmin === 'boolean' ? payload.isAdmin : undefined;
    const userFromStore = findUserByUsername(payload.username);
    req.user = {
      id: payload.sub,
      username: payload.username,
      isAdmin: isAdminFromToken ?? Boolean(userFromStore?.isAdmin),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}
