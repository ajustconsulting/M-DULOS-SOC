import { useState, useMemo, type ReactElement } from 'react';
import { Search, Eye } from 'lucide-react';
import type { Equipment, Client } from '../../types/datacenter';
import { useDatacenter } from '../../store/DatacenterContext';
import { EquipmentForm } from './EquipmentForm';

interface Props {
  equipment: Equipment[];
  clients: Client[];
  onExpand: (e: Equipment) => void;
}

function statusColor(s: string) {
  if (s === 'online') return '#22C55E';
  if (s === 'warning') return '#FACC15';
  if (s === 'critical') return '#EF4444';
  if (s === 'maintenance') return '#3B82F6';
  return '#6B7280';
}

function statusLabel(s: string) {
  const map: Record<string, string> = { online: 'Online', warning: 'Atenção', critical: 'Crítico', maintenance: 'Manutenção', offline: 'Offline' };
  return map[s] ?? s;
}

function GaugeMini({ value, color }: { value: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 60 }}>
      <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.07)' }}>
        <div style={{ height: '100%', borderRadius: 99, width: `${value}%`, background: color }} />
      </div>
      <span style={{ fontSize: 10, fontWeight: 700, color, minWidth: 24, textAlign: 'right' }}>{value}%</span>
    </div>
  );
}

const PAGE_SIZE = 8;

