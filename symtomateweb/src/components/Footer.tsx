import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">
            A calm AI health companion. Understand symptoms, get next steps, and know
            when to seek care.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Product
            </p>
            <Link to="/about" className="text-sm hover:text-primary">
              About
            </Link>
            <Link to="/help" className="text-sm hover:text-primary">
              Help
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Legal
            </p>
            <Link to="/privacy" className="text-sm hover:text-primary">
              Privacy
            </Link>
            <Link to="/terms" className="text-sm hover:text-primary">
              Terms
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Account
            </p>
            <Link to="/login" className="text-sm hover:text-primary">
              Sign in
            </Link>
            <Link to="/signup" className="text-sm hover:text-primary">
              Sign up
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Symtomate. Not a medical device.</p>
          <p>Symtomate is informational only and is not a diagnosis tool.</p>
        </div>
      </div>
    </footer>
  );
}
