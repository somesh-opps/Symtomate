import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Symtomate" },
      { name: "description", content: "Terms governing your use of Symtomate." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <AppShell title="Terms of Service">
      <article className="prose prose-invert prose-sm max-w-none">
        <h1>Terms of Service</h1>
        <p className="text-muted-foreground">Last updated: today</p>

        <h2 id="use">Acceptable use</h2>
        <p>
          Symtomate is provided for personal, informational use. You agree not to
          use it for emergency medical decisions or in place of a qualified
          clinician.
        </p>

        <h2 id="not-medical">Not medical advice</h2>
        <p>
          Symtomate does not provide medical advice, diagnosis, or treatment. The
          information offered is general in nature and may not apply to your
          specific situation.
        </p>

        <h2 id="account">Your account</h2>
        <p>
          You are responsible for keeping your credentials secure. You may delete
          your account at any time.
        </p>

        <h2 id="liability">Limitation of liability</h2>
        <p>
          Symtomate is provided &quot;as is&quot; without warranties of any kind.
          To the maximum extent permitted by law, we disclaim all liability arising
          from your use of the service.
        </p>

        <h2 id="changes">Changes</h2>
        <p>
          We may update these terms from time to time. Continued use of the service
          constitutes acceptance of any changes.
        </p>
      </article>
    </AppShell>
  );
}
