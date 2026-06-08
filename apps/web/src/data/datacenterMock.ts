import type { Client, Diagram, Equipment, Connection } from '../types/datacenter';

// ── Clients ──────────────────────────────────────────────────────────────────

export const MOCK_CLIENTS: Client[] = [
  { id: 'ajust', name: 'Ajust Consulting (Interno)', type: 'internal', location: 'São Paulo, SP', contact: 'TI Interno' },
  { id: 'alpha', name: 'Alpha Telecom', type: 'client', location: 'Campinas, SP', contact: 'Carlos Mendes' },
  { id: 'beta', name: 'Beta Tecnologia', type: 'client', location: 'Ribeirão Preto, SP', contact: 'Ana Paula' },
];

// ── Diagrams ──────────────────────────────────────────────────────────────────

export const MOCK_DIAGRAMS: Diagram[] = [
  { id: 'diag-ajust-1', name: 'Infraestrutura Principal', clientId: 'ajust', description: 'Topologia completa da infra interna', createdAt: '2024-01-10', updatedAt: '2024-06-01' },
  { id: 'diag-alpha-1', name: 'POP São Paulo', clientId: 'alpha', description: 'POP principal da Alpha Telecom', createdAt: '2024-02-15', updatedAt: '2024-05-20' },
  { id: 'diag-beta-1', name: 'Datacenter Ribeirão', clientId: 'beta', description: 'Infraestrutura do datacenter da Beta', createdAt: '2024-03-01', updatedAt: '2024-05-30' },
];

// ── Equipment ─────────────────────────────────────────────────────────────────

