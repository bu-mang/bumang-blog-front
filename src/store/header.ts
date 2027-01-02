// lib/store/useAuthStore.ts
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

const headerBorder = "hsl(var(--border))";

interface HeaderState {
  animState: "ANIM" | "MIN" | "MAX";
  borderBottom: string | undefined | null;
  backgroundColor: string | undefined | null;
  letterColor: string;
}

interface HeaderAction {
  setAnimState: (v: "ANIM" | "MIN" | "MAX") => void;
  setBorderBottom: (v: string | undefined | null) => void;
  setBackgroundColor: (v: string | undefined | null) => void;
  setDefaultSetting: () => void;
  setLetterColor: (v: string) => void;
}

export const useHeaderStore = create<HeaderState & HeaderAction>()(
  immer((set) => ({
    animState: "ANIM",
    borderBottom: headerBorder,
    backgroundColor: "bg-transparent",
    letterColor: "hsl(var(--wordmark))",

    setLetterColor: (letterColor: string) => {
      set((state) => {
        state.letterColor = letterColor;
      });
    },

    setAnimState: (animState: "ANIM" | "MIN" | "MAX") => {
      set((state) => {
        state.animState = animState;
      });
    },
    setDefaultSetting: () => {
      set((state) => {
        state.borderBottom = headerBorder;
        state.backgroundColor = "bg-background";
      });
    },
    setBorderBottom: (borderBottom: string | undefined | null) =>
      set((state) => {
        state.borderBottom = borderBottom;
      }),
    setBackgroundColor: (backgroundColor: string | undefined | null) =>
      set((state) => {
        if (typeof backgroundColor === "string") {
          state.backgroundColor = backgroundColor;
          return;
        }

        state.backgroundColor = "bg-transparent";
      }),
  })),
);
