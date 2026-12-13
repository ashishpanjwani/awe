"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/// The app's floating slate SnackBar.
const Ctx = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((m: string) => {
    clearTimeout(timer.current);
    setMessage(m);
    timer.current = setTimeout(() => setMessage(null), 3200);
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 md:bottom-8"
      >
        {message ? (
          <div className="animate-sheetUp rounded-xl bg-slate px-5 py-3 font-sans text-[15px] font-medium text-white shadow-lg">
            {message}
          </div>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
