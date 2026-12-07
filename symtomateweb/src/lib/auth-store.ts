import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ApiService } from "@/lib/api-service";

export type User = {
  userId: string;
  name: string;
  email: string;
  profileImage?: string;
  createdAt: string;
};

type AuthResult = {
  success: boolean;
  message: string;
  user?: User;
};

type AuthState = {
  user: User | null;
  isAuthenticated: boolean;
  signUp: (name: string, email: string, password: string, confirmPassword: string) => Promise<AuthResult>;
  logIn: (email: string, password: string) => Promise<AuthResult>;
  logOut: () => void;
  updateName: (name: string) => void;
};

function mapBackendUser(raw: {
  user_id: string;
  name: string;
  email: string;
  profile_image?: string;
  created_at?: string | null;
}): User {
  return {
    userId: raw.user_id,
    name: raw.name,
    email: raw.email,
    profileImage: raw.profile_image || "",
    createdAt: raw.created_at || new Date().toISOString(),
  };
}

const FORCE_NEW_CHAT_KEY = "symtomate-force-new-chat";

function markForceNewChatOnNextOpen() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(FORCE_NEW_CHAT_KEY, "1");
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      signUp: async (name, email, password, confirmPassword) => {
        const response = await ApiService.signup({
          name,
          email,
          password,
          confirm_password: confirmPassword,
        });

        if (!response.success || !response.data.user) {
          return { success: false, message: response.message };
        }

        const user = mapBackendUser(response.data.user);
        set({ user, isAuthenticated: true });
        markForceNewChatOnNextOpen();
        return { success: true, message: response.message, user };
      },
      logIn: async (email, password) => {
        const response = await ApiService.login({ email, password });

        if (!response.success || !response.data.user) {
          return { success: false, message: response.message };
        }

        const user = mapBackendUser(response.data.user);
        set({ user, isAuthenticated: true });
        markForceNewChatOnNextOpen();
        return { success: true, message: response.message, user };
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
