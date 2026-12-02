import { z } from "zod";

/** Empty string / null / invalid → null; otherwise require a URL. */
export const optionalNullableUrl = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string" && !value.trim()) return null;
  return value;
}, z.string().url().nullable().optional());

/**
 * Accepts legacy URL strings or canonical StorageFileRef objects.
 * Empty → null; undefined omitted.
 */
export const optionalNullableStorageRef = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string") {
    const url = value.trim();
    return url ? url : null;
  }
  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;
    const url = typeof obj.url === "string" ? obj.url.trim() : "";
    if (!url) return null;
    return {
      url,
      path: typeof obj.path === "string" ? obj.path : "",
      filename: typeof obj.filename === "string" ? obj.filename : "",
      size: typeof obj.size === "number" ? obj.size : null,
      mimeType: typeof obj.mimeType === "string" ? obj.mimeType : "",
      uploadedAt:
        typeof obj.uploadedAt === "string" ? obj.uploadedAt : new Date().toISOString(),
    };
  }
  return null;
}, z
  .union([
    z.string().url(),
    z.object({
      url: z.string().url(),
      path: z.string(),
      filename: z.string(),
      size: z.number().nullable(),
      mimeType: z.string(),
      uploadedAt: z.string().nullable(),
    }),
  ])
  .nullable()
  .optional());

/** Coerce numbers; blank/null/NaN → 0 so number inputs never fail PATCH. */
export const finiteNumber = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number" && !Number.isFinite(value)) return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}, z.number().finite());

export const optionalString = z.preprocess(
  (value) => (value == null ? "" : String(value)),
  z.string(),
);
