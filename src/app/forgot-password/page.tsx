import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/auth-forms";

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <div className="space-y-3">
      <Suspense>
        <ExpiredNotice searchParams={searchParams} />
      </Suspense>
      <ForgotPasswordForm />
    </div>
  );
}

async function ExpiredNotice({ searchParams }: Pick<PageProps<"/forgot-password">, "searchParams">) {
  const { expired } = await searchParams;
  if (!expired) return null;
  return (
    <p className="mx-auto max-w-sm rounded-lg bg-accent-soft p-3 text-sm text-accent">
      That reset link has expired or was opened in a different browser. Ask for a new one here.
    </p>
  );
}
