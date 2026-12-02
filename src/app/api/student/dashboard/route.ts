import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { serializeTimestamp } from "@/lib/firestore-utils";
import { isStudentInitiatedMatch } from "@/lib/employer/student-visibility";
import {
  calculateProfileCompleteness,
  getStudentSession,
  unauthorizedResponse,
} from "@/lib/student/session";
import {
  buildStudentNextActions,
  buildStudentProgressSteps,
} from "@/lib/student/next-actions";
import { getProgramLevers } from "@/lib/collections/pages";

function weekStart(date: Date): Date {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - day);
  return d;
}

export async function GET() {
  const session = await getStudentSession();

  if (!session) {
    return unauthorizedResponse();
  }

  try {
    const [
      matchesSnapshot,
      contentSnapshot,
      purchasesSnapshot,
      stagesSnapshot,
      txSnapshot,
      evidenceSnapshot,
      movesSnapshot,
      levers,
    ] = await Promise.all([
      adminDb
        .collection("matches")
        .where("studentId", "==", session.studentId)
        .get(),
      adminDb.collection("content_items").where("status", "==", "live").get(),
      adminDb
        .collection("content_purchases")
        .where("studentId", "==", session.studentId)
        .get(),
      adminDb.collection("pipeline_stages").get(),
      adminDb
        .collection("credit_transactions")
        .where("studentId", "==", session.studentId)
        .get(),
      adminDb
        .collection("evidence_items")
        .where("studentId", "==", session.studentId)
        .get()
        .catch(() => null),
      adminDb
        .collection("moves")
        .where("studentId", "==", session.studentId)
        .limit(10)
        .get()
        .catch(() => null),
      getProgramLevers().catch(() => null),
    ]);

    const stageMap = new Map(
      stagesSnapshot.docs.map((doc) => [
        doc.id,
        {
          id: doc.id,
          name: String(doc.data().name ?? doc.id),
          order: Number(doc.data().order ?? 0),
          color: String(doc.data().color ?? "#4b3f9c"),
        },
      ]),
    );

    const pipelineStages = [...stageMap.values()].sort(
      (a, b) => a.order - b.order,
    );

    // Placement journey = student-initiated applications only (never company_browsed).
    // Never expose companyId — browsing interest must stay invisible.
    const matches = matchesSnapshot.docs
      .filter((doc) => isStudentInitiatedMatch(doc.data()))
      .map((doc) => {
        const data = doc.data();
        const stage = stageMap.get(data.stageId ?? "");
        return {
          id: doc.id,
          stageId: data.stageId ?? "",
          stageName: stage?.name ?? data.stageId ?? "",
          stageColor: stage?.color ?? "#4b3f9c",
          order: stage?.order ?? 0,
          shortlisted: Boolean(data.shortlisted),
          updatedAt: serializeTimestamp(data.updatedAt ?? data.createdAt),
          jobTitle: String(data.jobTitle ?? ""),
        };
      });

    const purchasedIds = new Set(
      purchasesSnapshot.docs.map((doc) => doc.data().contentItemId as string),
    );

    const recommendedContent = contentSnapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          title: data.title ?? "",
          category: data.category ?? "",
          costCredits: data.costCredits ?? 0,
          priceEur:
            data.priceEur == null ? undefined : Number(data.priceEur),
          type: data.type ?? "download",
          purchased: purchasedIds.has(doc.id),
        };
      })
      .sort((a, b) => Number(a.purchased) - Number(b.purchased));

    const now = new Date();
    const weeks: { start: Date; label: string; earned: number; spent: number }[] =
      [];
    for (let i = 7; i >= 0; i--) {
      const start = weekStart(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i * 7)),
      );
      weeks.push({
        start,
        label: start.toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
        earned: 0,
        spent: 0,
      });
    }

    for (const doc of txSnapshot.docs) {
      const data = doc.data();
      const created =
        data.createdAt?.toDate?.() ??
        (data.createdAt ? new Date(data.createdAt) : null);
      if (!created || Number.isNaN(created.getTime())) continue;
      const amount = Math.abs(Number(data.amount ?? data.delta ?? 0));
      const direction = String(data.direction ?? "").toLowerCase();
      const idx = weeks.findIndex((w, i) => {
        const next = weeks[i + 1]?.start;
        return created >= w.start && (!next || created < next);
      });
      if (idx < 0 || !amount) continue;
      if (direction === "spend" || Number(data.amount ?? data.delta ?? 0) < 0) {
        weeks[idx]!.spent += amount;
      } else {
        weeks[idx]!.earned += amount;
      }
    }

    const thisMonth = weeks.slice(-4);
    const earned = thisMonth.reduce((s, w) => s + w.earned, 0);
    const spent = thisMonth.reduce((s, w) => s + w.spent, 0);
    const earnSpendDeltaPct =
      spent === 0
        ? earned > 0
          ? 100
          : 0
        : Math.round(((earned - spent) / spent) * 100);

    const profileCompleteness = calculateProfileCompleteness(session.student);
    const evidenceDocs = evidenceSnapshot?.docs ?? [];
    const hasPendingEvidence = evidenceDocs.some(
      (doc) => String(doc.data().status ?? "") === "pending",
    );
    const hasRejectedEvidence = evidenceDocs.some(
      (doc) => String(doc.data().status ?? "") === "rejected",
    );
    const hasVerifiedEvidence = evidenceDocs.some(
      (doc) => String(doc.data().status ?? "") === "verified",
    );
    const moveDocs = movesSnapshot?.docs ?? [];
    const hasActiveMove = moveDocs.some((doc) => {
      const status = String(doc.data().status ?? "");
      return status !== "completed" && status !== "cancelled";
    });
    const moveNeedsAction = moveDocs.some((doc) => {
      const data = doc.data();
      return (
        Boolean(data.needsStudentAction) ||
        String(data.status ?? "") === "awaiting_student"
      );
    });
    const isPlaced = matches.some((match) =>
      /placed|hired|offer/i.test(String(match.stageName ?? match.stageId ?? "")),
    );
    const featuredId =
      recommendedContent.find((item) => !item.purchased)?.id ??
      recommendedContent[0]?.id ??
      null;

    const nextActions = buildStudentNextActions({
      profileCompleteness,
      creditBalance: Number(session.student.credits ?? 0),
      hasCv: Boolean(session.student.cvUrl),
      hasPendingEvidence,
      hasRejectedEvidence,
      hasActiveMove,
      moveNeedsAction,
      openApplications: matches.length,
      recommendedContentId: featuredId,
    });
    const progressSteps = buildStudentProgressSteps({
      profileCompleteness,
      hasCv: Boolean(session.student.cvUrl),
      hasVerifiedEvidence,
      hasActiveMove,
      isPlaced,
    });

    const unlockCost =
      typeof levers?.companyUnlockCredits === "number"
        ? levers.companyUnlockCredits
        : typeof levers?.profileUnlockCredits === "number"
          ? levers.profileUnlockCredits
          : null;

    return NextResponse.json({
      credits: session.student.credits,
      profileCompleteness,
      matches,
      pipelineStages,
      recommendedContent,
      creditActivity: weeks.map(({ label, earned, spent }) => ({
        label,
        earned,
        spent,
      })),
      earnSpendDeltaPct,
      nextActions,
      progressSteps,
      unlockCost,
    });
  } catch (error) {
    console.error("student_dashboard_failed", error);
    return NextResponse.json({
      credits: session.student.credits,
      profileCompleteness: calculateProfileCompleteness(session.student),
      matches: [],
      pipelineStages: [],
      recommendedContent: [],
      creditActivity: Array.from({ length: 8 }, (_, i) => ({
        label: `W${i + 1}`,
        earned: 0,
        spent: 0,
      })),
      earnSpendDeltaPct: 0,
      nextActions: [],
      progressSteps: [],
      unlockCost: null,
      degraded: true,
    });
  }
}
