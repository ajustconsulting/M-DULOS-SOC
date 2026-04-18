import type { ServerRecord } from '../types/server.js';
import { withExec, withExecElevated } from '../ssh/exec.js';

export type EnsureProbeToolsOpts = {
  /** Exige traceroute ou tracepath no PATH/caminhos usuais. */
  needTrace: boolean;
};

export type EnsureProbeToolsResult = {
  ok: boolean;
  dig: boolean;
  curl: boolean;
  trace: boolean;
  attemptedInstall: boolean;
  detail: string | null;
};

type ProbeCheck = { dig: boolean; curl: boolean; trace: boolean };

/** Saída: uma linha `DNSM_PROBE_TOOLS:D:C:T` com 0/1. */
const REMOTE_PROBE_CHECK_SH = `
D=0; C=0; T=0
command -v dig >/dev/null 2>&1 && D=1
command -v curl >/dev/null 2>&1 && C=1
if command -v traceroute >/dev/null 2>&1 || [ -x /usr/sbin/traceroute ] || [ -x /usr/bin/traceroute ] || [ -x /bin/traceroute ] || command -v tracepath >/dev/null 2>&1 || [ -x /usr/bin/tracepath ]; then T=1; fi
echo "DNSM_PROBE_TOOLS:\${D}:\${C}:\${T}"
`.trim();

function parseProbeCheckLine(raw: string): ProbeCheck | null {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].trim().match(/^DNSM_PROBE_TOOLS:([01]):([01]):([01])$/);
    if (m) {
      return { dig: m[1] === '1', curl: m[2] === '1', trace: m[3] === '1' };
    }
  }
  return null;
}

async function remoteProbeCheck(record: ServerRecord): Promise<ProbeCheck | null> {
  const r = await withExec(record, `sh -lc ${JSON.stringify(REMOTE_PROBE_CHECK_SH)}`, 20_000);
  return parseProbeCheckLine(`${r.stdout}\n${r.stderr}`);
}

function needsInstall(parsed: ProbeCheck, needTrace: boolean): boolean {
  if (!parsed.dig || !parsed.curl) return true;
  if (needTrace && !parsed.trace) return true;
  return false;
}

/** Instala pacotes comuns para probes (dig, curl, rota). needTrace=1 no ambiente remoto. */
const REMOTE_PROBE_INSTALL_SH = `
NEED_TRACE=__DNSM_NEED_TRACE__
D=0; C=0; T=0
command -v dig >/dev/null 2>&1 && D=1
command -v curl >/dev/null 2>&1 && C=1
if command -v traceroute >/dev/null 2>&1 || [ -x /usr/sbin/traceroute ] || [ -x /usr/bin/traceroute ] || [ -x /bin/traceroute ] || command -v tracepath >/dev/null 2>&1 || [ -x /usr/bin/tracepath ]; then T=1; fi
if [ "$D" = "1" ] && [ "$C" = "1" ] && { [ "$NEED_TRACE" != "1" ] || [ "$T" = "1" ]; }; then
  echo DNSM_PROBE_TOOLS_INSTALL_SKIP
  exit 0
fi
echo DNSM_PROBE_TOOLS_INSTALL_START
if [ -f /etc/alpine-release ]; then
  apk update || true
  apk add --no-cache bind-tools curl >/dev/null 2>&1 || apk add --no-cache bind-tools curl
  if [ "$NEED_TRACE" = "1" ]; then
    apk add --no-cache traceroute iputils >/dev/null 2>&1 || apk add --no-cache traceroute iputils || true
  fi
elif [ -f /etc/debian_version ] || grep -qiE 'debian|ubuntu' /etc/os-release 2>/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y curl
  apt-get install -y bind9-dnsutils 2>/dev/null || apt-get install -y dnsutils
  if [ "$NEED_TRACE" = "1" ]; then
    apt-get install -y traceroute iputils-tracepath 2>/dev/null || apt-get install -y traceroute || true
  fi
elif grep -qiE 'fedora|rhel|centos|rocky|alma|red hat' /etc/os-release 2>/dev/null; then
  (dnf install -y curl bind-utils && { [ "$NEED_TRACE" != "1" ] || dnf install -y traceroute iputils; }) || (yum install -y curl bind-utils && { [ "$NEED_TRACE" != "1" ] || yum install -y traceroute iputils; }) || true
elif grep -qiE 'suse|opensuse' /etc/os-release 2>/dev/null; then
  zypper --non-interactive install -y curl bind-utils || true
  if [ "$NEED_TRACE" = "1" ]; then
    zypper --non-interactive install -y traceroute iputils || true
  fi
else
  export DEBIAN_FRONTEND=noninteractive
  (apt-get update -y && apt-get install -y curl bind9-dnsutils traceroute iputils-tracepath) || (apt-get update -y && apt-get install -y curl dnsutils traceroute) || (dnf install -y curl bind-utils traceroute iputils) || (yum install -y curl bind-utils traceroute iputils) || true
fi
D=0; C=0; T=0
command -v dig >/dev/null 2>&1 && D=1
command -v curl >/dev/null 2>&1 && C=1
if command -v traceroute >/dev/null 2>&1 || [ -x /usr/sbin/traceroute ] || [ -x /usr/bin/traceroute ] || [ -x /bin/traceroute ] || command -v tracepath >/dev/null 2>&1 || [ -x /usr/bin/tracepath ]; then T=1; fi
echo "DNSM_PROBE_TOOLS:\${D}:\${C}:\${T}"
`.trim();

