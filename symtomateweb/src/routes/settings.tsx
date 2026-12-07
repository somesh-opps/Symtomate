import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { RequireAuth } from "@/components/RequireAuth";
import { AppShell } from "@/components/AppShell";
import { Switch } from "@/components/ui/switch";
import { useSettingsStore } from "@/lib/settings-store";
import { useAuthStore } from "@/lib/auth-store";
import { useChatStore } from "@/lib/chat-store";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [{ title: "Settings — Symtomate" }],
  }),
  component: () => (
    <RequireAuth>
      <SettingsPage />
    </RequireAuth>
  ),
});

function SettingsPage() {
  const settings = useSettingsStore();
  const navigate = useNavigate();
  const logOut = useAuthStore((s) => s.logOut);
  const clearChats = useChatStore((s) => s.clearAll);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    clearChats();
    setConfirmDelete(false);
    toast.success("Account deleted");
    // Navigate first, then clear auth to prevent RequireAuth intercepting the redirect
    await navigate({ to: "/", replace: true });
    logOut();
  };

  return (
    <AppShell title="Settings">
      <div className="space-y-6">
        <Section title="Notifications">
          <Toggle
            label="Push notifications"
            description="Get notified about important updates."
            checked={settings.pushNotifications}
            onChange={() => settings.toggle("pushNotifications")}
          />
          <Toggle
            label="Sound effects"
            description="Subtle sounds for messages."
            checked={settings.soundEffects}
            onChange={() => settings.toggle("soundEffects")}
          />
        </Section>

        <Section title="Privacy">
          <Toggle
            label="Save chat history"
            description="Keep conversations on this device."
            checked={settings.saveHistory}
            onChange={() => settings.toggle("saveHistory")}
          />
          <Toggle
            label="Biometric lock"
            description="Require Face ID or Touch ID to open the app."
            checked={settings.biometricLock}
            onChange={() => settings.toggle("biometricLock")}
          />
        </Section>

        <Section title="Account">
          <Row
            label="Change password"
            description="Send yourself a reset link."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/forgot-password">Change</Link>
              </Button>
            }
          />
          <Row
            label="Delete account"
            description="Permanently remove your account and all conversations."
            destructive
            action={
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            }
          />
        </Section>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove your account, all conversations, and
              settings from this device. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-2.5 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      <div className="glass-strong divide-y divide-border rounded-2xl">
        {children}
      </div>
    </div>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Row({
  label,
  description,
  action,
  destructive,
}: {
  label: string;
  description?: string;
  action: React.ReactNode;
  destructive?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p
          className={`text-sm font-medium ${destructive ? "text-destructive" : ""}`}
        >
          {label}
        </p>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
