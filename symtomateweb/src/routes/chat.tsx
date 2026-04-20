import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { ChatSidebar } from "@/components/ChatSidebar";
import { MessageBubble } from "@/components/MessageBubble";
import { Button } from "@/components/ui/button";
import { useChatStore } from "@/lib/chat-store";
import { useAuthStore } from "@/lib/auth-store";
import {
  Menu,
  Send,
  Mic,
  Paperclip,
  Settings as SettingsIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { generateLocalReply } from "@/lib/local-chat-reply";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Chat — Symtomate" },
      { name: "description", content: "Talk with Symtomate about your symptoms." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <ChatPage />
    </RequireAuth>
  ),
});

const SUGGESTIONS = [
  "I have a sore throat and mild fever",
  "Persistent headache for 3 days",
  "Stomach pain after meals",
  "Trouble sleeping for a week",
];

function ChatPage() {
  const sessions = useChatStore((s) => s.sessions);
  const activeId = useChatStore((s) => s.activeSessionId);
  const newSession = useChatStore((s) => s.newSession);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const user = useAuthStore((s) => s.user);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Ensure there's always an active session
  useEffect(() => {
    if (!activeId && sessions.length === 0) {
      newSession();
    } else if (!activeId && sessions.length > 0) {
      useChatStore.getState().setActive(sessions[0].id);
    }
  }, [activeId, sessions, newSession]);

  const active = sessions.find((s) => s.id === activeId) ?? null;

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [active?.messages.length, sending]);

  // Auto-grow textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [input]);

  const handleSend = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending || !active) return;

    setInput("");
    setSending(true);

    addMessage(active.id, { role: "user", content: text });

    // Add a pending assistant placeholder
    const pending = addMessage(active.id, { role: "assistant", content: "" });

    try {
      const reply = await new Promise<string>((resolve) => {
        window.setTimeout(() => resolve(generateLocalReply(text)), 250);
      });

      updateMessage(active.id, pending.id, reply);
    } catch (err) {
      console.error(err);
      updateMessage(
        active.id,
        pending.id,
        "> ⚠️ **Something went wrong**\n\nPlease try again in a moment.",
      );
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <ChatSidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary md:hidden"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="truncate text-sm font-medium">
              {active?.title || "New conversation"}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              className="hidden h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary sm:flex"
              aria-label="Settings"
            >
              <SettingsIcon size={16} />
            </Link>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary"
              title={user?.name}
            >
              {(user?.name || "?")[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
            {!active || active.messages.length === 0 ? (
              <WelcomeState onPick={(t) => handleSend(t)} />
            ) : (
              <div className="space-y-5">
                {active.messages.map((m, i) => (
                  <MessageBubble
                    key={m.id}
                    role={m.role}
                    content={m.content}
                    pending={
                      sending &&
                      i === active.messages.length - 1 &&
                      m.role === "assistant"
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-border bg-background/80 px-3 pb-4 pt-3 backdrop-blur-md sm:px-5">
          <div className="mx-auto max-w-3xl">
            <div className="glass-strong flex items-end gap-1.5 rounded-2xl p-2">
              <button
                aria-label="Attach image"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => toast.info("Image upload coming soon")}
              >
                <Paperclip size={16} />
              </button>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="Describe what you're feeling…"
                className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
                disabled={sending}
              />
              <button
                aria-label="Voice input"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => toast.info("Voice input coming soon")}
              >
                <Mic size={16} />
              </button>
              <Button
                size="icon"
                onClick={() => handleSend()}
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="h-9 w-9 shrink-0"
              >
                <Send size={15} />
              </Button>
            </div>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              Symtomate is informational only and is not a diagnosis tool.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function WelcomeState({ onPick }: { onPick: (t: string) => void }) {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="anim-slide-up mx-auto flex max-w-2xl flex-col items-center pt-10 text-center sm:pt-16">
      <div
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-primary/10 text-primary"
        style={{ boxShadow: "var(--shadow-glow)" }}
      >
        <span className="text-xl">✦</span>
      </div>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Hi{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. How are you feeling?
      </h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Describe your symptoms in your own words. I&apos;ll help you understand what
        they might mean and what to do next.
      </p>

      <div className="mt-8 flex w-full flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="glass rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
