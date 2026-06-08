import express from 'express';
import cors from 'cors';
import { authRouter } from './routes/auth.js';
import { serversRouter } from './routes/servers.js';
import { dashboardRouter } from './routes/dashboard.js';
import { authMiddleware } from './middleware/auth.js';
import { adminRouter } from './routes/admin.js';
import { datacenterRouter } from './routes/datacenter.js';
import { auditApiMiddleware } from './middleware/audit.js';
import { startBackupAutomationLoop } from './automation/backupAutomation.js';
import { startServerMetricsCollectionLoop } from './automation/serverMetricsCollectionLoop.js';

// ── Prevent SSH/stream errors from crashing the process ──────────────────────
process.on('uncaughtException', (err) => {
  console.error('[process] uncaughtException — mantendo processo ativo:', err?.message ?? err);
});
process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error('[process] unhandledRejection — mantendo processo ativo:', msg);
});

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const corsOrigin = process.env.CORS_ORIGIN;

app.use(
  cors({
    origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : true,
    credentials: true,
  }),
);
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'dns-manager-api' });
});

app.use('/api/auth', authRouter);
app.use('/api/servers', authMiddleware, auditApiMiddleware, serversRouter);
app.use('/api/dashboard', authMiddleware, auditApiMiddleware, dashboardRouter);
app.use('/api/admin', authMiddleware, auditApiMiddleware, adminRouter);
app.use('/api/datacenter', authMiddleware, auditApiMiddleware, datacenterRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Não encontrado' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[api] http://0.0.0.0:${PORT}`);
});

startBackupAutomationLoop();
startServerMetricsCollectionLoop();
