import { useEffect, useRef, useCallback, useState, type ReactElement } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import type { Equipment, Connection } from '../../types/datacenter';
import { useDatacenter } from '../../store/DatacenterContext';

interface Props {
  equipment: Equipment[];
  connections: Connection[];
  selectedId: string | null;
  onSelect: (e: Equipment | null) => void;
  onExpand: (e: Equipment) => void;
}

const NODE_W = 168;
const NODE_H = 76;

function statusColor(s: string) {
  if (s === 'online') return '#22C55E';
  if (s === 'warning') return '#FACC15';
  if (s === 'critical') return '#EF4444';
  if (s === 'maintenance') return '#3B82F6';
  return '#6B7280';
}

function connColor(type: string) {
  if (type === 'fiber') return '#22D3EE';
  if (type === 'copper') return '#FACC15';
  if (type === 'vpn') return '#22C55E';
  if (type === 'internet') return '#A78BFA';
  if (type === 'mpls') return '#F97316';
  return 'rgba(255,255,255,0.25)';
}

function eqLabel(type: string) {
  const labels: Record<string, string> = {
    server: 'SERVER', hypervisor: 'HYPERVISOR', vm: 'VM',
    'switch-core': 'CORE SW', switch: 'SWITCH', router: 'ROUTER',
    firewall: 'FIREWALL', storage: 'STORAGE', olt: 'OLT',
    onu: 'ONU', bng: 'BNG', cloud: 'CLOUD', ups: 'UPS', rack: 'RACK',
  };
  return labels[type] ?? type.toUpperCase();
}

