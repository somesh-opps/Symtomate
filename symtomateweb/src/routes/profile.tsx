import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { AppShell } from "@/components/AppShell";
import { useAuthStore } from "@/lib/auth-store";
import { useChatStore } from "@/lib/chat-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [{ title: "Profile — Symtomate" }],
  }),
  component: () => (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  ),
});

function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateName = useAuthStore((s) => s.updateName);
  const sessionCount = useChatStore((s) => s.sessions.length);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? "");

  if (!user) return null;

  const save = () => {
    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }
    updateName(name.trim());
    setEditing(false);
    toast.success("Profile updated");
  };

  return (
    <AppShell title="Profile">
      <div className="glass-strong rounded-2xl p-6">
        <div className="flex flex-col items-center gap-4 pb-6 text-center">
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 text-2xl font-semibold text-primary"
            style={{ boxShadow: "var(--shadow-glow)" }}
          >
            {user.name[0]?.toUpperCase()}
          </div>
          {editing ? (
            <div className="flex w-full max-w-xs items-center gap-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-center"
                autoFocus
              />
              <Button size="icon" onClick={save} aria-label="Save">
                <Check size={16} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  setName(user.name);
                  setEditing(false);
                }}
                aria-label="Cancel"
              >
                <X size={16} />
              </Button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-xl font-semibold">{user.name}</h2>
                <button
                  onClick={() => setEditing(true)}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  aria-label="Edit name"
                >
                  <Pencil size={13} />
                </button>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
            </div>
          )}
        </div>

        <div className="mt-2 border-t border-border pt-6">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Account details
          </p>
          <div className="space-y-3 text-sm">
            <Row label="User ID" value={user.userId} mono />
            <Row
              label="Member since"
              value={new Date(user.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            />
            <Row label="Conversations" value={String(sessionCount)} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <Label className="pt-0.5 text-muted-foreground">{label}</Label>
      <span
        className={`max-w-[60%] truncate text-right ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
