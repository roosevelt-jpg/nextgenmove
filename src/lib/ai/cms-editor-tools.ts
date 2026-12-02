import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import {
  ENTITY_SCHEMAS,
  type AdminCollection,
  type AdminFieldSchema,
} from "@/lib/admin/entity-schemas";
import { revalidateAdminCollection } from "@/lib/admin/revalidate";
import { stripUndefined } from "@/lib/stripUndefined";
import { serializeTimestamp } from "@/lib/firestore-utils";
import { recordCmsRevision } from "@/lib/cms/revisions";
import type { GeminiToolDeclaration } from "@/lib/ai/gemini";

/** Marketing CMS surfaces the AI Website Editor may read/write. */
export const CMS_AI_SINGLETONS = [
  "page_home",
  "page_about",
  "page_how_it_works",
  "page_pricing",
  "page_tracks",
  "page_visa_path",
  "page_marketplace",
] as const;

export const CMS_AI_LIST_COLLECTIONS = [
  "testimonials",
  "talent_stories",
  "articles",
  "cms_pages",
  "video_cards",
  "podcast_episodes",
  "public_roles",
  "content_items",
] as const;

export const CMS_AI_COLLECTIONS = [
  ...CMS_AI_SINGLETONS,
  ...CMS_AI_LIST_COLLECTIONS,
  "site_settings",
] as const;

export type CmsAiCollection = (typeof CMS_AI_COLLECTIONS)[number];

/** Safe marketing/branding keys on site_settings — never auth/billing/integrations. */
const SITE_SETTINGS_SAFE_KEYS = new Set([
  "siteName",
  "brandMark",
  "tagline",
  "timezone",
  "defaultCurrency",
  "siteDescription",
  "logoUrl",
  "faviconUrl",
  "defaultMetaTitle",
  "defaultMetaDescription",
  "contactEmail",
  "contactPhone",
  "contactAddress",
  "socialLinks",
  "footerNav",
  "publicNav",
  "adminNavLabels",
  "adminPageLabels",
  "formLabels",
  "pageLabels",
  "authLabels",
  "conversionLabels",
]);

const EDITOR_HREF: Record<string, string> = {
  page_home: "/admin/content/home",
  page_about: "/admin/content/about",
  page_how_it_works: "/admin/content/how-it-works",
  page_pricing: "/admin/content/pricing",
  page_tracks: "/admin/content/tracks",
  page_visa_path: "/admin/content/visa-path",
  page_marketplace: "/admin/content/marketplace",
  testimonials: "/admin/content/testimonials",
  talent_stories: "/admin/content/stories",
  articles: "/admin/content/journal",
  cms_pages: "/admin/content/pages",
  video_cards: "/admin/content/videos",
  podcast_episodes: "/admin/content/podcast",
  public_roles: "/admin/content/roles",
  content_items: "/admin/content",
  site_settings: "/admin/settings",
};

export type CmsAiChange = {
  collection: string;
  id: string;
  fields: string[];
  editorHref: string;
  action: "updated" | "created";
};

function isCmsAiCollection(value: string): value is CmsAiCollection {
  return (CMS_AI_COLLECTIONS as readonly string[]).includes(value);
}

function schemaFieldKeys(fields: AdminFieldSchema[]): Set<string> {
  return new Set(fields.map((f) => f.key));
}

function serializeDoc(
  id: string,
  data: FirebaseFirestore.DocumentData,
): Record<string, unknown> {
  const output: Record<string, unknown> = { id };
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === "object" && "toDate" in value) {
      output[key] = serializeTimestamp(value as FirebaseFirestore.Timestamp);
    } else {
      output[key] = value;
    }
  }
  return output;
}

function filterAllowedFields(
  collection: CmsAiCollection,
  fields: Record<string, unknown>,
): { allowed: Record<string, unknown>; rejected: string[] } {
  const rejected: string[] = [];
  const allowed: Record<string, unknown> = {};

  if (collection === "site_settings") {
    for (const [key, value] of Object.entries(fields)) {
      if (SITE_SETTINGS_SAFE_KEYS.has(key)) {
        allowed[key] = value;
      } else {
        rejected.push(key);
      }
    }
    return { allowed, rejected };
  }

  const schema = ENTITY_SCHEMAS[collection];
  if (!schema) {
    return { allowed: {}, rejected: Object.keys(fields) };
  }
  const keys = schemaFieldKeys(schema.fields);
  for (const [key, value] of Object.entries(fields)) {
    if (keys.has(key)) {
      allowed[key] = value;
    } else {
      rejected.push(key);
    }
  }
  return { allowed, rejected };
}

