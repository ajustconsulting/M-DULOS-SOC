import { Router } from 'express';
import { verifyPassword } from '../auth/password.js';
import { signToken } from '../auth/jwt.js';
import type { AuthedRequest } from '../middleware/auth.js';
import { authMiddleware } from '../middleware/auth.js';
import { auditAuthAttempt } from '../middleware/audit.js';
import { markUserLogin } from '../storage/appUsersStore.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const username = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!username || !password) {
    auditAuthAttempt({ username: username || 'vazio', success: false, detail: 'credenciais ausentes', ip: req.ip });
    res.status(400).json({ error: 'Usuário e senha obrigatórios' });
    return;
  }
  const user = verifyPassword(username, password);
  if (!user) {
    auditAuthAttempt({ username, success: false, detail: 'credenciais inválidas', ip: req.ip });
    res.status(401).json({ error: 'Credenciais inválidas' });
    return;
  }
  markUserLogin(user.id);
  auditAuthAttempt({ username: user.username, success: true, detail: 'login ok', ip: req.ip });
  const token = signToken({ sub: user.id, username: user.username, isAdmin: user.isAdmin });
  res.json({
    token,
    user: { id: user.id, username: user.username, isAdmin: user.isAdmin },
  });
});

authRouter.get('/me', authMiddleware, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});
