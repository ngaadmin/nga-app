"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { LaunchpadSurfaceCopy } from "@/lib/launchpad/content/surface-copy";
import { NO_PAYLOAD_SURFACE } from "@/lib/launchpad/kits/registry";

/** No-payload copy until VentureFlow provides the loaded venture's surface. */
const SurfaceCopyContext = createContext<LaunchpadSurfaceCopy>(NO_PAYLOAD_SURFACE as LaunchpadSurfaceCopy);

export function SurfaceCopyProvider({ value, children }: { value: LaunchpadSurfaceCopy; children: ReactNode }) {
  return <SurfaceCopyContext.Provider value={value}>{children}</SurfaceCopyContext.Provider>;
}

export function useSurfaceCopy(): LaunchpadSurfaceCopy {
  return useContext(SurfaceCopyContext);
}
