import { describe, expect, it } from "vitest";
import { isEmail, isPublicPath, isSignedOutPath, passwordProblem } from "./auth";

describe("auth rules", () => {
  it("keeps every app page behind the login", () => {
    for (const path of ["/", "/recipes", "/recipes/1", "/plan", "/shopping", "/profile", "/reset-password", "/login/x"]) {
      expect(isPublicPath(path)).toBe(false);
    }
  });

  it("leaves the sign-in pages and the reset link public", () => {
    for (const path of ["/login", "/signup", "/forgot-password", "/auth/callback"]) expect(isPublicPath(path)).toBe(true);
    expect(isSignedOutPath("/auth/callback")).toBe(false);
  });

  it("checks the shape of an email address", () => {
    expect(isEmail("cook@example.com")).toBe(true);
    expect(isEmail("cook@example")).toBe(false);
    expect(isEmail("not an email")).toBe(false);
  });

  it("requires 8 to 72 bytes of password", () => {
    expect(passwordProblem("1234567")).toMatch(/at least 8/);
    expect(passwordProblem("12345678")).toBeNull();
    expect(passwordProblem("x".repeat(73))).toMatch(/too long/);
    expect(passwordProblem("密".repeat(25))).toMatch(/too long/);
  });
});
