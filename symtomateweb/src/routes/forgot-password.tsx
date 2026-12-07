import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { ApiService } from "@/lib/api-service";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password — Symtomate" },
      { name: "description", content: "Reset your Symtomate password." },
    ],
  }),
  component: ForgotPassword,
});

type Step = "email" | "otp" | "reset" | "done";

function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const back = () => {
    setError("");
    if (step === "otp") setStep("email");
    else if (step === "reset") setStep("otp");
  };

  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email");
      return;
    }
    setError("");
    setSubmitting(true);
    const result = await ApiService.forgotPassword({ email: email.trim().toLowerCase() });
    setSubmitting(false);

    if (!result.success) {
      setError(result.message || "Failed to send code");
      return;
    }

    toast.success(result.message || "If the email exists, a reset OTP has been sent");
    setStep("otp");
  };

  const verifyCode = async () => {
    if (code.length !== 6) {
      setError("Enter the 6-digit code");
      return;
    }

    setError("");
    setSubmitting(true);
    const result = await ApiService.verifyResetOtp({
      email: email.trim().toLowerCase(),
      otp: code,
    });
    setSubmitting(false);

    if (!result.success) {
      setError(result.message || "Invalid code");
      return;
    }

    setStep("reset");
  };

  const resetPw = async () => {
    if (pw.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (pw !== pw2) {
      setError("Passwords don't match");
      return;
    }
    setError("");

    setSubmitting(true);
    const result = await ApiService.resetPassword({
      email: email.trim().toLowerCase(),
      otp: code,
      new_password: pw,
    });
    setSubmitting(false);

    if (!result.success) {
      setError(result.message || "Could not reset password");
      return;
    }

    setStep("done");
  };

  return (
    <AuthCard
      title={
        step === "email"
          ? "Forgot password?"
          : step === "otp"
            ? "Enter your code"
            : step === "reset"
              ? "Set a new password"
              : "Password reset"
      }
      subtitle={
        step === "email"
          ? "We'll email you a 6-digit code to reset it."
          : step === "otp"
            ? `We sent a code to ${email}`
            : step === "reset"
              ? "Choose a strong, memorable password."
              : "You can now sign in with your new password."
      }
      footer={
        step !== "done" && (
          <Link to="/login" className="text-muted-foreground hover:text-primary">
            Back to sign in
          </Link>
        )
      }
    >
      {step !== "email" && step !== "done" && (
        <button
          onClick={back}
          className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} /> Back
        </button>
      )}

      {step === "email" && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <Button onClick={sendCode} className="w-full" size="lg" disabled={submitting}>
            {submitting ? "Sending…" : "Send code"}
          </Button>
        </div>
      )}

      {step === "otp" && (
        <div className="space-y-5">
          <div className="flex justify-center">
            <InputOTP maxLength={6} value={code} onChange={setCode}>
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          {error && <p className="text-center text-xs text-destructive">{error}</p>}
          <Button onClick={verifyCode} className="w-full" size="lg" disabled={submitting}>
            {submitting ? "Verifying…" : "Verify code"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Didn&apos;t get it?{" "}
            <button
              onClick={sendCode}
              className="text-primary hover:underline"
            >
              Resend
            </button>
          </p>
        </div>
      )}

      {step === "reset" && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="newpw">New password</Label>
            <Input
              id="newpw"
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newpw2">Confirm new password</Label>
            <Input
              id="newpw2"
              type="password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button onClick={resetPw} className="w-full" size="lg" disabled={submitting}>
            {submitting ? "Resetting…" : "Reset password"}
          </Button>
        </div>
      )}

      {step === "done" && (
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-primary/10 text-primary">
            <CheckCircle2 size={28} />
          </div>
          <p className="text-sm text-muted-foreground">
            Your password has been reset successfully.
          </p>
          <Button
            onClick={() => navigate({ to: "/login" })}
            className="w-full"
            size="lg"
          >
            Back to sign in
          </Button>
        </div>
      )}
    </AuthCard>
  );
}
