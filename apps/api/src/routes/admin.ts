import { Router } from 'express';
import type { AuthedRequest } from '../middleware/auth.js';
import { addUser, listAppUsersPublic, updateUser } from '../storage/appUsersStore.js';
import { getAdminSettings, saveAdminSettings, type BackupCadence } from '../storage/adminSettingsStore.js';
import { queryAuditEvents } from '../storage/auditLogStore.js';

export const adminRouter = Router();

function requireAdmin(req: AuthedRequest): string | null {
  if (!req.user) return 'Não autenticado';
  if (!req.user.isAdmin) return 'Apenas usuários administrativos podem acessar esta área';
  return null;
}

adminRouter.get('/users', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  res.json({ items: listAppUsersPublic() });
});

adminRouter.post('/users', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  try {
    const username = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');
    const isAdmin = Boolean(req.body?.isAdmin);
    const created = addUser(username, password, isAdmin);
    res.status(201).json({ user: created });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao criar usuário' });
  }
});

adminRouter.patch('/users/:id', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  try {
    const patch: { isAdmin?: boolean; password?: string } = {};
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'isAdmin')) {
      patch.isAdmin = Boolean((req.body as { isAdmin?: unknown }).isAdmin);
    }
    if (typeof (req.body as { password?: unknown })?.password === 'string') {
      patch.password = (req.body as { password: string }).password;
    }
    const user = updateUser(String(req.params.id), patch);
    res.json({ user });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao atualizar usuário' });
  }
});

adminRouter.get('/settings', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  res.json({ settings: getAdminSettings() });
});

adminRouter.patch('/settings', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  try {
    const b = req.body as {
      backupRetentionDays?: unknown;
      backupAutomationEnabled?: unknown;
      backupAutomationCadence?: unknown;
      backupAutomationTime?: unknown;
      backupAutomationDayOfWeek?: unknown;
      backupAutomationDayOfMonth?: unknown;
    };
    const cadence = b.backupAutomationCadence;
    const patch = {
      backupRetentionDays:
        b.backupRetentionDays !== undefined ? Number(b.backupRetentionDays) : undefined,
      backupAutomationEnabled:
        b.backupAutomationEnabled !== undefined ? Boolean(b.backupAutomationEnabled) : undefined,
      backupAutomationCadence:
        cadence === 'daily' || cadence === 'weekly' || cadence === 'monthly'
          ? (cadence as BackupCadence)
          : undefined,
      backupAutomationTime:
        typeof b.backupAutomationTime === 'string' ? b.backupAutomationTime : undefined,
      backupAutomationDayOfWeek:
        b.backupAutomationDayOfWeek !== undefined ? Number(b.backupAutomationDayOfWeek) : undefined,
      backupAutomationDayOfMonth:
        b.backupAutomationDayOfMonth !== undefined ? Number(b.backupAutomationDayOfMonth) : undefined,
    };
    const settings = saveAdminSettings(patch);
    res.json({ settings });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao atualizar configurações' });
  }
});

adminRouter.get('/audit', (req: AuthedRequest, res) => {
  const err = requireAdmin(req);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  const limit = Number(req.query.limit ?? 200);
  const offset = Number(req.query.offset ?? 0);
  const username = typeof req.query.username === 'string' ? req.query.username : '';
  const action = typeof req.query.action === 'string' ? req.query.action : '';
  const from = typeof req.query.from === 'string' ? req.query.from : '';
  const to = typeof req.query.to === 'string' ? req.query.to : '';
  const result = queryAuditEvents({ limit, offset, username, action, from, to });
  res.json(result);
});

