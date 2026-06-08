import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Client, Diagram, Equipment, Connection, Rack } from '../types/datacenter';

interface DatacenterContextData {
  clients: Client[];
  diagrams: Diagram[];
  equipment: Equipment[];
  connections: Connection[];
  racks: Rack[];
  activeClient: string | null;
  setActiveClient: (id: string | null) => void;
  addClient: (c: Client) => void;
  updateClient: (c: Client) => void;
  deleteClient: (id: string) => void;
  addEquipment: (e: Equipment) => void;
  updateEquipment: (e: Equipment) => void;
  deleteEquipment: (id: string) => void;
  addConnection: (c: Connection) => void;
  deleteConnection: (id: string) => void;
  addRack: (r: Rack) => void;
  updateRack: (r: Rack) => void;
  deleteRack: (id: string) => void;
  pollSnmp: (equipmentId: string) => Promise<void>;
}

const DatacenterContext = createContext<DatacenterContextData | null>(null);

export function useDatacenter() {
  const ctx = useContext(DatacenterContext);
  if (!ctx) throw new Error('useDatacenter must be used within a DatacenterProvider');
  return ctx;
}

export function DatacenterProvider({ children }: { children: ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [diagrams, setDiagrams] = useState<Diagram[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [racks, setRacks] = useState<Rack[]>([]);
  const [activeClient, setActiveClient] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Carregar do localStorage
  useEffect(() => {
    const savedClients = localStorage.getItem('@soc:datacenter_v2_clients');
    const savedDiagrams = localStorage.getItem('@soc:datacenter_v2_diagrams');
    const savedEq = localStorage.getItem('@soc:datacenter_v2_equipment');
    const savedConn = localStorage.getItem('@soc:datacenter_v2_connections');
    const savedRacks = localStorage.getItem('@soc:datacenter_v2_racks');

    if (savedClients) {
      setClients(JSON.parse(savedClients) as Client[]);
      setDiagrams(JSON.parse(savedDiagrams || '[]') as Diagram[]);
      setEquipment(JSON.parse(savedEq || '[]') as Equipment[]);
      setConnections(JSON.parse(savedConn || '[]') as Connection[]);
      setRacks(JSON.parse(savedRacks || '[]') as Rack[]);
    } else {
      setClients([]);
      setDiagrams([]);
      setEquipment([]);
      setConnections([]);
      setRacks([]);
    }
    setIsLoaded(true);
  }, []);

  // Salvar no localStorage sempre que o state mudar
  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem('@soc:datacenter_v2_clients', JSON.stringify(clients));
    localStorage.setItem('@soc:datacenter_v2_diagrams', JSON.stringify(diagrams));
    localStorage.setItem('@soc:datacenter_v2_equipment', JSON.stringify(equipment));
    localStorage.setItem('@soc:datacenter_v2_connections', JSON.stringify(connections));
    localStorage.setItem('@soc:datacenter_v2_racks', JSON.stringify(racks));
  }, [clients, diagrams, equipment, connections, racks, isLoaded]);

  const addClient = (c: Client) => setClients(prev => [...prev, c]);
  const updateClient = (c: Client) => setClients(prev => prev.map(x => x.id === c.id ? c : x));
  const deleteClient = (id: string) => setClients(prev => prev.filter(x => x.id !== id));

  const addEquipment = (e: Equipment) => setEquipment(prev => [...prev, e]);
  const updateEquipment = (e: Equipment) => setEquipment(prev => prev.map(x => x.id === e.id ? e : x));
  const deleteEquipment = (id: string) => setEquipment(prev => prev.filter(x => x.id !== id));

  const addRack = (r: Rack) => setRacks(prev => [...prev, r]);
  const updateRack = (r: Rack) => setRacks(prev => prev.map(x => x.id === r.id ? r : x));
  const deleteRack = (id: string) => setRacks(prev => prev.filter(x => x.id !== id));

  const addConnection = (c: Connection) => setConnections(prev => [...prev, c]);
  const deleteConnection = (id: string) => setConnections(prev => prev.filter(x => x.id !== id));

  const pollSnmp = async (eqId: string) => {
    const eq = equipment.find(e => e.id === eqId);
    if (!eq || !eq.snmp || !eq.snmp.community) return;
    
    try {
      const res = await fetch('http://192.168.179.33:8080/api/datacenter/snmp/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: eq.ip, community: eq.snmp.community, version: eq.snmp.version })
      });
      const data = await res.json();
      if (data.success && data.data) {
        setEquipment(prev => prev.map(x => {
          if (x.id !== eqId) return x;
          return {
            ...x,
            hostname: data.data.sysName,
            os: data.data.sysDescr.substring(0, 50) + '...',
            metrics: {
              ...x.metrics,
              uptime: data.data.sysUpTime,
              cpu: data.data.cpu,
              memory: data.data.memory
            }
          };
        }));
      }
    } catch (err) {
      console.error('Failed to poll SNMP', err);
    }
  };

  if (!isLoaded) return null; // Prevenir hidratação vazia

  return (
    <DatacenterContext.Provider value={{
      clients, diagrams, equipment, connections, racks, activeClient, setActiveClient,
      addClient, updateClient, deleteClient,
      addEquipment, updateEquipment, deleteEquipment,
      addConnection, deleteConnection,
      addRack, updateRack, deleteRack,
      pollSnmp
    }}>
      {children}
    </DatacenterContext.Provider>
  );
}