export function DcDiagram({ equipment, connections, selectedId, onSelect, onExpand }: Props): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const { updateEquipment } = useDatacenter();
  const [pan, setPan] = useState({ x: 80, y: 60 });
  const [zoom, setZoom] = useState(0.9);
  
  // Pan and drag state
  const isPanning = useRef(false);
  const draggingNode = useRef<string | null>(null);
  const dragStart = useRef({ x: 0, y: 0, eqX: 0, eqY: 0 });
  const lastMouse = useRef({ x: 0, y: 0 });

  // Update local equipment state visually while dragging before saving
  const [localEq, setLocalEq] = useState<Equipment[]>(equipment);
  useEffect(() => { setLocalEq(equipment); }, [equipment]);

  // Pan on canvas drag
  const onCanvasDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-node]')) return;
    isPanning.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.style.cursor = 'grabbing';
    onSelect(null);
  };

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (draggingNode.current) {
      const dxScreen = (e.clientX - dragStart.current.x) / zoom;
      const dyScreen = (e.clientY - dragStart.current.y) / zoom;
      
      // Inverse isometric projection mapping
      // Canvas is rotated X(60deg) and Z(-45deg). 
      // 1. Un-scale Y (since rotateX(60deg) compresses Y by cos(60) = 0.5)
      const dyUnproj = dyScreen * 2;
      const dxUnproj = dxScreen;
      // 2. Un-rotate Z (-45deg -> +45deg)
      const angle = 45 * Math.PI / 180;
      const dx = dxUnproj * Math.cos(angle) - dyUnproj * Math.sin(angle);
      const dy = dxUnproj * Math.sin(angle) + dyUnproj * Math.cos(angle);

      setLocalEq(prev => prev.map(eq => 
        eq.id === draggingNode.current 
          ? { ...eq, position: { x: dragStart.current.eqX + dx, y: dragStart.current.eqY + dy } }
          : eq
      ));
      return;
    }
    if (!isPanning.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setPan(p => ({ x: p.x + dx, y: p.y + dy }));
  }, [zoom]);

  const onMouseUp = useCallback(() => {
    isPanning.current = false;
    if (containerRef.current) containerRef.current.style.cursor = 'grab';
    
    if (draggingNode.current) {
      const eq = localEq.find(e => e.id === draggingNode.current);
      if (eq) updateEquipment(eq); // Save position to context
      draggingNode.current = null;
    }
  }, [localEq, updateEquipment]);

  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    setZoom(z => Math.max(0.3, Math.min(2.5, z * (e.deltaY > 0 ? 0.92 : 1.08))));
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [onWheel, onMouseMove, onMouseUp]);

  const VIRTUAL_W = 1800;
  const VIRTUAL_H = 1200;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {/* Zoom controls */}
      <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          { icon: <ZoomIn style={{ width: 15, height: 15 }} />, action: () => setZoom(z => Math.min(2.5, z * 1.15)) },
          { icon: <ZoomOut style={{ width: 15, height: 15 }} />, action: () => setZoom(z => Math.max(0.3, z * 0.87)) },
          { icon: <Maximize2 style={{ width: 14, height: 14 }} />, action: () => { setPan({ x: 80, y: 60 }); setZoom(0.9); } },
        ].map((btn, i) => (
          <button key={i} type="button" onClick={btn.action} style={{ width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,11,26,0.9)', border: '1px solid rgba(124,58,237,0.25)', color: '#A78BFA', cursor: 'pointer', backdropFilter: 'blur(8px)' }}>
            {btn.icon}
          </button>
        ))}
      </div>

      {/* Zoom label */}
      <div style={{ position: 'absolute', bottom: 12, right: 12, zIndex: 10, fontSize: 10, color: 'rgba(167,139,250,0.5)', fontFamily: 'monospace', background: 'rgba(9,11,26,0.7)', borderRadius: 6, padding: '3px 8px', border: '1px solid rgba(124,58,237,0.15)' }}>
        {Math.round(zoom * 100)}%
      </div>

      {/* Legend */}
      <div style={{ position: 'absolute', bottom: 12, left: 12, zIndex: 10, display: 'flex', gap: 12, background: 'rgba(9,11,26,0.85)', borderRadius: 10, padding: '6px 12px', border: '1px solid rgba(124,58,237,0.15)', backdropFilter: 'blur(8px)', flexWrap: 'wrap' }}>
        {[['#22D3EE', 'Fibra'], ['#FACC15', 'Cobre'], ['#A78BFA', 'Internet'], ['#22C55E', 'VPN']].map(([c, l]) => (
          <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'rgba(255,255,255,0.45)' }}>
            <div style={{ width: 20, height: 2, borderRadius: 1, background: c as string, boxShadow: `0 0 4px ${c}` }} />
            {l}
          </div>
        ))}
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        onMouseDown={onCanvasDown}
        style={{
          width: '100%', height: '100%',
          background: `radial-gradient(ellipse at 50% 50%, rgba(124,58,237,0.08) 0%, transparent 60%), #050510`,
          cursor: 'grab', position: 'relative',
          perspective: 2000,
        }}
      >
        {/* Virtual canvas (Isometric 3D) */}
        <div style={{ 
          position: 'absolute', top: '50%', left: '50%', 
          transformStyle: 'preserve-3d',
          transform: `translate(-50%, -50%) translate(${pan.x}px,${pan.y}px) scale(${zoom}) rotateX(60deg) rotateZ(-45deg)`, 
          width: VIRTUAL_W, height: VIRTUAL_H 
        }}>
          
          {/* Grid SVG */}
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', transform: 'translateZ(-1px)' }}>
            <defs>
              <pattern id="dc-grid" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(124,58,237,0.15)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dc-grid)" />
            <rect width="100%" height="100%" fill="none" stroke="rgba(124,58,237,0.3)" strokeWidth="4" />
          </svg>

          {/* SVG connections */}
          <svg style={{ position: 'absolute', inset: 0, width: VIRTUAL_W, height: VIRTUAL_H, pointerEvents: 'none', overflow: 'visible' }}>
            <defs>
              {connections.map(c => (
                <filter key={`f-${c.id}`} id={`glow-${c.id}`}>
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
              ))}
            </defs>
            {connections.map(conn => {
              const from = localEq.find(e => e.id === conn.fromId);
              const to = localEq.find(e => e.id === conn.toId);
              if (!from || !to) return null;
              const x1 = from.position.x + NODE_W / 2;
              const y1 = from.position.y + NODE_H / 2;
              const x2 = to.position.x + NODE_W / 2;
              const y2 = to.position.y + NODE_H / 2;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              const col = connColor(conn.type);
              const dash = conn.type === 'logical' ? '6,4' : conn.type === 'vpn' ? '8,4' : undefined;
              return (
                <g key={conn.id}>
                  <path d={`M${x1},${y1} Q${mx},${my - 30} ${x2},${y2}`} fill="none" stroke={col} strokeWidth={1.5} strokeOpacity={0.5} strokeDasharray={dash} filter={`url(#glow-${conn.id})`} />
                  {conn.label && (
                    <text x={mx} y={my - 35} textAnchor="middle" fill={col} fontSize={9} fontWeight="600" opacity={0.7}>{conn.label}</text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Equipment nodes */}
          {localEq.map(eq => {
            const sc = statusColor(eq.status);
            const isSelected = eq.id === selectedId;
            return (
              <div
                key={eq.id}
                data-node="1"
                onClick={e => { e.stopPropagation(); onSelect(eq); }}
                onDoubleClick={e => { e.stopPropagation(); onExpand(eq); }}
                onMouseDown={e => {
                  e.stopPropagation();
                  onSelect(eq);
                  draggingNode.current = eq.id;
                  dragStart.current = { x: e.clientX, y: e.clientY, eqX: eq.position.x, eqY: eq.position.y };
                }}
                style={{
                  position: 'absolute',
                  left: eq.position.x, top: eq.position.y,
                  width: NODE_W, height: NODE_H,
                  borderRadius: 8,
                  background: isSelected ? 'rgba(124,58,237,0.4)' : 'rgba(9,11,26,0.95)',
                  backdropFilter: 'blur(12px)',
                  border: `1px solid ${isSelected ? sc : `${sc}40`}`,
                  boxShadow: isSelected
                    ? `0 0 30px ${sc}60, 0 20px 40px rgba(0,0,0,0.8)`
                    : `0 0 12px ${sc}20, 0 10px 20px rgba(0,0,0,0.6)`,
                  cursor: 'pointer',
                  transition: 'border-color 0.2s, box-shadow 0.2s, background 0.2s, transform 0.1s',
                  display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '8px 12px', gap: 4,
                  userSelect: 'none',
                  transformStyle: 'preserve-3d',
                  // Elevate from floor
                  transform: `translateZ(${draggingNode.current === eq.id ? 40 : 10}px)`,
                }}
                onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.border = `1px solid ${sc}80`; }}
                onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.border = `1px solid ${sc}40`; }}
              >
                {/* 3D Side Faces */}
                <div style={{ position: 'absolute', right: -10, top: 5, width: 10, height: '100%', background: isSelected ? 'rgba(90,40,180,0.8)' : 'rgba(5,6,15,0.95)', transformOrigin: 'left', transform: 'rotateY(90deg)', border: `1px solid ${sc}40`, borderLeft: 'none', borderRadius: '0 8px 8px 0' }} />
                <div style={{ position: 'absolute', left: 5, bottom: -10, width: '100%', height: 10, background: isSelected ? 'rgba(90,40,180,0.6)' : 'rgba(4,5,12,0.95)', transformOrigin: 'top', transform: 'rotateX(-90deg)', border: `1px solid ${sc}40`, borderTop: 'none', borderRadius: '0 0 8px 8px' }} />

                {/* Status dot + type label */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.08em', color: 'rgba(167,139,250,0.55)', textTransform: 'uppercase' }}>{eqLabel(eq.type)}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: sc, boxShadow: `0 0 6px ${sc}`, animation: eq.status === 'critical' ? 'neon-pulse 1s infinite' : eq.status === 'warning' ? 'neon-pulse 2s infinite' : 'none' }} />
                  </div>
                </div>
                {/* Name */}
                <div style={{ fontSize: 12, fontWeight: 800, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eq.name}</div>
                {/* IP + metrics */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace' }}>{eq.ip}</span>
                  <div style={{ display: 'flex', gap: 8, fontSize: 9, color: 'rgba(255,255,255,0.4)' }}>
                    <span>CPU <span style={{ color: eq.metrics.cpu > 80 ? '#EF4444' : sc }}>{eq.metrics.cpu}%</span></span>
                    <span>MEM <span style={{ color: eq.metrics.memory > 85 ? '#EF4444' : '#22D3EE' }}>{eq.metrics.memory}%</span></span>
                  </div>
                </div>
                {/* Top glow line */}
                {isSelected && <div style={{ position: 'absolute', top: 0, left: 16, right: 16, height: 1, background: `linear-gradient(90deg, transparent, ${sc}90, transparent)` }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
