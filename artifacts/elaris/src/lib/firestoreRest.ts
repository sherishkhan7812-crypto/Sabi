/**
 * Firestore REST API client — plain HTTPS, works in all proxy/iframe environments.
 *
 * Firebase SDK uses gRPC-Web (WebSocket transport) which is blocked by Replit's
 * reverse proxy. This module uses Firestore's plain-HTTPS REST API instead.
 * The SDK is kept ONLY for real-time listeners (onSnapshot).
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
    const asAny = v as any;
    // Handle Firebase serverTimestamp markers (from SDK or manual)
    if (
      asAny._methodName === "serverTimestamp" ||
      asAny.type === "serverTimestamp" ||
      asAny.__type === "serverTimestamp"
    ) {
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
    // No auth — open Firestore rules allow unauthenticated access
  }
  return headers;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Returns true if the document exists. */
export async function restDocExists(
  collectionPath: string,
  id: string
): Promise<boolean> {
  const headers = await authHeader();
  const res = await fetch(`${BASE}/${collectionPath}/${encodeURIComponent(id)}`, { headers });
  if (res.status === 404) return false;
  if (res.status === 200) return true;
  if (res.status === 401 || res.status === 403) return false;
  const body = await res.text();
  throw new Error(`Firestore REST ${res.status}: ${body}`);
}

/** Reads a document; returns null if not found. */
export async function restGetDoc(
  collectionPath: string,
  id: string
): Promise<Record<string, unknown> | null> {
  const headers = await authHeader();
  const res = await fetch(`${BASE}/${collectionPath}/${encodeURIComponent(id)}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST ${res.status}: ${body}`);
  }
  return fromDoc(await res.json());
}

/** Creates or overwrites a document at collectionPath/id. */
export async function restSetDoc(
  collectionPath: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(
    `${BASE}/${collectionPath}/${encodeURIComponent(id)}`,
    { method: "PATCH", headers, body: JSON.stringify(toDoc(data)) }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST ${res.status}: ${body}`);
  }
}

/** Updates specific fields in a document (does not overwrite other fields). */
export async function restUpdateDoc(
  collectionPath: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  const headers = await authHeader();
  const fields = Object.keys(data);
  const mask = fields.map(f => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join("&");
  const res = await fetch(
    `${BASE}/${collectionPath}/${encodeURIComponent(id)}?${mask}`,
    { method: "PATCH", headers, body: JSON.stringify(toDoc(data)) }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST ${res.status}: ${body}`);
  }
}

/**
 * Adds a document to a collection with an auto-generated ID.
 * collectionPath can include subcollections: "chats/chatId/messages"
 * Returns the new document ID.
 */
export async function restAddDoc(
  collectionPath: string,
  data: Record<string, unknown>
): Promise<string> {
  const headers = await authHeader();
  const res = await fetch(`${BASE}/${collectionPath}`, {
    method: "POST",
    headers,
    body: JSON.stringify(toDoc(data)),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST addDoc ${res.status}: ${body}`);
  }
  const result = await res.json();
  const nameParts: string[] = result.name.split("/");
  return nameParts[nameParts.length - 1];
}

/**
 * Deletes a document.
 * collectionPath can include subcollections: "chats/chatId/messages"
 */
export async function restDeleteDoc(
  collectionPath: string,
  id: string
): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(`${BASE}/${collectionPath}/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers,
  });
  // 404 is fine — doc is already gone
  if (!res.ok && res.status !== 404) {
    const body = await res.text();
    throw new Error(`Firestore REST deleteDoc ${res.status}: ${body}`);
  }
}

/** Runs a structured Firestore query and returns matching documents with their IDs. */
export async function restQuery(
  collectionId: string,
  filters: Array<{ field: string; op: string; value: unknown }>,
  options?: {
    orderBy?: { field: string; direction?: "ASCENDING" | "DESCENDING" };
    limit?: number;
  }
): Promise<Array<{ id: string } & Record<string, unknown>>> {
  const headers = await authHeader();

  const structuredQuery: any = {
    from: [{ collectionId }],
    limit: options?.limit ?? 30,
  };

  if (filters.length === 1) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: filters[0].field },
        op: filters[0].op,
        value: toValue(filters[0].value),
      },
    };
  } else if (filters.length > 1) {
    structuredQuery.where = {
      compositeFilter: {
        op: "AND",
        filters: filters.map(f => ({
          fieldFilter: {
            field: { fieldPath: f.field },
            op: f.op,
            value: toValue(f.value),
          },
        })),
      },
    };
  }

  if (options?.orderBy) {
    structuredQuery.orderBy = [
      {
        field: { fieldPath: options.orderBy.field },
        direction: options.orderBy.direction ?? "ASCENDING",
      },
    ];
  }

  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`;
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore REST query ${res.status}: ${body}`);
  }

  const results: any[] = await res.json();
  const docs: Array<{ id: string } & Record<string, unknown>> = [];

  for (const item of results) {
    if (!item.document) continue;
    const nameParts: string[] = item.document.name.split("/");
    const id = nameParts[nameParts.length - 1];
    const data = fromDoc(item.document);
    docs.push({ id, ...data });
  }

  return docs;
}
