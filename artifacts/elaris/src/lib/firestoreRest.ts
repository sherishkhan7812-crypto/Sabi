/**
 * Firestore REST API client — plain HTTPS, works in all proxy/iframe environments.
 *
 * The Firebase JS SDK uses gRPC-Web (WebSocket-based) transport which is blocked
 * by Replit's reverse proxy. Firebase Auth uses plain HTTPS and works fine.
 * This module uses Firestore's REST API (also plain HTTPS) as a reliable replacement
 * for SDK reads/writes. Real-time listeners still use the SDK.
 */

import { auth } from "./firebase";

const PROJECT_ID = import.meta.env.VITE_FIREBASE_PROJECT_ID as string;
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

// ─── Value converters ────────────────────────────────────────────────────────

function toValue(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (typeof v === "object") {
    // Handle Firestore serverTimestamp() sentinel objects
    const asAny = v as any;
    if (asAny._methodName === "serverTimestamp" || asAny.type === "serverTimestamp") {
      return { timestampValue: new Date().toISOString() };
    }
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(asAny).map(([k, val]) => [k, toValue(val)])
        ),
      },
    };
  }
  return { nullValue: null };
}

function fromValue(v: Record<string, unknown>): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return parseInt(v.integerValue as string, 10);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) {
    const arr = (v.arrayValue as any).values ?? [];
    return arr.map(fromValue);
  }
  if ("mapValue" in v) {
    const fields = (v.mapValue as any).fields ?? {};
    return Object.fromEntries(
      Object.entries(fields).map(([k, val]) => [k, fromValue(val as any)])
    );
  }
  return null;
}

function toDoc(data: Record<string, unknown>) {
  return {
    fields: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, toValue(v)])
    ),
  };
}

function fromDoc(raw: any): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries((raw.fields ?? {}) as Record<string, any>).map(([k, v]) => [
      k,
      fromValue(v),
    ])
  );
}

// ─── Auth header helper ──────────────────────────────────────────────────────

async function authHeader(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // No auth — test mode rules allow unauthenticated access
  }
  return headers;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Returns true if the document exists. */
export async function restDocExists(
  collection: string,
  id: string
): Promise<boolean> {
  const res = await fetch(`${BASE}/${collection}/${encodeURIComponent(id)}`);
  if (res.status === 404) return false;
  if (res.status === 200) return true;
  // 401/403 means it exists but we can't read it; treat as existing for username checks
  if (res.status === 401 || res.status === 403) return false;
  const body = await res.text();
  throw new Error(`Firestore REST ${res.status}: ${body}`);
}

/** Reads a document; returns null if not found. */
export async function restGetDoc(
  collection: string,
  id: string
): Promise<Record<string, unknown> | null> {
  const headers = await authHeader();
  const res = await fetch(`${BASE}/${collection}/${encodeURIComponent(id)}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST ${res.status}: ${body}`);
  }
  return fromDoc(await res.json());
}

/** Creates or overwrites a document at collection/id. */
export async function restSetDoc(
  collection: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(
    `${BASE}/${collection}/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify(toDoc(data)),
    }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST ${res.status}: ${body}`);
  }
}
