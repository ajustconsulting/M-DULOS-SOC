import type { ServerRecord } from '../types/server.js';
import { withExec } from './exec.js';

export type HostEgressInfo = {
  publicIp: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  isp: string | null;
  asn: string | null;
  asName: string | null;
  error: string | null;
};

const EMPTY: HostEgressInfo = {
  publicIp: null,
  country: null,
  region: null,
  city: null,
  lat: null,
  lon: null,
  isp: null,
  asn: null,
  asName: null,
  error: null,
};

const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

function isLikelyIpv4(s: string): boolean {
  return IPV4_RE.test(s.trim());
}

/** Só stdout; stderr do curl descartado para não misturar com JSON. */
function curlJsonCmd(url: string): string {
  const u = url.replace(/'/g, `'\\''`);
  return `curl -4 -fsS --max-time 14 -A 'DNS-Manager/1.0' '${u}' 2>/dev/null | head -c 8192`;
}

function parseIpApiJson(text: string): HostEgressInfo {
  const t = text.trim();
  if (!t) {
    return { ...EMPTY, error: 'Resposta vazia do serviço de geolocalização (ip-api)' };
  }
  try {
    const j = JSON.parse(t) as Record<string, unknown>;
    if (j.status === 'fail') {
      const msg = typeof j.message === 'string' ? j.message : 'Falha ip-api';
      return { ...EMPTY, error: msg };
    }
    const lat = typeof j.lat === 'number' ? j.lat : null;
    const lon = typeof j.lon === 'number' ? j.lon : null;
    const asnRaw = j.as;
    const asn =
      typeof asnRaw === 'number'
        ? `AS${asnRaw}`
        : typeof asnRaw === 'string'
          ? asnRaw
          : null;
    return {
      publicIp: typeof j.query === 'string' ? j.query : null,
      country: typeof j.country === 'string' ? j.country : null,
      region: typeof j.regionName === 'string' ? j.regionName : null,
      city: typeof j.city === 'string' ? j.city : null,
      lat,
      lon,
      isp: typeof j.isp === 'string' ? j.isp : null,
      asn,
      asName: typeof j.asname === 'string' ? j.asname : null,
      error: null,
    };
  } catch {
    const sample = t.replace(/\s+/g, ' ').slice(0, 120);
    return {
      ...EMPTY,
      error: `Resposta ip-api não é JSON. Início: ${sample}${t.length > 120 ? '…' : ''}`,
    };
  }
}

function parseIpWhoJson(text: string): HostEgressInfo | null {
  const t = text.trim();
  if (!t) return null;
  try {
    const j = JSON.parse(t) as Record<string, unknown>;
    if (j.success !== true) return null;
    const conn = j.connection as Record<string, unknown> | undefined;
    const asnNum = conn && typeof conn.asn === 'number' ? conn.asn : null;
    const lat = typeof j.latitude === 'number' ? j.latitude : null;
    const lon = typeof j.longitude === 'number' ? j.longitude : null;
    return {
      publicIp: typeof j.ip === 'string' ? j.ip : null,
      country: typeof j.country === 'string' ? j.country : null,
      region: typeof j.region === 'string' ? j.region : null,
      city: typeof j.city === 'string' ? j.city : null,
      lat,
      lon,
      isp: conn && typeof conn.isp === 'string' ? conn.isp : null,
      asn: asnNum != null ? `AS${asnNum}` : null,
      asName: conn && typeof conn.org === 'string' ? conn.org : null,
      error: null,
    };
  } catch {
    return null;
  }
}

async function remoteCurl(record: ServerRecord, url: string): Promise<string> {
  const { stdout } = await withExec(record, curlJsonCmd(url), 18_000);
  return stdout.trim();
}

async function tryDigPublicIp(record: ServerRecord, name: string, at: string): Promise<string | null> {
  const cmd = `dig +short ${name} @${at} 2>/dev/null | tail -1 | tr -d '\\r'`;
  try {
    const { stdout } = await withExec(record, cmd, 14_000);
    const ip = stdout.trim();
    return isLikelyIpv4(ip) ? ip : null;
  } catch {
    return null;
  }
}

async function tryCurlPlainIp(record: ServerRecord, url: string): Promise<string | null> {
  const u = url.replace(/'/g, `'\\''`);
  const cmd = `curl -4 -fsS --max-time 12 '${u}' 2>/dev/null | head -c 48 | tr -d '\\r\\n '`;
  try {
    const { stdout } = await withExec(record, cmd, 14_000);
    const ip = stdout.trim();
    return isLikelyIpv4(ip) ? ip : null;
  } catch {
    return null;
  }
}

/** IP de saída sem HTTP “quem sou eu”: útil quando firewall bloqueia ip-api/ipwho mas DNS recursivo funciona. */
async function discoverPublicIpv4(record: ServerRecord): Promise<string | null> {
  const opendns = await tryDigPublicIp(record, 'myip.opendns.com', 'resolver1.opendns.com');
  if (opendns) return opendns;
  const akamai = await tryDigPublicIp(record, 'whoami.akamai.net', 'ns1-1.akamaitech.net');
  if (akamai) return akamai;
  const ipify = await tryCurlPlainIp(record, 'https://api.ipify.org');
  if (ipify) return ipify;
  const icanhaz = await tryCurlPlainIp(record, 'http://icanhazip.com');
  if (icanhaz) return icanhaz;
  return null;
}

function ipApiLookupUrl(ip: string): string {
  const fields = 'status,message,query,country,regionName,city,lat,lon,isp,as,asname';
  return `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=${fields}`;
}

function ipWhoLookupUrl(ip: string): string {
  return `https://ipwho.is/${encodeURIComponent(ip)}`;
}

function partialFromIpOnly(ip: string): HostEgressInfo {
  return {
    publicIp: ip,
    country: null,
    region: null,
    city: null,
    lat: null,
    lon: null,
    isp: null,
    asn: null,
    asName: null,
    error: null,
  };
}

/**
 * IP público de saída, ASN e geolocalização **no servidor remoto**.
 * Ordem: ip-api → ipwho → descobrir IPv4 (dig/curl) → geo por IP em ip-api e ipwho.
 */
export async function fetchHostEgressFromServer(record: ServerRecord): Promise<HostEgressInfo> {
  const ipApiAuto =
    'http://ip-api.com/json/?fields=status,message,query,country,regionName,city,lat,lon,isp,as,asname';
  const ipWhoRoot = 'https://ipwho.is/';

  try {
    const primary = await remoteCurl(record, ipApiAuto);
    if (primary && !/^curl:\s/i.test(primary)) {
      const first = parseIpApiJson(primary);
      if (first.error == null && first.publicIp) return first;
    }

    const whoRoot = await remoteCurl(record, ipWhoRoot);
    const parsedRoot = parseIpWhoJson(whoRoot);
    if (parsedRoot?.publicIp) return parsedRoot;

    const ip = await discoverPublicIpv4(record);
    if (!ip) {
      return {
        ...EMPTY,
        error:
          'Não foi possível obter o IP público de saída nem consultar geo (HTTP/DNS bloqueados ou dig/curl indisponíveis no host).',
      };
    }

    const byIpApi = await remoteCurl(record, ipApiLookupUrl(ip));
    if (byIpApi && !/^curl:\s/i.test(byIpApi)) {
      const g = parseIpApiJson(byIpApi);
      if (g.error == null && (g.publicIp || g.country)) {
        return { ...g, publicIp: g.publicIp ?? ip };
      }
    }

    const byWho = await remoteCurl(record, ipWhoLookupUrl(ip));
    const g2 = parseIpWhoJson(byWho);
    if (g2?.publicIp || g2?.country) {
      return { ...g2, publicIp: g2.publicIp ?? ip };
    }

    return partialFromIpOnly(ip);
  } catch (e) {
    return { ...EMPTY, error: e instanceof Error ? e.message : 'Falha SSH ou timeout' };
  }
}
