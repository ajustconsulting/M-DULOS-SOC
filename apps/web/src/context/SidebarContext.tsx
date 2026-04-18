import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

const STORAGE_KEY_INNER = 'dns_sidebar_inner_open';
const STORAGE_KEY_RAIL = 'dns_sidebar_rail_open';

type SidebarCtx = {
  innerOpen: boolean;
  railOpen: boolean;
  setInnerOpen: (v: boolean) => void;
  setRailOpen: (v: boolean) => void;
  toggleInner: () => void;
  toggleRail: () => void;
};

const SidebarContext = createContext<SidebarCtx | null>(null);

export function SidebarProvider({ children }: { children: ReactNode }): ReactElement {
  const [innerOpen, setInnerOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_INNER) !== '0';
    } catch {
      return true;
    }
  });
  const [railOpen, setRailOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_RAIL) !== '0';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INNER, innerOpen ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [innerOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RAIL, railOpen ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [railOpen]);

  const toggleInner = (): void => setInnerOpen((o) => !o);
  const toggleRail = (): void =>
    setRailOpen((open) => {
      const next = !open;
      if (next) setInnerOpen(true);
      return next;
    });

  const value = useMemo(
    () => ({ innerOpen, railOpen, setInnerOpen, setRailOpen, toggleInner, toggleRail }),
    [innerOpen, railOpen],
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar(): SidebarCtx {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error('useSidebar fora de SidebarProvider');
  return ctx;
}
