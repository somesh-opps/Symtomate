import { ReactNode, useState } from "react";
import { ChatSidebar } from "./ChatSidebar";
import { Menu } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <ChatSidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/80 px-3 backdrop-blur sm:px-5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary md:hidden"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="text-sm font-medium">{title}</h1>
          </div>
          <Link to="/" className="md:hidden">
            <Logo showWordmark={false} size="sm" />
          </Link>
        </header>

        <main className="anim-fade-in flex-1 px-4 py-6 sm:px-6 sm:py-10">
          <div className="mx-auto max-w-2xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
