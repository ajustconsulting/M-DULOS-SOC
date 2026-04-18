import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type BackupCadence = 'daily' | 'weekly' | 'monthly';

export type AdminSettings = {
  backupRetentionDays: number;
  backupAutomationEnabled: boolean;
  backupAutomationCadence: BackupCadence;
  backupAutomationTime: string; // HH:mm
  backupAutomationDayOfWeek: number; // 0-6 (domingo=0)
  backupAutomationDayOfMonth: number; // 1-31
  backupAutomationLastRunAt?: string;
};

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
const STORE_FILE = join(DATA_DIR, 'admin-settings.json');

const DEFAULT_SETTINGS: AdminSettings = {
  backupRetentionDays: 30,
  backupAutomationEnabled: false,
  backupAutomationCadence: 'daily',
  backupAutomationTime: '03:00',
  backupAutomationDayOfWeek: 0,
  backupAutomationDayOfMonth: 1,
};

function ensureDir(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function normalizeSettings(raw: Partial<AdminSettings> | null | undefined): AdminSettings {
  const days = Number(raw?.backupRetentionDays ?? DEFAULT_SETTINGS.backupRetentionDays);
  const cadence = raw?.backupAutomationCadence;
  const time = typeof raw?.backupAutomationTime === 'string' ? raw.backupAutomationTime.trim() : '';
  const dow = Number(raw?.backupAutomationDayOfWeek ?? DEFAULT_SETTINGS.backupAutomationDayOfWeek);
  const dom = Number(raw?.backupAutomationDayOfMonth ?? DEFAULT_SETTINGS.backupAutomationDayOfMonth);
  const retention = Number.isFinite(days) ? Math.max(1, Math.min(3650, Math.floor(days))) : DEFAULT_SETTINGS.backupRetentionDays;
  const dayOfWeek = Number.isFinite(dow) ? Math.max(0, Math.min(6, Math.floor(dow))) : DEFAULT_SETTINGS.backupAutomationDayOfWeek;
  const dayOfMonth = Number.isFinite(dom) ? Math.max(1, Math.min(31, Math.floor(dom))) : DEFAULT_SETTINGS.backupAutomationDayOfMonth;
  const validTime = /^\d{2}:\d{2}$/.test(time) ? time : DEFAULT_SETTINGS.backupAutomationTime;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    backupRetentionDays: retention,
    backupAutomationEnabled: Boolean(raw?.backupAutomationEnabled),
    backupAutomationCadence:
      cadence === 'daily' || cadence === 'weekly' || cadence === 'monthly'
        ? cadence
        : DEFAULT_SETTINGS.backupAutomationCadence,
    backupAutomationTime: validTime,
    backupAutomationDayOfWeek: dayOfWeek,
    backupAutomationDayOfMonth: dayOfMonth,
  };
}

export function getAdminSettings(): AdminSettings {
  ensureDir();
  if (!existsSync(STORE_FILE)) return { ...DEFAULT_SETTINGS };
  try {
    const raw = JSON.parse(readFileSync(STORE_FILE, 'utf8')) as Partial<AdminSettings>;
    return normalizeSettings(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveAdminSettings(patch: Partial<AdminSettings>): AdminSettings {
  const next = normalizeSettings({ ...getAdminSettings(), ...patch });
  ensureDir();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  renameSync(tmp, STORE_FILE);
  return next;
}

