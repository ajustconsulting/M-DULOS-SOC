import { useState, type ReactElement } from 'react';
import { LayoutDashboard, Users, GitMerge, Server, Layers, ChevronLeft, Search, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import type { Equipment } from '../../types/datacenter';
import { DatacenterProvider, useDatacenter } from '../../store/DatacenterContext';

import { DcOverview } from './DcOverview';
import { DcDiagram } from './DcDiagram';
import { DcInventory } from './DcInventory';
import { DcClients } from './DcClients';
import { DcRacks } from './DcRacks';
import { EquipmentModal } from './EquipmentModal';
import { EquipmentForm } from './EquipmentForm';

const VIEWS = [
  { id: 'clients', label: 'Meus Clientes', icon: <Users /> },
  { id: 'overview', label: 'Visão Geral', icon: <LayoutDashboard /> },
  { id: 'diagram', label: 'Topologia 3D', icon: <GitMerge /> },
  { id: 'inventory', label: 'Inventário', icon: <Server /> },
  { id: 'racks', label: 'Racks U', icon: <Layers /> },
] as const;

type ViewId = typeof VIEWS[number]['id'];

export function DatacenterPage(): ReactElement {
  return (
    <DatacenterProvider>
      <DatacenterLayoutContent />
    </DatacenterProvider>
  );
}

function DatacenterLayoutContent(): ReactElement {
  const navigate = useNavigate();
  const [view, setView] = useState<ViewId>('overview');
  const [selectedEq, setSelectedEq] = useState<Equipment | null>(null);
  const [expandedEq, setExpandedEq] = useState<Equipment | null>(null);
  const [showEqForm, setShowEqForm] = useState(false);

  const { equipment, clients, connections, activeClient } = useDatacenter();

  // If no client is selected, force 'clients' view
  const currentView = activeClient ? view : 'clients';

  const clientEq = equipment.filter(e => e.clientId === activeClient);
  const clientConn = connections.filter(c => clientEq.some(e => e.id === c.fromId || e.id === c.toId));
  const activeClientName = clients.find(c => c.id === activeClient)?.name;

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#050510', color: '#fff', overflow: 'hidden', fontFamily: 'Inter, sans-serif' }}>
      
      {/* Sidebar */}
      <aside style={{ width: 260, display: 'flex', flexDirection: 'column', background: 'rgba(9,11,26,0.85)', borderRight: '1px solid rgba(124,58,237,0.15)', backdropFilter: 'blur(20px)', zIndex: 10 }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(124,58,237,0.1)' }}>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, background: 'linear-gradient(to right, #A78BFA, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Datacenter 3D
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: 'rgba(167,139,250,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Módulos SOC</p>
        </div>

        <nav style={{ flex: 1, padding: '1.5rem 1rem', display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto' }}>
          {VIEWS.map(v => {
            const isDisabled = !activeClient && v.id !== 'clients';
            return (
              <button key={v.id} type="button" onClick={() => !isDisabled && setView(v.id)}
                style={{ 
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: 'none', 
                  background: currentView === v.id ? 'rgba(124,58,237,0.15)' : 'transparent', 
                  color: currentView === v.id ? '#A78BFA' : isDisabled ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.6)', 
                  cursor: isDisabled ? 'not-allowed' : 'pointer', textAlign: 'left', fontWeight: 600, fontSize: 13, transition: 'all 0.2s', position: 'relative' 
                }}
                onMouseEnter={e => { if (currentView !== v.id && !isDisabled) { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.03)'; (e.currentTarget as HTMLButtonElement).style.color = '#fff'; } }}
                onMouseLeave={e => { if (currentView !== v.id && !isDisabled) { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.6)'; } }}>
                {currentView === v.id && <div style={{ position: 'absolute', left: 0, top: 8, bottom: 8, width: 3, borderRadius: '0 4px 4px 0', background: '#A78BFA', boxShadow: '0 0 8px #A78BFA' }} />}
                <span style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {v.icon}
                </span>
                {v.label}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid rgba(124,58,237,0.1)' }}>
          <button type="button" onClick={() => navigate('/dashboard')}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.02)', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', fontSize: 13, fontWeight: 600, transition: 'all 0.2s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.06)'; (e.currentTarget as HTMLButtonElement).style.color = '#fff'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.02)'; (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.7)'; }}>
            <ChevronLeft style={{ width: 16, height: 16 }} /> Voltar ao Dashboard
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        
        {/* Topbar */}
        <header style={{ height: 72, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2rem', background: 'rgba(5,5,16,0.5)', borderBottom: '1px solid rgba(124,58,237,0.1)', backdropFilter: 'blur(10px)', zIndex: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 1 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
              {VIEWS.find(v => v.id === currentView)?.label}
              {activeClientName && <span style={{ fontSize: 12, color: '#A78BFA', background: 'rgba(124,58,237,0.15)', padding: '4px 10px', borderRadius: 20, border: '1px solid rgba(124,58,237,0.3)' }}>{activeClientName}</span>}
            </h2>
            <div style={{ position: 'relative', width: 320 }}>
              <Search style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', width: 14, height: 14, color: 'rgba(167,139,250,0.5)' }} />
              <input type="text" placeholder="Buscar equipamento, IP..." style={{ width: '100%', padding: '8px 16px 8px 36px', borderRadius: 99, border: '1px solid rgba(124,58,237,0.2)', background: 'rgba(124,58,237,0.05)', color: '#fff', fontSize: 13, outline: 'none', transition: 'all 0.2s' }} />
            </div>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: 'linear-gradient(135deg,#7C3AED,#2563EB)', border: '1px solid rgba(167,139,250,0.3)', boxShadow: '0 4px 12px rgba(124,58,237,0.3)', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              <Save style={{ width: 14, height: 14 }} /> Salvar Tela
            </button>
          </div>
        </header>

        {/* View Content */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' }}>
          
          <div style={{ flex: 1, padding: currentView === 'diagram' ? 0 : '2rem', overflowY: currentView === 'diagram' ? 'hidden' : 'auto' }}>
            {currentView === 'overview' && <DcOverview equipment={clientEq} clients={clients} />}
            {currentView === 'clients' && <DcClients />}
            {currentView === 'diagram' && <DcDiagram equipment={clientEq} connections={clientConn} selectedId={selectedEq?.id ?? null} onSelect={setSelectedEq} onExpand={setExpandedEq} />}
            {currentView === 'inventory' && <DcInventory equipment={clientEq} clients={clients} onExpand={setExpandedEq} />}
            {currentView === 'racks' && <DcRacks equipment={clientEq} />}
          </div>

          {/* Properties Side Panel (Only in Diagram view when item selected) */}
          {currentView === 'diagram' && selectedEq && (
            <div style={{ position: 'absolute', right: 20, top: 20, bottom: 20, width: 320, background: 'rgba(9,11,26,0.92)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 16, backdropFilter: 'blur(16px)', boxShadow: '0 16px 40px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', overflow: 'hidden', animation: 'fade-in-right 0.2s ease-out' }}>
              <div style={{ padding: '1rem', borderBottom: '1px solid rgba(124,58,237,0.1)' }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: '#fff' }}>{selectedEq.name}</h3>
                <p style={{ margin: '2px 0 0', fontSize: 11, color: 'rgba(167,139,250,0.6)', fontFamily: 'monospace' }}>{selectedEq.ip}</p>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <span style={{ display: 'block', fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: 4 }}>Modelo</span>
                  <span style={{ fontSize: 13, color: '#fff' }}>{selectedEq.manufacturer} {selectedEq.model}</span>
                </div>
                <div>
                  <span style={{ display: 'block', fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: 4 }}>Local</span>
                  <span style={{ fontSize: 13, color: '#fff' }}>{selectedEq.rack} — {selectedEq.rackUnit}</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>CPU</span>
                    <span style={{ color: selectedEq.metrics.cpu > 80 ? '#EF4444' : '#22C55E', fontWeight: 700 }}>{selectedEq.metrics.cpu}%</span>
                  </div>
                  <div style={{ width: '100%', height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2 }}><div style={{ width: `${selectedEq.metrics.cpu}%`, height: '100%', background: selectedEq.metrics.cpu > 80 ? '#EF4444' : '#22C55E', borderRadius: 2 }} /></div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 4 }}>
                    <span style={{ color: 'rgba(255,255,255,0.5)' }}>RAM</span>
                    <span style={{ color: selectedEq.metrics.memory > 85 ? '#EF4444' : '#22D3EE', fontWeight: 700 }}>{selectedEq.metrics.memory}%</span>
                  </div>
                  <div style={{ width: '100%', height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2 }}><div style={{ width: `${selectedEq.metrics.memory}%`, height: '100%', background: selectedEq.metrics.memory > 85 ? '#EF4444' : '#22D3EE', borderRadius: 2 }} /></div>
                </div>
              </div>
              <div style={{ padding: '1rem', borderTop: '1px solid rgba(124,58,237,0.1)' }}>
                <button type="button" onClick={() => setExpandedEq(selectedEq)} style={{ width: '100%', padding: '10px', borderRadius: 8, background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#A78BFA', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                  Expandir Detalhes
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {expandedEq && <EquipmentModal equipment={expandedEq} onClose={() => setExpandedEq(null)} />}
      {showEqForm && <EquipmentForm onClose={() => setShowEqForm(false)} />}
      
      <style>{`
        @keyframes neon-pulse { 0% { opacity: 0.6; box-shadow: 0 0 4px; } 50% { opacity: 1; box-shadow: 0 0 16px; } 100% { opacity: 0.6; box-shadow: 0 0 4px; } }
        @keyframes fade-in-right { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
      `}</style>
    </div>
  );
}
