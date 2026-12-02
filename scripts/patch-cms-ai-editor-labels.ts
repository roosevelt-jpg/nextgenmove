/**
 * Patch Content OS labels for AI Website Editor + clearer edit guide copy.
 * Run: npx tsx scripts/patch-cms-ai-editor-labels.ts
 */
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { stripUndefined } from "../src/lib/stripUndefined";

loadEnv({ path: resolve(process.cwd(), ".env.local") });

const CONTENT_LABELS: Record<string, string> = {
  aiEditor: "AI Editor",
  aiEditorEyebrow: "Edit website",
  aiEditorTitle: "AI Website Editor",
  aiEditorSubtitle:
    "Tell the assistant what to change. It updates homepage and marketing copy — no code.",
  aiEditorPlaceholder: "e.g. Change the homepage headline to…",
  aiEditorSend: "Send",
  aiEditorEmpty:
    "Ask in plain language. The assistant can update Home, About, Pricing, and other marketing pages.",
  aiEditorChipsLabel: "Try one of these",
  aiEditorChip_homeHeadline: "Update homepage headline",
  aiEditorChip_aboutIntro: "Rewrite About intro",
  aiEditorChip_draftTestimonial: "Add a draft testimonial",
  aiEditorChip_siteTagline: "Change site tagline",
  aiEditorChangesTitle: "Last applied changes",
  aiEditorOpenManual: "Open manual editor",
  aiEditorThinking: "Working…",
  aiEditorNoReply: "Done.",
  libraryEyebrow: "Edit website",
  libraryTitle: "Edit website content",
  librarySubtitle:
    "Update marketing pages, media, and store items. Start with AI Editor or Home.",
  editGuideTitle: "Where to edit the website",
  editGuideSubtitle:
    "Pick a page below, or use AI Editor to change copy without digging through fields.",
  editGuide_aiEditor_title: "AI Editor",
  editGuide_aiEditor_body:
    "Describe a change in plain language. AI updates website copy for you.",
  editGuide_home_title: "Homepage",
  editGuide_home_body: "Hero headline, CTAs, corridor strip, and homepage sections.",
  editGuide_about_title: "About",
  editGuide_about_body: "Company story and About page copy.",
  editGuide_pricing_title: "Pricing",
  editGuide_pricing_body: "Public pricing page headlines and supporting text.",
  editGuide_testimonials_title: "Testimonials",
  editGuide_testimonials_body: "Reviews shown on the homepage and marketing pages.",
  editGuide_journal_title: "Journal",
  editGuide_journal_body: "Articles and journal posts.",
  home: "Home",
  about: "About",
  howItWorks: "How it works",
  pricing: "Pricing",
  tracks: "Tracks",
  marketplace: "Marketplace",
  visaPath: "Visa path",
};

async function main() {
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId:
          process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.FIREBASE_PROJECT_ID!,
        clientEmail:
          process.env.FIREBASE_ADMIN_CLIENT_EMAIL ??
          process.env.FIREBASE_CLIENT_EMAIL!,
        privateKey: (
          process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? process.env.FIREBASE_PRIVATE_KEY
        )!.replace(/\\n/g, "\n"),
      }),
    });
  }

  const db = getFirestore();
  const ref = db.collection("site_settings").doc("default");
  const snap = await ref.get();
  const existing = snap.data() ?? {};

  const adminPageLabels = {
    ...((existing.adminPageLabels as Record<string, unknown>) || {}),
  };

  adminPageLabels.content = {
    ...((adminPageLabels.content as Record<string, string>) || {}),
    ...CONTENT_LABELS,
  };

  await ref.set(
    stripUndefined({
      adminPageLabels,
      updatedAt: FieldValue.serverTimestamp(),
    }),
    { merge: true },
  );

  console.log("Patched adminPageLabels.content for AI Editor + edit guide");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
