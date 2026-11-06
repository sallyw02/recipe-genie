import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, isSignedOutPath, RESET_COOKIE } from "./lib/auth";

// Refreshes the session and sends visitors to the right side of the login. This is only
// a convenience: data.ts and actions.ts each check the session for themselves.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Stops a shared cache from serving one person's session to someone else.
        cacheHeaders = { ...cacheHeaders, ...headers };
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const { pathname } = request.nextUrl;

  const needsResetLink = pathname === "/reset-password" && !request.cookies.has(RESET_COOKIE);

  if (signedIn ? isSignedOutPath(pathname) || needsResetLink : !isPublicPath(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = signedIn ? "/" : "/login";
    target.search = "";
    const redirect = NextResponse.redirect(target);
    // A redirect still has to carry any refreshed session cookies.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    response = redirect;
  }
  Object.entries(cacheHeaders).forEach(([name, value]) => response.headers.set(name, value));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
