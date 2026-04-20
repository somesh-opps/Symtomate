import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";

export function Logo({
  className,
  showWordmark = true,
  size = "md",
}: {
  className?: string;
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: { box: "h-7 w-7", icon: 16, text: "text-base" },
    md: { box: "h-9 w-9", icon: 20, text: "text-lg" },
    lg: { box: "h-12 w-12", icon: 26, text: "text-2xl" },
  }[size];

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-xl border border-border bg-gradient-to-br from-primary/30 to-primary/5 text-primary",
          sizes.box,
        )}
        style={{ boxShadow: "var(--shadow-glow)" }}
      >
        <Activity size={sizes.icon} strokeWidth={2.4} />
      </div>
      {showWordmark && (
        <span className={cn("font-semibold tracking-tight", sizes.text)}>
          Symtomate
        </span>
      )}
    </div>
  );
}
