import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from './auth.js';
import { appendAuditEvent } from '../storage/auditLogStore.js';

function classifyAction(req: AuthedRequest): string {
  const p = req.path;
  const m = req.method.toUpperCase();
  if (m === 'GET' && /\/config-backups\/[^/]+\/download$/.test(p)) return 'backup.download';
  if (m === 'POST' && /\/unbound\/block-batch$/.test(p)) return 'unbound.block.add_batch';
  if (m === 'POST' && /\/unbound\/block$/.test(p)) return 'unbound.block.add';
  if (m === 'DELETE' && /\/unbound\/block$/.test(p)) return 'unbound.block.remove';
  if (m === 'POST' && /\/config-backups$/.test(p)) return 'backup.create';
  if (m === 'POST' && /\/config-backups\/[^/]+\/restore$/.test(p)) return 'backup.restore';
  if (m === 'DELETE' && /\/config-backups\/[^/]+$/.test(p)) return 'backup.delete';
  if (m === 'POST' && /\/provision\/unbound\/start$/.test(p)) return 'provision.unbound.start';
  return `api.${m.toLowerCase()}.${p.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '')}`;
}

function shouldLog(req: AuthedRequest): boolean {
  if (req.path.includes('/provision/unbound/')) return false; // evita ruído do polling
  if (req.method.toUpperCase() === 'GET' && !/\/download$/.test(req.path)) return false;
  return true;
}

export function auditApiMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!shouldLog(req)) {
    next();
    return;
  }
  const started = Date.now();
  res.on('finish', () => {
    appendAuditEvent({
      username: req.user?.username ?? 'anônimo',
      action: classifyAction(req),
      success: res.statusCode < 400,
      method: req.method,
      path: req.originalUrl || req.path,
      detail: `status=${res.statusCode}; duration_ms=${Date.now() - started}`,
      ip: req.ip,
    });
  });
  next();
}

export function auditAuthAttempt(input: {
  username: string;
  success: boolean;
  detail?: string;
  ip?: string;
}): void {
  appendAuditEvent({
    username: input.username || 'desconhecido',
    action: input.success ? 'auth.login.success' : 'auth.login.failed',
    success: input.success,
    detail: input.detail,
    ip: input.ip,
  });
}

