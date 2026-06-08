import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarClock, CheckCircle2, Globe, Loader2, MoreHorizontal,
  Settings, Trash2, Wifi, WifiOff, X, XCircle, Edit2, GlobeLock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AddServerModal, type ServerPublic } from './AddServerModal';

// ─── Types ────────────────────────────────────────────────────────────────────

type TestResult = {
  type: 'ssh' | 'dns';
  serverName: string;
  ok: boolean;
  logs: string[];
};

type Props = {
  server: ServerPublic;
  onChanged: () => void;
  onDeleted: (id: string) => void;
};

// ─── Test Result Modal ────────────────────────────────────────────────────────

function TestResultModal({
  result,
  onClose,
}: {
  result: TestResult;
  onClose: () => void;
}): ReactElement {
  const isSsh = result.type === 'ssh';
  const Icon = result.ok
    ? CheckCircle2
    : isSsh
    ? WifiOff
    : GlobeLock;
  const accentOk = '#34d399';
  const accentFail = isSsh ? '#f87171' : '#fbbf24';
  const accent = result.ok ? accentOk : accentFail;

  return createPortal(
    <div
      className="fixed inset-0 z-[10001] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{
          background: 'rgba(5,13,30,0.95)',
          border: `1px solid ${accent}40`,
          boxShadow: `0 0 40px ${accent}20, 0 20px 60px rgba(0,0,0,0.6)`,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: `1px solid ${accent}20` }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ background: `${accent}18` }}
            >
              <Icon className="h-5 w-5" style={{ color: accent }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                {isSsh ? 'Teste de conexão SSH' : 'Teste de resolução DNS'}
              </p>
              <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>
                {result.serverName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/40 hover:text-white transition-colors"
            style={{ background: 'rgba(255,255,255,0.05)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status badge */}
        <div className="px-5 pt-4 pb-2">
          <div
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2"
            style={{
              background: `${accent}12`,
              border: `1px solid ${accent}30`,
            }}
          >
            {result.ok
              ? <CheckCircle2 className="h-4 w-4" style={{ color: accentOk }} strokeWidth={2} />
              : <XCircle className="h-4 w-4" style={{ color: accentFail }} strokeWidth={2} />
            }
            <span className="text-sm font-semibold" style={{ color: accent }}>
              {result.ok ? 'Sucesso — conexão estabelecida' : 'Falhou — verifique os logs abaixo'}
            </span>
          </div>
        </div>

        {/* Logs */}
        <div className="px-5 pb-5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'rgba(124,58,237,0.5)' }}>
            Logs do teste
          </p>
          <div
            className="max-h-48 overflow-y-auto rounded-xl p-3 font-mono text-[11px] leading-relaxed"
            style={{
              background: 'rgba(0,0,0,0.4)',
              border: '1px solid rgba(255,255,255,0.06)',
              color: 'rgba(255,255,255,0.75)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
            }}
          >
            {result.logs.length > 0
              ? result.logs.join('\n')
              : <span style={{ color: 'rgba(255,255,255,0.3)' }}>Nenhum log disponível.</span>
            }
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex justify-end px-5 py-3"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold transition-all"
            style={{
              background: `${accent}18`,
              border: `1px solid ${accent}30`,
              color: accent,
            }}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function ServerActionsMenu({ server, onChanged, onDeleted }: Props): ReactElement {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [testBusy, setTestBusy] = useState<'ssh' | 'dns' | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [backupPanelOpen, setBackupPanelOpen] = useState(false);
  const [backupAutoEnabled, setBackupAutoEnabled] = useState(Boolean(server.backupAutoDailyEnabled));
  const [backupRetention, setBackupRetention] = useState(String(server.backupRetentionDays ?? 30));
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupErr, setBackupErr] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  // ── Position menu: flip up if near bottom of viewport ──
  useLayoutEffect(() => {
    if (!open || !btnRef.current) { setMenuPos(null); return; }
    const r = btnRef.current.getBoundingClientRect();
    const menuH = 220; // approximate menu height
    const menuW = 224;
    const spaceBelow = window.innerHeight - r.bottom;
    const top = spaceBelow < menuH + 12
      ? r.top - menuH - 6          // open upward
      : r.bottom + 6;              // open downward
    setMenuPos({
      top,
      left: Math.min(window.innerWidth - menuW - 8, Math.max(8, r.right - menuW)),
    });
  }, [open]);

  // ── Close on outside click ──
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent): void {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    setBackupAutoEnabled(Boolean(server.backupAutoDailyEnabled));
    setBackupRetention(String(server.backupRetentionDays ?? 30));
  }, [server.backupAutoDailyEnabled, server.backupRetentionDays]);

  // ── SSH test with popup ──
  async function testSsh(): Promise<void> {
    setOpen(false);
    setTestBusy('ssh');
    const logs: string[] = [];
    let ok = false;
    try {
      const res = await apiFetch<{ ok: boolean; error?: string; detail?: string }>(
        `/api/servers/${server.id}/ssh/test`,
        { method: 'POST', token },
      );
      ok = res.ok === true;
      if (ok) {
        logs.push('✓ Conexão SSH estabelecida com sucesso.');
        logs.push(`  Host:          ${server.host}:${server.sshPort}`);
        logs.push(`  Usuário:       ${server.sshUsername}`);
        logs.push(`  Autenticação:  ${server.sshAuth === 'key' ? 'Chave SSH' : 'Senha'}`);
        if (server.sshJump) logs.push(`  Proxy jump:    ativo`);
      } else {
        logs.push('✗ Falha na conexão SSH.');
        logs.push(`  Host:          ${server.host}:${server.sshPort}`);
        if (res.error) logs.push(`  Erro:          ${res.error}`);
        if (res.detail) logs.push(`  Detalhe:       ${res.detail}`);
      }
    } catch (e) {
      logs.push('✗ Erro ao executar teste SSH.');
      logs.push(`  ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setTestBusy(null);
      setTestResult({ type: 'ssh', serverName: server.name, ok, logs });
      onChanged();
    }
  }

  // ── DNS test with popup ──
  async function testDnsResolution(): Promise<void> {
    setOpen(false);
    setTestBusy('dns');
    const logs: string[] = [];
    let ok = false;
    try {
      // API returns: { ok: boolean, error?: string, checkedAt: string, server: {...} }
      const res = await apiFetch<{
        ok: boolean;
        error?: string | null;
        checkedAt?: string;
        server?: { lastDnsResolutionError?: string | null };
      }>(`/api/servers/${server.id}/dns-health-check`, { method: 'POST', token });

      ok = res.ok === true;

      if (ok) {
        logs.push('✓ Resolução DNS funcionando corretamente.');
        logs.push(`  Host:      ${server.host}`);
        logs.push(`  Motor DNS: ${server.engine}`);
        if (res.checkedAt) {
          logs.push(`  Verificado em: ${new Date(res.checkedAt).toLocaleString('pt-BR')}`);
        }
      } else {
        logs.push('✗ Falha na resolução DNS.');
        logs.push(`  Host:      ${server.host}`);
        logs.push(`  Motor DNS: ${server.engine}`);
        const errMsg = res.error ?? res.server?.lastDnsResolutionError;
        if (errMsg) logs.push(`  Erro:      ${errMsg}`);
        if (res.checkedAt) {
          logs.push(`  Verificado em: ${new Date(res.checkedAt).toLocaleString('pt-BR')}`);
        }
      }
    } catch (e) {
      logs.push('✗ Erro ao executar teste de DNS.');
      logs.push(`  ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setTestBusy(null);
      setTestResult({ type: 'dns', serverName: server.name, ok, logs });
      onChanged();
    }
  }


  async function remove(): Promise<void> {
    if (!confirm(`Remover o servidor "${server.name}"? Esta ação não pode ser desfeita.`)) return;
    setOpen(false);
    await apiFetch(`/api/servers/${server.id}`, { method: 'DELETE', token });
    onDeleted(server.id);
  }

  function openBackupPanel(): void {
    setOpen(false);
    setBackupAutoEnabled(Boolean(server.backupAutoDailyEnabled));
    setBackupRetention(String(server.backupRetentionDays ?? 30));
    setBackupErr(null);
    setBackupPanelOpen(true);
  }

  async function saveBackupPolicy(): Promise<void> {
    const retention = Number(backupRetention);
    if (!Number.isFinite(retention) || retention < 1 || retention > 3650) {
      setBackupErr('Retenção inválida. Use um número entre 1 e 3650.');
      return;
    }
    setBackupBusy(true);
    setBackupErr(null);
    try {
      await apiFetch<{ server: ServerPublic }>(`/api/servers/${server.id}/backup-policy`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoDailyEnabled: backupAutoEnabled, retentionDays: Math.floor(retention) }),
        token,
      });
      setBackupPanelOpen(false);
      onChanged();
    } catch (e) {
      setBackupErr(e instanceof Error ? e.message : 'Falha ao salvar política de backup');
    } finally {
      setBackupBusy(false);
    }
  }

  // ── Dropdown menu ──
  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            data-server-actions-menu
            className="fixed z-[9999] w-56 overflow-hidden rounded-xl border border-white/[0.12] bg-surface-card py-1 shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
            style={{ top: menuPos.top, left: menuPos.left }}
          >
            <button
              type="button"
              onClick={() => { setOpen(false); navigate(`/servidores/${server.id}`); }}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <Settings className="h-4 w-4 text-accent" strokeWidth={1.75} />
              Gerenciar servidor DNS
            </button>
            <button
              type="button"
              onClick={() => void testSsh()}
              disabled={testBusy !== null}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06] disabled:opacity-50"
            >
              {testBusy === 'ssh'
                ? <Loader2 className="h-4 w-4 animate-spin text-purple-300" strokeWidth={1.75} />
                : <Wifi className="h-4 w-4 text-white/55" strokeWidth={1.75} />
              }
              Testar conexão SSH
            </button>
            <button
              type="button"
              onClick={() => void testDnsResolution()}
              disabled={testBusy !== null}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06] disabled:opacity-50"
            >
              {testBusy === 'dns'
                ? <Loader2 className="h-4 w-4 animate-spin text-purple-300" strokeWidth={1.75} />
                : <Globe className="h-4 w-4 text-purple-300/90" strokeWidth={1.75} />
              }
              Testar resolução DNS
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); setEditModalOpen(true); }}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <Edit2 className="h-4 w-4 text-emerald-300" strokeWidth={1.75} />
              Editar cadastro
            </button>
            <button
              type="button"
              onClick={() => openBackupPanel()}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <CalendarClock className="h-4 w-4 text-violet-300" strokeWidth={1.75} />
              Backup diário e retenção
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-red-200 hover:bg-red-500/10"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              Excluir cadastro
            </button>
          </div>,
          document.body,
        )
      : null;

  // ── Backup panel ──
  const backupPanel = backupPanelOpen
    ? createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-surface-card shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Política de backup do host</h3>
                <p className="text-xs text-white/45">{server.name}</p>
              </div>
              <button
                type="button"
                onClick={() => !backupBusy && setBackupPanelOpen(false)}
                className="rounded-lg p-1.5 text-white/55 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 px-4 py-4">
              <label className="inline-flex items-center gap-2 text-sm text-white/75">
                <input
                  type="checkbox"
                  checked={backupAutoEnabled}
                  onChange={(e) => setBackupAutoEnabled(e.target.checked)}
                  className="accent-accent"
                />
                Ativar backup diário automático
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-white/55">Retenção (dias)</span>
                <input
                  value={backupRetention}
                  onChange={(e) => setBackupRetention(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-surface-rail px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-accent/25"
                  placeholder="30"
                />
              </label>
              {backupErr && (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {backupErr}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] px-4 py-3">
              <button
                type="button"
                onClick={() => setBackupPanelOpen(false)}
                disabled={backupBusy}
                className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-sm text-white/70 hover:bg-white/[0.05] disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void saveBackupPolicy()}
                disabled={backupBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-surface hover:bg-accent/90 disabled:opacity-40"
              >
                {backupBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Salvar
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div className="flex items-center justify-end gap-1">
      {/* Busy spinner next to button */}
      {testBusy !== null && (
        <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: '#A78BFA' }} />
      )}
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-white/60 hover:bg-white/[0.08] hover:text-white"
        aria-label="Ações do servidor"
        aria-expanded={open}
      >
        <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
      </button>
      {menu}
      {backupPanel}
      {testResult && (
        <TestResultModal result={testResult} onClose={() => setTestResult(null)} />
      )}
      <AddServerModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onCreated={() => { setEditModalOpen(false); onChanged(); }}
        onUpdated={() => { onChanged(); }}
        serverToEdit={server}
      />
    </div>
  );
}
