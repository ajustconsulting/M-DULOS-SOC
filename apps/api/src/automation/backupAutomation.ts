import { randomUUID } from 'node:crypto';
import { collectBindConfigSnapshot } from '../bind9/configBackupSnapshot.js';
import { collectUnboundConfigSnapshot } from '../unbound/configBackupSnapshot.js';
import { loadServers, putServer } from '../storage/serversStore.js';
import { saveConfigBackup, type ConfigBackupRecord } from '../storage/configBackupsStore.js';
import { appendAuditEvent } from '../storage/auditLogStore.js';

let loopStarted = false;
let running = false;
const DAILY_HOUR = 3;
const DAILY_MINUTE = 0;

function startOfDayMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function shouldRunServerNow(server: { backupAutoDailyEnabled?: boolean; backupAutoLastRunAt?: string }, now: Date): boolean {
  if (!server.backupAutoDailyEnabled) return false;
  if (now.getHours() < DAILY_HOUR || (now.getHours() === DAILY_HOUR && now.getMinutes() < DAILY_MINUTE)) {
    return false;
  }
  const last = server.backupAutoLastRunAt ? new Date(server.backupAutoLastRunAt) : null;
  if (!last || Number.isNaN(last.getTime())) return true;
  return startOfDayMs(last) < startOfDayMs(now);
}

async function runBackupCycle(now: Date): Promise<void> {
  const servers = loadServers();
  for (const server of servers) {
    if (!shouldRunServerNow(server, now)) continue;
    try {
      const files =
        server.engine === 'unbound'
          ? await collectUnboundConfigSnapshot(server)
          : await collectBindConfigSnapshot(server);
      const backup: ConfigBackupRecord = {
        id: randomUUID(),
        serverId: server.id,
        createdAt: new Date().toISOString(),
        engine: server.engine,
        files,
      };
      saveConfigBackup(backup);
      appendAuditEvent({
        username: 'sistema',
        action: 'backup.automation.created',
        success: true,
        detail: `server=${server.name}; engine=${server.engine}; files=${files.length}`,
      });
      server.backupAutoLastRunAt = now.toISOString();
      putServer(server);
    } catch (e) {
      appendAuditEvent({
        username: 'sistema',
        action: 'backup.automation.failed',
        success: false,
        detail: `server=${server.name}; error=${e instanceof Error ? e.message : 'erro'}`,
      });
    }
  }
}

async function tick(): Promise<void> {
  if (running) return;
  const now = new Date();
  running = true;
  try {
    await runBackupCycle(now);
  } finally {
    running = false;
  }
}

export function startBackupAutomationLoop(): void {
  if (loopStarted) return;
  loopStarted = true;
  setInterval(() => {
    void tick();
  }, 60_000);
  setTimeout(() => {
    void tick();
  }, 5_000);
}

