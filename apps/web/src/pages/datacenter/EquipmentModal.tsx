import { useState, type ReactElement } from 'react';
import {
  X, Server, Cpu, Thermometer, Activity, Clock,
  Wifi, AlertTriangle, CheckCircle, Info, Network, FileText, Edit2, RefreshCw
} from 'lucide-react';
import type { Equipment } from '../../types/datacenter';
import { EquipmentForm } from './EquipmentForm';
import { useDatacenter } from '../../store/DatacenterContext';

interface Props { equipment: Equipment; onClose: () => void; }

const TABS = ['Geral', 'Hardware', 'Métricas', 'Interfaces', 'Eventos', 'Docs'] as const;
type Tab = typeof TABS[number];

function statusColor(s: string) {
  if (s === 'online') return '#22C55E';
  if (s === 'warning') return '#FACC15';
  if (s === 'critical') return '#EF4444';
  if (s === 'maintenance') return '#3B82F6';
  return '#6B7280';
}

function statusLabel(s: string) {
  if (s === 'online') return 'Online';
  if (s === 'warning') return 'Atenção';
  if (s === 'critical') return 'Crítico';
  if (s === 'maintenance') return 'Manutenção';
  return 'Offline';
}

function GaugeBar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{label}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color }}>{value}%</span>
      </div>
      <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.07)' }}>
        <div style={{ height: '100%', borderRadius: 99, width: `${value}%`, background: color, boxShadow: `0 0 8px ${color}60`, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return value ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: 'rgba(167,139,250,0.55)', textTransform: 'uppercase' }}>{label}</span>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>{value}</span>
    </div>
  ) : null;
}

