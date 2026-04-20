import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help — Symtomate" },
      { name: "description", content: "Frequently asked questions about Symtomate." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <HelpPage />
    </RequireAuth>
  ),
});

const FAQS = [
  {
    q: "Is Symtomate a diagnosis tool?",
    a: "No. Symtomate provides general health information and possible next steps. It is not a substitute for professional medical advice, diagnosis, or treatment.",
  },
  {
    q: "How accurate is the AI?",
    a: "Symtomate provides locally generated guidance that can be helpful for orientation, but it can still be wrong. Always consult a clinician for important decisions.",
  },
  {
    q: "What should I do in an emergency?",
    a: "Contact your local emergency services immediately. Do not rely on Symtomate for urgent care decisions.",
  },
  {
    q: "Where is my data stored?",
    a: "By default, your conversations are stored locally on your device. You can clear them at any time from Settings.",
  },
  {
    q: "Can I delete my account?",
    a: "Yes. Go to Settings → Account → Delete account. This removes your local profile and all conversations.",
  },
  {
    q: "How do I start a new conversation?",
    a: "Open the sidebar and tap the 'New chat' button at the top.",
  },
];

function HelpPage() {
  return (
    <AppShell title="Help">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight">How can we help?</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Quick answers to common questions about Symtomate.
        </p>
      </div>

      <div className="glass-strong rounded-2xl px-2">
        <Accordion type="single" collapsible className="w-full">
          {FAQS.map((f, i) => (
            <AccordionItem
              value={`item-${i}`}
              key={i}
              className="border-border last:border-0"
            >
              <AccordionTrigger className="px-3 text-left text-sm font-medium hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="px-3 text-sm text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </AppShell>
  );
}