export const MOCK_EQUIPMENT: Equipment[] = [
  // ── Ajust Consulting ──
  {
    id: 'eq-pve1', name: 'Proxmox Node 01', type: 'hypervisor', manufacturer: 'Dell', model: 'PowerEdge R740',
    hostname: 'pve01.ajust.local', ip: '192.168.1.10', status: 'online', location: 'Rack A01', rack: 'A01', rackUnit: '1–2U',
    os: 'Proxmox VE 8.2', serial: 'SN-PVE01-2024', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 200, y: 120 },
    metrics: { cpu: 42, memory: 68, disk: 55, temp: 48, uptime: '127d 4h', ping: 0.3, rxMbps: 820, txMbps: 640 },
    specs: { cpu: 'Intel Xeon Gold 6248R (48 cores)', ram: '256 GB DDR4 ECC', storage: '2× 960 GB SSD + 4× 4TB HDD', ports: '4× 10GbE', firmware: 'iDRAC 9' },
    alerts: [{ id: 'a1', severity: 'info', message: 'Backup concluído com sucesso', at: '2024-06-08T02:00:00' }],
  },
  {
    id: 'eq-pve2', name: 'Proxmox Node 02', type: 'hypervisor', manufacturer: 'Dell', model: 'PowerEdge R740',
    hostname: 'pve02.ajust.local', ip: '192.168.1.11', status: 'online', location: 'Rack A01', rack: 'A01', rackUnit: '3–4U',
    os: 'Proxmox VE 8.2', serial: 'SN-PVE02-2024', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 200, y: 260 },
    metrics: { cpu: 31, memory: 52, disk: 48, temp: 46, uptime: '127d 4h', ping: 0.2, rxMbps: 540, txMbps: 310 },
    specs: { cpu: 'Intel Xeon Gold 6248R (48 cores)', ram: '256 GB DDR4 ECC', storage: '2× 960 GB SSD + 4× 4TB HDD', ports: '4× 10GbE', firmware: 'iDRAC 9' },
    alerts: [],
  },
  {
    id: 'eq-fw-ajust', name: 'Firewall SOC', type: 'firewall', manufacturer: 'Fortinet', model: 'FortiGate 200F',
    hostname: 'fw01.ajust.local', ip: '192.168.1.1', status: 'online', location: 'Rack A01', rack: 'A01', rackUnit: '5U',
    os: 'FortiOS 7.4', serial: 'FG200F-SN001', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 620, y: 60 },
    metrics: { cpu: 18, memory: 35, disk: 22, temp: 44, uptime: '89d 11h', ping: 0.4, rxMbps: 2100, txMbps: 1850 },
    specs: { cpu: 'SoC 16 cores', ram: '16 GB', ports: '16× GbE + 2× 10GbE SFP+', firmware: 'FortiOS 7.4.3' },
    alerts: [{ id: 'a2', severity: 'warning', message: 'Alta taxa de conexões simultâneas (92%)', at: '2024-06-08T01:30:00' }],
  },
  {
    id: 'eq-sw-ajust', name: 'Switch Core', type: 'switch-core', manufacturer: 'Huawei', model: 'S6720-54C-EI',
    hostname: 'sw-core01.ajust.local', ip: '192.168.1.2', status: 'online', location: 'Rack A01', rack: 'A01', rackUnit: '6U',
    os: 'VRP 8.220', serial: 'HWSC6720-001', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 420, y: 190 },
    metrics: { cpu: 8, memory: 22, disk: 10, temp: 42, uptime: '211d 7h', ping: 0.1, rxMbps: 4200, txMbps: 4100 },
    specs: { cpu: 'Dual-core 800 MHz', ram: '4 GB', ports: '48× GbE + 6× 10GbE SFP+', firmware: 'VRP V200R011C10' },
    alerts: [],
  },
  {
    id: 'eq-stor-ajust', name: 'Storage NAS', type: 'storage', manufacturer: 'Synology', model: 'RS4021xs+',
    hostname: 'nas01.ajust.local', ip: '192.168.1.20', status: 'warning', location: 'Rack A01', rack: 'A01', rackUnit: '7U',
    os: 'DSM 7.2', serial: 'SYN-RS4021-001', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 200, y: 400 },
    metrics: { cpu: 23, memory: 61, disk: 87, temp: 51, uptime: '45d 2h', ping: 0.5, rxMbps: 960, txMbps: 820 },
    specs: { cpu: 'Intel Xeon D-1541 8 cores', ram: '32 GB ECC', storage: '12× 8TB HDD RAID6 = 72TB raw', ports: '4× 10GbE' },
    alerts: [{ id: 'a3', severity: 'warning', message: 'Uso de disco em 87% — expandir pool', at: '2024-06-07T18:00:00' }],
  },
  {
    id: 'eq-zabbix', name: 'Zabbix Server', type: 'vm', manufacturer: 'Proxmox', model: 'VM KVM',
    hostname: 'zabbix.ajust.local', ip: '192.168.1.50', status: 'online', location: 'Proxmox Node 01', rack: 'A01', rackUnit: 'VM',
    os: 'Debian 12 + Zabbix 6.4', serial: 'VM-UUID-ZABBIX', clientId: 'ajust', diagramId: 'diag-ajust-1',
    position: { x: 620, y: 320 },
    metrics: { cpu: 14, memory: 48, disk: 41, temp: 0, uptime: '62d 8h', ping: 0.2, rxMbps: 120, txMbps: 95 },
    specs: { cpu: '8 vCPU', ram: '16 GB', storage: '200 GB SSD', ports: '1× VirtIO' },
    alerts: [],
  },

  // ── Alpha Telecom ──
  {
    id: 'eq-bng', name: 'BNG Principal', type: 'bng', manufacturer: 'Huawei', model: 'NE40-X8A',
    hostname: 'bng01.alpha.net', ip: '10.100.0.1', status: 'online', location: 'POP SP — Sala 01', rack: 'POP-01', rackUnit: '1–4U',
    os: 'VRP V800R023C00', serial: 'NE40X8A-2024-001', clientId: 'alpha', diagramId: 'diag-alpha-1',
    position: { x: 480, y: 80 },
    metrics: { cpu: 55, memory: 72, disk: 30, temp: 56, uptime: '198d 3h', ping: 0.8, rxMbps: 38200, txMbps: 34100 },
    specs: { cpu: '8× NP9 Network Processors', ram: '128 GB', ports: '8× 100GbE QSFP28 + 4× 10GbE SFP+', firmware: 'VRP V800R023C00' },
    alerts: [{ id: 'a4', severity: 'warning', message: 'Uso de CPU em 55% — monitorar pico noturno', at: '2024-06-08T00:00:00' }],
  },
  {
    id: 'eq-olt', name: 'OLT ZTE C650', type: 'olt', manufacturer: 'ZTE', model: 'ZXA10 C650',
    hostname: 'olt01.alpha.net', ip: '10.100.1.1', status: 'online', location: 'POP SP — Sala 01', rack: 'POP-01', rackUnit: '5–6U',
    os: 'ZTE ZXAN 3.2.2', serial: 'ZTE-C650-001', clientId: 'alpha', diagramId: 'diag-alpha-1',
    position: { x: 200, y: 200 },
    metrics: { cpu: 28, memory: 44, disk: 20, temp: 49, uptime: '312d 0h', ping: 1.2, rxMbps: 12500, txMbps: 8900 },
    specs: { cpu: '4× ARM Cortex A72', ram: '32 GB', ports: '16× GPON + 8× 10GbE uplink', firmware: 'V3.2.2P05' },
    alerts: [],
  },
  {
    id: 'eq-ccr', name: 'MikroTik CCR2004', type: 'router', manufacturer: 'MikroTik', model: 'CCR2004-16G-2S+',
    hostname: 'rtb01.alpha.net', ip: '10.100.0.2', status: 'online', location: 'POP SP — Sala 01', rack: 'POP-01', rackUnit: '7U',
    os: 'RouterOS 7.14', serial: 'CCR2004-2024', clientId: 'alpha', diagramId: 'diag-alpha-1',
    position: { x: 200, y: 80 },
    metrics: { cpu: 22, memory: 38, disk: 15, temp: 46, uptime: '87d 14h', ping: 0.5, rxMbps: 8400, txMbps: 7200 },
    specs: { cpu: 'AL32400 1.7GHz 4 cores', ram: '4 GB', ports: '16× GbE + 2× SFP+', firmware: 'RouterOS 7.14.3' },
    alerts: [],
  },
  {
    id: 'eq-cloud-alpha', name: 'Internet / Operadora', type: 'cloud', manufacturer: '—', model: '—',
    hostname: 'internet', ip: '0.0.0.0', status: 'online', location: 'Cloud', clientId: 'alpha', diagramId: 'diag-alpha-1',
    position: { x: 700, y: 180 },
    metrics: { cpu: 0, memory: 0, disk: 0, temp: 0, uptime: '—', ping: 12, rxMbps: 0, txMbps: 0 },
    alerts: [],
  },

  // ── Beta Tecnologia ──
  {
    id: 'eq-dell1', name: 'App Server 01', type: 'server', manufacturer: 'Dell', model: 'PowerEdge R650',
    hostname: 'app01.beta.corp', ip: '172.16.1.10', status: 'online', location: 'DC Beta — Rack B01', rack: 'B01', rackUnit: '1–2U',
    os: 'Ubuntu 22.04 LTS', serial: 'DELL-R650-001', clientId: 'beta', diagramId: 'diag-beta-1',
    position: { x: 200, y: 100 },
    metrics: { cpu: 71, memory: 84, disk: 62, temp: 53, uptime: '43d 6h', ping: 0.4, rxMbps: 1200, txMbps: 980 },
    specs: { cpu: 'Intel Xeon Gold 6342 (48 cores)', ram: '128 GB DDR4', storage: '2× 480 GB SSD + 2× 2TB HDD', ports: '2× 25GbE' },
    alerts: [{ id: 'a5', severity: 'critical', message: 'Memória em 84% — risco de OOM', at: '2024-06-08T03:15:00' }],
  },
  {
    id: 'eq-dell2', name: 'App Server 02', type: 'server', manufacturer: 'Dell', model: 'PowerEdge R650',
    hostname: 'app02.beta.corp', ip: '172.16.1.11', status: 'warning', location: 'DC Beta — Rack B01', rack: 'B01', rackUnit: '3–4U',
    os: 'Ubuntu 22.04 LTS', serial: 'DELL-R650-002', clientId: 'beta', diagramId: 'diag-beta-1',
    position: { x: 200, y: 260 },
    metrics: { cpu: 89, memory: 76, disk: 58, temp: 61, uptime: '43d 6h', ping: 0.4, rxMbps: 980, txMbps: 860 },
    specs: { cpu: 'Intel Xeon Gold 6342 (48 cores)', ram: '128 GB DDR4', storage: '2× 480 GB SSD + 2× 2TB HDD', ports: '2× 25GbE' },
    alerts: [{ id: 'a6', severity: 'critical', message: 'CPU em 89% — verificar processos', at: '2024-06-08T03:00:00' }],
  },
  {
    id: 'eq-fw-beta', name: 'Firewall Edge', type: 'firewall', manufacturer: 'Hillstone', model: 'E3960',
    hostname: 'fw01.beta.corp', ip: '172.16.0.1', status: 'online', location: 'DC Beta — Rack B01', rack: 'B01', rackUnit: '5U',
    os: 'StoneOS 5.5R10', serial: 'HS-E3960-001', clientId: 'beta', diagramId: 'diag-beta-1',
    position: { x: 540, y: 180 },
    metrics: { cpu: 31, memory: 44, disk: 18, temp: 47, uptime: '201d 2h', ping: 0.6, rxMbps: 3200, txMbps: 2900 },
    specs: { cpu: '8 cores multi-core', ram: '16 GB', ports: '8× GbE + 4× SFP+', firmware: 'StoneOS 5.5R10P5' },
    alerts: [],
  },
  {
    id: 'eq-stor-beta', name: 'NetApp AFF', type: 'storage', manufacturer: 'NetApp', model: 'AFF A250',
    hostname: 'storage01.beta.corp', ip: '172.16.1.20', status: 'online', location: 'DC Beta — Rack B01', rack: 'B01', rackUnit: '6–7U',
    os: 'ONTAP 9.13', serial: 'NTAP-AFF250-001', clientId: 'beta', diagramId: 'diag-beta-1',
    position: { x: 200, y: 420 },
    metrics: { cpu: 19, memory: 55, disk: 73, temp: 43, uptime: '312d 0h', ping: 0.3, rxMbps: 4800, txMbps: 4200 },
    specs: { cpu: 'Intel Xeon 8 cores', ram: '192 GB', storage: '24× 3.8TB NVMe = 91TB raw', ports: '4× 25GbE' },
    alerts: [],
  },
];

