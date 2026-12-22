/// Firestore's REST API, used instead of the SDK where a field mask matters:
/// every published wonder carries a 768-number embedding the reader never
/// needs, and the SDK has no way to leave it out. Stories are readable only
/// when signed in, so each request carries the reader's ID token.

import { auth } from "./firebase";

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

type RestValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  referenceValue?: string;
  arrayValue?: { values?: RestValue[] };
  mapValue?: { fields?: Record<string, RestValue> };
};

type Fields = Record<string, RestValue>;

function decode(v: RestValue): unknown {
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.timestampValue !== undefined) return v.timestampValue;
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(decode);
  if (v.mapValue) return decodeFields(v.mapValue.fields ?? {});
  return null;
}

export function decodeFields(fields: Fields): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));
}

/// Fetch options: on the server, Next's cache settings; in the browser,
/// nothing special.
type Init = RequestInit & { next?: { revalidate?: number } };

/// The signed-in reader's ID token as a bearer header, or none when signed
/// out (and on the server), in which case the rules refuse the read.
async function authHeader(): Promise<Record<string, string>> {
  if (typeof window === "undefined") return {};
  const token = await auth().currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function getDocument(path: string, fields: string[], init?: Init): Promise<Record<string, unknown> | null> {
  if (!PROJECT || !KEY) return null;
  const mask = fields.map((f) => `mask.fieldPaths=${f}`).join("&");
  try {
    const res = await fetch(`${BASE}/${path}?${mask}&key=${KEY}`, {
      ...init,
      headers: { ...(await authHeader()) },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Fields };
    return decodeFields(json.fields ?? {});
  } catch {
    return null;
  }
}

/// Ready daily wonders dated on or before `maxDay`, newest first, with only
/// the given fields.
export async function queryPublished(
  maxDay: string,
  fields: string[],
  init?: Init
): Promise<{ id: string; data: Record<string, unknown> }[]> {
  if (!PROJECT || !KEY) return [];
  const body = {
    structuredQuery: {
      from: [{ collectionId: "daily_wonders" }],
      select: { fields: fields.map((fieldPath) => ({ fieldPath })) },
      where: {
        compositeFilter: {
          op: "AND",
          filters: [
            { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "ready" } } },
            {
              fieldFilter: {
                field: { fieldPath: "__name__" },
                op: "LESS_THAN_OR_EQUAL",
                value: { referenceValue: `projects/${PROJECT}/databases/(default)/documents/daily_wonders/${maxDay}` },
              },
            },
          ],
        },
      },
      orderBy: [{ field: { fieldPath: "__name__" }, direction: "DESCENDING" }],
      limit: 2000,
    },
  };
  const res = await fetch(`${BASE}:runQuery?key=${KEY}`, {
    ...init,
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Firestore query failed: ${res.status}`);
  const rows = (await res.json()) as { document?: { name: string; fields?: Fields } }[];
  return rows
    .filter((r) => r.document)
    .map((r) => ({ id: r.document!.name.split("/").pop()!, data: decodeFields(r.document!.fields ?? {}) }));
}
