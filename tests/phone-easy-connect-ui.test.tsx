// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChannelSetupGuide } from "@/components/channels/setup-guide";
import { ElevenLabsVoicePicker, TwilioNumberPicker } from "@/components/channels/phone-easy-connect";
import { ProviderAccountLink } from "@/components/channels/provider-account-link";
import { ro } from "@/i18n/ro";
import { ELEVENLABS_API_KEYS_URL, META_APPS_URL, TWILIO_CONSOLE_URL } from "@/lib/channels/provider-links";

const ACCOUNT_SID = `AC${"0123456789abcdef".repeat(2)}`;
const PHONE_SID = `PN${"abcdef0123456789".repeat(2)}`;
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("easy connection controls", () => {
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  async function mount(node: ReactNode) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(node);
    });
  }

  it("opens provider key pages in a new tab", async () => {
    await mount(
      <div>
        <ChannelSetupGuide
          title="WhatsApp"
          intro="Pași"
          steps={[{ title: "Chei", body: "Unde sunt." }]}
          webhookUrl="https://calls.example.com/api/channels/whatsapp/pk_saloniris"
          webhookLabel="URL"
          webhookHint="Lipiți-l."
          copyLabel="Copiază"
          copiedLabel="Copiat"
          openHref={META_APPS_URL}
          openLabel={ro.channels.connect.openKeys}
        />
        <ProviderAccountLink href={TWILIO_CONSOLE_URL} label={ro.channels.connect.openKeys} />
        <ProviderAccountLink href={ELEVENLABS_API_KEYS_URL} label={ro.channels.connect.openKeys} />
      </div>,
    );
    const links = [...document.querySelectorAll("a")].map((link) => ({
      href: link.getAttribute("href"),
      target: link.getAttribute("target"),
      rel: link.getAttribute("rel"),
      text: link.textContent,
    }));
    expect(links).toEqual([
      {
        href: "https://developers.facebook.com/apps/",
        target: "_blank",
        rel: "noopener noreferrer",
        text: "Creează cont / Deschide cheile",
      },
      {
        href: "https://console.twilio.com/",
        target: "_blank",
        rel: "noopener noreferrer",
        text: "Creează cont / Deschide cheile",
      },
      {
        href: "https://elevenlabs.io/app/settings/api-keys",
        target: "_blank",
        rel: "noopener noreferrer",
        text: "Creează cont / Deschide cheile",
      },
    ]);
  });

  it("loads Twilio numbers into a dropdown and configures the matched number", async () => {
    const requests: { url: string; body: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requests.push({ url: String(url), body: String(init?.body ?? "") });
        if (String(url).endsWith("/numbers")) {
          return json({
            ok: true,
            code: "connected",
            message: "Numere găsite în Twilio: 1.",
            numbers: [
              {
                sid: PHONE_SID,
                phoneNumber: "+40722123456",
                friendlyName: "Recepție",
                voiceEnabled: true,
                webhookStatus: "missing",
              },
            ],
          });
        }
        return json({ ok: true, code: "configured", message: "Webhook-ul de voce este setat pe +40722123456." });
      }),
    );

    let phone = "";
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    async function draw() {
      await act(async () => {
        root?.render(
          <div>
            <input id="phone-accountSid" defaultValue={ACCOUNT_SID} />
            <input id="phone-authToken" defaultValue="secret-token" />
            <TwilioNumberPicker
              phoneNumber={phone}
              onPhoneNumber={(value) => {
                phone = value;
              }}
              copy={ro.phoneAi.easy}
            />
          </div>,
        );
      });
    }
    await draw();

    const load = [...document.querySelectorAll("button")].find((button) => button.textContent === ro.phoneAi.easy.loadNumbers);
    expect(load).toBeTruthy();
    await act(async () => {
      load?.click();
    });
    const sent = JSON.parse(requests[0]?.body ?? "{}") as { accountSid?: string; authToken?: string; webhookUrl?: string };
    expect(requests[0]?.url).toBe("/api/dashboard/channels/phone/numbers");
    expect(sent.accountSid).toBe(ACCOUNT_SID);
    expect(sent.authToken).toBe("secret-token");
    expect(sent.webhookUrl).toBeUndefined();

    const select = document.getElementById("phone-twilio-number");
    expect(select).toBeInstanceOf(HTMLSelectElement);
    expect(select?.textContent).toContain("+40722123456");
    expect(select?.textContent).toContain("Recepție");
    expect(select?.textContent).toContain(ro.phoneAi.easy.statusMissing);

    await act(async () => {
      const element = select as HTMLSelectElement;
      element.value = PHONE_SID;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(phone).toBe("+40722123456");
    await draw();

    const configure = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === ro.phoneAi.easy.configureWebhook,
    );
    expect(configure).toBeTruthy();
    await act(async () => {
      configure?.click();
    });
    const hook = JSON.parse(requests[1]?.body ?? "{}") as { phoneNumberSid?: string; webhookUrl?: string };
    expect(requests[1]?.url).toBe("/api/dashboard/channels/phone/webhook");
    expect(hook.phoneNumberSid).toBe(PHONE_SID);
    expect(hook.webhookUrl).toBeUndefined();
    expect(document.body.textContent).toContain("Webhook-ul de voce este setat");
    expect(document.body.textContent).not.toContain("secret-token");
  });

  it("loads ElevenLabs voices into a select and keeps a typed Voice ID", async () => {
    const requests: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requests.push(String(init?.body ?? ""));
        return json({
          ok: true,
          code: "connected",
          message: "Voci găsite în ElevenLabs: 1.",
          voices: [{ voiceId: VOICE_ID, name: "Rachel", detail: "premade · american" }],
        });
      }),
    );
    const chosen: string[] = [];
    await mount(
      <form id="channel-credentials-phone">
        <input id="phone-elevenLabsApiKey" defaultValue="typed-key" />
        <ElevenLabsVoicePicker
          voiceId="custom-voice-id"
          onVoiceId={(value) => chosen.push(value)}
          hasSavedKey={false}
          copy={ro.phoneAi.elevenLabs}
        />
      </form>,
    );
    expect(requests).toEqual([]);
    const load = [...document.querySelectorAll("button")].find((button) => button.textContent === ro.phoneAi.elevenLabs.loadVoices);
    await act(async () => {
      load?.click();
    });
    const body = JSON.parse(requests[0] ?? "{}") as { elevenLabsApiKey?: string };
    expect(body.elevenLabsApiKey).toBe("typed-key");
    const select = document.getElementById("phone-elevenlabs-voice");
    expect(select?.textContent).toContain("Rachel · premade · american");
    expect((select as HTMLSelectElement).value).toBe("");
    await act(async () => {
      const element = select as HTMLSelectElement;
      element.value = VOICE_ID;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(chosen).toEqual([VOICE_ID]);
  });

  it("loads voices on its own when a key is already saved", async () => {
    const requests: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        requests.push(String(init?.body ?? ""));
        return json({ ok: true, message: "Voci găsite în ElevenLabs: 1.", voices: [] });
      }),
    );
    await mount(
      <form id="channel-credentials-phone">
        <input id="phone-elevenLabsApiKey" defaultValue="" />
        <ElevenLabsVoicePicker voiceId="" onVoiceId={() => {}} hasSavedKey copy={ro.phoneAi.elevenLabs} />
      </form>,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const body = JSON.parse(requests[0] ?? "{}") as { elevenLabsApiKey?: string; clearElevenLabsApiKey?: boolean };
    expect(body.elevenLabsApiKey).toBe("");
    expect(body.clearElevenLabsApiKey).toBe(false);
  });
});
