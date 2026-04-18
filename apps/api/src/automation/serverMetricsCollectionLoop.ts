import { collectRemoteMetricSample } from '../ssh/collectRemoteMetricSample.js';
import { appendServerMetricSample } from '../storage/serverMetricsHistoryStore.js';
import { loadServers } from '../storage/serversStore.js';

const INTERVAL_MS = 60_000;
const INITIAL_DELAY_MS = 12_000;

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
  } finally {
    running = false;
  }
}

/** Amostra métricas (host + Unbound) de todos os servidores a cada 1 minuto. */
export function startServerMetricsCollectionLoop(): void {
  if (loopStarted) return;
  loopStarted = true;
  setInterval(() => {
    void collectForAllServers();
  }, INTERVAL_MS);
  setTimeout(() => {
    void collectForAllServers();
  }, INITIAL_DELAY_MS);
}
