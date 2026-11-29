"use client";

import { useEffect, useState } from "react";

const MD_UP_QUERY = "(min-width: 768px)";

export function useIsMdUp(): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(MD_UP_QUERY);
    const sync = () => setMatches(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  return matches;
}
