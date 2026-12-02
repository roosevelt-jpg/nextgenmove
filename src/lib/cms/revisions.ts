import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { revalidateAdminCollection } from "@/lib/admin/revalidate";
import { stripUndefined } from "@/lib/stripUndefined";
import { serializeTimestamp } from "@/lib/firestore-utils";

export type CmsRevisionSource = "ai" | "manual";

export type CmsRevisionRecord = {
  id: string;
  collection: string;
  documentId: string;
  fields: string[];
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  actorUid: string;
  source: CmsRevisionSource;
  undone: boolean;
  createdAt: string | null;
};

function pickFields(
  data: Record<string, unknown>,
  fields: string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of fields) {
    if (key in data) out[key] = data[key];
  }
  return out;
}

function serializeValue(value: unknown): unknown {
  if (value && typeof value === "object" && "toDate" in value) {
    return serializeTimestamp(value as FirebaseFirestore.Timestamp);
  }
  return value;
}

function serializeMap(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    out[key] = serializeValue(value);
  }
  return out;
}

/** Snapshot changed fields before a write so admins can undo. */
export async function recordCmsRevision(input: {
  collection: string;
  documentId: string;
  fields: string[];
  beforeDoc: Record<string, unknown>;
  afterPatch: Record<string, unknown>;
  actorUid: string;
  source: CmsRevisionSource;
}): Promise<string | null> {
  const fields = input.fields.filter((key) => key && !["updatedAt", "updatedBy", "createdAt", "createdBy"].includes(key));
  if (!fields.length) return null;

  const before = serializeMap(pickFields(input.beforeDoc, fields));
  const after = serializeMap(pickFields(input.afterPatch, fields));
  const ref = adminDb.collection("cms_revisions").doc();
  await ref.set(
    stripUndefined({
      id: ref.id,
      collection: input.collection,
      documentId: input.documentId,
      fields,
      before,
      after,
      actorUid: input.actorUid,
      source: input.source,
      undone: false,
      createdAt: FieldValue.serverTimestamp(),
    }),
  );
  return ref.id;
}

export async function listCmsRevisions(options?: {
  collection?: string;
  documentId?: string;
  limit?: number;
}): Promise<CmsRevisionRecord[]> {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 50);
  const query: FirebaseFirestore.Query = adminDb
    .collection("cms_revisions")
    .orderBy("createdAt", "desc")
    .limit(limit);

  // Prefer simple recent list; filter in memory when needed (avoids composite indexes).
  const snap = await query.get();
  let rows = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      collection: String(data.collection ?? ""),
      documentId: String(data.documentId ?? ""),
      fields: Array.isArray(data.fields) ? data.fields.map(String) : [],
      before: (data.before as Record<string, unknown>) ?? {},
      after: (data.after as Record<string, unknown>) ?? {},
      actorUid: String(data.actorUid ?? ""),
      source: (data.source === "ai" ? "ai" : "manual") as CmsRevisionSource,
      undone: Boolean(data.undone),
      createdAt: serializeTimestamp(data.createdAt),
    } satisfies CmsRevisionRecord;
  });

  if (options?.collection) {
    rows = rows.filter((row) => row.collection === options.collection);
  }
  if (options?.documentId) {
    rows = rows.filter((row) => row.documentId === options.documentId);
  }
  return rows;
}

export async function undoCmsRevision(
  revisionId: string,
  actorUid: string,
): Promise<{ ok: true; collection: string; documentId: string; fields: string[] } | { ok: false; error: string }> {
  const ref = adminDb.collection("cms_revisions").doc(revisionId);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, error: "not_found" };
  const data = snap.data()!;
  if (data.undone) return { ok: false, error: "already_undone" };

  const collection = String(data.collection ?? "");
  const documentId = String(data.documentId ?? "");
  const before = (data.before as Record<string, unknown>) ?? {};
  const fields = Array.isArray(data.fields) ? data.fields.map(String) : Object.keys(before);
  if (!collection || !documentId || !fields.length) {
    return { ok: false, error: "invalid_revision" };
  }

  const docRef = adminDb.collection(collection).doc(documentId);
  const existing = await docRef.get();
  if (!existing.exists) return { ok: false, error: "document_missing" };

  const restore = stripUndefined({
    ...before,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actorUid,
  });
  await docRef.set(restore, { merge: true });
  await ref.set(
    stripUndefined({
      undone: true,
      undoneAt: FieldValue.serverTimestamp(),
      undoneBy: actorUid,
    }),
    { merge: true },
  );
  revalidateAdminCollection(collection);
  return { ok: true, collection, documentId, fields };
}
