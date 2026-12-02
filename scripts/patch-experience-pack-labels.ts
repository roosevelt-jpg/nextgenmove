/**
 * Patch labels for ops brief, student next-actions, CMS undo, employer recruit, trust strip.
 * Run: npx tsx scripts/patch-experience-pack-labels.ts
 */
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { stripUndefined } from "../src/lib/stripUndefined";

loadEnv({ path: resolve(process.cwd(), ".env.local") });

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
  adminPageLabels.dashboard = {
    ...((adminPageLabels.dashboard as Record<string, string>) || {}),
    briefEyebrow: "Ops",
    briefTitle: "Your morning brief",
    briefGreetingMorning: "Good morning — here's what needs you",
    briefGreetingAfternoon: "Afternoon check-in",
    briefGreetingEvening: "Evening wrap",
    briefHasAlerts: "Queues need attention — start with the highest severity.",
    briefAllClear:
      "Queues look calm. Review recent website edits when you have a moment.",
    briefAlertPendingRequests: "Pending requests",
    briefAlertUnlocks: "Unlock queue",
    briefAlertEvidence: "Evidence to verify",
    briefAlertPendingJobs: "Jobs awaiting approval",
    briefAlertContact: "New contact messages",
    briefCmsChanges: "Recent website changes",
    briefOpenAiEditor: "Open AI Editor →",
    briefStudents: "Students",
    briefCompanies: "Companies",
  };
  adminPageLabels.content = {
    ...((adminPageLabels.content as Record<string, string>) || {}),
    revisionsTitle: "Recent edits — undo if needed",
    revisionsEmpty: "No recent CMS edits yet.",
    revisionsUndo: "Undo",
    revisionsPreview: "Preview live",
    revisionUndone: "undone",
    revisionUndoFailed: "Could not undo.",
    publishChecklistTitle: "After you edit",
    publishChecklistBody:
      "Preview the public page, then confirm the copy looks right on mobile.",
    refresh: "Refresh",
  };

  const studentPageLabels = {
    ...((existing.studentPageLabels as Record<string, unknown>) || {}),
  };
  studentPageLabels.dashboard = {
    ...((studentPageLabels.dashboard as Record<string, string>) || {}),
    nextActionEyebrow: "Your next step",
    nextActionCta: "Continue",
    nextActionEmpty: "You're caught up for now.",
    nextActionCompleteProfile: "Complete your profile",
    nextActionCompleteProfileDetail:
      "Profiles above 70% get surfaced more often to employers.",
    nextActionUploadCv: "Upload your CV",
    nextActionUploadCvDetail: "Employers need a CV before they can shortlist you.",
    nextActionFixEvidence: "Fix rejected evidence",
    nextActionFixEvidenceDetail: "Re-upload the document that was rejected.",
    nextActionAwaitEvidence: "Evidence under review",
    nextActionAwaitEvidenceDetail: "We'll notify you when verification finishes.",
    nextActionContinueMove: "Continue your move",
    nextActionContinueMoveDetail: "Your Move OS itinerary has an open step.",
    nextActionTopUp: "Top up credits",
    nextActionTopUpDetail: "Low balance — top up before your next unlock.",
    nextActionBrowseJobs: "Browse open roles",
    nextActionBrowseJobsDetail: "Apply to roles that match your corridor.",
    nextActionStore: "Unlock a coaching pack",
    nextActionStoreDetail: "Recommended content to strengthen your application.",
    nextActionVisaPath: "Check your visa path",
    nextActionVisaPathDetail: "See corridor timelines and required evidence.",
    progressProfile: "Profile",
    progressDocuments: "Documents",
    progressMove: "Move",
    progressPlaced: "Placed",
    creditClarityTitle: "Credits",
    creditClarityBody:
      "You have {balance} credits. Typical unlock costs {cost} credits when enabled.",
  };

  const employerPageLabels = {
    ...((existing.employerPageLabels as Record<string, unknown>) || {}),
  };
  employerPageLabels.candidateProfile = {
    ...((employerPageLabels.candidateProfile as Record<string, string>) || {}),
    unlockMatchHint:
      "Match quality {score}% before you spend credits to unlock.",
    recruitMessageCta: "Message talent",
    recruitMessageTitle: "Message talent",
    recruitMessageSend: "Send",
    recruitMessageSent: "Message sent.",
    recruitMessageError: "Could not send message.",
    recruitSubjectLabel: "Subject",
    recruitBodyLabel: "Message",
    recruitSubjectDefault: "Quick note from Nextgenmove hiring",
    recruitBodyDefault:
      "Hi — we'd like to learn more about your background for a role we're hiring.",
    pipelineNoteTitle: "Pipeline note",
    pipelineNoteHelp:
      "Private hiring notes stay on this match — not shared with talent.",
    pipelineNotePlaceholder: "e.g. Strong English, follow up Friday",
    pipelineNoteSave: "Save note",
    pipelineNoteSaved: "Note saved.",
    pipelineNoteError: "Could not save note.",
  };
  employerPageLabels.pipeline = {
    ...((employerPageLabels.pipeline as Record<string, string>) || {}),
    pipelineOpenNotes: "Notes / message →",
    shortlistedLabel: "Shortlisted",
  };

  const pageLabels = {
    ...((existing.pageLabels as Record<string, string>) || {}),
    trustEyebrow: "Trust",
    trustPlacedLabel: "Verified placements",
    trustCorridorsLabel: "Active corridors",
    trustResponseLabel: "Typical response",
    trustResponseValue: "≤ 24h",
    trustCtaLabel: "Read stories",
    trustCtaHref: "/stories",
  };

  await ref.set(
    stripUndefined({
      adminPageLabels,
      studentPageLabels,
      employerPageLabels,
      pageLabels,
      updatedAt: FieldValue.serverTimestamp(),
    }),
    { merge: true },
  );

  console.log("Patched experience-pack labels");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
