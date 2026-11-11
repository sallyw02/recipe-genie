import { Suspense } from "react";
import { logOut } from "@/lib/actions";
import { getAccountEmail } from "@/lib/data";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="page-title">Profile</h1>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  const email = await getAccountEmail();
  return (
    <section className="card flex items-center justify-between gap-3 p-4">
      <p className="min-w-0 truncate text-sm text-muted">Logged in as <span className="font-medium text-ink">{email}</span></p>
      <form action={logOut}>
        <button className="btn shrink-0">Log out</button>
      </form>
    </section>
  );
}
