import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string) {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("auth and onboarding dark theme", () => {
  it("scopes the dark-space shell to login, signup, and onboarding", () => {
    const css = read("src/app/globals.css");
    const login = read("src/app/login/page.tsx");
    const signup = read("src/app/signup/page.tsx");
    const onboarding = read("src/app/onboarding/page.tsx");
    const shell = read("src/components/auth-shell.tsx");
    const logo = read("src/components/logo.tsx");

    expect(css).toContain(".rl-auth-shell");
    expect(css).not.toContain("html:has(.rl-auth-shell)");
    expect(css).toContain("#05070d");
    expect(css).toContain(".rl-auth-shell .rl-glass");
    expect(css).toContain(".rl-auth-shell .rl-locale-switch");
    expect(login).toContain("AuthShell");
    expect(signup).toContain("AuthShell");
    expect(onboarding).toContain("AuthShell");
    expect(shell).toContain("RedLineSwooshLogo");
    expect(shell).toContain("LocaleSwitch");
    expect(shell).toContain("prominent");
    expect(logo).toContain("M 2 14 C 34 2, 74 1, 114 9 L 111 13 C 73 5.5, 36 5.5, 4 15 Z");
    expect(login).not.toContain("bg-white");
    expect(signup).not.toContain("bg-white");
    expect(onboarding).not.toContain("bg-white");
  });

  it("leaves admin and embed on their existing light surfaces", () => {
    const admin = read("src/app/admin/layout.tsx");
    const embed = read("src/app/embed/[publicKey]/page.tsx");
    const css = read("src/app/globals.css");

    expect(admin).toContain("bg-white");
    expect(admin).not.toContain("rl-auth-shell");
    expect(embed).not.toContain("rl-auth-shell");
    expect(css).toContain("/admin and /embed stay");
  });
});
