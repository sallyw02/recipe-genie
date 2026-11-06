import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseServer } from "./supabase";

export interface SessionUser {
  id: string;
  email: string;
}

// getClaims checks the token's signature, so a cookie someone edited is rejected.
// cache() keeps it to one check per request.
const readUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ? { id: data.claims.sub, email: data.claims.email ?? "" } : null;
});

// Every read and write gets its user from here, never from a form.
export async function requireUser(): Promise<SessionUser> {
  const user = await readUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireUserId(): Promise<string> {
  return (await requireUser()).id;
}
