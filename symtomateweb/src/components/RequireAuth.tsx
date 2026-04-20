import { useAuthStore } from "@/lib/auth-store";
import { Navigate } from "@tanstack/react-router";
import { ReactNode, useEffect, useState } from "react";

export function RequireAuth({ children }: { children: ReactNode }) {
  // zustand/persist hydrates from localStorage on mount; wait one tick to avoid flash redirect
  const [hydrated, setHydrated] = useState(false);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
}
