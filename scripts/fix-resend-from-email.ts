/**
 * Point Resend from-email at nextgenmove.agency (venturo.ae is unverified on Resend).
 * Run: npx tsx scripts/fix-resend-from-email.ts
 * Optional: SEND_PROBE=1 PROBE_TO=you@email.com npx tsx scripts/fix-resend-from-email.ts
 */
import { adminDb } from "../src/lib/firebase-admin";
import { stripUndefined } from "../src/lib/stripUndefined";
import { isResendLive, sendViaResend } from "../src/lib/email/resend";
import { FieldValue } from "firebase-admin/firestore";

async function main() {
  const ref = adminDb.collection("integrations").doc("resend");
  const existing = (await ref.get()).data() ?? {};
  const config = {
    ...((existing.config as Record<string, string> | undefined) ?? {}),
    fromEmail: "no-reply@nextgenmove.agency",
    fromName:
      ((existing.config as Record<string, string> | undefined)?.fromName ??
        "") ||
      "Nextgenmove",
  };

  await ref.set(
    stripUndefined({
      id: "resend",
      name: existing.name || "Resend",
      status: existing.status || "connected",
      config,
      updatedAt: FieldValue.serverTimestamp(),
    }),
    { merge: true },
  );

  console.log("Updated Resend fromEmail →", config.fromEmail);
  console.log("isResendLive:", await isResendLive());

  if (process.env.SEND_PROBE === "1") {
    const to = process.env.PROBE_TO?.trim();
    if (!to) throw new Error("PROBE_TO required when SEND_PROBE=1");
    await sendViaResend({
      to,
      subject: "Nextgenmove email probe",
      html: "<p>If you received this, verification / password emails can send.</p>",
      text: "If you received this, verification / password emails can send.",
    });
    console.log("Probe sent to", to);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
