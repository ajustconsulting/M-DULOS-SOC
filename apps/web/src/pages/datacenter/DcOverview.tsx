import { type ReactElement } from 'react';
import { Server, Activity, Box, Database, ShieldAlert } from 'lucide-react';
import type { Equipment, Client } from '../../types/datacenter';

interface Props {
  equipment: Equipment[];
  clients: Client[];
}

function MetricCard({ title, value, unit, icon, color }: { title: string, value: string | number, unit?: string, icon: ReactElement, color: string }) {
  return (
    <div style={{ borderRadius: 16, padding: '1.25rem', background: 'rgba(9,11,26,0.7)', border: `1px solid ${color}30`, boxShadow: `0 8px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)`, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</span>
        <div style={{ width: 32, height: 32, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${color}15`, border: `1px solid ${color}30`, color }}>
          {icon}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff' }}>{value}</span>
        {unit && <span style={{ fontSize: 13, fontWeight: 600, color }}>{unit}</span>}
      </div>
    </div>
  );
}

export function DcOverview({ equipment, clients }: Props): ReactElement {
  const online = equipment.filter(e => e.status === 'online').length;
  const warning = equipment.filter(e => e.status === 'warning').length;
  const critical = equipment.filter(e => e.status === 'critical').length;
  
  const avgCpu = Math.round(equipment.reduce((a, b) => a + b.metrics.cpu, 0) / (equipment.length || 1));
  const avgMem = Math.round(equipment.reduce((a, b) => a + b.metrics.memory, 0) / (equipment.length || 1));
  const avgDisk = Math.round(equipment.reduce((a, b) => a + b.metrics.disk, 0) / (equipment.length || 1));
  const avgTemp = Math.round(equipment.filter(e => e.metrics.temp > 0).reduce((a, b) => a + b.metrics.temp, 0) / (equipment.filter(e => e.metrics.temp > 0).length || 1));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      
      {/* Top Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <MetricCard title="Total Clientes" value={clients.length} icon={<Database style={{ width: 16 }} />} color="#A78BFA" />
        <MetricCard title="Equipamentos" value={equipment.length} icon={<Box style={{ width: 16 }} />} color="#22D3EE" />
        <MetricCard title="Online" value={online} icon={<Server style={{ width: 16 }} />} color="#22C55E" />
        <MetricCard title="Atenção" value={warning} icon={<Activity style={{ width: 16 }} />} color="#FACC15" />
        <MetricCard title="Críticos" value={critical} icon={<ShieldAlert style={{ width: 16 }} />} color="#EF4444" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
        {/* Left Column - Performance & Activity */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          
          <div style={{ borderRadius: 20, background: 'rgba(9,11,26,0.6)', border: '1px solid rgba(124,58,237,0.15)', padding: '1.5rem', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}><Activity style={{ width: 16, color: '#A78BFA' }} /> Médias de Performance Global</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', borderRadius: 12, background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)' }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>CPU Médio</span>
                <span style={{ fontSize: 24, fontWeight: 800, color: avgCpu > 70 ? '#FACC15' : '#22C55E' }}>{avgCpu}%</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', borderRadius: 12, background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)' }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>RAM Média</span>
                <span style={{ fontSize: 24, fontWeight: 800, color: avgMem > 80 ? '#EF4444' : '#22D3EE' }}>{avgMem}%</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', borderRadius: 12, background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)' }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Disco Médio</span>
                <span style={{ fontSize: 24, fontWeight: 800, color: avgDisk > 85 ? '#FACC15' : '#A78BFA' }}>{avgDisk}%</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', borderRadius: 12, background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)' }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Temperatura</span>
                <span style={{ fontSize: 24, fontWeight: 800, color: avgTemp > 60 ? '#FACC15' : '#22D3EE' }}>{avgTemp}°C</span>
              </div>
            </div>
          </div>

          <div style={{ borderRadius: 20, background: 'rgba(9,11,26,0.6)', border: '1px solid rgba(124,58,237,0.15)', padding: '1.5rem', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#fff' }}>Resumo por Cliente</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(124,58,237,0.1)' }}>
                  <th style={{ padding: '10px 0', textAlign: 'left', color: 'rgba(255,255,255,0.4)', fontWeight: 600 }}>Cliente</th>
                  <th style={{ padding: '10px 0', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontWeight: 600 }}>Total</th>
                  <th style={{ padding: '10px 0', textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontWeight: 600 }}>Críticos</th>
                  <th style={{ padding: '10px 0', textAlign: 'right', color: 'rgba(255,255,255,0.4)', fontWeight: 600 }}>Saúde Geral</th>
                </tr>
              </thead>
              <tbody>
                {clients.map(c => {
                  const ce = equipment.filter(e => e.clientId === c.id);
                  const ccrit = ce.filter(e => e.status === 'critical').length;
                  const cwarn = ce.filter(e => e.status === 'warning').length;
                  const health = ce.length === 0 ? 100 : Math.round(100 - ((ccrit * 20 + cwarn * 5) / ce.length));
                  return (
                    <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <td style={{ padding: '12px 0', color: '#fff', fontWeight: 600 }}>{c.name}</td>
                      <td style={{ padding: '12px 0', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>{ce.length}</td>
                      <td style={{ padding: '12px 0', textAlign: 'center' }}>
                        {ccrit > 0 ? <span style={{ background: 'rgba(239,68,68,0.15)', color: '#EF4444', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>{ccrit}</span> : <span style={{ color: 'rgba(255,255,255,0.3)' }}>0</span>}
                      </td>
                      <td style={{ padding: '12px 0', textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                          <span style={{ color: health > 80 ? '#22C55E' : health > 50 ? '#FACC15' : '#EF4444', fontWeight: 700 }}>{Math.max(0, health)}%</span>
                          <div style={{ width: 60, height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2 }}><div style={{ width: `${Math.max(0, health)}%`, height: '100%', background: health > 80 ? '#22C55E' : health > 50 ? '#FACC15' : '#EF4444', borderRadius: 2 }} /></div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

        </div>

        {/* Right Column - Events */}
        <div style={{ borderRadius: 20, background: 'rgba(9,11,26,0.6)', border: '1px solid rgba(124,58,237,0.15)', padding: '1.5rem', boxShadow: '0 8px 32px rgba(0,0,0,0.4)', height: '100%' }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: '#fff' }}>Eventos Recentes</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {equipment.flatMap(e => (e.alerts || []).map(a => ({ ...a, eqName: e.name })))
              .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
              .slice(0, 8)
              .map((alert, i) => (
              <div key={`${alert.id}-${i}`} style={{ padding: '10px 12px', borderRadius: 12, background: alert.severity === 'critical' ? 'rgba(239,68,68,0.08)' : alert.severity === 'warning' ? 'rgba(250,204,21,0.08)' : 'rgba(124,58,237,0.05)', border: `1px solid ${alert.severity === 'critical' ? 'rgba(239,68,68,0.2)' : alert.severity === 'warning' ? 'rgba(250,204,21,0.2)' : 'rgba(124,58,237,0.1)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: alert.severity === 'critical' ? '#EF4444' : alert.severity === 'warning' ? '#FACC15' : '#A78BFA' }}>{alert.eqName}</span>
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>{new Date(alert.at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.7)', lineHeight: 1.4 }}>{alert.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
