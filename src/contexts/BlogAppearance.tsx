"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  defaultCardAppearance,
  type CardAppearance,
} from "@/constants/appearance";

const SeriesLayoutContext = createContext(defaultCardAppearance.seriesLayout);

export function BlogAppearance({
  value,
  children,
}: {
  value: CardAppearance;
  children: ReactNode;
}) {
  return (
    <SeriesLayoutContext.Provider value={value.seriesLayout}>
      <div
        className="contents"
        data-badge-style={value.badgeStyle}
        data-badge-position={value.badgePosition}
      >
        {children}
      </div>
    </SeriesLayoutContext.Provider>
  );
}

export function useSeriesLayout() {
  return useContext(SeriesLayoutContext);
}
