import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAdminSession,
  logActivity,
  unauthorizedResponse,
} from "@/lib/admin/session";
import { listCmsRevisions, undoCmsRevision } from "@/lib/cms/revisions";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorizedResponse();

  const url = new URL(request.url);
  const collection = url.searchParams.get("collection") ?? undefined;
  const documentId = url.searchParams.get("documentId") ?? undefined;
  const limit = Number(url.searchParams.get("limit") ?? 20);

  const revisions = await listCmsRevisions({
    collection,
    documentId,
    limit: Number.isFinite(limit) ? limit : 20,
  });
  return NextResponse.json({ revisions });
}

const undoSchema = z.object({
  revisionId: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return unauthorizedResponse();

  try {
    const body = undoSchema.parse(await request.json());
    const result = await undoCmsRevision(body.revisionId, session.uid);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await logActivity({
      actorId: session.uid,
      actorRole: session.role,
      action: "cms_revision_undo",
      targetType: result.collection,
      targetId: result.documentId,
      metadata: { revisionId: body.revisionId, fields: result.fields },
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    console.error("cms_revision_undo_failed", error);
    return NextResponse.json({ error: "undo_failed" }, { status: 500 });
  }
}
