import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
};

type ChatState = {
  sessions: ChatSession[];
  activeSessionId: string | null;
  newSession: () => string;
  setActive: (id: string) => void;
  addMessage: (sessionId: string, msg: Omit<ChatMessage, "id" | "createdAt">) => ChatMessage;
  updateMessage: (sessionId: string, messageId: string, content: string) => void;
  renameSession: (id: string, title: string) => void;
  deleteSession: (id: string) => void;
  clearAll: () => void;
};

function makeTitle(content: string): string {
  const t = content.trim().replace(/\s+/g, " ");
  return t.length > 42 ? t.slice(0, 42) + "…" : t || "New conversation";
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      newSession: () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const session: ChatSession = {
          id,
          title: "New conversation",
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        set({ sessions: [session, ...get().sessions], activeSessionId: id });
        return id;
      },
      setActive: (id) => set({ activeSessionId: id }),
      addMessage: (sessionId, msg) => {
        const message: ChatMessage = {
          ...msg,
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
        };
        set({
          sessions: get().sessions.map((s) => {
            if (s.id !== sessionId) return s;
            const isFirstUserMsg =
              msg.role === "user" && s.messages.filter((m) => m.role === "user").length === 0;
            return {
              ...s,
              title: isFirstUserMsg ? makeTitle(msg.content) : s.title,
              messages: [...s.messages, message],
              updatedAt: new Date().toISOString(),
            };
          }),
        });
        return message;
      },
      updateMessage: (sessionId, messageId, content) => {
        set({
          sessions: get().sessions.map((s) =>
            s.id !== sessionId
              ? s
              : {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, content } : m,
                  ),
                  updatedAt: new Date().toISOString(),
                },
          ),
        });
      },
      renameSession: (id, title) =>
        set({
          sessions: get().sessions.map((s) => (s.id === id ? { ...s, title } : s)),
        }),
      deleteSession: (id) => {
        const remaining = get().sessions.filter((s) => s.id !== id);
        set({
          sessions: remaining,
          activeSessionId:
            get().activeSessionId === id
              ? remaining[0]?.id ?? null
              : get().activeSessionId,
        });
      },
      clearAll: () => set({ sessions: [], activeSessionId: null }),
    }),
    { name: "symtomate-chats" },
  ),
);
