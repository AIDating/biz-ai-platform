"use client";

import { useEffect, useRef, useState } from "react";
import { RedLineWordmark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/ro";
import { cn } from "@/lib/cn";
import type { WidgetTheme } from "@/lib/widget-theme";

type Message = { id: string; role: string; content: string; createdAt: string };
type Slot = { startsAt: string; label: string; timeLabel: string };
type WorkerChoice = { id: string; name: string; roleLabel: string; day: string };
type Visitor = { name: string; phone: string; email: string };

export function ChatPanel({
  publicKey,
  copy,
  locale,
  theme = "light",
}: {
  publicKey: string;
  copy: Dictionary["chat"];
  locale: "ro" | "en";
  theme?: WidgetTheme;
}) {
  const dark = theme === "dark";
  const visitorKey = useRef("");
  const scroller = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [greeting, setGreeting] = useState("");
  const [offline, setOffline] = useState(false);
  const [mock, setMock] = useState(false);
  const [services, setServices] = useState<{ name: string; priceLabel?: string; label?: string }[]>([]);
  const [fxCaption, setFxCaption] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [workers, setWorkers] = useState<WorkerChoice[]>([]);
  const [chosenWorker, setChosenWorker] = useState<{ id: string; day: string } | null>(null);
  const [visitor, setVisitor] = useState<Visitor>({ name: "", phone: "", email: "" });
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [pendingSlot, setPendingSlot] = useState<string | null>(null);
  const [contact, setContact] = useState({ name: "", phone: "", email: "", service: "" });

  useEffect(() => {
    const storageKey = `redline:${publicKey}`;
    let key = localStorage.getItem(storageKey);
    if (!key) {
      key = crypto.randomUUID();
      localStorage.setItem(storageKey, key);
    }
    visitorKey.current = key;
    void fetch(`/api/widget/${publicKey}?visitorKey=${encodeURIComponent(key)}&locale=${locale}`)
      .then(async (response) => {
        if (!response.ok) {
          setMissing(true);
          return;
        }
        const data = await response.json();
        setBusinessName(data.config.businessName);
        setGreeting(data.config.greeting);
        setOffline(!data.config.enabled);
        setMock(Boolean(data.config.mock));
        setServices(data.config.services ?? []);
        setFxCaption(data.config.fxCaption ?? "");
        setMessages(data.messages ?? []);
        setVisitor(data.visitor ?? { name: "", phone: "", email: "" });
      })
      .catch(() => setMissing(true))
      .finally(() => setReady(true));
  }, [publicKey, locale]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages, slots, workers, pendingSlot, pending]);

  async function send(extra?: {
    message?: string;
    slotStartsAt?: string | null;
    workerId?: string | null;
    day?: string | null;
    contact?: { name: string; phone: string; email: string; service?: string };
  }) {
    setPending(true);
    setError("");
    const plainMessage = !extra?.slotStartsAt && !extra?.workerId;
    const response = await fetch(`/api/widget/${publicKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorKey: visitorKey.current,
        message: extra?.message ?? text,
        slotStartsAt: extra?.slotStartsAt ?? null,
        workerId: extra?.slotStartsAt || extra?.workerId ? (extra?.workerId ?? chosenWorker?.id ?? "") : "",
        day: extra?.slotStartsAt || extra?.day ? (extra?.day ?? chosenWorker?.day ?? "") : "",
        locale,
        contact: extra?.contact,
      }),
    });
    setPending(false);
    if (response.status === 429) {
      setError(copy.rate);
      return;
    }
    if (!response.ok) {
      setError(copy.sendFailed);
      return;
    }
    const data = await response.json();
    const handoverNotice = data.reply === copy.handedOver;
    setMessages(data.messages ?? []);
    if (!handoverNotice) {
      setSlots(data.slots ?? []);
      setWorkers(data.workers ?? []);
    }
    setVisitor(data.visitor ?? visitor);
    setOffline(Boolean(data.offline));
    setMock(Boolean(data.mock));
    setText("");
    if (plainMessage && !handoverNotice) {
      setChosenWorker(null);
      setPendingSlot(null);
    } else if (data.needContact && extra?.slotStartsAt) {
      setPendingSlot(extra.slotStartsAt);
    } else if (!handoverNotice) {
      setPendingSlot(null);
    }
    if (extra?.slotStartsAt && !data.needContact && (data.slots ?? []).length === 0) setChosenWorker(null);
  }

  function chooseSlot(startsAt: string) {
    const known = visitor.name && (visitor.phone || visitor.email);
    if (!known) {
      setPendingSlot(startsAt);
      setContact((current) => ({ ...current, name: visitor.name, phone: visitor.phone, email: visitor.email }));
      return;
    }
    void send({ message: "", slotStartsAt: startsAt, workerId: chosenWorker?.id, day: chosenWorker?.day });
  }

  if (!ready) {
    return (
      <p className={cn("grid h-full place-items-center text-sm text-muted-foreground", dark && "rl-chat-dark")}>
        {copy.placeholder}
      </p>
    );
  }
  if (missing) {
    return (
      <p className={cn("grid h-full place-items-center px-6 text-center text-sm", dark && "rl-chat-dark")}>
        {copy.unavailable}
      </p>
    );
  }

  const showGreeting = messages.length === 0 && greeting;

  return (
    <div className={cn("flex h-full min-h-0 flex-col", dark ? "rl-chat-dark bg-[#05070d] text-[#f4f7fb]" : "bg-white")}>
      <header className={cn("flex items-center gap-2.5 border-b px-4 py-3", dark && "border-white/12")}>
        <div className="min-w-0">
          <RedLineWordmark className="text-[1.05rem]" tone={dark ? "dark" : "light"} />
          <p className="mt-1 truncate text-sm font-medium leading-tight text-muted-foreground">{businessName}</p>
        </div>
      </header>
      {offline ? (
        <p className="border-l-2 border-[#E10600] px-4 py-2 text-xs text-muted-foreground">
          {copy.offlineReply.replaceAll("{business}", businessName)}
        </p>
      ) : null}
      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {showGreeting ? <Bubble role="assistant" copy={copy} dark={dark}>{greeting}</Bubble> : null}
        {messages.map((message) => (
          <Bubble key={message.id} role={message.role} copy={copy} dark={dark}>
            {message.content}
          </Bubble>
        ))}
        {workers.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{copy.workers}</p>
            <div className="flex flex-col gap-1.5">
              {workers.map((worker) => (
                <button
                  key={worker.id}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setChosenWorker({ id: worker.id, day: worker.day });
                    void send({ message: "", workerId: worker.id, day: worker.day });
                  }}
                  className={cn(
                    "min-h-11 rounded-2xl border px-3 py-2 text-left text-sm hover:border-primary disabled:opacity-50",
                    dark ? "border-white/12 bg-[#0a0f1d] text-[#f4f7fb] hover:border-[#E10600]" : "bg-white",
                  )}
                >
                  {worker.name}
                  {worker.roleLabel ? <span className="text-muted-foreground"> · {worker.roleLabel}</span> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {slots.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{copy.slots}</p>
            <div className="flex flex-col gap-1.5">
              {slots.map((slot) => (
                <button
                  key={slot.startsAt}
                  type="button"
                  disabled={pending}
                  onClick={() => chooseSlot(slot.startsAt)}
                  className={cn(
                    "rounded-2xl border px-3 py-2 text-left text-sm hover:border-primary disabled:opacity-50",
                    dark ? "border-white/12 bg-[#0a0f1d] text-[#f4f7fb] hover:border-[#E10600]" : "bg-white",
                  )}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {pendingSlot ? (
          <form
            className={cn("space-y-2 rounded-2xl border p-3", dark ? "border-white/12 bg-[#0a0f1d]" : "bg-white")}
            onSubmit={(event) => {
              event.preventDefault();
              void send({
                message: contact.service ? `${copy.service}: ${contact.service}` : "",
                slotStartsAt: pendingSlot,
                workerId: chosenWorker?.id,
                day: chosenWorker?.day,
                contact,
              });
            }}
          >
            <p className="text-sm font-medium">{copy.contactTitle}</p>
            <Input
              required
              placeholder={copy.name}
              value={contact.name}
              onChange={(event) => setContact({ ...contact, name: event.target.value })}
            />
            <Input
              placeholder={copy.phone}
              value={contact.phone}
              onChange={(event) => setContact({ ...contact, phone: event.target.value })}
            />
            <Input
              placeholder={copy.email}
              value={contact.email}
              onChange={(event) => setContact({ ...contact, email: event.target.value })}
            />
            {services.length > 0 ? (
              <select
                className={cn(
                  "h-11 w-full rounded-xl border px-3 text-sm",
                  dark ? "border-white/16 bg-[#05070d] text-[#f4f7fb]" : "bg-card",
                )}
                value={contact.service}
                onChange={(event) => setContact({ ...contact, service: event.target.value })}
              >
                <option value="">{copy.service}</option>
                {services.map((service) => (
                  <option key={service.name} value={service.name}>
                    {service.priceLabel ? `${service.name} · ${service.priceLabel}` : service.name}
                  </option>
                ))}
              </select>
            ) : null}
            <p className="text-xs text-muted-foreground">{copy.contactHint}</p>
            <Button type="submit" disabled={pending} className={cn("w-full", dark && "bg-[#E10600] text-white hover:bg-[#c10500] disabled:opacity-80")}>
              {copy.confirm}
            </Button>
          </form>
        ) : null}
        {pending ? <p className="text-xs text-muted-foreground">{copy.desk}…</p> : null}
      </div>
      {error ? <p className="px-3 text-xs text-destructive">{error}</p> : null}
      {services.length > 0 ? (
        <div className={cn("border-t px-3 py-2", dark && "border-white/12")}>
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
            {services.map((service) => (
              <button
                key={service.name}
                type="button"
                disabled={pending}
                onClick={() => void send({ message: service.name })}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs hover:border-[#E10600] disabled:opacity-50",
                  dark && "border-white/16 text-[#f4f7fb]",
                )}
              >
                {service.priceLabel ? `${service.name} · ${service.priceLabel}` : service.name}
              </button>
            ))}
          </div>
          {fxCaption ? <p className="mt-1 text-[11px] text-muted-foreground">{fxCaption}</p> : null}
        </div>
      ) : null}
      <form
        className={cn("flex gap-2 border-t p-3", dark && "border-white/12")}
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          void send({ message: text });
        }}
      >
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={copy.placeholder}
          maxLength={2000}
          aria-label={copy.placeholder}
        />
        <Button
          type="submit"
          disabled={pending || !text.trim()}
          className={dark ? "bg-[#E10600] text-white hover:bg-[#c10500] disabled:opacity-80" : undefined}
        >
          {copy.send}
        </Button>
      </form>
      {mock ? <p className="px-3 pb-3 text-[11px] leading-4 text-muted-foreground">{copy.mock}</p> : null}
    </div>
  );
}

function Bubble({
  role,
  children,
  copy,
  dark,
}: {
  role: string;
  children: string;
  copy: Dictionary["chat"];
  dark: boolean;
}) {
  const mine = role === "visitor" || role === "user";
  return (
    <div className={mine ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          mine
            ? cn(
                "max-w-[85%] rounded-2xl rounded-br-md px-3 py-2 text-sm",
                dark ? "bg-[#E10600] text-white" : "bg-primary text-primary-foreground",
              )
            : cn(
                "max-w-[85%] rounded-2xl rounded-bl-md border px-3 py-2 text-sm",
                dark ? "border-white/12 bg-[#0a0f1d] text-[#f4f7fb]" : "bg-white",
              )
        }
      >
        <p className={cn("mb-1 text-[10px] uppercase tracking-wide", dark && mine ? "text-white" : "opacity-70")}>
          {mine ? copy.you : copy.desk}
        </p>
        <p className="whitespace-pre-wrap">{children}</p>
      </div>
    </div>
  );
}
