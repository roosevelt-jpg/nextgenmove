import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import {
  getVerificationStatus,
  issueEmailOtp,
  verifyEmailOtp,
} from "@/lib/auth/verification";
import {
  clientIpFromRequest,
  enforceRateLimit,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { withRequestLog } from "@/lib/observability/api-handler";

/**
 * Login-time email verification for student/employer accounts that completed
 * onboarding but still have emailVerified=false. Uses Firebase ID token
 * (no session cookie yet).
 */

const sendSchema = z.object({
  action: z.literal("send_email_otp"),
  idToken: z.string().min(1),
});

const verifySchema = z.object({
  action: z.literal("verify_email_otp"),
  idToken: z.string().min(1),
  code: z.string().trim().min(4).max(12),
});

export async function POST(request: Request) {
  return withRequestLog(
    request,
    { route: "/api/auth/verify-email-login" },
    async () => {
      const ip = clientIpFromRequest(request);
      const limited = await enforceRateLimit({
        key: `auth:verify-login:ip:${ip}`,
        limit: 20,
        windowSec: 600,
      });
      if (!limited.allowed) {
        return rateLimitResponse(limited.retryAfterSec);
      }

      const body = (await request.json().catch(() => null)) as
        | { action?: string }
        | null;
      const action = body?.action;

      try {
        if (action === "send_email_otp") {
          const parsed = sendSchema.parse(body);
          const decoded = await adminAuth.verifyIdToken(parsed.idToken);
          const uidLimited = await enforceRateLimit({
            key: `auth:verify-login:uid:${decoded.uid}`,
            limit: 5,
            windowSec: 600,
          });
          if (!uidLimited.allowed) {
            return rateLimitResponse(uidLimited.retryAfterSec);
          }

          const status = await getVerificationStatus(decoded.uid);
          if (status.emailVerified) {
            return NextResponse.json({ ok: true, alreadyVerified: true });
          }
          if (!status.email) {
            return NextResponse.json({ error: "missing_email" }, { status: 400 });
          }

          const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
          const result = await issueEmailOtp({
            uid: decoded.uid,
            email: status.email,
            displayName: String(
              userSnap.data()?.displayName ?? status.email,
            ),
            request,
          });
          if (!result.sent) {
            return NextResponse.json(
              { error: result.reason ?? "email_otp_send_failed" },
              { status: 502 },
            );
          }
          return NextResponse.json({ ok: true });
        }

        if (action === "verify_email_otp") {
          const parsed = verifySchema.parse(body);
          const decoded = await adminAuth.verifyIdToken(parsed.idToken);
          const result = await verifyEmailOtp({
            uid: decoded.uid,
            code: parsed.code,
          });
          if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: 400 });
          }
          const status = await getVerificationStatus(decoded.uid);
          return NextResponse.json({ ok: true, ...status });
        }

        return NextResponse.json({ error: "invalid_action" }, { status: 400 });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return NextResponse.json({ error: "invalid_request" }, { status: 400 });
        }
        return NextResponse.json({ error: "verify_failed" }, { status: 401 });
      }
    },
  );
}
