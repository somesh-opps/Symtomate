import { create } from "zustand";
import { persist } from "zustand/middleware";

export type User = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

type AuthState = {
  user: User | null;
  isAuthenticated: boolean;
  signUp: (name: string, email: string) => User;
  logIn: (email: string, name?: string) => User;
  logOut: () => void;
  updateName: (name: string) => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      signUp: (name, email) => {
        const user: User = {
          id: crypto.randomUUID(),
          name,
          email,
          createdAt: new Date().toISOString(),
        };
        set({ user, isAuthenticated: true });
        return user;
      },
      logIn: (email, name) => {
        const existing = get().user;
        const user: User =
          existing && existing.email === email
            ? existing
            : {
                id: crypto.randomUUID(),
                name: name || email.split("@")[0],
                email,
                createdAt: new Date().toISOString(),
              };
        set({ user, isAuthenticated: true });
        return user;
      },
      logOut: () => set({ user: null, isAuthenticated: false }),
      updateName: (name) => {
        const u = get().user;
        if (u) set({ user: { ...u, name } });
      },
    }),
    { name: "symtomate-auth" },
  ),
);
