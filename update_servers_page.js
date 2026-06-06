const fs = require('fs');
let code = fs.readFileSync('apps/web/src/pages/ServersPage.tsx', 'utf-8');

// 1. Imports
code = code.replace(
  "import { Plus, RefreshCw, Search, Server } from 'lucide-react';",
  "import { Plus, RefreshCw, Search, Server, ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';"
);

// 2. States
code = code.replace(
  "  const [search, setSearch] = useState('');\n  const cancelledRef = useRef(false);",
  "  const [search, setSearch] = useState('');\n  const [sortCol, setSortCol] = useState<'name' | 'ip' | 'type' | null>(null);\n  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');\n  const cancelledRef = useRef(false);"
);

// 3. filtered and toggleSort
const filteredOld = `  // Filtered list derived from search
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.host.toLowerCase().includes(q) ||
        s.engine.toLowerCase().includes(q) ||
        s.sshUsername.toLowerCase().includes(q),
    );
  }, [items, search]);`;

const filteredNew = `  // Filtered list derived from search
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let result = items;
    if (q) {
      result = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.host.toLowerCase().includes(q) ||
          s.engine.toLowerCase().includes(q) ||
          s.sshUsername.toLowerCase().includes(q),
      );
    }
    if (sortCol) {
      result = [...result].sort((a, b) => {
        let valA = '';
        let valB = '';
        if (sortCol === 'name') { valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); }
        else if (sortCol === 'ip') { valA = a.host.toLowerCase(); valB = b.host.toLowerCase(); }
        else if (sortCol === 'type') { valA = a.engine.toLowerCase(); valB = b.engine.toLowerCase(); }
        
        if (valA < valB) return sortDir === 'asc' ? -1 : 1;
        if (valA > valB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [items, search, sortCol, sortDir]);

  const toggleSort = (col: 'name' | 'ip' | 'type') => {
    if (sortCol === col) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };`;

code = code.replace(filteredOld, filteredNew);

// 4. Sticky top panel
const topPanelOld = `<div className="flex flex-wrap items-center justify-between gap-3">`;
const topPanelNew = `<div className="sticky top-0 z-30 -mx-2 px-2 py-3 mb-2" style={{ background: 'rgba(5, 13, 30, 0.85)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(56,189,248,0.2)', borderRadius: '0 0 16px 16px' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">`;

code = code.replace(topPanelOld, topPanelNew);
code = code.replace(/<div className="flex flex-wrap gap-2">[\s\S]*?<\/div>\n      <\/div>/, match => match + `\n      </div>`); // close the wrapper div

// 5. Table Container & Header
code = code.replace(
  `      {/* Table */}
      <div
        className="overflow-x-auto rounded-2xl"
        style={{
          background: 'rgba(5, 13, 30, 0.6)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(56,189,248,0.1)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.4)',
        }}
      >`,
  `      {/* Table */}
      <div
        className="overflow-x-auto overflow-y-auto rounded-2xl custom-scrollbar"
        style={{
          maxHeight: 'calc(100vh - 180px)',
          background: 'rgba(5, 13, 30, 0.6)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(56,189,248,0.1)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.4)',
        }}
      >`
);

// 6. Header items
const headerOld = `        <div
          className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_52px] gap-3 px-5 py-3 text-[11px] font-bold uppercase tracking-wide"
          style={{
            borderBottom: '1px solid rgba(56,189,248,0.08)',
            color: 'rgba(56,189,248,0.5)',
          }}
        >
          <span>Nome</span>
          <span>Host · SSH</span>
          <span>Acesso</span>
          <span>Papel</span>
          <span>Motor</span>
          <span>Auth</span>
          <span>SSH</span>
          <span>Resolução DNS</span>
          <span>Backup auto</span>
          <span />
        </div>`;

const headerNew = `        <div
          className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_52px] gap-3 px-5 py-3 text-[11px] font-bold uppercase tracking-wide sticky top-0 z-20"
          style={{
            background: 'rgba(5, 13, 30, 0.95)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid rgba(56,189,248,0.15)',
            color: 'rgba(56,189,248,0.5)',
          }}
        >
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('name')}>
            Nome {sortCol === 'name' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('ip')}>
            Host · SSH {sortCol === 'ip' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span>Acesso</span>
          <span>Papel</span>
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('type')}>
            Motor {sortCol === 'type' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span>Auth</span>
          <span>SSH</span>
          <span>Resolução DNS</span>
          <span>Backup auto</span>
          <span />
        </div>`;

code = code.replace(headerOld, headerNew);

fs.writeFileSync('apps/web/src/pages/ServersPage.tsx', code);
console.log("Updated ServersPage.tsx");
