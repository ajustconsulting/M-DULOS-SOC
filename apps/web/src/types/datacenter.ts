// ── Datacenter Module — Shared Types ────────────────────────────────────────

export type EquipmentType =
  | 'server' | 'hypervisor' | 'vm'
  | 'switch-core' | 'switch' | 'router' | 'firewall'
  | 'storage' | 'olt' | 'onu' | 'bng'
  | 'cloud' | 'ups' | 'rack' | 'cooling';

export type EquipmentStatus = 'online' | 'warning' | 'critical' | 'offline' | 'maintenance';

export type ConnectionType = 'fiber' | 'copper' | 'logical' | 'vlan' | 'vpn' | 'mpls' | 'internet';

export type ClientType = 'internal' | 'client';

export interface EquipmentMetrics {
  cpu: number;       // 0–100
  memory: number;    // 0–100
  disk: number;      // 0–100
  temp: number;      // celsius
  uptime: string;
  ping: number;      // ms
  rxMbps: number;
  txMbps: number;
}

export interface NetworkInterface {
  name: string;
  description: string;
  status: 'up' | 'down';
  speed: string;
  vlan?: string;
  rx: string;
  tx: string;
  connectedTo?: string;
  remotePort?: string;
}

export interface DcAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  at: string;
}

export interface Equipment {
  id: string;
  name: string;
  type: EquipmentType;
  manufacturer: string;
  model: string;
  hostname: string;
  ip: string;
  status: EquipmentStatus;
  location: string;
  rack?: string;
  rackUnit?: string;
  os?: string;
  serial?: string;
  clientId: string;
  diagramId: string;
  position: { x: number; y: number; z?: number };
  snmp?: {
    community: string;
    version: 'v1' | 'v2c' | 'v3';
    port: number;
  };
  metrics: EquipmentMetrics;
  specs?: {
    cpu?: string;
    ram?: string;
    storage?: string;
    ports?: string;
    firmware?: string;
  };
  interfaces?: NetworkInterface[];
  alerts?: DcAlert[];
  notes?: string;
}

export interface Connection {
  id: string;
  fromId: string;
  toId: string;
  type: ConnectionType;
  speed?: string;
  label?: string;
}

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  location: string;
  contact: string;
  notes?: string;
}

export interface Diagram {
  id: string;
  name: string;
  clientId: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Rack {
  id: string;
  name: string;
  clientId: string;
  capacity: number; // e.g. 42
}