export function EquipmentModal({ equipment: eq, onClose }: Props): ReactElement {
  const { pollSnmp } = useDatacenter();
  const [tab, setTab] = useState<Tab>('Geral');
  const [isEditing, setIsEditing] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const sc = statusColor(eq.status);

  if (isEditing) {
    return <EquipmentForm equipment={eq} onClose={() => setIsEditing(false)} />;
  }

  const tabIcon: Record<Tab, ReactElement> = {
    'Geral':      <Info style={{ width: 13, height: 13 }} />,
    'Hardware':   <Cpu style={{ width: 13, height: 13 }} />,
    'Métricas':   <Activity style={{ width: 13, height: 13 }} />,
    'Interfaces': <Network style={{ width: 13, height: 13 }} />,
    'Eventos':    <AlertTriangle style={{ width: 13, height: 13 }} />,
    'Docs':       <FileText style={{ width: 13, height: 13 }} />,
  };

  return (
    <>
      <style>{`
        @keyframes modal-in { from{opacity:0;transform:scale(0.95) translateY(16px)} to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes spin { 100% { transform: rotate(360deg); } }
        .eq-modal-panel { animation: modal-in 0.25s cubic-bezier(0.25,1,0.5,1) both; }
      `}</style>

      {/* Overlay */}
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9100, background: 'rgba(3,4,12,0.85)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="eq-modal-panel" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 780, maxHeight: '90vh', overflowY: 'auto', borderRadius: 24, background: 'rgba(7,8,20,0.97)', border: '1px solid rgba(124,58,237,0.3)', borderTop: '1px solid rgba(167,139,250,0.5)', boxShadow: '0 32px 100px rgba(0,0,0,0.9), 0 0 60px rgba(124,58,237,0.1)', scrollbarWidth: 'thin', scrollbarColor: 'rgba(124,58,237,0.4) transparent' }}>

          {/* Header */}
          <div style={{ padding: '1.5rem 1.5rem 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${sc}18`, border: `1px solid ${sc}40`, boxShadow: `0 0 20px ${sc}30` }}>
                <Server style={{ color: sc, width: 22, height: 22 }} strokeWidth={1.75} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>{eq.name}</h2>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: 'rgba(167,139,250,0.55)' }}>{eq.hostname} · {eq.ip}</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, borderRadius: 99, padding: '4px 12px', background: `${sc}15`, border: `1px solid ${sc}30` }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: sc, boxShadow: `0 0 6px ${sc}` }} />
                <span style={{ fontSize: 11, fontWeight: 700, color: sc }}>{statusLabel(eq.status)}</span>
              </div>
              <button type="button" onClick={() => setIsEditing(true)} title="Editar Equipamento" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)', cursor: 'pointer' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(124,58,237,0.12)'; (e.currentTarget as HTMLButtonElement).style.color = '#A78BFA'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)'; (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.45)'; }}>
                <Edit2 style={{ width: 14, height: 14 }} strokeWidth={2.5} />
              </button>
              <button type="button" onClick={onClose} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)', cursor: 'pointer' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(239,68,68,0.12)'; (e.currentTarget as HTMLButtonElement).style.color = '#fca5a5'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)'; (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.45)'; }}>
                <X style={{ width: 15, height: 15 }} strokeWidth={2.5} />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ padding: '1rem 1.5rem 0', display: 'flex', gap: 4, borderBottom: '1px solid rgba(124,58,237,0.12)', flexWrap: 'wrap' }}>
            {TABS.map(t => (
              <button key={t} type="button" onClick={() => setTab(t)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: '10px 10px 0 0', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, transition: 'all 0.2s',
                  background: tab === t ? 'rgba(124,58,237,0.2)' : 'transparent',
                  color: tab === t ? '#A78BFA' : 'rgba(255,255,255,0.4)',
                  borderBottom: tab === t ? '2px solid #A78BFA' : '2px solid transparent' }}>
                {tabIcon[t]} {t}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div style={{ padding: '1.5rem' }}>

            {tab === 'Geral' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <Field label="Hostname" value={eq.hostname} />
                <Field label="IP de Gerenciamento" value={eq.ip} />
                <Field label="Fabricante" value={eq.manufacturer} />
                <Field label="Modelo" value={eq.model} />
                <Field label="Número de Série" value={eq.serial} />
                <Field label="Tipo" value={eq.type} />
                <Field label="Sistema Operacional" value={eq.os} />
                <Field label="Firmware" value={eq.specs?.firmware} />
                <Field label="Rack / Localização" value={eq.rack ? `${eq.rack} — ${eq.rackUnit}` : eq.location} />
                <Field label="Uptime" value={eq.metrics.uptime} />
              </div>
            )}

            {tab === 'Hardware' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <Field label="Processador" value={eq.specs?.cpu} />
                <Field label="Memória RAM" value={eq.specs?.ram} />
                <Field label="Armazenamento" value={eq.specs?.storage} />
                <Field label="Interfaces de Rede" value={eq.specs?.ports} />
              </div>
            )}

            {tab === 'Métricas' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={async () => { setIsPolling(true); await pollSnmp(eq.id); setIsPolling(false); }} disabled={isPolling || !eq.snmp?.community} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#A78BFA', fontSize: 11, fontWeight: 700, cursor: isPolling || !eq.snmp?.community ? 'not-allowed' : 'pointer', opacity: isPolling || !eq.snmp?.community ? 0.5 : 1 }}>
                    <RefreshCw style={{ width: 12, height: 12, animation: isPolling ? 'spin 1s linear infinite' : 'none' }} /> 
                    {eq.snmp?.community ? (isPolling ? 'Consultando SNMP...' : 'Coletar SNMP Agora') : 'SNMP Não Configurado'}
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {[
                    { label: 'CPU', value: eq.metrics.cpu, color: eq.metrics.cpu > 80 ? '#EF4444' : eq.metrics.cpu > 60 ? '#FACC15' : '#22C55E' },
                    { label: 'Memória', value: eq.metrics.memory, color: eq.metrics.memory > 85 ? '#EF4444' : eq.metrics.memory > 70 ? '#FACC15' : '#22D3EE' },
                    { label: 'Disco', value: eq.metrics.disk, color: eq.metrics.disk > 90 ? '#EF4444' : eq.metrics.disk > 75 ? '#FACC15' : '#A78BFA' },
                  ].map(g => <GaugeBar key={g.label} {...g} />)}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
                  {[
                    { icon: <Thermometer style={{ width: 15, height: 15 }} />, label: 'Temperatura', value: eq.metrics.temp ? `${eq.metrics.temp}°C` : 'N/D', color: eq.metrics.temp > 70 ? '#EF4444' : eq.metrics.temp > 55 ? '#FACC15' : '#22D3EE' },
                    { icon: <Wifi style={{ width: 15, height: 15 }} />, label: 'Latência', value: `${eq.metrics.ping} ms`, color: '#A78BFA' },
                    { icon: <Clock style={{ width: 15, height: 15 }} />, label: 'Uptime', value: eq.metrics.uptime, color: '#22C55E' },
                    { icon: <Activity style={{ width: 15, height: 15 }} />, label: 'RX', value: `${eq.metrics.rxMbps} Mbps`, color: '#22D3EE' },
                    { icon: <Activity style={{ width: 15, height: 15 }} />, label: 'TX', value: `${eq.metrics.txMbps} Mbps`, color: '#7C3AED' },
                  ].map(c => (
                    <div key={c.label} style={{ borderRadius: 12, padding: '10px 12px', background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.12)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: c.color }}>{c.icon}<span style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{c.label}</span></div>
                      <span style={{ fontSize: 15, fontWeight: 800, color: c.color }}>{c.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'Interfaces' && (
              <div>
                {eq.interfaces && eq.interfaces.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {eq.interfaces.map((iface, i) => (
                      <div key={i} style={{ borderRadius: 12, padding: '10px 14px', background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: iface.status === 'up' ? '#22C55E' : '#EF4444', boxShadow: `0 0 6px ${iface.status === 'up' ? '#22C55E' : '#EF4444'}` }} />
                          <span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: '#fff' }}>{iface.name}</span>
                          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>{iface.description}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>
                          <span>{iface.speed}</span>
                          {iface.vlan && <span>VLAN {iface.vlan}</span>}
                          <span style={{ color: '#22D3EE' }}>↓{iface.rx}</span>
                          <span style={{ color: '#A78BFA' }}>↑{iface.tx}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '2rem 0' }}>Nenhuma interface cadastrada.</p>
                )}
              </div>
            )}

            {tab === 'Eventos' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {eq.alerts && eq.alerts.length > 0 ? eq.alerts.map(alert => (
                  <div key={alert.id} style={{ borderRadius: 12, padding: '10px 14px', background: alert.severity === 'critical' ? 'rgba(239,68,68,0.08)' : alert.severity === 'warning' ? 'rgba(250,204,21,0.08)' : 'rgba(59,130,246,0.08)', border: `1px solid ${alert.severity === 'critical' ? 'rgba(239,68,68,0.25)' : alert.severity === 'warning' ? 'rgba(250,204,21,0.25)' : 'rgba(59,130,246,0.25)'}`, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <AlertTriangle style={{ width: 14, height: 14, flexShrink: 0, marginTop: 1, color: alert.severity === 'critical' ? '#EF4444' : alert.severity === 'warning' ? '#FACC15' : '#3B82F6' }} />
                    <div>
                      <p style={{ margin: 0, fontSize: 13, color: '#fff' }}>{alert.message}</p>
                      <p style={{ margin: '3px 0 0', fontSize: 10, color: 'rgba(255,255,255,0.35)' }}>{new Date(alert.at).toLocaleString('pt-BR')}</p>
                    </div>
                  </div>
                )) : (
                  <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                    <CheckCircle style={{ width: 32, height: 32, color: '#22C55E', margin: '0 auto 8px' }} />
                    <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)' }}>Nenhum evento ativo.</p>
                  </div>
                )}
              </div>
            )}

            {tab === 'Docs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Field label="Observações" value={eq.notes ?? 'Nenhuma observação cadastrada.'} />
                <div style={{ borderRadius: 12, padding: '12px 14px', background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.12)', fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>
                  📎 Nenhum anexo ou foto cadastrada.
                </div>
                <div style={{ borderRadius: 12, padding: '12px 14px', background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.12)', fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>
                  🔐 Credenciais protegidas — acesse via painel de segurança.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
