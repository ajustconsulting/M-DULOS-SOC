import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, Globe, Loader2, MoreHorizontal, Settings, Trash2, Wifi, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from './AddServerModal';

type Props = {
  server: ServerPublic;
  onChanged: () => void;
  onDeleted: (id: string) => void;
};

export function ServerActionsMenu({ server, onChanged, onDeleted }: Props): ReactElement {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [backupPanelOpen, setBackupPanelOpen] = useState(false);
  const [backupAutoEnabled, setBackupAutoEnabled] = useState(Boolean(server.backupAutoDailyEnabled));
  const [backupRetention, setBackupRetention] = useState(String(server.backupRetentionDays ?? 30));
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupErr, setBackupErr] = useState<string | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setMenuPos(null);
      return;
    }
    const r = btnRef.current.getBoundingClientRect();
    const w = 224;
    setMenuPos({
      top: r.bottom + 6,
      left: Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w)),
    });
  }, [open]);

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

  async function testSsh(): Promise<void> {
    setOpen(false);
    try {
      await apiFetch<{ ok: boolean }>(`/api/servers/${server.id}/ssh/test`, { method: 'POST', token });
      onChanged();
    } catch {
      onChanged();
    }
  }

  async function testDnsResolution(): Promise<void> {
    setOpen(false);
    try {
      await apiFetch(`/api/servers/${server.id}/dns-health-check`, { method: 'POST', token });
      onChanged();
    } catch {
      onChanged();
    }
  }

  async function remove(): Promise<void> {
    if (!confirm(`Remover o servidor “${server.name}”? Esta ação não pode ser desfeita.`)) return;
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
        body: JSON.stringify({
          autoDailyEnabled: backupAutoEnabled,
          retentionDays: Math.floor(retention),
        }),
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
              onClick={() => {
                setOpen(false);
                navigate(`/servidores/${server.id}`);
              }}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <Settings className="h-4 w-4 text-accent" strokeWidth={1.75} />
              Gerenciar servidor DNS
            </button>
            <button
              type="button"
              onClick={() => void testSsh()}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <Wifi className="h-4 w-4 text-white/55" strokeWidth={1.75} />
              Testar conexão SSH
            </button>
            <button
              type="button"
              onClick={() => void testDnsResolution()}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]"
            >
              <Globe className="h-4 w-4 text-sky-300/90" strokeWidth={1.75} />
              Testar resolução DNS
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
                aria-label="Fechar painel"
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
              {backupErr ? (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {backupErr}
                </p>
              ) : null}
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
                {backupBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Salvar
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div className="flex justify-end">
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
    </div>
  );
}
