import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
loadEnv({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const { isSmtpLive } = await import("../src/lib/email/smtp");
  const { isSendGridLive } = await import("../src/lib/email/sendgrid");
  const { adminDb } = await import("../src/lib/firebase-admin");
  console.log("smtpLive", await isSmtpLive());
  console.log("sendgridLive", await isSendGridLive());
  for (const id of ["resend", "gmail_smtp", "sendgrid"] as const) {
    const d = (await adminDb.collection("integrations").doc(id).get()).data() || {};
    console.log(id, {
      status: d.status,
      fromEmail: (d.config as Record<string, string> | undefined)?.fromEmail,
      hasEncrypted: Boolean(
        (d as { secretsCiphertext?: string }).secretsCiphertext ||
          (d as { encryptedSecrets?: string }).encryptedSecrets ||
          (d as { secrets?: unknown }).secrets,
      ),
    });
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
