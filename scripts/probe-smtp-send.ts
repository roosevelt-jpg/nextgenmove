import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
loadEnv({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const to = process.env.PROBE_TO?.trim() || "info@nextgenmove.agency";
  const { sendTransactional, isAnyEmailProviderLive } = await import(
    "../src/lib/email/send"
  );
  console.log("anyProvider", await isAnyEmailProviderLive());
  const otp = await sendTransactional({
    templateId: "email_otp",
    to,
    vars: { displayName: "Probe", otpCode: "123456" },
    dedupeKey: null,
  });
  console.log("email_otp", otp);
  const reset = await sendTransactional({
    templateId: "password_reset",
    to,
    vars: {
      displayName: "Probe",
      resetUrl: "https://www.nextgenmove.agency/reset-password?oobCode=probe",
    },
    dedupeKey: null,
  });
  console.log("password_reset", reset);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
