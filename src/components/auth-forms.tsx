"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn, requestPasswordReset, signUp, updatePassword, type FormState } from "@/lib/actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

function AuthCard({ title, action, submit, children }: { title: string; action: Action; submit: string; children: React.ReactNode }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={formAction} className="card mx-auto max-w-sm space-y-3 p-5">
      <h1 className="page-title">{title}</h1>
      {children}
      {state.error && <p role="alert" className="text-sm text-accent">{state.error}</p>}
      {state.notice && <p role="status" className="text-sm text-good">{state.notice}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "One moment…" : submit}</button>
    </form>
  );
}

function EmailField() {
  return (
    <div>
      <label className="label" htmlFor="email">Email</label>
      <input id="email" name="email" type="email" required autoComplete="email" className="input" />
    </div>
  );
}

function PasswordField({ name = "password", label = "Password", autoComplete }: { name?: string; label?: string; autoComplete: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type="password" required autoComplete={autoComplete} className="input" />
    </div>
  );
}

export function LoginForm() {
  return (
    <AuthCard title="Log in" action={logIn} submit="Log in">
      <EmailField />
      <PasswordField autoComplete="current-password" />
      <p className="flex justify-between text-sm text-muted">
        <Link href="/signup" className="hover:text-ink">Create an account</Link>
        <Link href="/forgot-password" className="hover:text-ink">Forgot password?</Link>
      </p>
    </AuthCard>
  );
}

export function SignupForm() {
  return (
    <AuthCard title="Create an account" action={signUp} submit="Sign up">
      <EmailField />
      <PasswordField autoComplete="new-password" />
      <p className="text-xs text-muted">At least {MIN_PASSWORD_LENGTH} characters.</p>
      <p className="text-sm text-muted">
        <Link href="/login" className="hover:text-ink">Already have an account? Log in</Link>
      </p>
    </AuthCard>
  );
}

export function ForgotPasswordForm() {
  return (
    <AuthCard title="Reset your password" action={requestPasswordReset} submit="Send reset link">
      <EmailField />
      <p className="text-sm text-muted">
        <Link href="/login" className="hover:text-ink">Back to log in</Link>
      </p>
    </AuthCard>
  );
}

export function ResetPasswordForm() {
  return (
    <AuthCard title="Choose a new password" action={updatePassword} submit="Save password">
      <PasswordField label="New password" autoComplete="new-password" />
      <PasswordField name="confirm" label="Repeat it" autoComplete="new-password" />
      <p className="text-xs text-muted">At least {MIN_PASSWORD_LENGTH} characters.</p>
    </AuthCard>
  );
}
