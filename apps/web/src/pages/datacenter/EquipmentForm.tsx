import { useState, type ReactElement } from 'react';
import type { Equipment, EquipmentType, EquipmentStatus } from '../../types/datacenter';
import { useDatacenter } from '../../store/DatacenterContext';

interface Props {
  onClose: () => void;
  equipment?: Equipment; // if passed, it's edit mode
}

export function EquipmentForm({ onClose, equipment }: Props): ReactElement {
  const { clients, racks, activeClient, addEquipment, updateEquipment } = useDatacenter();
  const [formData, setFormData] = useState<Partial<Equipment>>(equipment || {
    clientId: activeClient || '',
    status: 'online',
    type: 'server',
    metrics: { cpu: 0, memory: 0, disk: 0, temp: 0, uptime: '0d', ping: 0, rxMbps: 0, txMbps: 0 },
    position: { x: 100, y: 100 },
    snmp: { community: 'public', version: 'v2c', port: 161 }
  });

  const clientRacks = racks.filter(r => r.clientId === formData.clientId);

  const handleSave = () => {
    if (!formData.name || !formData.clientId) return alert('Nome e Cliente são obrigatórios');
    
    if (equipment) {
      updateEquipment({ ...equipment, ...formData } as Equipment);
    } else {
      addEquipment({
        ...formData,
        id: `eq-${Date.now()}`,
        diagramId: formData.diagramId || 'diag-ajust-1', // Default or real diagram ID
      } as Equipment);
    }
    onClose();
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9200, background: 'rgba(3,4,12,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 540, borderRadius: 20, background: 'rgba(7,8,20,0.97)', border: '1px solid rgba(124,58,237,0.3)', padding: '1.5rem', boxShadow: '0 32px 80px rgba(0,0,0,0.8)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 1rem', fontSize: '1rem', fontWeight: 800, color: '#fff' }}>{equipment ? 'Editar Equipamento' : 'Novo Equipamento'}</h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Nome</label>
            <input value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Hostname</label>
            <input value={formData.hostname || ''} onChange={e => setFormData({ ...formData, hostname: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Endereço IP</label>
            <input value={formData.ip || ''} onChange={e => setFormData({ ...formData, ip: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Cliente</label>
            <select value={formData.clientId || ''} onChange={e => setFormData({ ...formData, clientId: e.target.value, rack: '' })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
              <option value="" disabled>Selecione...</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Tipo</label>
            <select value={formData.type || 'server'} onChange={e => setFormData({ ...formData, type: e.target.value as EquipmentType })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
              <option value="server">Servidor Físico</option>
              <option value="vm">Máquina Virtual</option>
              <option value="hypervisor">Hypervisor</option>
              <option value="switch">Switch</option>
              <option value="router">Roteador</option>
              <option value="firewall">Firewall</option>
              <option value="storage">Storage</option>
            </select>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Status</label>
            <select value={formData.status || 'online'} onChange={e => setFormData({ ...formData, status: e.target.value as EquipmentStatus })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
              <option value="online">Online</option>
              <option value="warning">Atenção</option>
              <option value="critical">Crítico</option>
              <option value="offline">Offline</option>
              <option value="maintenance">Manutenção</option>
            </select>
          </div>
          
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Fabricante</label>
            <input value={formData.manufacturer || ''} onChange={e => setFormData({ ...formData, manufacturer: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Modelo</label>
            <input value={formData.model || ''} onChange={e => setFormData({ ...formData, model: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Rack</label>
            <select value={formData.rack || ''} onChange={e => setFormData({ ...formData, rack: e.target.value })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
              <option value="">Nenhum</option>
              {clientRacks.map(r => <option key={r.id} value={r.name}>{r.name} ({r.capacity}U)</option>)}
            </select>
          </div>
          
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Rack Unit (U)</label>
            <input value={formData.rackUnit || ''} onChange={e => setFormData({ ...formData, rackUnit: e.target.value })} placeholder="Ex: 5 ou 10-12U" style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>
        </div>

        <h3 style={{ margin: '1rem 0', fontSize: '0.9rem', fontWeight: 700, color: '#fff', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem' }}>Monitoramento (SNMP)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Comunidade SNMP</label>
            <input value={formData.snmp?.community || ''} onChange={e => setFormData({ ...formData, snmp: { ...(formData.snmp as any), community: e.target.value } })} placeholder="Ex: public" style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(167,139,250,0.6)', marginBottom: 5, textTransform: 'uppercase' }}>Versão</label>
            <select value={formData.snmp?.version || 'v2c'} onChange={e => setFormData({ ...formData, snmp: { ...(formData.snmp as any), version: e.target.value } })} style={{ width: '100%', padding: '8px 12px', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.22)', borderRadius: 9, color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
              <option value="v1">v1</option>
              <option value="v2c">v2c</option>
              <option value="v3">v3</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={onClose} style={{ flex: 1, padding: '9px', borderRadius: 9, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: 13 }}>Cancelar</button>
          <button type="button" onClick={handleSave} style={{ flex: 1, padding: '9px', borderRadius: 9, background: 'linear-gradient(135deg,#7C3AED,#2563EB)', border: '1px solid rgba(167,139,250,0.3)', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>Salvar</button>
        </div>
      </div>
    </div>
  );
}
