import { useState, type ReactElement } from 'react';
import { Layers, Server, Plus, Trash2 } from 'lucide-react';
import type { Equipment, Rack } from '../../types/datacenter';
import { useDatacenter } from '../../store/DatacenterContext';

interface Props { equipment: Equipment[]; }

export function DcRacks({ equipment }: Props): ReactElement {
  const { racks, addRack, deleteRack, activeClient } = useDatacenter();
  const clientRacks = racks.filter(r => r.clientId === activeClient);
  const [selectedRackId, setSelectedRackId] = useState(clientRacks[0]?.id || '');
  const [showAdd, setShowAdd] = useState(false);
  const [newRack, setNewRack] = useState({ name: '', capacity: 42 });

  const activeRack = clientRacks.find(r => r.id === selectedRackId);
  const rackEq = equipment.filter(e => e.rack === activeRack?.name);
  
  // Create an array of Us based on rack capacity
  const uPositions = activeRack ? Array.from({ length: activeRack.capacity }, (_, i) => activeRack.capacity - i) : [];

  const handleAddRack = () => {
    if (!newRack.name || !activeClient) return;
    const rack: Rack = {
      id: `rack-${Date.now()}`,
      name: newRack.name,
      capacity: newRack.capacity,
      clientId: activeClient
    };
    addRack(rack);
    setSelectedRackId(rack.id);
    setShowAdd(false);
    setNewRack({ name: '', capacity: 42 });
  };

  return (
    <div style={{ display: 'flex', gap: 24, height: '100%' }}>
      {/* Rack List */}
      <div style={{ width: 240, display: 'flex', flexDirection: 'column', gap: 12, background: 'rgba(9,11,26,0.6)', borderRadius: 16, padding: '1rem', border: '1px solid rgba(124,58,237,0.15)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Racks Disponíveis</h3>
          <button type="button" onClick={() => setShowAdd(!showAdd)} style={{ background: 'transparent', border: 'none', color: '#A78BFA', cursor: 'pointer' }}><Plus style={{ width: 14, height: 14 }} /></button>
        </div>
        
        {showAdd && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'rgba(255,255,255,0.02)', padding: 10, borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
            <input value={newRack.name} onChange={e => setNewRack({...newRack, name: e.target.value})} placeholder="Nome do Rack" style={{ padding: '6px 10px', borderRadius: 6, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, outline: 'none' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="number" value={newRack.capacity} onChange={e => setNewRack({...newRack, capacity: Number(e.target.value)})} style={{ width: 60, padding: '6px', borderRadius: 6, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, outline: 'none' }} />
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Us</span>
            </div>
            <button type="button" onClick={handleAddRack} style={{ padding: '6px', borderRadius: 6, background: '#7C3AED', border: 'none', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', marginTop: 4 }}>Salvar Rack</button>
          </div>
        )}

        {clientRacks.length === 0 ? <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)' }}>Nenhum rack.</p> : null}
        {clientRacks.map(r => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button type="button" onClick={() => setSelectedRackId(r.id)}
              style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 10, background: selectedRackId === r.id ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.02)', border: `1px solid ${selectedRackId === r.id ? 'rgba(167,139,250,0.4)' : 'rgba(255,255,255,0.05)'}`, color: selectedRackId === r.id ? '#A78BFA' : 'rgba(255,255,255,0.6)', cursor: 'pointer', textAlign: 'left', fontWeight: 600, fontSize: 13, transition: 'all 0.2s' }}>
              <Layers style={{ width: 14, height: 14 }} /> {r.name} ({r.capacity}U)
            </button>
            <button type="button" onClick={() => deleteRack(r.id)} style={{ padding: 8, background: 'transparent', border: 'none', color: 'rgba(239,68,68,0.5)', cursor: 'pointer' }}><Trash2 style={{ width: 14, height: 14 }} /></button>
          </div>
        ))}
      </div>

      {/* Rack Visualizer */}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', overflowY: 'auto', padding: '1rem' }}>
        {activeRack ? (
          <div style={{ width: 340, background: '#080A14', border: '12px solid #1A1D2E', borderRadius: 8, display: 'flex', flexDirection: 'column', padding: '2px', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8), 0 20px 40px rgba(0,0,0,0.5)' }}>
            {/* Top Vent */}
            <div style={{ height: 20, background: 'repeating-linear-gradient(90deg, #111, #111 2px, #000 2px, #000 4px)', marginBottom: 8, opacity: 0.5 }} />
            
            {uPositions.map(u => {
              // Check if any equipment occupies this U.
              // Note: The mock data uses strings like "1-2U", "5U". A proper implementation would parse these ranges.
              // For simplicity in this demo, we do a basic includes check.
              const eq = rackEq.find(e => e.rackUnit && e.rackUnit.includes(u.toString()));
              
              // Skip rendering empty U if it's "covered" by a multi-U equipment that started below it
              // (Simplification: we assume we render the eq at its highest U and skip others)
              // Since it's a visual demo, we'll just render blocks where found.
              
              if (eq) {
                // If it's a multi-U and this is not the top U of its range, skip
                // For "1-2U", we render at 2 and skip 1. 
                const match = eq.rackUnit?.match(/(\d+)(?:-(\d+))?U/);
                if (match) {
                  const maxU = match[2] ? parseInt(match[2], 10) : parseInt(match[1], 10);
                  if (u !== maxU) return null;
                }
              }

              return (
                <div key={u} style={{ display: 'flex', height: eq ? (eq.rackUnit?.includes('-') ? 60 : 30) : 30, borderBottom: '1px solid rgba(255,255,255,0.03)', position: 'relative' }}>
                  {/* U Number */}
                  <div style={{ width: 24, borderRight: '2px solid #222', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: 'rgba(255,255,255,0.3)', fontWeight: 600 }}>{u}</div>
                  
                  {/* Equipment Slot */}
                  <div style={{ flex: 1, position: 'relative', padding: '1px 2px' }}>
                    {eq ? (
                      <div style={{ width: '100%', height: '100%', background: 'linear-gradient(180deg, #1F2937, #111827)', border: `1px solid ${eq.status === 'online' ? 'rgba(34,197,94,0.3)' : eq.status === 'warning' ? 'rgba(250,204,21,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 3, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 10, position: 'relative', overflow: 'hidden' }}>
                        {/* Fake vents */}
                        <div style={{ width: 40, height: '60%', background: 'repeating-linear-gradient(90deg, #000, #000 2px, transparent 2px, transparent 4px)' }} />
                        <div style={{ flex: 1, fontSize: 11, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eq.name}</div>
                        <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)' }}>{eq.model}</div>
                        {/* Status LED */}
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: eq.status === 'online' ? '#22C55E' : eq.status === 'warning' ? '#FACC15' : '#EF4444', boxShadow: `0 0 6px ${eq.status === 'online' ? '#22C55E' : eq.status === 'warning' ? '#FACC15' : '#EF4444'}`, animation: eq.status !== 'online' ? 'neon-pulse 1s infinite' : 'none' }} />
                        {/* Glow overlay */}
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)' }} />
                      </div>
                    ) : (
                      // Empty slot
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ width: 12, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.05)' }} />
                      </div>
                    )}
                  </div>
                  
                  <div style={{ width: 24, borderLeft: '2px solid #222', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: 'rgba(255,255,255,0.3)', fontWeight: 600 }}>{u}</div>
                </div>
              );
            })}

            <div style={{ height: 20, background: 'repeating-linear-gradient(90deg, #111, #111 2px, #000 2px, #000 4px)', marginTop: 8, opacity: 0.5 }} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.3)', gap: 12 }}>
            <Server style={{ width: 48, height: 48, opacity: 0.5 }} />
            <p>Selecione um rack para visualizar.</p>
          </div>
        )}
      </div>
    </div>
  );
}
