import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export function MessageBubble({
  role,
  content,
  imageUrl,
  pending,
}: {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  pending?: boolean;
}) {
  if (role === "user") {
    return (
      <div className="anim-slide-up flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
          {imageUrl ? (
            <div className="space-y-2">
              <img
                src={imageUrl}
                alt="Uploaded preview"
                className="max-h-72 w-full rounded-xl object-cover"
              />
              {content ? <div>{content}</div> : null}
            </div>
          ) : (
            content
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="anim-slide-up flex justify-start">
      <div
        className={cn(
          "glass max-w-[90%] rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed",
          pending && "opacity-80",
        )}
      >
        {pending && !content ? (
          <TypingDots />
        ) : (
          <div className="prose prose-invert prose-sm max-w-none prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-headings:mt-3 prose-headings:mb-1.5 prose-blockquote:my-3">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Analyzed upload"
                className="mb-3 max-h-72 w-full rounded-xl object-cover"
              />
            ) : null}
            <ReactMarkdown
              components={{
                blockquote: ({ children }) => (
                  <blockquote className="my-3 flex gap-2 rounded-lg border-l-2 border-warning bg-warning/10 px-3 py-2 not-italic text-foreground">
                      <div className="prose prose-invert prose-sm max-w-none *:my-1">
                      {children}
                    </div>
                  </blockquote>
                ),
                a: ({ children, href }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline-offset-2 hover:underline"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}

export function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 py-1">
      <span
        className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
        style={{ animationDelay: "0ms" }}
      />
      <span
        className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
        style={{ animationDelay: "180ms" }}
      />
      <span
        className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
        style={{ animationDelay: "360ms" }}
      />
    </div>
  );
}
