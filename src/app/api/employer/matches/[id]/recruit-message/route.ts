import { NextResponse } from "next/server";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { assertNotPreviewMode } from "@/lib/auth/portal-session";
import {
  forbiddenResponse,
  getEmployerSession,
  unauthorizedResponse,
  verifyMatchOwnership,
} from "@/lib/employer/session";
import { sendRawEmail } from "@/lib/email/send";
import { stripUndefined } from "@/lib/stripUndefined";
import {
  clientIpFromRequest,
  enforceRateLimit,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const schema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  channel: z.enum(["email"]).default("email"),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getEmployerSession();
  if (!session) return unauthorizedResponse();

  const previewBlock = assertNotPreviewMode(session.mode);
  if (previewBlock) return previewBlock;

  const ip = clientIpFromRequest(request);
  const limited = await enforceRateLimit({
    key: `employer:recruit:${session.companyId}:${ip}`,
    limit: 20,
    windowSec: 60,
  });
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterSec);
  }

  const { id } = await params;

  try {
    const body = schema.parse(await request.json());
    const match = await verifyMatchOwnership(id, session.companyId);
    if (!match) return forbiddenResponse();

    if (!match.identityUnlocked) {
      return NextResponse.json({ error: "identity_locked" }, { status: 403 });
    }

    const studentId = String(match.studentId ?? "");
    const studentSnap = await adminDb.collection("students").doc(studentId).get();
    if (!studentSnap.exists) {
      return NextResponse.json({ error: "student_not_found" }, { status: 404 });
    }
    const student = studentSnap.data()!;
    const email = String(student.email ?? "").trim();
    if (!email) {
      return NextResponse.json({ error: "student_email_missing" }, { status: 400 });
    }

    const companySnap = await adminDb
      .collection("companies")
      .doc(session.companyId)
      .get();
    const companyName = String(
      companySnap.data()?.name ?? session.companyId,
    );

    const sent = await sendRawEmail({
      to: email,
      subject: body.subject,
      html: `<p>${body.body.replace(/\n/g, "<br/>")}</p><p style="color:#6B6A63;font-size:12px">Sent via Nextgenmove on behalf of ${companyName}</p>`,
      text: `${body.body}\n\n— ${companyName} via Nextgenmove`,
    });
    if (!sent.sent) {
      return NextResponse.json(
        { error: sent.reason === "not_configured" ? "email_not_configured" : "send_failed" },
        { status: 503 },
      );
    }

    const note = {
      authorId: session.user.uid,
      text: `[recruit] ${body.subject}\n${body.body}`,
      createdAt: new Date().toISOString(),
      channel: body.channel,
    };

    await adminDb
      .collection("matches")
      .doc(id)
      .update(
        stripUndefined({
          notes: FieldValue.arrayUnion(note),
          lastRecruitAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }),
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    console.error("employer_recruit_message_failed", error);
    return NextResponse.json({ error: "send_failed" }, { status: 500 });
  }
}
