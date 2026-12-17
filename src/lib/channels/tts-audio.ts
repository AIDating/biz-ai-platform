import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { basePrisma } from "@/lib/db";
import { findTenantByPublicKey } from "@/lib/tenants";
import { TTS_TTL_MS, verifyTtsRequest } from "@/lib/channels/tts-sign";

const TTS_CHANNEL = "phone_tts";

type StoredClip = { exp: number; audio: string };

function encodeClip(exp: number, audio: Buffer): string {
  return JSON.stringify({ exp, audio: audio.toString("base64") } satisfies StoredClip);
}

function decodeClip(detail: string): Buffer | null {
  try {
    const parsed = JSON.parse(detail) as StoredClip;
    if (!parsed || typeof parsed.audio !== "string" || !parsed.audio) return null;
    const audio = Buffer.from(parsed.audio, "base64");
    if (audio.length < 32) return null;
    return audio;
  } catch {
    return null;
  }
}

async function forgetExpiredClips() {
  try {
    await basePrisma.channelEvent.deleteMany({
      where: { channel: TTS_CHANNEL, createdAt: { lt: new Date(Date.now() - TTS_TTL_MS - 5 * 60 * 1000) } },
    });
  } catch {
    // A cleanup failure must not stop a live call.
  }
}

/** Stores the mp3 for a short time so Twilio can fetch it without a session cookie. */
export async function storeTtsClip(input: { tenantId: string; audio: Buffer }) {
  if (input.audio.length < 32) return null;
  const exp = Date.now() + TTS_TTL_MS;
  await forgetExpiredClips();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const nonce = randomBytes(16).toString("base64url");
    try {
      await basePrisma.channelEvent.create({
        data: {
          tenantId: input.tenantId,
          channel: TTS_CHANNEL,
          externalId: nonce,
          kind: "tts",
          status: "ready",
          detail: encodeClip(exp, input.audio),
        },
      });
      return { nonce, exp };
    } catch (error) {
      const unique = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!unique || attempt === 1) throw error;
    }
  }
  return null;
}

export async function readSignedTtsAudio(input: {
  publicKey: string;
  nonce: string;
  exp: number;
  sig: string;
  now?: number;
}): Promise<{ ok: true; audio: Buffer } | { ok: false; status: 401 | 404 }> {
  if (!verifyTtsRequest(input)) return { ok: false, status: 401 };
  const tenant = await findTenantByPublicKey(input.publicKey);
  if (!tenant) return { ok: false, status: 404 };
  const row = await basePrisma.channelEvent.findUnique({
    where: {
      tenantId_channel_externalId: { tenantId: tenant.id, channel: TTS_CHANNEL, externalId: input.nonce },
    },
    select: { detail: true },
  });
  const audio = row?.detail ? decodeClip(row.detail) : null;
  if (!audio) return { ok: false, status: 404 };
  await forgetExpiredClips();
  return { ok: true, audio };
}
