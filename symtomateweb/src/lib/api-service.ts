export type ApiResponse<TData extends Record<string, unknown> = Record<string, unknown>> = {
  success: boolean;
  message: string;
  data: TData;
};

type RequestOptions = {
  timeoutMs?: number;
  timeoutMessage?: string;
};

type AuthUser = {
  user_id: string;
  name: string;
  email: string;
  profile_image?: string;
  created_at?: string | null;
};

type ChatHistoryItem = {
  _id?: string;
  session_id: string;
  title: string;
  created_at?: string;
  updated_at?: string;
  message_count?: number;
};

type ChatMessageItem = {
  role: "user" | "assistant";
  text: string;
  timestamp?: string;
};

const configuredBaseUrl = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim() || "";

const baseUrls = configuredBaseUrl ? [configuredBaseUrl] : ["http://localhost:5000", "http://127.0.0.1:5000"];

function decodeJson(raw: string): Record<string, unknown> {
  if (!raw.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function post<TData extends Record<string, unknown> = Record<string, unknown>>(
  path: string,
  payload: Record<string, unknown>,
  options: RequestOptions = {},
): Promise<ApiResponse<TData>> {
  const triedUrls: string[] = [];
  let sawTimeout = false;

  for (const baseUrl of baseUrls) {
    triedUrls.push(baseUrl);
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 12000;
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const raw = await res.text();
      const decoded = decodeJson(raw);
      const success = decoded.success === true;
      const message = typeof decoded.message === "string" ? decoded.message : success ? "Request successful" : "Request failed";

      return {
        success,
        message,
        data: decoded as TData,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        sawTimeout = true;
      }
      continue;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  if (sawTimeout) {
    return {
      success: false,
      message:
        options.timeoutMessage ||
        `Request timed out while waiting for backend response. Tried: ${triedUrls.join(", ")}.`,
      data: {} as TData,
    };
  }

  return {
    success: false,
    message: `Unable to connect to backend. Tried: ${triedUrls.join(", ")}. Set VITE_BACKEND_URL if needed.`,
    data: {} as TData,
  };
}

export const ApiService = {
  signup(payload: {
    name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) {
    return post<{ user?: AuthUser }>("/api/auth/signup", payload);
  },

  login(payload: { email: string; password: string }) {
    return post<{ user?: AuthUser }>("/api/auth/login", payload);
  },

  forgotPassword(payload: { email: string }) {
    return post<{ email_sent?: boolean; debug_otp?: string }>("/api/auth/forgot-password", payload);
  },

  verifyResetOtp(payload: { email: string; otp: string }) {
    return post("/api/auth/verify-reset-otp", payload);
  },

  resetPassword(payload: { email: string; otp: string; new_password: string }) {
    return post("/api/auth/reset-password", payload);
  },

  getChatHistory(payload: { user_id: string; limit?: number }) {
    return post<{ chat_history?: ChatHistoryItem[]; count?: number }>("/api/chat/history", payload);
  },

  getChatSession(payload: { user_id: string; session_id: string }) {
    return post<{ chat?: { session_id: string; title?: string; messages?: ChatMessageItem[]; created_at?: string; updated_at?: string } }>(
      "/api/chat/session",
      payload,
    );
  },

  deleteChatSession(payload: { user_id: string; session_id: string }) {
    return post("/api/chat/session/delete", payload);
  },

  sendChatMessage(payload: { user_id: string; session_id: string; text: string; role: "user" | "assistant" }) {
    return post("/api/chat/message", payload);
  },

  generateReply(payload: { message: string }) {
    return post<{ reply?: string; response?: string }>("/chat", payload, {
      timeoutMs: 90000,
      timeoutMessage: "The assistant is taking longer than expected. Please wait a moment and try again.",
    });
  },

  async sendImageMessage(payload: {
    image: File;
    userId?: string;
    sessionId?: string;
    text?: string;
  }): Promise<ApiResponse<{ reply?: string; response?: string; image_url?: string; analysis_report?: string; analysis_error?: string; session_id?: string }>> {
    const triedUrls: string[] = [];

    for (const baseUrl of baseUrls) {
      triedUrls.push(baseUrl);
      try {
        const formData = new FormData();
        formData.append('image', payload.image, payload.image.name || 'image.png');

        if (payload.userId?.trim()) {
          formData.append('user_id', payload.userId.trim());
        }
        if (payload.sessionId?.trim()) {
          formData.append('session_id', payload.sessionId.trim());
        }
        if (payload.text?.trim()) {
          formData.append('text', payload.text.trim());
        }

        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 180000);

        try {
          const res = await fetch(`${baseUrl}/api/chat/image`, {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          const raw = await res.text();
          const decoded = decodeJson(raw);
          const success = decoded.success === true;
          const message = typeof decoded.message === 'string' ? decoded.message : success ? 'Image sent successfully' : 'Failed to send image';

          return {
            success,
            message,
            data: decoded,
          };
        } finally {
          window.clearTimeout(timeout);
        }
      } catch {
        continue;
      }
    }

    return {
      success: false,
      message: `Unable to connect to backend for image upload. Tried: ${triedUrls.join(', ')}. Set VITE_BACKEND_URL if needed.`,
      data: {},
    };
  },

  async transcribeAudio(audioBlob: Blob): Promise<ApiResponse<{ text?: string; language?: string; language_probability?: number }>> {
    const triedUrls: string[] = [];
    let sawTimeout = false;

    for (const baseUrl of baseUrls) {
      triedUrls.push(baseUrl);
      const controller = new AbortController();
      const timeoutMs = 60000;
      const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

      try {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'audio.webm');

        const res = await fetch(`${baseUrl}/api/speech/transcribe`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });

        const raw = await res.text();
        const decoded = decodeJson(raw);
        const success = decoded.success === true;
        const message = typeof decoded.message === "string" ? decoded.message : success ? "Transcription successful" : "Transcription failed";

        return {
          success,
          message,
          data: decoded,
        };
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          sawTimeout = true;
        }
        continue;
      } finally {
        window.clearTimeout(timeout);
      }
    }

    if (sawTimeout) {
      return {
        success: false,
        message: `Transcription request timed out. Tried: ${triedUrls.join(", ")}.`,
        data: {},
      };
    }

    return {
      success: false,
      message: `Unable to connect to transcription service. Tried: ${triedUrls.join(", ")}.`,
      data: {},
    };
  },
};

export type { AuthUser, ChatHistoryItem, ChatMessageItem };