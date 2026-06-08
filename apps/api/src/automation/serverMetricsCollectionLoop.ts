import { collectRemoteMetricSample } from '../ssh/collectRemoteMetricSample.js';
import { appendServerMetricSample } from '../storage/serverMetricsHistoryStore.js';
import { loadServers } from '../storage/serversStore.js';
import { rebuildDashboardCache } from '../routes/dashboard.js';

const INTERVAL_MS = 60_000;       // collect every 1 minute
const INITIAL_DELAY_MS = 8_000;   // first run 8s after start

let loopStarted = false;
let running = false;

const MAX_CONCURRENT = 10; // max parallel SSH connections during collection

async function collectForAllServers(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const servers = loadServers();

    // Collect in parallel batches to avoid hammering all servers at once
    for (let i = 0; i < servers.length; i += MAX_CONCURRENT) {
      const batch = servers.slice(i, i + MAX_CONCURRENT);
      await Promise.all(
        batch.map(async (server) => {
          try {
            const sample = await collectRemoteMetricSample(server);
            appendServerMetricSample(server.id, sample);
          } catch (e) {
            console.warn(
              `[metrics-job] ${server.name} (${server.host}):`,
              e instanceof Error ? e.message : e,
            );
          }
        }),
      );
    }

    // Rebuild dashboard cache after every collection cycle
    try {
      rebuildDashboardCache();
    } catch (e) {
      console.warn('[metrics-job] rebuildDashboardCache:', e instanceof Error ? e.message : e);
    }
  } finally {
    running = false;
  }
}

/**
 * Samples metrics (host + Unbound) from all servers every 1 minute.
 * After each cycle the dashboard cache is updated so /api/dashboard/summary
 * can respond instantly without any SSH calls at request time.
 */
export function startServerMetricsCollectionLoop(): void {
  if (loopStarted) return;
  loopStarted = true;

  // Build cache from existing stored samples immediately on startup
  try {
    rebuildDashboardCache();
  } catch (e) {
    console.warn('[metrics-job] initial rebuildDashboardCache:', e instanceof Error ? e.message : e);
  }

  setInterval(() => {
    void collectForAllServers();
  }, INTERVAL_MS);

  setTimeout(() => {
    void collectForAllServers();
  }, INITIAL_DELAY_MS);
}
