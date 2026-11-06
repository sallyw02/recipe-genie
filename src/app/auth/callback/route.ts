import { NextResponse, type NextRequest } from "next/server";
import { RESET_COOKIE, RESET_WINDOW_SECONDS } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase";

// The password reset email links here. The link carries its own token, so it works in any
// browser. A valid one signs the person in and opens the new password page for a short time.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (tokenHash && request.nextUrl.searchParams.get("type") === "recovery") {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    if (!error) {
      const response = NextResponse.redirect(new URL("/reset-password", request.url));
      response.cookies.set(RESET_COOKIE, "1", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: RESET_WINDOW_SECONDS,
      });
      return response;
    }
  }
  return NextResponse.redirect(new URL("/forgot-password?expired=1", request.url));
}