export const CMS_EDITOR_TOOL_DECLARATIONS: readonly GeminiToolDeclaration[] = [
  {
    name: "list_editable_surfaces",
    description:
      "List website surfaces this AI editor can change (pages, lists, safe site settings).",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "get_cms_document",
    description:
      "Read an allowlisted CMS document. For page_* and site_settings use id \"default\".",
    parameters: {
      type: "OBJECT",
      properties: {
        collection: {
          type: "STRING",
          description: `One of: ${CMS_AI_COLLECTIONS.join(", ")}`,
        },
        id: {
          type: "STRING",
          description: 'Document id, or "default" for singletons',
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "update_cms_fields",
    description:
      "Update allowlisted fields on a CMS document. Only marketing copy fields. Prefer small patches. Pass fieldsJson as a JSON object string, e.g. {\"headline\":\"New headline\"}.",
    parameters: {
      type: "OBJECT",
      properties: {
        collection: { type: "STRING" },
        id: {
          type: "STRING",
          description: 'Document id or "default" for page_* / site_settings',
        },
        fieldsJson: {
          type: "STRING",
          description: 'JSON object of field keys to new values, e.g. {"headline":"..."}',
        },
      },
      required: ["collection", "fieldsJson"],
    },
  },
  {
    name: "create_cms_draft",
    description:
      "Create a draft list item (testimonials, talent_stories, articles, cms_pages, video_cards, podcast_episodes, public_roles, content_items). Defaults status to draft unless publish=true. Pass fieldsJson as a JSON object string.",
    parameters: {
      type: "OBJECT",
      properties: {
        collection: { type: "STRING" },
        fieldsJson: {
          type: "STRING",
          description: "JSON object of initial field values",
        },
        publish: {
          type: "BOOLEAN",
          description: "If true, set status published; otherwise draft",
        },
      },
      required: ["collection", "fieldsJson"],
    },
  },
];

function parseFieldsArg(args: Record<string, unknown>): Record<string, unknown> | null {
  if (typeof args.fieldsJson === "string" && args.fieldsJson.trim()) {
    try {
      const parsed = JSON.parse(args.fieldsJson) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  if (args.fields && typeof args.fields === "object" && !Array.isArray(args.fields)) {
    return args.fields as Record<string, unknown>;
  }
  return null;
}

export const CMS_EDITOR_SYSTEM = `You are the Nextgenmove AI Website Editor for admins.
Help non-technical staff update public marketing website copy in plain language.
Use tools to read and write only allowlisted CMS collections.
After changes, briefly confirm what changed and which admin screen can review it.
Never invent unpublished content as live. Prefer draft for new testimonials/stories/articles unless the admin asks to publish.
Never edit students, companies, users, jobs, integrations, email templates, program levers, or security settings.
Keep replies concise.`;

export async function executeCmsEditorTool(
  name: string,
  args: Record<string, unknown>,
  actorUid: string,
): Promise<{ result: string; change?: CmsAiChange }> {
  switch (name) {
    case "list_editable_surfaces": {
      const surfaces = CMS_AI_COLLECTIONS.map((collection) => {
        const schema = ENTITY_SCHEMAS[collection];
        const fieldKeys =
          collection === "site_settings"
            ? Array.from(SITE_SETTINGS_SAFE_KEYS)
            : (schema?.fields ?? []).map((f) => f.key);
        return {
          collection,
          singleton: Boolean(schema?.singletonId) || collection === "site_settings",
          editorHref: EDITOR_HREF[collection] ?? "/admin/content",
          fieldKeys: fieldKeys.slice(0, 40),
        };
      });
      return { result: JSON.stringify({ surfaces }) };
    }

    case "get_cms_document": {
      const collection = String(args.collection ?? "");
      if (!isCmsAiCollection(collection)) {
        return {
          result: JSON.stringify({ error: "collection_not_allowed", collection }),
        };
      }
      const schema = ENTITY_SCHEMAS[collection];
      const id =
        String(args.id ?? "").trim() ||
        schema?.singletonId ||
        (collection === "site_settings" ? "default" : "");
      if (!id) {
        return { result: JSON.stringify({ error: "id_required" }) };
      }
      const snap = await adminDb.collection(collection).doc(id).get();
      if (!snap.exists) {
        return {
          result: JSON.stringify({
            error: "not_found",
            collection,
            id,
            hint: "Document may need to be created from the admin editor first.",
          }),
        };
      }
      const doc = serializeDoc(snap.id, snap.data()!);
      // Keep payload small for the model.
      const compact = JSON.stringify(doc);
      if (compact.length > 12000) {
        const keys = Object.keys(doc).slice(0, 60);
        const trimmed: Record<string, unknown> = { id: doc.id };
        for (const key of keys) {
          const value = doc[key];
          if (typeof value === "string" && value.length > 500) {
            trimmed[key] = `${value.slice(0, 500)}…`;
          } else if (Array.isArray(value) && value.length > 20) {
            trimmed[key] = value.slice(0, 20);
          } else {
            trimmed[key] = value;
          }
        }
        return {
          result: JSON.stringify({
            collection,
            truncated: true,
            document: trimmed,
          }),
        };
      }
      return { result: JSON.stringify({ collection, document: doc }) };
    }

    case "update_cms_fields": {
      const collection = String(args.collection ?? "");
      if (!isCmsAiCollection(collection)) {
        return {
          result: JSON.stringify({ error: "collection_not_allowed", collection }),
        };
      }
      const rawFields = parseFieldsArg(args);
      if (!rawFields || !Object.keys(rawFields).length) {
        return {
          result: JSON.stringify({
            error: "fields_required",
            hint: 'Pass fieldsJson as a JSON object string, e.g. {"headline":"Hello"}',
          }),
        };
      }

      const schema = ENTITY_SCHEMAS[collection];
      const id =
        String(args.id ?? "").trim() ||
        schema?.singletonId ||
        (collection === "site_settings" ? "default" : "");
      if (!id) {
        return { result: JSON.stringify({ error: "id_required" }) };
      }

      const { allowed, rejected } = filterAllowedFields(collection, rawFields);
      if (!Object.keys(allowed).length) {
        return {
          result: JSON.stringify({
            error: "no_allowed_fields",
            rejected,
          }),
        };
      }

      const ref = adminDb.collection(collection).doc(id);
      const existing = await ref.get();
      const beforeDoc = (existing.data() ?? {}) as Record<string, unknown>;
      const payload = stripUndefined({
        ...allowed,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actorUid,
      });

      if (!existing.exists) {
        if (schema?.singletonId || collection === "site_settings") {
          await ref.set(
            stripUndefined({
              id,
              ...payload,
              createdAt: FieldValue.serverTimestamp(),
            }),
            { merge: true },
          );
        } else {
          return { result: JSON.stringify({ error: "not_found", collection, id }) };
        }
      } else {
        await recordCmsRevision({
          collection,
          documentId: id,
          fields: Object.keys(allowed),
          beforeDoc,
          afterPatch: allowed,
          actorUid,
          source: "ai",
        });
        await ref.set(payload, { merge: true });
      }

      if (isAdminCollectionSafe(collection)) {
        revalidateAdminCollection(collection);
      }

      const change: CmsAiChange = {
        collection,
        id,
        fields: Object.keys(allowed),
        editorHref: EDITOR_HREF[collection] ?? "/admin/content",
        action: "updated",
      };
      return {
        result: JSON.stringify({
          ok: true,
          ...change,
          rejected: rejected.length ? rejected : undefined,
        }),
        change,
      };
    }

    case "create_cms_draft": {
      const collection = String(args.collection ?? "");
      if (
        !(CMS_AI_LIST_COLLECTIONS as readonly string[]).includes(collection)
      ) {
        return {
          result: JSON.stringify({
            error: "collection_not_allowed_for_create",
            collection,
          }),
        };
      }
      const rawFields = parseFieldsArg(args);
      if (!rawFields) {
        return {
          result: JSON.stringify({
            error: "fields_required",
            hint: "Pass fieldsJson as a JSON object string",
          }),
        };
      }
      const publish = Boolean(args.publish);
      const { allowed, rejected } = filterAllowedFields(
        collection as CmsAiCollection,
        rawFields,
      );
      const schema = ENTITY_SCHEMAS[collection];
      const hasStatus = schema?.fields.some((f) => f.key === "status");
      const statusValue = hasStatus
        ? resolveCreateStatus(collection, publish)
        : undefined;
      // Do not let the model override status when we are enforcing draft defaults.
      if (hasStatus && "status" in allowed) {
        delete allowed.status;
      }
      const ref = adminDb.collection(collection).doc();
      const data = stripUndefined({
        id: ref.id,
        ...allowed,
        ...(statusValue ? { status: statusValue } : {}),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actorUid,
        createdBy: actorUid,
      });
      await ref.set(data);
      if (isAdminCollectionSafe(collection)) {
        revalidateAdminCollection(collection);
      }
      const change: CmsAiChange = {
        collection,
        id: ref.id,
        fields: Object.keys(allowed),
        editorHref: EDITOR_HREF[collection] ?? "/admin/content",
        action: "created",
      };
      return {
        result: JSON.stringify({
          ok: true,
          ...change,
          status: statusValue,
          rejected: rejected.length ? rejected : undefined,
        }),
        change,
      };
    }

    default:
      return { result: JSON.stringify({ error: "unknown_tool", name }) };
  }
}

function isAdminCollectionSafe(collection: string): collection is AdminCollection {
  return collection in ENTITY_SCHEMAS || collection === "site_settings";
}

/** Unpublished vs published status values differ by list collection. */
function resolveCreateStatus(collection: string, publish: boolean): string {
  if (collection === "testimonials" || collection === "talent_stories") {
    return publish ? "published" : "pending";
  }
  if (
    collection === "content_items" ||
    collection === "video_cards" ||
    collection === "podcast_episodes"
  ) {
    return publish ? "live" : "draft";
  }
  if (collection === "public_roles") {
    return publish ? "open" : "open";
  }
  // articles, cms_pages
  return publish ? "published" : "draft";
}
