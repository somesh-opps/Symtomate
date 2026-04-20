import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Symtomate" },
      {
        name: "description",
        content: "How Symtomate handles your data and your privacy rights.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <AppShell title="Privacy Policy">
      <article className="prose prose-invert prose-sm max-w-none">
        <h1>Privacy Policy</h1>
        <p className="text-muted-foreground">Last updated: today</p>

        <h2 id="data">Data we collect</h2>
        <p>
          Symtomate is designed to minimise the data it collects. By default your
          conversations are stored locally on your device. We do not require you to
          provide identifying information beyond a name and email used to create
          your account.
        </p>

        <h2 id="ai">How conversations work</h2>
        <p>
          When you send a message, the content is transmitted to our AI provider
          solely to generate a response. We do not use your messages to train any
          model.
        </p>

        <h2 id="rights">Your rights</h2>
        <ul>
          <li>You can delete any conversation at any time.</li>
          <li>You can delete your account from Settings → Account.</li>
          <li>You can export your data on request.</li>
        </ul>

        <h2 id="contact">Contact</h2>
        <p>
          For privacy questions, contact{" "}
          <a href="mailto:privacy@symtomate.example">privacy@symtomate.example</a>.
        </p>
      </article>
    </AppShell>
  );
}
