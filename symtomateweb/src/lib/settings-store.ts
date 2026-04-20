import { create } from "zustand";
import { persist } from "zustand/middleware";

type Settings = {
  pushNotifications: boolean;
  soundEffects: boolean;
  saveHistory: boolean;
  biometricLock: boolean;
};

type SettingsState = Settings & {
  toggle: (key: keyof Settings) => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      pushNotifications: true,
      soundEffects: false,
      saveHistory: true,
      biometricLock: false,
      toggle: (key) => set({ [key]: !get()[key] } as Partial<SettingsState>),
    }),
    { name: "symtomate-settings" },
  ),
);
