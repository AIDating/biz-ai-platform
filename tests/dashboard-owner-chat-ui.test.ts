import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string) {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("dashboard owner chat panel and logo colour", () => {
  it("renders the owner chat as a right-side full-height panel with a compact launcher", () => {
    const chat = read("src/components/dashboard-owner-chat.tsx");
    const layout = read("src/app/dashboard/layout.tsx");
    const topBar = read("src/components/dashboard/top-bar.tsx");
    const css = read("src/app/globals.css");

    expect(chat).toContain('id="owner-chat-panel"');
    expect(chat).toContain("fixed top-0 right-0");
    expect(chat).toContain("sm:w-[400px]");
    expect(chat).toContain("redline.owner-chat.open");
    expect(chat).toContain("rl-owner-chat-open");
    expect(chat).toContain('id="owner-chat-panel"');
    expect(chat).toContain("fixed top-0 right-0 z-50");
    expect(layout).not.toContain("pb-36");
    expect(layout).not.toContain("pb-40");
    expect(layout).not.toContain("100vh-15rem");
    expect(topBar).not.toContain("pb-28");
    expect(topBar).not.toContain("sm:z-[60]");
    expect(chat).toContain("sm:z-[35]");
    expect(layout).toContain("dashboard-command-body");
    expect(css).toContain("html.rl-owner-chat-open .dashboard-command-body");
    expect(css).not.toContain("html.rl-owner-chat-open .dashboard-command-center");
    expect(css).toContain("padding-right: 400px");
  });

  it("paints the shared RedLine logo with the homepage red", () => {
    const logo = read("src/components/logo.tsx");
    const css = read("src/app/globals.css");
    const homepage = read("src/app/homepage.css");
    const nav = read("src/components/homepage/homepage-nav.tsx");

    expect(homepage).toContain(".rl-logo-red");
    expect(homepage).toContain("color: #e10600");
    expect(nav).toContain('className="rl-logo-red"');
    expect(logo).toContain("rl-logo-red");
    expect(logo).toContain('fill="#e10600"');
    expect(css).toContain(".rl-logo-red");
    expect(css).toContain("color: #e10600");
    expect(css).toContain('.dashboard-command-center a[aria-label="RedLine"] .rl-logo-red');
  });

  it("sends owner chat optimistically and refreshes the dashboard only after mutations", () => {
    const chat = read("src/components/dashboard-owner-chat.tsx");
    const route = read("src/app/api/dashboard/owner-chat/route.ts");
    const ownerChat = read("src/lib/owner-chat.ts");
    const ro = read("src/i18n/ro.ts");
    const en = read("src/i18n/en.ts");

    expect(chat).toContain("optimistic-");
    expect(chat).toContain("copy.typing");
    expect(chat).toContain("sendingRef");
    expect(chat).toContain("event.shiftKey");
    expect(chat).toContain("data.reply");
    expect(chat).toContain("if (data.mutated) router.refresh()");
    expect(chat).toContain("mergeOwnerChatHistory");
    expect(chat).toContain("appendOwnerChatMessages");
    expect(chat).toContain("incoming.push(data.reply)");
    expect(chat).toContain('mobile.addEventListener("change", syncOverflow)');
    expect(chat).toContain("sm:top-16 xl:hidden");
    expect(chat).not.toContain("fixed inset-0 z-40 bg-black/45");
    expect(route).toContain("if (result.mutated)");
    expect(route).toContain('revalidatePath("/dashboard", "layout")');
    expect(route).not.toMatch(/revalidatePath\("\/dashboard", "layout"\);\s*return NextResponse\.json\(result\)/);
    expect(ownerChat).toContain("Promise.all");
    expect(ownerChat).toContain("ownerTurnMutated");
    expect(ro).toContain('typing: "Scrie…"');
    expect(en).toContain('typing: "Typing…"');
  });
});
