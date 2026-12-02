import { adminDb } from "@/lib/firebase-admin";
import { getAdminDashboardStats, getRecentActivity } from "@/lib/admin/dashboard";
import { PROFILE_UNLOCK_TYPE } from "@/lib/employer/profile-unlock";

export type MorningBriefAlert = {
  key: string;
  count: number;
  href: string;
  severity: "high" | "medium" | "low";
};

export type MorningBriefCmsChange = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string | null;
};

export type MorningBrief = {
  generatedAt: string;
  greetingKey: string;
  alerts: MorningBriefAlert[];
  cmsChanges: MorningBriefCmsChange[];
  stats: {
    pendingRequestsCount: number;
    pendingJobsCount: number;
    openPipelineMatches: number;
    activeStudents: number;
    activeCompanies: number;
  };
  summaryLineKeys: string[];
};

export async function buildAdminMorningBrief(): Promise<MorningBrief> {
  const [stats, activity, unlocksSnap, contactSnap, evidenceSnap] =
    await Promise.all([
      getAdminDashboardStats(),
      getRecentActivity(30),
      adminDb
        .collection("requests")
        .where("type", "==", PROFILE_UNLOCK_TYPE)
        .where("status", "==", "pending")
        .count()
        .get()
        .catch(() => null),
      adminDb
        .collection("contact_submissions")
        .where("status", "==", "new")
        .count()
        .get()
        .catch(() => null),
      adminDb
        .collection("evidence_items")
        .where("status", "==", "pending")
        .count()
        .get()
        .catch(() => null),
    ]);

  const unlockPending = unlocksSnap?.data().count ?? 0;
  const contactNew = contactSnap?.data().count ?? 0;
  const evidencePending = evidenceSnap?.data().count ?? 0;

  const alerts: MorningBriefAlert[] = [];
  if (stats.pendingRequestsCount > 0) {
    alerts.push({
      key: "pendingRequests",
      count: stats.pendingRequestsCount,
      href: "/admin/levers",
      severity: stats.pendingRequestsCount > 10 ? "high" : "medium",
    });
  }
  if (unlockPending > 0) {
    alerts.push({
      key: "unlockQueue",
      count: unlockPending,
      href: "/admin/levers",
      severity: unlockPending > 5 ? "high" : "medium",
    });
  }
  if (evidencePending > 0) {
    alerts.push({
      key: "evidenceQueue",
      count: evidencePending,
      href: "/admin/move-os",
      severity: evidencePending > 8 ? "high" : "medium",
    });
  }
  if (stats.pendingJobsCount > 0) {
    alerts.push({
      key: "pendingJobs",
      count: stats.pendingJobsCount,
      href: "/admin/content/careers",
      severity: "low",
    });
  }
  if (contactNew > 0) {
    alerts.push({
      key: "contactInbox",
      count: contactNew,
      href: "/admin/contact",
      severity: "medium",
    });
  }

  const cmsChanges = activity
    .filter(
      (row) =>
        row.action === "cms_ai_write" ||
        row.action === "entity_updated" ||
        row.action === "entity_created",
    )
    .filter((row) =>
      row.targetType.startsWith("page_") ||
      row.targetType === "cms" ||
      row.targetType === "testimonials" ||
      row.targetType === "articles" ||
      row.targetType === "site_settings" ||
      row.targetType === "talent_stories" ||
      row.targetType === "cms_pages",
    )
    .slice(0, 8)
    .map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      createdAt: row.createdAt,
    }));

  const hour = new Date().getUTCHours();
  const greetingKey =
    hour < 12 ? "briefGreetingMorning" : hour < 18 ? "briefGreetingAfternoon" : "briefGreetingEvening";

  return {
    generatedAt: new Date().toISOString(),
    greetingKey,
    alerts,
    cmsChanges,
    stats: {
      pendingRequestsCount: stats.pendingRequestsCount,
      pendingJobsCount: stats.pendingJobsCount,
      openPipelineMatches: stats.openPipelineMatches,
      activeStudents: stats.activeStudents,
      activeCompanies: stats.activeCompanies,
    },
    summaryLineKeys: alerts.length
      ? ["briefHasAlerts"]
      : ["briefAllClear"],
  };
}