function buildInstallScript(needTrace: boolean): string {
  const nt = needTrace ? '1' : '0';
  return REMOTE_PROBE_INSTALL_SH.replace('NEED_TRACE=__DNSM_NEED_TRACE__', `NEED_TRACE=${nt}`);
}

/**
 * Garante dig + curl e, se pedido, traceroute/tracepath. Tenta instalar com sudo/su quando faltar.
 * Falhas de instalação não lançam — o caller continua e os probes mostram o erro habitual.
 */
export async function ensureRemoteProbeTools(
  record: ServerRecord,
  opts: EnsureProbeToolsOpts,
): Promise<EnsureProbeToolsResult> {
  const needTrace = opts.needTrace === true;
  let attemptedInstall = false;
  let detail: string | null = null;

  try {
    const first = await remoteProbeCheck(record);
    if (first && !needsInstall(first, needTrace)) {
      return {
        ok: true,
        dig: first.dig,
        curl: first.curl,
        trace: first.trace,
        attemptedInstall: false,
        detail: null,
      };
    }
    const beforeInstall: ProbeCheck = first ?? { dig: false, curl: false, trace: false };

    attemptedInstall = true;
    const installBody = buildInstallScript(needTrace);
    const r = await withExecElevated(record, `sh -lc ${JSON.stringify(installBody)}`, 240_000);
    const out = `${r.stdout}\n${r.stderr}`;
    if (r.code !== 0 && !out.includes('DNSM_PROBE_TOOLS:')) {
      detail = `Instalação de ferramentas (exit ${r.code ?? 'n/a'}). Verifique sudo/senha e repositórios.`;
    }

    const after: ProbeCheck | null = parseProbeCheckLine(out) ?? (await remoteProbeCheck(record));
    if (!after) {
      return {
        ok: false,
        dig: beforeInstall.dig,
        curl: beforeInstall.curl,
        trace: beforeInstall.trace,
        attemptedInstall,
        detail: detail ?? 'Não foi possível verificar dig/curl/traceroute após instalação.',
      };
    }

    const ok = after.dig && after.curl && (!needTrace || after.trace);
    return {
      ok,
      dig: after.dig,
      curl: after.curl,
      trace: after.trace,
      attemptedInstall,
      detail: ok ? null : detail ?? 'Ainda faltam pacotes (dig, curl ou traceroute/tracepath).',
    };
  } catch (e) {
    return {
      ok: false,
      dig: false,
      curl: false,
      trace: false,
      attemptedInstall,
      detail: e instanceof Error ? e.message : 'Falha ao preparar ferramentas remotas',
    };
  }
}

export function probeResultsNeedTraceRetry(results: { traceFull?: string | null; traceSummary?: string | null }[]): boolean {
  const needle = 'ERRO: nem traceroute nem tracepath encontrados';
  return results.some((p) => p.traceFull?.includes(needle) || p.traceSummary?.includes(needle));
}
