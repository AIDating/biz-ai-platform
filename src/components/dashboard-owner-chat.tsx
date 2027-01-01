"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MessageSquare, X } from "lucide-react";
import { AiCommandBar } from "@/components/dashboard/ai-command-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/ro";
import { ownerQuickPrompts } from "@/lib/owner-quick-prompts";

type Message = { id: string; role: string; content: string; createdAt: string };
type ActionBadge = { summary: string; href?: string; ok: boolean };

const OPEN_STORAGE_KEY = "redline.owner-chat.open";
const openListeners = new Set<() => void>();

function emitOpenChange() {
  for (const listener of openListeners) listener();
}

function subscribeOpen(listener: () => void) {
  openListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === OPEN_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    openListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readOpen() {
  try {
    return window.localStorage.getItem(OPEN_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeOpen(next: boolean) {
  try {
    window.localStorage.setItem(OPEN_STORAGE_KEY, next ? "1" : "0");
  } catch {
    /* ignore quota / private mode */
  }
  emitOpenChange();
}

export function DashboardOwnerChat({
  copy,
  locale,
  plan = "premium",
  hasPremiumServices = true,
}: {
  copy: Dictionary["ownerChat"];
  locale: "ro" | "en";
  plan?: string;
  hasPremiumServices?: boolean;
}) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const open = useSyncExternalStore(subscribeOpen, readOpen, () => false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [actions, setActions] = useState<ActionBadge[]>([]);
  const [businessName, setBusinessName] = useState("");
  const prompts = ownerQuickPrompts(plan, locale);

  function setOpen(next: boolean) {
    writeOpen(next);
  }

  useEffect(() => {
    document.documentElement.classList.toggle("rl-owner-chat-open", open);
    return () => {
      document.documentElement.classList.remove("rl-owner-chat-open");
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") writeOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const mobile = window.matchMedia("(max-width: 639px)");
    const previousOverflow = document.body.style.overflow;
    if (mobile.matches) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    void fetch("/api/dashboard/owner-chat")
      .then(async (response) => {
        if (!response.ok) throw new Error("load");
        const data = await response.json();
        setMessages(data.messages ?? []);
        setBusinessName(data.businessName ?? "");
      })
      .catch(() => setError(copy.loadFailed))
      .finally(() => setReady(true));
  }, [copy.loadFailed]);

  useEffect(() => {
    if (!open) return;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages, open, actions]);

  async function send(messageText = text) {
    const message = messageText.trim();
    if (!message || pending) return;
    setPending(true);
    setError("");
    setOpen(true);
    try {
      const response = await fetch("/api/dashboard/owner-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, locale }),
      });
      if (response.status === 429) {
        setError(copy.rate);
        return;
      }
      if (!response.ok) {
        setError(copy.sendFailed);
        return;
      }
      const data = await response.json();
      setMessages(data.messages ?? []);
      setActions(data.actions ?? []);
      setText("");
      router.refresh();
    } catch {
      setError(copy.sendFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {!open ? (
        <button
          type="button"
          className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-[#0a0f1d] px-4 text-sm font-medium text-white shadow-[0_18px_50px_-28px_rgba(56,132,255,0.45)] hover:border-[#e10600] sm:right-5 sm:bottom-5"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls="owner-chat-panel"
          aria-label={copy.expand}
        >
          <MessageSquare className="h-4 w-4 text-[#e10600]" />
          {copy.expand}
        </button>
      ) : null}

      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/45 xl:hidden"
          aria-label={copy.collapse}
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        id="owner-chat-panel"
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full flex-col border-l border-white/10 bg-[#05070d]/96 shadow-[-18px_0_50px_-28px_rgba(56,132,255,0.45)] backdrop-blur-xl transition-transform duration-200 sm:top-16 sm:h-[calc(100dvh-4rem)] sm:w-[400px] ${
          open ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
        style={{ maxWidth: "100vw" }}
        aria-hidden={!open}
        inert={!open}
        aria-label={copy.title}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-[#E10600] uppercase">{copy.kicker}</p>
            <p className="truncate text-sm font-medium text-white">
              {copy.title}
              {businessName ? ` · ${businessName}` : ""}
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label={copy.collapse}>
            <X className="h-4 w-4" />
            {copy.collapse}
          </Button>
        </div>

        <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {!ready ? <p className="text-sm text-muted-foreground">{copy.loading}</p> : null}
          {ready && messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">{hasPremiumServices ? copy.empty : copy.emptyStore}</p>
          ) : null}
          {messages.map((message) => {
            const mine = message.role === "owner" || message.role === "user" || message.role === "visitor";
            return (
              <div key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    mine
                      ? "max-w-[90%] bg-[#e10600] px-3 py-2 text-sm text-white"
                      : "max-w-[90%] border border-white/12 bg-white/5 px-3 py-2 text-sm text-white"
                  }
                >
                  <p className="mb-1 text-[10px] tracking-wide uppercase opacity-70">
                    {mine ? copy.you : copy.assistant}
                  </p>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
              </div>
            );
          })}
          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {actions.map((action, index) =>
                action.href ? (
                  <Link
                    key={`${action.summary}-${index}`}
                    href={action.href}
                    className="inline-flex items-center border border-[#E10600] px-2 py-1 text-[11px] font-medium text-[#E10600]"
                  >
                    {action.summary}
                  </Link>
                ) : (
                  <span
                    key={`${action.summary}-${index}`}
                    className="inline-flex items-center border border-white/12 px-2 py-1 text-[11px] text-muted-foreground"
                  >
                    {action.summary}
                  </span>
                ),
              )}
            </div>
          ) : null}
        </div>

        <div className="space-y-2 border-t border-white/10 px-4 pt-3">
          <AiCommandBar
            prompts={prompts}
            label={copy.promptsLabel}
            disabled={pending}
            onPick={(message) => {
              setText(message);
              void send(message);
            }}
          />
        </div>

        <form
          className="flex items-center gap-2 px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <Input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={copy.placeholder}
            maxLength={2000}
            aria-label={copy.placeholder}
            className="h-11"
          />
          <Button type="submit" variant="brass" disabled={pending || !text.trim()} className="shrink-0">
            {pending ? copy.sending : copy.send}
          </Button>
        </form>
        {error ? <p className="px-4 pb-3 text-xs text-[#E10600]">{error}</p> : null}
      </aside>
    </>
  );
}
