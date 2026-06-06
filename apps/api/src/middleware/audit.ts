import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from './auth.js';
import { appendAuditEvent } from '../storage/auditLogStore.js';
import { getServerById } from '../storage/serversStore.js';

// ─── Human-readable action classifier ───────────────────────────────────────

function getServerName(id: string): string {
  try {
    const s = getServerById(id);
    return s?.name ?? id;
  } catch {
    return id;
  }
}

function getBodyStr(req: AuthedRequest, key: string): string {
  const v = (req.body as Record<string, unknown>)?.[key];
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * Returns a human-readable Portuguese description of the action.
 */
function classifyAction(req: AuthedRequest): { action: string; description: string } {
  const p = req.path;
  const m = req.method.toUpperCase();
  const seg = p.replace(/^\//, '').split('/');
  // seg[0] is the first path segment after /api/servers/
  const id = seg[0];
  const rest = seg.slice(1).join('/');

  // ── Auth ────────────────────────────────────────────────────────────────
  if (p.startsWith('/auth')) {
    return { action: 'auth.unknown', description: 'Acesso ao sistema' };
  }

  // ── Admin users ─────────────────────────────────────────────────────────
  if (p === '/' && m === 'POST' && p.includes('admin/users')) {
    const name = getBodyStr(req, 'username');
    return { action: 'admin.user.create', description: `Criou usuário "${name}"` };
  }
  if (m === 'PATCH' && /^\/[^/]+$/.test(p) && p.includes('admin/users')) {
    const body = req.body as Record<string, unknown>;
    const role = body.isAdmin !== undefined ? (body.isAdmin ? 'Administrativo' : 'Padrão') : 'desconhecido';
    return { action: 'admin.user.update', description: `Atualizou perfil do usuário para "${role}"` };
  }

  // ── Admin settings ──────────────────────────────────────────────────────
  if (m === 'PATCH' && p.includes('admin/settings')) {
    return { action: 'admin.settings.update', description: 'Atualizou configurações globais do sistema' };
  }

  // ── Server CRUD ─────────────────────────────────────────────────────────
  if (p === '/' && m === 'POST') {
    const name = getBodyStr(req, 'name') || getBodyStr(req, 'host');
    return { action: 'server.create', description: `Adicionou servidor "${name}"` };
  }
  if (/^\/[^/]+$/.test(p) && m === 'PATCH') {
    const name = getServerName(id);
    return { action: 'server.update', description: `Editou cadastro do servidor "${name}"` };
  }
  if (/^\/[^/]+$/.test(p) && m === 'DELETE') {
    const name = getServerName(id);
    return { action: 'server.delete', description: `Removeu servidor "${name}"` };
  }

  // ── SSH test ─────────────────────────────────────────────────────────────
  if (rest === 'ssh/test') {
    const name = getServerName(id);
    return { action: 'server.ssh.test', description: `Testou conexão SSH com "${name}"` };
  }

  // ── DNS health check ─────────────────────────────────────────────────────
  if (rest === 'dns-health-check') {
    const name = getServerName(id);
    return { action: 'server.dns.check', description: `Verificou resolução DNS em "${name}"` };
  }
  if (p === '/dns-health-check-all' && m === 'POST') {
    return { action: 'server.dns.check_all', description: 'Verificou resolução DNS em todos os servidores' };
  }

  // ── File edit ────────────────────────────────────────────────────────────
  if (rest === 'file' && m === 'PUT') {
    const name = getServerName(id);
    const filePath = getBodyStr(req, 'path');
    return { action: 'server.file.edit', description: `Editou arquivo "${filePath || 'desconhecido'}" em "${name}"` };
  }

  // ── Unbound block/allow ──────────────────────────────────────────────────
  if (rest === 'unbound/block' && m === 'POST') {
    const name = getServerName(id);
    const domain = getBodyStr(req, 'domain');
    return { action: 'unbound.block.add', description: `Bloqueou domínio "${domain}" em "${name}"` };
  }
  if (rest === 'unbound/block' && m === 'DELETE') {
    const name = getServerName(id);
    const domain = getBodyStr(req, 'domain');
    return { action: 'unbound.block.remove', description: `Desbloqueou domínio "${domain}" em "${name}"` };
  }
  if (rest === 'unbound/block-batch' && m === 'POST') {
    const name = getServerName(id);
    return { action: 'unbound.block.batch', description: `Importou lista de bloqueios em "${name}"` };
  }

  // ── Unbound actions (restart, reload, etc.) ───────────────────────────────
  if (rest === 'unbound/actions' && m === 'POST') {
    const name = getServerName(id);
    const actionName = getBodyStr(req, 'action');
    const labels: Record<string, string> = {
      restart: 'Reiniciou o Unbound',
      reload: 'Recarregou o Unbound',
      start: 'Iniciou o Unbound',
      stop: 'Parou o Unbound',
    };
    const label = labels[actionName] ?? `Executou ação "${actionName}" no Unbound`;
    return { action: 'unbound.action', description: `${label} em "${name}"` };
  }

  // ── Backup ────────────────────────────────────────────────────────────────
  if (rest === 'config-backups' && m === 'POST') {
    const name = getServerName(id);
    return { action: 'backup.create', description: `Criou backup de configuração de "${name}"` };
  }
  if (rest.startsWith('config-backups/') && rest.endsWith('/restore') && m === 'POST') {
    const name = getServerName(id);
    return { action: 'backup.restore', description: `Restaurou backup de configuração em "${name}"` };
  }
  if (rest.startsWith('config-backups/') && m === 'DELETE') {
    const name = getServerName(id);
    return { action: 'backup.delete', description: `Excluiu backup de configuração de "${name}"` };
  }
  if (rest.startsWith('config-backups/') && rest.endsWith('/download') && m === 'GET') {
    const name = getServerName(id);
    return { action: 'backup.download', description: `Fez download de backup de "${name}"` };
  }

  // ── Backup policy ────────────────────────────────────────────────────────
  if (rest === 'backup-policy' && m === 'PATCH') {
    const name = getServerName(id);
    return { action: 'server.backup_policy.update', description: `Atualizou política de backup de "${name}"` };
  }

  // ── Provision ────────────────────────────────────────────────────────────
  if (p === '/provision/unbound/start' && m === 'POST') {
    const name = getBodyStr(req, 'name') || getBodyStr(req, 'host');
    return { action: 'provision.unbound.start', description: `Iniciou provisionamento automático de Unbound em "${name}"` };
  }

  // ── Compare ──────────────────────────────────────────────────────────────
  if (p === '/compare' && m === 'POST') {
    return { action: 'server.compare', description: 'Comparou configurações entre servidores' };
  }

  // ── Fallback ──────────────────────────────────────────────────────────────
  const methodPt: Record<string, string> = {
    POST: 'Criou/executou', PATCH: 'Atualizou', PUT: 'Editou', DELETE: 'Removeu', GET: 'Consultou',
  };
  return {
    action: `api.${m.toLowerCase()}`,
    description: `${methodPt[m] ?? m} em ${p}`,
  };
}

function shouldLog(req: AuthedRequest): boolean {
  // Skip GET requests except backups download
  if (req.method.toUpperCase() === 'GET' && !/\/download$/.test(req.path)) return false;
  // Skip provision polling
  if (req.path.includes('/provision/unbound/') && req.method.toUpperCase() === 'GET') return false;
  // Skip dns-health-check-all (background automation)
  if (req.path === '/dns-health-check-all' && req.method.toUpperCase() === 'POST') return false;
  return true;
}

export function auditApiMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!shouldLog(req)) {
    next();
    return;
  }
  const started = Date.now();
  res.on('finish', () => {
    const { action, description } = classifyAction(req);
    appendAuditEvent({
      username: req.user?.username ?? 'anônimo',
      action,
      description,
      success: res.statusCode < 400,
      detail: `status=${res.statusCode}; ${Date.now() - started}ms`,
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
    description: input.success
      ? `Usuário "${input.username}" fez login com sucesso`
      : `Tentativa de login falhou para "${input.username}"`,
    success: input.success,
    detail: input.detail,
    ip: input.ip,
  });
}
