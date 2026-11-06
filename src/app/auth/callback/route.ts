import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase";

// The password reset email links here. Trading its code for a session lets the person set a new password.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/reset-password", request.url));
  }
  return NextResponse.redirect(new URL("/forgot-password?expired=1", request.url));
}
