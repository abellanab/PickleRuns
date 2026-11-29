import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type QueuePanelState = {
  // Persisted lg+ preference: full queue in place.
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  // Transient md drawer; never persisted so a tablet never opens it unprompted.
  drawerOpen: boolean;
  setDrawerOpen: (drawerOpen: boolean) => void;
};

// skipHydration: the persisted value is applied in an effect so the first client
// render always matches the server (collapsed).
export const useQueuePanelStore = create<QueuePanelState>()(
  persist(
    (set) => ({
      expanded: false,
      setExpanded: (expanded) => set({ expanded }),
      drawerOpen: false,
      setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
    }),
    {
      name: "pickleruns:queue-panel",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ expanded: state.expanded }),
      skipHydration: true,
    },
  ),
);

export function useHydrateQueuePanel() {
  useEffect(() => {
    void useQueuePanelStore.persist.rehydrate();
  }, []);
}
