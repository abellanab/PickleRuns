import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type QueuePanelState = {
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
};

// skipHydration: the persisted value is applied in an effect so the first client
// render always matches the server (collapsed).
export const useQueuePanelStore = create<QueuePanelState>()(
  persist(
    (set) => ({
      expanded: false,
      setExpanded: (expanded) => set({ expanded }),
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
