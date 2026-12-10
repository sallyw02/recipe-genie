import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseServer } from "./supabase";
import { tutorialPending } from "./tutorial";

export interface SessionUser {
  id: string;
  email: string;
  tutorialPending: boolean;
}

// getClaims checks the token's signature, so a cookie someone edited is rejected.
// cache() keeps it to one check per request.
const readUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return claims?.sub
    ? { id: claims.sub, email: claims.email ?? "", tutorialPending: tutorialPending(claims.user_metadata) }
    : null;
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
