import { useState, type ReactElement } from 'react';
import { Users, Plus, Building2, MapPin } from 'lucide-react';
import type { Client } from '../../types/datacenter';
import { useDatacenter } from '../../store/DatacenterContext';

export function DcClients(): ReactElement {
  const { clients, addClient, deleteClient, setActiveClient } = useDatacenter();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Partial<Client>>({});

  const handleSave = () => {
    if (!formData.name) return;
    addClient({
      id: `client-${Date.now()}`,
      name: formData.name,
      type: formData.type === 'internal' ? 'internal' : 'client',
      location: formData.location || 'Não informada',
      contact: formData.contact || 'Não informado',
      notes: formData.notes
    });
    setShowForm(false);
    setFormData({});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Clientes</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'rgba(167,139,250,0.5)' }}>{clients.length} clientes cadastrados</p>
        </div>
        <button type="button" onClick={() => setShowForm(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 16px', borderRadius: 10, background: 'linear-gradient(135deg,#7C3AED,#2563EB)', border: '1px solid rgba(167,139,250,0.35)', boxShadow: '0 4px 14px rgba(124,58,237,0.3)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          <Plus style={{ width: 14, height: 14 }} /> Novo Cliente
        </button>
      </div>

      {/* Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
        {clients.map(c => (
          <div key={c.id} onClick={() => setActiveClient(c.id)} style={{ borderRadius: 18, padding: '1.25rem', background: 'rgba(9,11,26,0.8)', border: `1px solid ${c.type === 'internal' ? 'rgba(34,211,238,0.2)' : 'rgba(124,58,237,0.18)'}`, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', backdropFilter: 'blur(16px)', cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s' }} onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-4px)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 12px 32px rgba(124,58,237,0.3)'; }} onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 8px 24px rgba(0,0,0,0.4)'; }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: c.type === 'internal' ? 'rgba(34,211,238,0.1)' : 'rgba(124,58,237,0.12)', border: `1px solid ${c.type === 'internal' ? 'rgba(34,211,238,0.25)' : 'rgba(124,58,237,0.25)'}` }}>
                  <Building2 style={{ width: 18, height: 18, color: c.type === 'internal' ? '#22D3EE' : '#A78BFA' }} strokeWidth={1.75} />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: '#fff' }}>{c.name}</p>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: c.type === 'internal' ? 'rgba(34,211,238,0.1)' : 'rgba(124,58,237,0.1)', color: c.type === 'internal' ? '#22D3EE' : '#A78BFA', border: `1px solid ${c.type === 'internal' ? 'rgba(34,211,238,0.25)' : 'rgba(124,58,237,0.2)'}` }}>
                    {c.type === 'internal' ? 'INTERNO' : 'CLIENTE'}
                  </span>
                </div>
              </div>
              <button type="button" onClick={(e) => { e.stopPropagation(); deleteClient(c.id); }} title="Remover" style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer', padding: 4 }}>
                &times;
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                <MapPin style={{ width: 12, height: 12, flexShrink: 0, color: 'rgba(167,139,250,0.5)' }} /> {c.location}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                <Users style={{ width: 12, height: 12, flexShrink: 0, color: 'rgba(167,139,250,0.5)' }} /> {c.contact}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Simple form modal */}
      {showForm && (
        <div onClick={() => setShowForm(false)} style={{ position: 'fixed', inset: 0, zIndex: 9200, background: 'rgba(3,4,12,0.8)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 440, borderRadius: 20, background: 'rgba(7,8,20,0.97)', border: '1px solid rgba(124,58,237,0.3)', padding: '1.5rem', boxShadow: '0 32px 80px rgba(0,0,0,0.8)' }}>
            <h3 style={{ margin: '0 0 1rem', fontSize: '1rem', fontWeight: 800, color: '#fff' }}>Novo Cliente</h3>
            
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Nome</label>
              <input value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="Ex: Alpha Telecom" style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Tipo</label>
              <select value={formData.type || 'client'} onChange={e => setFormData({ ...formData, type: e.target.value as 'client'|'internal' })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
                <option value="client">Cliente</option>
                <option value="internal">Interno (Ajust)</option>
              </select>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Localização</label>
              <input value={formData.location || ''} onChange={e => setFormData({ ...formData, location: e.target.value })} placeholder="Ex: São Paulo, SP" style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Responsável</label>
              <input value={formData.contact || ''} onChange={e => setFormData({ ...formData, contact: e.target.value })} placeholder="Ex: Carlos Mendes" style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ flex: 1, padding: '9px', borderRadius: 9, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: 13 }}>Cancelar</button>
              <button type="button" onClick={handleSave} style={{ flex: 1, padding: '9px', borderRadius: 9, background: 'linear-gradient(135deg,#7C3AED,#2563EB)', border: '1px solid rgba(167,139,250,0.3)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
