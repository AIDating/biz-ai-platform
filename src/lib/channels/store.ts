import { basePrisma } from "@/lib/db";
import { decryptSecret, encryptSecret, maskSecretHint } from "@/lib/secret-crypto";

/**
 * Per-tenant channel credentials, kept in the existing Integration row.
 *
 * configJson shape:
 *   {
 *     "fields":   { "<name>": "<plain value>" },
 *     "secrets":  { "<name>": "v1:<iv>:<tag>:<ciphertext>" },
 *     "enabled":  true,
 *     "updatedAt":"2026-01-01T00:00:00.000Z"
 *   }
 *
 * WhatsApp fields: wabaId, phoneNumberId, displayPhoneNumber.
 * WhatsApp secrets: accessToken, appSecret, verifyToken.
 * Phone fields: accountSid, phoneNumber, elevenLabsVoiceId (optional).
 * Phone secrets: authToken, elevenLabsApiKey (optional, encrypted).
 *
 * Only the owning tenant can read its row, and every read goes through tenantId.
 */

export type ChannelKey = "whatsapp" | "phone";

type StoredConfig = {
  fields?: Record<string, string>;
  secrets?: Record<string, string>;
  enabled?: boolean;
  updatedAt?: string;
};

export type ChannelConfigView = {
  enabled: boolean;
  fields: Record<string, string>;
  secretHints: Record<string, string>;
  updatedAt: string | null;
};

function parseConfig(configJson: string | null | undefined): StoredConfig {
  if (!configJson) return {};
  try {
    const parsed = JSON.parse(configJson) as StoredConfig;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function readRow(tenantId: string, channel: ChannelKey) {
  return basePrisma.integration.findFirst({ where: { tenantId, channel } });
}

export async function readChannelConfig(tenantId: string, channel: ChannelKey): Promise<ChannelConfigView> {
  const row = await readRow(tenantId, channel);
  const stored = parseConfig(row?.configJson);
  const fields = { ...(stored.fields ?? {}) };
  const secretHints: Record<string, string> = {};
  for (const [name, payload] of Object.entries(stored.secrets ?? {})) {
    const plain = decryptSecret(payload);
    secretHints[name] = plain ? maskSecretHint(plain) : "";
  }
  return {
    enabled: Boolean(row?.enabled && stored.enabled !== false),
    fields,
    secretHints,
    updatedAt: stored.updatedAt ?? row?.updatedAt.toISOString() ?? null,
  };
}

/** Plaintext credentials for one channel, decrypted only in memory. */
export async function readChannelSecrets(tenantId: string, channel: ChannelKey) {
  const row = await readRow(tenantId, channel);
  const stored = parseConfig(row?.configJson);
  const secrets: Record<string, string> = {};
  for (const [name, payload] of Object.entries(stored.secrets ?? {})) {
    const plain = decryptSecret(payload);
    if (plain) secrets[name] = plain;
  }
  return {
    found: Boolean(row),
    enabled: Boolean(row?.enabled && stored.enabled !== false),
    fields: { ...(stored.fields ?? {}) },
    secrets,
  };
}

export type SaveChannelInput = {
  fields: Record<string, string>;
  /** Keys whose value is encrypted. An empty value keeps the stored secret. */
  secrets: Record<string, string>;
  /** Secret names to delete when the submitted value is empty. */
  clearSecrets?: string[];
  enabled: boolean;
};

export async function saveChannelConfig(tenantId: string, channel: ChannelKey, input: SaveChannelInput) {
  const row = await readRow(tenantId, channel);
  const current = parseConfig(row?.configJson);
  const secrets = { ...(current.secrets ?? {}) };
  const clear = new Set(input.clearSecrets ?? []);
  for (const [name, value] of Object.entries(input.secrets)) {
    const trimmed = value.trim();
    if (trimmed) secrets[name] = encryptSecret(trimmed);
    else if (clear.has(name)) delete secrets[name];
  }
  for (const name of clear) {
    if (!input.secrets[name]?.trim()) delete secrets[name];
  }
  const fields = { ...(current.fields ?? {}), ...input.fields };
  const configJson = JSON.stringify({
    fields,
    secrets,
    enabled: input.enabled,
    updatedAt: new Date().toISOString(),
  } satisfies StoredConfig);

  const existing = await readRow(tenantId, channel);
  if (existing) {
    await basePrisma.integration.updateMany({
      where: { id: existing.id, tenantId },
      data: { configJson, enabled: input.enabled },
    });
  } else {
    await basePrisma.integration.create({
      data: { tenantId, channel, configJson, enabled: input.enabled },
    });
  }
  return readChannelConfig(tenantId, channel);
}

/** Switching off keeps the credentials so the owner can turn it back on. */
export async function setChannelEnabled(tenantId: string, channel: ChannelKey, enabled: boolean) {
  const row = await readRow(tenantId, channel);
  if (!row) return false;
  const current = parseConfig(row.configJson);
  await basePrisma.integration.updateMany({
    where: { id: row.id, tenantId },
    data: {
      enabled,
      configJson: JSON.stringify({ ...current, enabled, updatedAt: new Date().toISOString() }),
    },
  });
  return true;
}

/** Forgets the credentials completely. */
export async function disconnectChannel(tenantId: string, channel: ChannelKey) {
  const row = await readRow(tenantId, channel);
  if (!row) return false;
  await basePrisma.integration.updateMany({
    where: { id: row.id, tenantId },
    data: { enabled: false, configJson: JSON.stringify({ enabled: false }) },
  });
  return true;
}

/** True when the channel has everything it needs to receive and answer. */
export function isChannelReady(channel: ChannelKey, config: { fields: Record<string, string>; secrets: Record<string, string> }) {
  if (channel === "whatsapp") {
    return Boolean(config.fields.phoneNumberId && config.secrets.accessToken && config.secrets.appSecret && config.secrets.verifyToken);
  }
  return Boolean(config.fields.accountSid && config.secrets.authToken);
}