// ── Connections ───────────────────────────────────────────────────────────────

export const MOCK_CONNECTIONS: Connection[] = [
  // Ajust
  { id: 'c1', fromId: 'eq-pve1', toId: 'eq-sw-ajust', type: 'fiber', speed: '10GbE', label: 'Uplink 10G' },
  { id: 'c2', fromId: 'eq-pve2', toId: 'eq-sw-ajust', type: 'fiber', speed: '10GbE', label: 'Uplink 10G' },
  { id: 'c3', fromId: 'eq-sw-ajust', toId: 'eq-fw-ajust', type: 'fiber', speed: '10GbE', label: 'Core→FW' },
  { id: 'c4', fromId: 'eq-stor-ajust', toId: 'eq-sw-ajust', type: 'fiber', speed: '10GbE', label: 'Storage' },
  { id: 'c5', fromId: 'eq-zabbix', toId: 'eq-sw-ajust', type: 'logical', speed: '1GbE', label: 'Monitoramento' },
  // Alpha
  { id: 'c6', fromId: 'eq-ccr', toId: 'eq-bng', type: 'fiber', speed: '10GbE', label: 'Peering' },
  { id: 'c7', fromId: 'eq-bng', toId: 'eq-cloud-alpha', type: 'internet', speed: '100GbE', label: 'Upstream' },
  { id: 'c8', fromId: 'eq-olt', toId: 'eq-bng', type: 'fiber', speed: '10GbE', label: 'Agregação' },
  // Beta
  { id: 'c9', fromId: 'eq-dell1', toId: 'eq-fw-beta', type: 'fiber', speed: '25GbE', label: 'App01→FW' },
  { id: 'c10', fromId: 'eq-dell2', toId: 'eq-fw-beta', type: 'fiber', speed: '25GbE', label: 'App02→FW' },
  { id: 'c11', fromId: 'eq-stor-beta', toId: 'eq-dell1', type: 'fiber', speed: '25GbE', label: 'iSCSI' },
  { id: 'c12', fromId: 'eq-stor-beta', toId: 'eq-dell2', type: 'fiber', speed: '25GbE', label: 'iSCSI' },
];
