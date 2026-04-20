import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicNav } from "@/components/PublicNav";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Heart, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Symtomate" },
      {
        name: "description",
        content:
          "Symtomate is a calm AI health companion built to make sense of symptoms, not to replace doctors.",
      },
      { property: "og:title", content: "About Symtomate" },
      {
        property: "og:description",
        content:
          "Built to bring calm, clarity, and confidence to your everyday health questions.",
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="min-h-screen">
      <PublicNav />

      <section
        className="mx-auto max-w-3xl px-5 py-16"
        style={{ backgroundImage: "var(--gradient-hero)" }}
      >
        <div className="anim-slide-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/50 px-3.5 py-1.5 text-xs text-muted-foreground">
            <Heart size={12} className="text-primary" /> Our mission
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
            <span className="text-gradient">A calmer way</span> to understand your
            body.
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Health questions are stressful. Searching online makes it worse.
            Symtomate exists to give you a calm, careful first step — clear
            language, practical guidance, and honest signals about when to seek
            care.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="glass rounded-2xl p-5">
              <h3 className="font-semibold">What we are</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                A private AI companion that helps you make sense of how you feel
                and decide what to do next.
              </p>
            </div>
            <div className="glass rounded-2xl p-5">
              <h3 className="font-semibold">What we are not</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                A doctor, a diagnostic tool, or a substitute for professional
                medical care. We&apos;ll always tell you when to see a clinician.
              </p>
            </div>
          </div>

          <div className="glass mt-6 flex items-start gap-3 rounded-2xl p-5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              Symtomate provides general health information only and is not a
              diagnosis tool. In an emergency, contact your local emergency
              services.
            </p>
          </div>

          <div className="mt-10 flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>Symtomate · v1.0</span>
            <Button asChild>
              <Link to="/signup">Try it free</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
