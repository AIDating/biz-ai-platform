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

  it("restyles admin onto the dark shell and leaves embed light", () => {
    const admin = read("src/app/admin/layout.tsx");
    const adminPage = read("src/app/admin/page.tsx");
    const logs = read("src/app/admin/onboarding-logs/page.tsx");
    const logLive = read("src/components/admin/onboarding-log-live.tsx");
    const embed = read("src/app/embed/[publicKey]/page.tsx");
    const css = read("src/app/globals.css");

    expect(admin).toContain("rl-admin-shell");
    expect(admin).toContain("RedLineSwooshLogo");
    expect(admin).toContain("prominent");
    expect(admin).not.toContain("bg-white");
    expect(admin).not.toContain("rl-auth-shell");
    expect(adminPage).toContain("rl-glass");
    expect(adminPage).not.toContain("bg-[#fafafa]");
    expect(adminPage).not.toContain("bg-white px-2");
    expect(logs).not.toContain("bg-[#fafafa]");
    expect(logLive).toContain("rl-glass");
    expect(logLive).not.toContain("bg-white px-2");
    expect(logLive).not.toContain("bg-[#fafafa]");
    expect(css).toContain(".rl-admin-shell");
    expect(css).not.toContain("html:has(.rl-admin-shell)");
    expect(css).toContain(".rl-admin-shell .rl-glass");
    expect(css).toContain(".rl-admin-shell .rl-kpi");
    expect(css).toContain("scroll-margin-top: calc(var(--rl-admin-header-offset, 12rem) + 0.5rem)");
    expect(css).not.toContain("scroll-margin-top: 8.5rem");
    expect(admin).toContain("AdminHeaderOffset");
    expect(admin).toContain("truncate");
    expect(admin).not.toContain("sm:flex-none");
    expect(adminPage).toContain("rl-kpi");
    expect(embed).not.toContain("rl-auth-shell");
    expect(embed).not.toContain("rl-admin-shell");
    expect(css).toContain("/embed stays light");
  });
});
