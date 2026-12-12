import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface SheetDepthContextValue {
  hasOpenSheet: boolean;
  registerSheet: () => () => void;
}

const SheetDepthContext = createContext<SheetDepthContextValue>({
  hasOpenSheet: false,
  registerSheet: () => () => {},
});

export function SheetDepthProvider({ children }: { children: ReactNode }) {
  const [openCount, setOpenCount] = useState(0);

  const registerSheet = useCallback(() => {
    setOpenCount((c) => c + 1);
    return () => {
      setOpenCount((c) => Math.max(0, c - 1));
    };
  }, []);

  const value = useMemo(
    () => ({ hasOpenSheet: openCount > 0, registerSheet }),
    [openCount, registerSheet]
  );

  return (
    <SheetDepthContext.Provider value={value}>
      {children}
    </SheetDepthContext.Provider>
  );
}

export function useSheetDepth() {
  return useContext(SheetDepthContext);
}

export function useRegisterOpenSheet(open: boolean) {
  const { registerSheet } = useSheetDepth();
  useEffect(() => {
    if (!open) return;
    return registerSheet();
  }, [open, registerSheet]);
}
