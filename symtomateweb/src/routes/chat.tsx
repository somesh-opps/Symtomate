import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { ChatSidebar } from "@/components/ChatSidebar";
import { MessageBubble } from "@/components/MessageBubble";
import { Button } from "@/components/ui/button";
import { useChatStore, type ChatMessage } from "@/lib/chat-store";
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
import { ApiService } from "@/lib/api-service";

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

const STATUS_LIKE_REPLIES = new Set([
  "reply generated successfully",
  "request successful",
  "request failed",
  "login successful",
]);

const FORCE_NEW_CHAT_KEY = "symtomate-force-new-chat";

function getAssistantReplyFromResponse(response: {
  success: boolean;
  message: string;
  data: Record<string, unknown>;
}): string {
  if (!response.success) {
    throw new Error(response.message || "Unable to generate a reply right now.");
  }

  const directReply = typeof response.data.reply === "string" ? response.data.reply : "";
  const altReply = typeof response.data.response === "string" ? response.data.response : "";
  const text = (directReply || altReply).trim();
  const lowered = text.toLowerCase();

  if (!text || STATUS_LIKE_REPLIES.has(lowered)) {
    throw new Error("Received an invalid assistant reply. Please try again.");
  }

  return text;
}

function ChatPage() {
  const sessions = useChatStore((s) => s.sessions);
  const activeId = useChatStore((s) => s.activeSessionId);
  const newSession = useChatStore((s) => s.newSession);
  const replaceSessions = useChatStore((s) => s.replaceSessions);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const setSessionMessages = useChatStore((s) => s.setSessionMessages);
  const user = useAuthStore((s) => s.user);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const hydratedForUserRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const loadedSessionMessagesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.userId) return;
    if (hydratedForUserRef.current === user.userId) return;

    let cancelled = false;
    setHistoryLoading(true);

    void ApiService.getChatHistory({ user_id: user.userId, limit: 20 })
      .then((result) => {
        if (cancelled) return;

        if (!result.success) {
          toast.error(result.message || "Failed to load chat history");
          return;
        }

        const mappedSessions = (result.data.chat_history ?? []).map((item) => ({
          id: item.session_id,
          title: item.title || "Untitled Chat",
          messages: [],
          createdAt: item.created_at || new Date().toISOString(),
          updatedAt: item.updated_at || item.created_at || new Date().toISOString(),
        }));

        const shouldForceNew =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem(FORCE_NEW_CHAT_KEY) === "1";

        if (shouldForceNew && typeof window !== "undefined") {
          window.sessionStorage.removeItem(FORCE_NEW_CHAT_KEY);
        }

        if (shouldForceNew) {
          const now = new Date().toISOString();
          const freshSessionId = crypto.randomUUID();
          const freshSession = {
            id: freshSessionId,
            title: "New conversation",
            messages: [],
            createdAt: now,
            updatedAt: now,
          };

          replaceSessions([freshSession, ...mappedSessions], freshSessionId);
          loadedSessionMessagesRef.current.add(freshSessionId);
        } else {
          replaceSessions(mappedSessions);
        }

        hydratedForUserRef.current = user.userId;
        loadedSessionMessagesRef.current.clear();
        if (shouldForceNew) {
          const currentActive = useChatStore.getState().activeSessionId;
          if (currentActive) {
            loadedSessionMessagesRef.current.add(currentActive);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.userId, replaceSessions]);

  // Ensure there's always an active session
  useEffect(() => {
    if (historyLoading) return;

    if (!activeId && sessions.length === 0) {
      newSession();
    } else if (!activeId && sessions.length > 0) {
      useChatStore.getState().setActive(sessions[0].id);
    }
  }, [activeId, sessions, newSession, historyLoading]);

  const active = sessions.find((s) => s.id === activeId) ?? null;

  useEffect(() => {
    if (!user?.userId || !active) return;
    if (loadedSessionMessagesRef.current.has(active.id)) return;

    if (active.messages.length > 0) {
      loadedSessionMessagesRef.current.add(active.id);
      return;
    }

    let cancelled = false;
    void ApiService.getChatSession({ user_id: user.userId, session_id: active.id }).then(
      (result) => {
        if (cancelled || !result.success) {
          if (!cancelled && !result.success) {
            const msg = (result.message || "").toLowerCase();
            const isMissingSession = msg.includes("chat session not found") || msg.includes("not found");

            // New chats are created locally first; backend session may not exist yet.
            if (isMissingSession) {
              loadedSessionMessagesRef.current.add(active.id);
              return;
            }

            toast.error(result.message || "Failed to load selected chat");
          }
          return;
        }

        const mapped: ChatMessage[] = (result.data.chat?.messages ?? [])
          .filter((m) => m.text.trim().length > 0)
          .map((m) => ({
            id: crypto.randomUUID(),
            role: m.role,
            content: m.text,
            createdAt: m.timestamp || new Date().toISOString(),
          }));

        setSessionMessages(active.id, mapped);
        loadedSessionMessagesRef.current.add(active.id);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [active, user?.userId, setSessionMessages]);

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
      if (user?.userId) {
        const saveUser = await ApiService.sendChatMessage({
          user_id: user.userId,
          session_id: active.id,
          text,
          role: "user",
        });
        if (!saveUser.success) {
          toast.error(saveUser.message || "Failed to save your message");
        }
      }

      const response = await ApiService.generateReply({ message: text });
      const reply = getAssistantReplyFromResponse(response);

      updateMessage(active.id, pending.id, reply);

      if (user?.userId) {
        const saveAssistant = await ApiService.sendChatMessage({
          user_id: user.userId,
          session_id: active.id,
          text: reply,
          role: "assistant",
        });
        if (!saveAssistant.success) {
          toast.error(saveAssistant.message || "Failed to save assistant response");
        }
      }
    } catch (err) {
      console.error(err);
      const errorMessage =
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.";
      updateMessage(
        active.id,
        pending.id,
        "> ⚠️ **Something went wrong**\n\nPlease try again in a moment.",
      );
      toast.error(errorMessage);
    } finally {
      setSending(false);
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!active || sending) return;

    const textContext = input.trim();
    setInput("");
    setSending(true);

    const previewUrl = URL.createObjectURL(file);
    const userMessage = addMessage(active.id, {
      role: "user",
      content: textContext,
      imageUrl: previewUrl,
    });
    const pending = addMessage(active.id, { role: "assistant", content: "" });

    try {
      const response = await ApiService.sendImageMessage({
        image: file,
        userId: user?.userId,
        sessionId: active.id,
        text: textContext || undefined,
      });

      const reply = getAssistantReplyFromResponse(response);
      const persistedImageUrl = typeof response.data.image_url === "string" ? response.data.image_url : previewUrl;

      updateMessage(active.id, userMessage.id, textContext);
      setSessionMessages(
        active.id,
        useChatStore.getState().sessions
          .find((session) => session.id === active.id)
          ?.messages.map((message) =>
            message.id === userMessage.id ? { ...message, imageUrl: persistedImageUrl } : message,
          ) ?? [],
      );
      updateMessage(active.id, pending.id, reply);

      if (user?.userId) {
        const saveAssistant = await ApiService.sendChatMessage({
          user_id: user.userId,
          session_id: active.id,
          text: reply,
          role: "assistant",
        });
        if (!saveAssistant.success) {
          toast.error(saveAssistant.message || "Failed to save assistant response");
        }
      }
    } catch (err) {
      console.error(err);
      const errorMessage =
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong while uploading the image. Please try again.";
      updateMessage(
        active.id,
        pending.id,
        "> ⚠️ **Something went wrong**\n\nPlease try again in a moment.",
      );
      toast.error(errorMessage);
    } finally {
      URL.revokeObjectURL(previewUrl);
      setSending(false);
    }
  };

  const onPickImage = () => {
    imageInputRef.current?.click();
  };

  const onImageSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }

    await handleImageUpload(file);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleVoiceInput = async () => {
    if (isTranscribing) return;

    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (e) => {
          audioChunksRef.current.push(e.data);
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error('Microphone access error:', err);
        toast.error('Microphone access denied');
      }
    } else {
      try {
        setIsTranscribing(true);
        const mediaRecorder = mediaRecorderRef.current;
        if (!mediaRecorder) return;

        mediaRecorder.stop();
        setIsRecording(false);

        await new Promise((resolve) => {
          mediaRecorder.onstop = resolve;
        });

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioChunksRef.current = [];

        if (mediaRecorder.stream) {
          mediaRecorder.stream.getTracks().forEach((track) => track.stop());
        }

        const result = await ApiService.transcribeAudio(audioBlob);

        if (result.success && result.data.text) {
          setInput(result.data.text);
        } else {
          toast.error(result.message || 'Transcription failed');
        }
      } catch (err) {
        console.error('Transcription error:', err);
        toast.error('Voice transcription failed');
      } finally {
        setIsTranscribing(false);
      }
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
                onClick={onPickImage}
                disabled={sending}
              >
                <Paperclip size={16} />
              </button>
              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={onImageSelected} />
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="Describe what you're feeling…"
                style={{ maxHeight: 200 }}
                className="flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
                disabled={sending}
              />
              <button
                aria-label="Voice input"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isRecording
                    ? 'bg-red-500/20 text-red-500'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
                onClick={handleVoiceInput}
                disabled={isTranscribing}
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