export function DcInventory({ equipment, clients, onExpand }: Props): ReactElement {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterClient, setFilterClient] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [page, setPage] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const { deleteEquipment } = useDatacenter();

  const types = useMemo(() => [...new Set(equipment.map(e => e.type))], [equipment]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return equipment.filter(e => {
      if (filterStatus !== 'all' && e.status !== filterStatus) return false;
      if (filterClient !== 'all' && e.clientId !== filterClient) return false;
      if (filterType !== 'all' && e.type !== filterType) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.hostname.toLowerCase().includes(q) && !e.ip.includes(q) && !e.model.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [equipment, search, filterStatus, filterClient, filterType]);

  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
          <Search style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 14, height: 14, color: 'rgba(167,139,250,0.5)' }} />
          <input
            value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
            placeholder="Buscar hostname, IP, modelo..."
            style={{ width: '100%', paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, background: 'rgba(9,11,26,0.7)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
        {[
          { val: filterStatus, set: (v: string) => { setFilterStatus(v); setPage(0); }, opts: [['all','Todos status'],['online','Online'],['warning','Atenção'],['critical','Crítico'],['offline','Offline']], placeholder: 'Status' },
          { val: filterClient, set: (v: string) => { setFilterClient(v); setPage(0); }, opts: [['all','Todos clientes'], ...clients.map(c => [c.id, c.name] as [string,string])], placeholder: 'Cliente' },
          { val: filterType, set: (v: string) => { setFilterType(v); setPage(0); }, opts: [['all','Todos tipos'], ...types.map(t => [t, t] as [string,string])], placeholder: 'Tipo' },
        ].map((f, i) => (
          <select key={i} value={f.val} onChange={e => f.set(e.target.value)}
            style={{ padding: '8px 12px', background: 'rgba(9,11,26,0.7)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 10, color: 'rgba(255,255,255,0.7)', fontSize: 12, cursor: 'pointer', outline: 'none' }}>
            {f.opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        <button type="button" onClick={() => setShowForm(true)} style={{ padding: '8px 16px', borderRadius: 10, background: 'linear-gradient(135deg,#7C3AED,#2563EB)', border: '1px solid rgba(167,139,250,0.3)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', marginLeft: 'auto' }}>
          + Novo Equipamento
        </button>
        <span style={{ fontSize: 12, color: 'rgba(167,139,250,0.5)', whiteSpace: 'nowrap' }}>{filtered.length} equipamentos</span>
      </div>

      {/* Table */}
      <div style={{ flex: 1, overflow: 'auto', borderRadius: 16, border: '1px solid rgba(124,58,237,0.15)', background: 'rgba(9,11,26,0.7)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(124,58,237,0.12)' }}>
              {['Status', 'Hostname', 'IP', 'Tipo', 'Cliente', 'CPU', 'RAM', 'Disco', 'Temp', 'Ações'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', color: 'rgba(167,139,250,0.55)', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 && (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: '2.5rem', color: 'rgba(255,255,255,0.25)', fontSize: 13 }}>Nenhum equipamento encontrado.</td></tr>
            )}
            {paged.map((eq, idx) => {
              const sc = statusColor(eq.status);
              const client = clients.find(c => c.id === eq.clientId);
              return (
                <tr key={eq.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: idx % 2 === 0 ? 'transparent' : 'rgba(124,58,237,0.02)', transition: 'background 0.15s' }}
                  onMouseEnter={e => (e.currentTarget as HTMLTableRowElement).style.background = 'rgba(124,58,237,0.07)'}
                  onMouseLeave={e => (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? 'transparent' : 'rgba(124,58,237,0.02)'}>
                  <td style={{ padding: '10px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: sc, boxShadow: `0 0 6px ${sc}` }} />
                      <span style={{ fontSize: 11, color: sc, fontWeight: 600 }}>{statusLabel(eq.status)}</span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 14px' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>{eq.name}</div>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace' }}>{eq.hostname}</div>
                  </td>
                  <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{eq.ip}</td>
                  <td style={{ padding: '10px 14px' }}><span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: 'rgba(124,58,237,0.12)', color: '#A78BFA', border: '1px solid rgba(124,58,237,0.2)' }}>{eq.type.toUpperCase()}</span></td>
                  <td style={{ padding: '10px 14px', fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>{client?.name ?? eq.clientId}</td>
                  <td style={{ padding: '10px 14px' }}><GaugeMini value={eq.metrics.cpu} color={eq.metrics.cpu > 80 ? '#EF4444' : '#22C55E'} /></td>
                  <td style={{ padding: '10px 14px' }}><GaugeMini value={eq.metrics.memory} color={eq.metrics.memory > 85 ? '#EF4444' : '#22D3EE'} /></td>
                  <td style={{ padding: '10px 14px' }}><GaugeMini value={eq.metrics.disk} color={eq.metrics.disk > 90 ? '#EF4444' : '#A78BFA'} /></td>
                  <td style={{ padding: '10px 14px', fontSize: 11, color: eq.metrics.temp > 65 ? '#EF4444' : eq.metrics.temp > 55 ? '#FACC15' : 'rgba(255,255,255,0.5)' }}>
                    {eq.metrics.temp ? `${eq.metrics.temp}°C` : '—'}
                  </td>
                  <td style={{ padding: '10px 14px' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" onClick={() => onExpand(eq)} title="Expandir" style={{ padding: '5px 8px', borderRadius: 7, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', color: '#A78BFA', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                        <Eye style={{ width: 13, height: 13 }} />
                      </button>
                      <button type="button" onClick={() => { if(confirm('Tem certeza?')) deleteEquipment(eq.id); }} title="Remover" style={{ padding: '5px 8px', borderRadius: 7, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#EF4444', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                        &times;
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <button type="button" disabled={page === 0} onClick={() => setPage(p => p - 1)}
            style={{ padding: '5px 14px', borderRadius: 8, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', color: page === 0 ? 'rgba(255,255,255,0.2)' : '#A78BFA', cursor: page === 0 ? 'default' : 'pointer', fontSize: 12 }}>
            ← Anterior
          </button>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>Página {page + 1} de {pages}</span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}
            style={{ padding: '5px 14px', borderRadius: 8, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', color: page >= pages - 1 ? 'rgba(255,255,255,0.2)' : '#A78BFA', cursor: page >= pages - 1 ? 'default' : 'pointer', fontSize: 12 }}>
            Próxima →
          </button>
        </div>
      )}
      {showForm && <EquipmentForm onClose={() => setShowForm(false)} />}
    </div>
  );
}
