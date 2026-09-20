"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useBatches, useRunway } from "./hooks";
import type { Runway } from "./types";

interface AppState {
  runway: Runway | null;
  runwayError: string | null;
  refreshRunway: () => void;
  latestBatchId: string | null;
}

const Ctx = createContext<AppState | null>(null);

/// The runway counts drive both the sidebar badges and the runway screen, so
/// they are fetched once here rather than by each consumer. `refreshRunway`
/// exists because publishing changes the numbers and the screen that did it
/// is not the only one showing them.
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [tick, setTick] = useState(0);
  const { runway, error } = useRunway(tick);
  const batches = useBatches(1);

  const refreshRunway = useCallback(() => setTick((t) => t + 1), []);

  return (
    <Ctx.Provider
      value={{
        runway,
        runwayError: error,
        refreshRunway,
        latestBatchId: batches?.[0]?.id ?? null,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
