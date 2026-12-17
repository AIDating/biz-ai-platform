/**
 * Identifiers that are interpolated into provider URLs.
 * The patterns are the whole value: no slashes, dots, or query strings, so a
 * crafted id cannot change the host or the path.
 */

/** Twilio Account SID. */
export const TWILIO_ACCOUNT_SID = /^AC[0-9a-fA-F]{32}$/;

/** Twilio incoming phone number SID. */
export const TWILIO_PHONE_SID = /^PN[0-9a-fA-F]{32}$/;

/** Tenant public key, safe to place in the phone webhook path. */
export const TENANT_PUBLIC_KEY = /^pk_[A-Za-z0-9_-]{6,70}$/;
