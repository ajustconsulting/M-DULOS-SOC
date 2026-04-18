/** Autoritativo, recursivo ou ambos (mesmo servidor atuando nos dois papéis). */
export type DnsRole = 'authoritative' | 'recursive' | 'both';
export type DnsEngine = 'bind9' | 'unbound';
export type SshAuth = 'key' | 'password';

/** Bastion / Jump host — primeiro salto SSH para alcançar IP privado do DNS. */
export type SshJumpConfig = {
  host: string;
  port: number;
  username: string;
  auth: SshAuth;
  privateKey?: string;
  keyPassphrase?: string;
  password?: string;
};

export type ServerRecord = {
  id: string;
  name: string;
  host: string;
  sshPort: number;
  sshUsername: string;
  sshAuth: SshAuth;
  sshPrivateKey?: string;
  sshKeyPassphrase?: string;
  sshPassword?: string;
  /** Se o usuário SSH consegue elevar via sudo. */
  sshIsSudoUser?: boolean;
  /** Opcional: senha de root para cenários sem sudo. */
  sshRootPassword?: string;
  /** Opcional: conexão ao host passa primeiro por este proxy SSH. */
  sshJump?: SshJumpConfig;
  role: DnsRole;
  engine: DnsEngine;
  clientId: string | null;
  createdAt: string;
  updatedAt: string;
  lastSSHCheckAt?: string;
  lastSSHStatus?: 'ok' | 'error';
  lastSSHError?: string;
  /** Última verificação de resolução DNS (dig no host, hosts fixos). */
  lastDnsResolutionCheckAt?: string;
  lastDnsResolutionStatus?: 'ok' | 'error';
  lastDnsResolutionError?: string;
  /** Caminho allowlist para ler parâmetros de política/cache (Unbound). */
  unboundPolicyConfigPath?: string;
  /** Hostnames extra para testes DNS (além da lista popular fixa). */
  dnsProbeExtraHosts?: string[];
  /** Backup automático diário das configurações deste host. */
  backupAutoDailyEnabled?: boolean;
  /** Retenção individual de backups deste host (dias). */
  backupRetentionDays?: number;
  /** Última execução automática de backup neste host. */
  backupAutoLastRunAt?: string;
};

export type ServerPublicJump = {
  host: string;
  port: number;
  username: string;
  auth: SshAuth;
  hasPrivateKey: boolean;
  hasPassword: boolean;
};

export type ServerPublic = Omit<
  ServerRecord,
  'sshPrivateKey' | 'sshKeyPassphrase' | 'sshPassword' | 'sshRootPassword' | 'sshJump'
> & {
  hasPrivateKey: boolean;
  hasPassword: boolean;
  hasRootPassword: boolean;
  sshJump: ServerPublicJump | null;
};

export function toPublic(s: ServerRecord): ServerPublic {
  const { sshPrivateKey, sshKeyPassphrase, sshPassword, sshRootPassword, sshJump, ...rest } = s;
  const j = sshJump?.host?.trim() ? sshJump : null;
  return {
    ...rest,
    sshIsSudoUser: s.sshIsSudoUser !== false,
    backupAutoDailyEnabled: Boolean(s.backupAutoDailyEnabled),
    backupRetentionDays:
      Number.isFinite(s.backupRetentionDays) && (s.backupRetentionDays ?? 0) > 0
        ? Math.floor(s.backupRetentionDays as number)
        : 30,
    hasPrivateKey: Boolean(sshPrivateKey),
    hasPassword: Boolean(sshPassword),
    hasRootPassword: Boolean(sshRootPassword),
    sshJump: j
      ? {
          host: j.host,
          port: j.port,
          username: j.username,
          auth: j.auth,
          hasPrivateKey: Boolean(j.privateKey),
          hasPassword: Boolean(j.password),
        }
      : null,
  };
}
