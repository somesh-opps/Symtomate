import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicNav } from "@/components/PublicNav";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
  MessagesSquare,
  Sparkles,
  History,
  Mic,
  ArrowRight,
  ShieldAlert,
  Stethoscope,
  Compass,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Symtomate — A calm AI health companion" },
      {
        name: "description",
        content:
          "Understand your symptoms, get clear next steps, and know when to seek care. Symtomate is a private, AI-powered health companion. Not a diagnosis tool.",
      },
      { property: "og:title", content: "Symtomate — A calm AI health companion" },
      {
        property: "og:description",
        content:
          "Understand symptoms, get next steps, and know when to seek care. Private and informational only.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      <PublicNav />

      {/* Hero */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundImage: "var(--gradient-hero)" }}
      >
        <div className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:pt-20 lg:pt-28">
          <div className="anim-slide-up mx-auto max-w-3xl text-center">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface/50 px-3.5 py-1.5 text-xs text-muted-foreground backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Informational only · Not a diagnosis
            </span>

            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="text-gradient">Understand your symptoms,</span>
              <br />
              with a calm companion.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
              Symtomate guides you through what your symptoms might mean, suggests
              practical next steps, and flags when to seek urgent care.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link to="/signup">
                  Start for free <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="w-full sm:w-auto">
                <Link to="/login">I already have an account</Link>
              </Button>
            </div>
          </div>

          {/* Mock chat preview */}
          <div className="anim-fade-in mx-auto mt-14 max-w-3xl">
            <div className="glass-strong rounded-2xl p-4 sm:p-6">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-primary/70" />
                <span className="ml-2 text-xs text-muted-foreground">
                  Symtomate · Conversation
                </span>
              </div>
              <div className="space-y-4 pt-5 text-sm">
                <div className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-primary-foreground">
                    I&apos;ve had a sore throat and mild fever for two days.
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-border bg-surface/60 px-4 py-3">
                    <p className="mb-2">
                      That sounds uncomfortable. A sore throat with mild fever is
                      often viral and tends to ease in a few days.
                    </p>
                    <p className="mb-1 font-medium">Try this at home:</p>
                    <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
                      <li>Rest and warm fluids</li>
                      <li>Saltwater gargle, paracetamol if needed</li>
                    </ul>
                    <p className="mt-3 text-xs text-muted-foreground">
                      I can&apos;t diagnose — see a clinician if it worsens.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Built for clarity, not panic.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Four simple capabilities that make checking on your health feel calm.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: MessagesSquare,
              title: "Symptom chat",
              body: "Describe how you feel in plain language. Get a thoughtful, structured reply.",
            },
            {
              icon: Mic,
              title: "Voice input",
              body: "Speak your symptoms instead of typing. Our AI understands natural speech.",
            },
            {
              icon: Sparkles,
              title: "AI guidance",
              body: "Local guidance with short paragraphs, clear next steps, and no medical jargon.",
            },
            {
              icon: History,
              title: "Session history",
              body: "Every conversation auto-saves so you can revisit what you discussed.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group glass rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-0.5"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
                <Icon size={18} />
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            How it works
          </h2>
          <p className="mt-3 text-muted-foreground">
            Three steps. About a minute.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Stethoscope,
              step: "01",
              title: "Describe what you feel",
              body: "Type your symptoms — when they started, how strong, what makes them better or worse.",
            },
            {
              icon: Compass,
              step: "02",
              title: "Get calm guidance",
              body: "Symtomate explains what could be going on and lists practical next steps.",
            },
            {
              icon: ShieldAlert,
              step: "03",
              title: "Know when to act",
              body: "Urgent signals are clearly flagged so you can decide whether to seek care.",
            },
          ].map(({ icon: Icon, step, title, body }) => (
            <div key={step} className="glass relative rounded-2xl p-6">
              <div className="absolute right-5 top-5 text-xs font-medium text-muted-foreground">
                {step}
              </div>
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-primary/10 text-primary">
                <Icon size={20} />
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <section className="mx-auto max-w-3xl px-5 py-10">
        <div className="glass flex items-start gap-3 rounded-2xl p-5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Not a diagnosis tool.</span>{" "}
            Symtomate offers general health information to support your decisions. It
            does not replace professional medical advice. In an emergency, contact
            your local emergency services.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div
          className="glass-strong rounded-3xl p-10 text-center"
          style={{ backgroundImage: "var(--gradient-glow)" }}
        >
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Ready when you are.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">
            Free to try. No credit card. Your conversations stay private.
          </p>
          <div className="mt-6">
            <Button asChild size="lg">
              <Link to="/signup">
                Try Symtomate <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
