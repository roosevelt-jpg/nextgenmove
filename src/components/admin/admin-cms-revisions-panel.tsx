"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui";

type Revision = {
  id: string;
  collection: string;
  documentId: string;
  fields: string[];
  source: "ai" | "manual";
  undone: boolean;
  createdAt: string | null;
};

const PUBLIC_PREVIEW: Record<string, string> = {
  page_home: "/",
  page_about: "/about",
  page_how_it_works: "/how-it-works",
  page_pricing: "/pricing",
  page_tracks: "/tracks",
  page_visa_path: "/visa-path",
  page_marketplace: "/marketplace",
  articles: "/journal",
  testimonials: "/",
  talent_stories: "/stories",
};

export function AdminCmsRevisionsPanel({
  labels,
}: {
  labels: Record<string, string>;
}) {
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/cms-revisions?limit=12", {
      cache: "no-store",
    });
    if (!response.ok) return;
    const payload = (await response.json()) as { revisions?: Revision[] };
    setRevisions(payload.revisions ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function undo(revisionId: string) {
    setBusyId(revisionId);
    setError(null);
    try {
      const response = await fetch("/api/admin/cms-revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revisionId }),
      });
      if (!response.ok) {
        setError(labels.revisionUndoFailed?.trim() || "Could not undo.");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const title = labels.revisionsTitle?.trim() || "Recent edits — undo if needed";
  const empty = labels.revisionsEmpty?.trim() || "No recent CMS edits yet.";
  const undoLabel = labels.revisionsUndo?.trim() || "Undo";
  const previewLabel = labels.revisionsPreview?.trim() || "Preview live";
  const checklistTitle =
    labels.publishChecklistTitle?.trim() || "After you edit";
  const checklistBody =
    labels.publishChecklistBody?.trim() ||
    "Preview the public page, then confirm the copy looks right on mobile.";

  return (
    <div className="space-y-4">
      <section className="rounded-radius border border-border bg-surface-2/60 p-4">
        <h2 className="text-sm font-medium text-text-primary">{checklistTitle}</h2>
        <p className="mt-1 text-xs text-text-secondary">{checklistBody}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(PUBLIC_PREVIEW)
            .slice(0, 6)
            .map(([collection, href]) => (
              <Link
                key={collection}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[11px] text-text-secondary hover:border-fill-accent/40 hover:text-text-primary"
              >
                {labels[`preview_${collection}`]?.trim() || collection.replace("page_", "")}{" "}
                ↗
              </Link>
            ))}
        </div>
      </section>

      <section className="rounded-radius border border-border bg-surface-1 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-text-primary">{title}</h2>
          <Button type="button" size="xs" variant="ghost" onClick={() => void load()}>
            {labels.refresh?.trim() || "Refresh"}
          </Button>
        </div>
        {!revisions.length ? (
          <p className="text-sm text-text-secondary">{empty}</p>
        ) : (
          <ul className="space-y-2">
            {revisions.map((row) => {
              const previewHref = PUBLIC_PREVIEW[row.collection];
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-radius border border-border px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-text-primary">
                      {row.collection}/{row.documentId}
                      {row.undone ? (
                        <span className="ml-2 text-[10px] uppercase text-text-muted">
                          {labels.revisionUndone?.trim() || "undone"}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {row.source} · {row.fields.slice(0, 6).join(", ")}
                      {row.createdAt
                        ? ` · ${new Date(row.createdAt).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {previewHref ? (
                      <Link
                        href={previewHref}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-fill-accent hover:underline"
                      >
                        {previewLabel}
                      </Link>
                    ) : null}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={row.undone || busyId === row.id}
                      onClick={() => void undo(row.id)}
                    >
                      {undoLabel}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {error ? (
          <p className="mt-2 text-sm text-text-warning" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
