import { collectRemoteMetricSample } from '../ssh/collectRemoteMetricSample.js';
import { appendServerMetricSample } from '../storage/serverMetricsHistoryStore.js';
import { loadServers } from '../storage/serversStore.js';
import { rebuildDashboardCache } from '../routes/dashboard.js';

const INTERVAL_MS = 60_000;       // collect every 1 minute
const INITIAL_DELAY_MS = 8_000;   // first run 8s after start

let loopStarted = false;
let running = false;

async function collectForAllServers(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const servers = loadServers();
    for (const server of servers) {
      try {
        const sample = await collectRemoteMetricSample(server);
        appendServerMetricSample(server.id, sample);
      } catch (e) {
        console.warn(
          `[metrics-job] ${server.name} (${server.id}):`,
          e instanceof Error ? e.message : e,
        );
      }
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
