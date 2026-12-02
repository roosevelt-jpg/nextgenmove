"use client";

import Link from "next/link";
import type {
  StudentNextAction,
  StudentProgressStep,
} from "@/lib/student/next-actions";
import { cn } from "@/lib/utils";

export function StudentNextActionsPanel({
  labels,
  actions,
  steps,
  creditBalance,
  unlockCost,
}: {
  labels: Record<string, string>;
  actions: StudentNextAction[];
  steps: StudentProgressStep[];
  creditBalance: number;
  unlockCost?: number | null;
}) {
  const primary = actions[0];
  const rest = actions.slice(1);

  return (
    <section className="space-y-4">
      <div className="rounded-radius border border-border bg-surface-1 p-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-label">
          {labels.nextActionEyebrow?.trim() || "Your next step"}
        </p>
        {primary ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-text-primary">
                {labels[primary.labelKey]?.trim() || primary.labelKey}
              </h2>
              {primary.detailKey ? (
                <p className="mt-1 max-w-xl text-sm text-text-secondary">
                  {labels[primary.detailKey]?.trim() || ""}
                </p>
              ) : null}
            </div>
            <Link
              href={primary.href}
              className="btn-base btn-ink inline-flex min-h-8 items-center px-3 text-xs"
            >
              {labels.nextActionCta?.trim() || "Continue"}
            </Link>
          </div>
        ) : (
          <p className="mt-2 text-sm text-text-secondary">
            {labels.nextActionEmpty?.trim() || "You're caught up for now."}
          </p>
        )}

        <div className="mt-4 rounded-radius bg-surface-2/80 px-3 py-2 text-sm">
          <p className="font-medium text-text-primary">
            {labels.creditClarityTitle?.trim() || "Credits"}
          </p>
          <p className="text-text-secondary">
            {(labels.creditClarityBody?.trim() ||
              "You have {balance} credits.")
              .replace("{balance}", String(creditBalance))
              .replace(
                "{cost}",
                unlockCost != null ? String(unlockCost) : "—",
              )}
          </p>
        </div>
      </div>

      {steps.length ? (
        <ol className="grid gap-2 sm:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.id}
              className={cn(
                "rounded-radius border px-3 py-2 text-xs",
                step.done
                  ? "border-text-success/30 bg-bg-success/40 text-text-success"
                  : step.current
                    ? "border-fill-accent/40 bg-bg-purple text-text-primary"
                    : "border-border bg-surface-1 text-text-secondary",
              )}
            >
              <p className="font-mono text-[9px] uppercase tracking-wide opacity-80">
                {index + 1}
              </p>
              <p className="mt-0.5 font-medium">
                {labels[step.labelKey]?.trim() || step.labelKey}
              </p>
            </li>
          ))}
        </ol>
      ) : null}

      {rest.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {rest.map((action) => (
            <li key={action.id}>
              <Link
                href={action.href}
                className="block rounded-radius border border-border bg-surface-1 px-3 py-2 transition-colors hover:border-fill-accent/40"
              >
                <p className="text-sm font-medium text-text-primary">
                  {labels[action.labelKey]?.trim() || action.labelKey}
                </p>
                {action.detailKey ? (
                  <p className="mt-0.5 text-xs text-text-secondary">
                    {labels[action.detailKey]?.trim() || ""}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
