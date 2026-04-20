import { createFileRoute } from "@tanstack/react-router";
import { MessageBubble } from "@/components/MessageBubble";
import { Button } from "@/components/ui/button";
import { PublicNav } from "@/components/PublicNav";
import { generateLocalReply } from "@/lib/local-chat-reply";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Mic, Paperclip, RotateCcw, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";

type DemoMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const SUGGESTIONS = [
  "I have a sore throat and mild fever",
  "Persistent headache for 3 days",
  "Stomach pain after meals",
  "Trouble sleeping for a week",
];

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Demo Chat — Symtomate" },
      {
        name: "description",
        content: "Try Symtomate chat without signing in. Demo chats are not saved.",
      },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  const [messages, setMessages] = useState<DemoMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, sending]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [input]);

  const handleSend = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;

    setInput("");
    setSending(true);

    const userMsg: DemoMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };
    const pendingId = crypto.randomUUID();

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: pendingId, role: "assistant", content: "" },
    ]);

    try {
      const reply = await new Promise<string>((resolve) => {
        window.setTimeout(() => resolve(generateLocalReply(text)), 250);
      });

      setMessages((prev) =>
        prev.map((m) => (m.id === pendingId ? { ...m, content: reply } : m)),
      );
    } catch (err) {
      console.error(err);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === pendingId
            ? {
                ...m,
                content: "> ⚠️ **Something went wrong**\n\nPlease try again in a moment.",
              }
            : m,
        ),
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
    <div className="relative flex h-screen flex-col overflow-hidden bg-background">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-8 h-72 w-72 rounded-full bg-primary/12 blur-3xl" />
        <div className="absolute -right-28 bottom-16 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.06),transparent_35%),radial-gradient(circle_at_80%_80%,rgba(95,230,255,0.08),transparent_40%)]" />
      </div>

      <PublicNav />

      <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 pb-4 pt-3 sm:px-6">
        <div className="glass anim-fade-in mb-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_14px_var(--color-primary)]" />
            <span>Demo mode is active. Conversations are not saved.</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => setMessages([])}
            disabled={messages.length === 0 || sending}
          >
            <RotateCcw size={14} className="mr-1.5" />
            Reset
          </Button>
        </div>

        <div className="glass-strong anim-slide-up mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">
              <Sparkles size={14} className="text-primary" />
              Private Preview
            </div>
            <p className="text-xs text-muted-foreground">No login required</p>
          </div>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
            {messages.length === 0 ? (
              <div className="mx-auto flex max-w-2xl flex-col items-center pt-8 text-center sm:pt-12">
                <div
                  className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-primary/10 text-primary"
                  style={{ boxShadow: "var(--shadow-glow)" }}
                >
                  <span className="text-2xl">✦</span>
                </div>
                <h2 className="text-gradient text-3xl font-semibold tracking-tight sm:text-4xl">
                  Ask anything about your symptoms
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  Start with one of the prompts below or describe what you feel in your
                  own words. You will get instant guidance in this demo experience.
                </p>

                <div className="mt-8 grid w-full gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      className="glass rounded-xl px-4 py-3 text-left text-sm text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.map((m, i) => (
                  <MessageBubble
                    key={m.id}
                    role={m.role}
                    content={m.content}
                    pending={sending && i === messages.length - 1 && m.role === "assistant"}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="anim-slide-up rounded-2xl border border-border/70 bg-background/65 p-2 backdrop-blur-xl">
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
              className="h-9 w-9 shrink-0 shadow-[0_0_20px_-8px_var(--color-primary)]"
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
  );
}