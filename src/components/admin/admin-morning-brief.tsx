"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { MorningBrief } from "@/lib/admin/morning-brief";
import { cn } from "@/lib/utils";

const ALERT_LABEL_KEYS: Record<string, string> = {
  pendingRequests: "briefAlertPendingRequests",
  unlockQueue: "briefAlertUnlocks",
  evidenceQueue: "briefAlertEvidence",
  pendingJobs: "briefAlertPendingJobs",
  contactInbox: "briefAlertContact",
};

export function AdminMorningBrief({
  labels,
}: {
  labels: Record<string, string>;
}) {
  const [brief, setBrief] = useState<MorningBrief | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/dashboard/brief", {
      cache: "no-store",
    });
    if (!response.ok) return;
    const payload = (await response.json()) as { brief?: MorningBrief };
    if (payload.brief) setBrief(payload.brief);
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(load, 60000);
    return () => window.clearInterval(id);
  }, [load]);

  if (!brief) return null;

  const greeting =
    labels[brief.greetingKey]?.trim() ||
    labels.briefTitle?.trim() ||
    "Your morning brief";

  return (
    <section className="rounded-radius border border-border bg-surface-2/70 p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-label">
            {labels.briefEyebrow?.trim() || "Ops"}
          </p>
          <h2 className="font-serif text-xl text-text-primary">{greeting}</h2>
          <p className="mt-1 text-sm text-text-secondary">
            {brief.alerts.length
              ? labels.briefHasAlerts?.trim() ||
                "Queues need attention — start with the highest severity."
              : labels.briefAllClear?.trim() ||
                "Queues look calm. Review recent website edits when you have a moment."}
          </p>
        </div>
        <p className="text-[11px] text-text-muted">
          {labels.briefStudents?.trim() || "Students"} {brief.stats.activeStudents}
          {" · "}
          {labels.briefCompanies?.trim() || "Companies"} {brief.stats.activeCompanies}
        </p>
      </div>

      {brief.alerts.length ? (
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {brief.alerts.map((alert) => {
            const labelKey = ALERT_LABEL_KEYS[alert.key] ?? alert.key;
            return (
              <Link
                key={alert.key}
                href={alert.href}
                className={cn(
                  "rounded-radius border border-border bg-surface-1 px-3 py-2 transition-colors hover:border-fill-accent/40",
                  alert.severity === "high" && "border-text-warning/40 bg-bg-warning/30",
                )}
              >
                <p className="text-xs text-text-secondary">
                  {labels[labelKey]?.trim() || alert.key}
                </p>
                <p className="font-serif text-2xl text-text-accent">{alert.count}</p>
              </Link>
            );
          })}
        </div>
      ) : null}

      {brief.cmsChanges.length ? (
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-text-label">
            {labels.briefCmsChanges?.trim() || "Recent website changes"}
          </h3>
          <ul className="space-y-1">
            {brief.cmsChanges.slice(0, 5).map((change) => (
              <li key={change.id} className="text-xs text-text-secondary">
                <span className="font-medium text-text-primary">
                  {change.action}
                </span>{" "}
                {change.targetType}/{change.targetId}
              </li>
            ))}
          </ul>
          <Link
            href="/admin/content/ai-editor"
            className="mt-2 inline-block text-xs font-medium text-fill-accent hover:underline"
          >
            {labels.briefOpenAiEditor?.trim() || "Open AI Editor →"}
          </Link>
        </div>
      ) : null}
    </section>
  );
}
