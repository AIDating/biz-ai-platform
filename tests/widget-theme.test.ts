import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { parseWidgetTheme, widgetEmbedPath, widgetLoaderScript, widgetSnippet } from "@/lib/widget-theme";

describe("widget theme", () => {
  it("defaults to light unless the value is exactly dark", () => {
    expect(parseWidgetTheme(undefined)).toBe("light");
    expect(parseWidgetTheme(null)).toBe("light");
    expect(parseWidgetTheme("")).toBe("light");
    expect(parseWidgetTheme("light")).toBe("light");
    expect(parseWidgetTheme("Dark")).toBe("light");
    expect(parseWidgetTheme("DARK")).toBe("light");
    expect(parseWidgetTheme("dark ")).toBe("light");
    expect(parseWidgetTheme(["dark"])).toBe("dark");
    expect(parseWidgetTheme("dark")).toBe("dark");
  });

  it("keeps the default snippet unchanged and adds data-theme only for dark", () => {
    expect(widgetSnippet({ origin: "https://redline.example", publicKey: "pk_demo_saloniris" })).toBe(
      `<script src="https://redline.example/widget.js" data-key="pk_demo_saloniris" async></script>`,
    );
    expect(widgetSnippet({ origin: "https://redline.example", publicKey: "pk_demo_saloniris", theme: "light" })).toBe(
      `<script src="https://redline.example/widget.js" data-key="pk_demo_saloniris" async></script>`,
    );
    expect(widgetSnippet({ origin: "https://redline.example", publicKey: "pk_demo_saloniris", theme: "dark" })).toBe(
      `<script src="https://redline.example/widget.js" data-key="pk_demo_saloniris" data-theme="dark" async></script>`,
    );
  });

  it("adds the theme query only for the dark embed preview", () => {
    expect(widgetEmbedPath("pk_demo_saloniris", "ro")).toBe("/embed/pk_demo_saloniris?lang=ro");
    expect(widgetEmbedPath("pk_demo_saloniris", "en", "light")).toBe("/embed/pk_demo_saloniris?lang=en");
    expect(widgetEmbedPath("pk_demo_saloniris", "ro", "dark")).toBe("/embed/pk_demo_saloniris?lang=ro&theme=dark");
  });

  it("reads data-theme from the script tag and forwards it to the iframe URL", () => {
    const script = widgetLoaderScript();
    expect(script).toContain('current.getAttribute("data-theme") === "dark"');
    expect(script).toContain('theme === "dark" ? "&theme=dark" : ""');
    expect(script).toContain('"?lang=" + lang');
  });

  it("keeps Light and Dark labels in Romanian and English", () => {
    expect(ro.widgetPage.themeLight).toBe("Deschis");
    expect(ro.widgetPage.themeDark).toBe("Întunecat");
    expect(en.widgetPage.themeLight).toBe("Light");
    expect(en.widgetPage.themeDark).toBe("Dark");
  });

  it("restyles the public preview page with the dark RedLine shell", () => {
    const page = readFileSync(path.join(process.cwd(), "src/app/preview/[publicKey]/page.tsx"), "utf8");
    expect(page).toContain("rl-preview");
    expect(page).toContain('theme="dark"');
    expect(page).toContain("PreviewLocaleSwitch");
    expect(page).not.toContain("bg-white");
  });

  it("updates the preview lang query when the visitor switches language", () => {
    const action = readFileSync(path.join(process.cwd(), "src/app/actions/locale.ts"), "utf8");
    expect(action).toContain("setPreviewLocale");
    expect(action).toContain("`/preview/${encodeURIComponent(publicKey)}?lang=${next}`");
  });
});
