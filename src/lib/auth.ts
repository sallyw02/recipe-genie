// Rules for accounts that need no session or database, so they can be unit tested.

export const MIN_PASSWORD_LENGTH = 8;
// Supabase hashes passwords with bcrypt, which ignores anything past 72 bytes.
export const MAX_PASSWORD_BYTES = 72;

// Only an emailed reset link may set a new password, for this long after it is opened.
export const RESET_COOKIE = "password_reset";
export const RESET_WINDOW_SECONDS = 15 * 60;

// Pages for people who are signed out. Signed-in visitors are sent home from these.
const SIGNED_OUT_PATHS = ["/login", "/signup", "/forgot-password"];
// The emailed reset link lands here, before it has created a session.
const CALLBACK_PATH = "/auth/callback";

export function isSignedOutPath(pathname: string): boolean {
  return SIGNED_OUT_PATHS.includes(pathname);
}

export function isPublicPath(pathname: string): boolean {
  return isSignedOutPath(pathname) || pathname === CALLBACK_PATH;
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return "That password is too long.";
  return null;
}
