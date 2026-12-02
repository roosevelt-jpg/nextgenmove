"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AdvancedFilters,
  EmptyState,
  KanbanBoard,
  type AdvancedFilterField,
  type AdvancedFilterValue,
} from "@/components/ui";
import {
  applyClientFilters,
  uniqueOptionValues,
} from "@/lib/filters/apply-client-filters";
import {
  resolveStageColor,
  stageTrackBackground,
} from "@/lib/pipeline-colors";

interface PipelineStage {
  id: string;
  name: string;
  order: number;
  color: string;
}

interface EmployerMatch {
  id: string;
  stageId: string;
  shortlisted?: boolean;
  identityUnlocked?: boolean;
  student: {
    displayName?: string;
    fullName: string;
    email: string;
    sector: string;
    seniority: string;
    currentCity: string;
    identityUnlocked?: boolean;
  } | null;
}

export interface PipelineViewProps {
  labels: Record<string, string>;
}

export function PipelineView({ labels }: PipelineViewProps) {
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [matches, setMatches] = useState<EmployerMatch[]>([]);
  const [filters, setFilters] = useState<Record<string, AdvancedFilterValue>>({
    search: "",
    stage: "",
    sector: "",
    shortlisted: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [moveError, setMoveError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    const [stagesResponse, matchesResponse] = await Promise.all([
      fetch("/api/employer/pipeline-stages"),
      fetch("/api/employer/matches"),
    ]);
    const stagesData = (await stagesResponse.json()) as { stages: PipelineStage[] };
    const matchesData = (await matchesResponse.json()) as { matches: EmployerMatch[] };
    setStages(stagesData.stages ?? []);
    setMatches(matchesData.matches ?? []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const findStage = useCallback(
    (hint: RegExp) => stages.find((s) => hint.test(s.name) || hint.test(s.id)),
    [stages],
  );

  const countFor = useCallback(
    (hint: RegExp) => {
      const stage = findStage(hint);
      if (!stage) return 0;
      return matches.filter((m) => m.stageId === stage.id).length;
    },
    [findStage, matches],
  );

  const stats = useMemo(() => {
    const ordered = [...stages].sort((a, b) => a.order - b.order);
    if (ordered.length) {
      return ordered.map((stage, index) => ({
        key: stage.id,
        label: stage.name,
        value: matches.filter((m) => m.stageId === stage.id).length,
        color: resolveStageColor(stage.color, index),
      }));
    }
    return [
      {
        key: "viewed",
        label: labels.statViewed ?? "Viewed",
        value: matches.length,
        color: resolveStageColor(null, 0),
      },
      {
        key: "shortlisted",
        label: labels.statShortlisted ?? "Shortlisted",
        value: matches.filter((m) => m.shortlisted).length,
        color: resolveStageColor(null, 1),
      },
      {
        key: "interviews",
        label: labels.statInterviews ?? "Interviews planned",
        value: countFor(/interview/i),
        color: resolveStageColor(null, 2),
      },
      {
        key: "placed",
        label: labels.statPlaced ?? "Placed",
        value: countFor(/placed|offer/i),
        color: resolveStageColor(null, 4),
      },
    ];
  }, [countFor, labels, matches, stages]);

  const funnel = useMemo(() => {
    const ordered = [...stages].sort((a, b) => a.order - b.order);
    if (ordered.length) {
      return ordered.map((stage, index) => ({
        key: stage.id,
        label: stage.name,
        value: matches.filter((m) => m.stageId === stage.id).length,
        color: resolveStageColor(stage.color, index),
      }));
    }
    return [
      {
        key: "viewed",
        label: labels.funnelViewed ?? "Viewed",
        value: matches.length,
        color: resolveStageColor(null, 0),
      },
      {
        key: "shortlisted",
        label: labels.funnelShortlisted ?? "Shortlisted",
        value: matches.filter((m) => m.shortlisted).length,
        color: resolveStageColor(null, 1),
      },
      {
        key: "interviewing",
        label: labels.funnelInterviewing ?? "Interviewing",
        value: countFor(/interview/i),
        color: resolveStageColor(null, 2),
      },
      {
        key: "placed",
        label: labels.funnelPlaced ?? "Placed",
        value: countFor(/placed|offer/i),
        color: resolveStageColor(null, 4),
      },
    ];
  }, [countFor, labels, matches, stages]);

  const maxFunnel = Math.max(1, ...funnel.map((f) => f.value));

  const filterFields = useMemo<AdvancedFilterField[]>(
    () => [
      {
        id: "search",
        type: "search",
        labelKey: "search",
        placeholderKey: "searchPlaceholder",
      },
      {
        id: "stage",
        type: "select",
        labelKey: "filterStage",
        allKey: "filterAll",
        options: stages.map((stage) => ({
          value: stage.id,
          label: stage.name,
        })),
      },
      {
        id: "sector",
        type: "select",
        labelKey: "filterSector",
        allKey: "filterAll",
        options: uniqueOptionValues(
          matches.map((match) => match.student?.sector),
        ),
      },
      {
        id: "shortlisted",
        type: "select",
        labelKey: "filterShortlisted",
        allKey: "filterAll",
        options: [
          {
            value: "yes",
            label: labels.shortlistedYes ?? "Shortlisted",
          },
          {
            value: "no",
            label: labels.shortlistedNo ?? "Not shortlisted",
          },
        ],
      },
    ],
    [labels.shortlistedNo, labels.shortlistedYes, matches, stages],
  );

  const filteredMatches = useMemo(
    () =>
      applyClientFilters(matches, {
        search: {
          value: filters.search,
          accessors: [
            (match) => match.student?.displayName,
            (match) => match.student?.fullName,
            (match) => match.student?.sector,
            (match) => match.student?.seniority,
            (match) => match.student?.currentCity,
          ],
        },
        equals: [
          { value: filters.stage, accessor: (match) => match.stageId },
          {
            value: filters.sector,
            accessor: (match) => match.student?.sector,
          },
        ],
        booleans: [
          {
            value:
              filters.shortlisted === "yes"
                ? true
                : filters.shortlisted === "no"
                  ? false
                  : null,
            accessor: (match) => Boolean(match.shortlisted),
          },
        ],
      }),
    [filters, matches],
  );

  const columns = useMemo(
    () =>
      stages.map((stage, index) => ({
        id: stage.id,
        title: stage.name,
        color: resolveStageColor(stage.color, index),
      })),
    [stages],
  );

  const items = useMemo(
    () =>
      filteredMatches.map((match) => ({
        id: match.id,
        columnId: match.stageId,
        content: (
          <div className="space-y-1.5">
            <p className="font-medium text-text-primary">
              {match.student?.displayName ||
                match.student?.fullName ||
                match.id}
            </p>
            {match.student?.currentCity ? (
              <p className="text-xs text-text-muted">
                {match.student.currentCity}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {match.shortlisted ? (
                <span className="rounded-full bg-bg-purple px-2 py-0.5 text-[10px] font-medium text-text-label">
                  {labels.shortlistedLabel || "Shortlisted"}
                </span>
              ) : null}
              <Link
                href={`/employer/talent-pool/${match.id}`}
                className="text-[10px] font-medium text-fill-accent hover:underline"
              >
                {labels.pipelineOpenNotes || "Notes / message →"}
              </Link>
            </div>
          </div>
        ),
      })),
    [filteredMatches, labels.pipelineOpenNotes, labels.shortlistedLabel],
  );

  const handleMove = async (itemId: string, toColumnId: string) => {
    setMoveError(null);
    const response = await fetch(`/api/employer/matches/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId: toColumnId }),
    });
    if (!response.ok) {
      setMoveError(labels.moveError ?? "Could not move candidate.");
      return;
    }
    await loadData();
  };

  if (isLoading) return null;

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-6">
      <header className="space-y-1">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-text-label">
          {labels.eyebrow ?? "Pipeline"}
        </p>
        <h1 className="font-serif text-[clamp(1.5rem,3vw,2.125rem)] font-semibold leading-tight text-text-primary">
          {labels.title ?? "Your hiring in motion."}
        </h1>
      </header>

      {moveError ? (
        <p className="text-sm text-text-warning" role="status">
          {moveError}
        </p>
      ) : null}

      <AdvancedFilters
        labels={labels}
        fields={filterFields}
        values={filters}
        onChange={setFilters}
        clearKey="clearFilters"
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        {stats.map((card) => (
          <div
            key={card.key}
            className="rounded-radius border border-border bg-grad-card px-4 py-3.5"
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              {card.label}
            </p>
            <p
              className="mt-1 font-serif text-[1.65rem] font-semibold leading-none"
              style={{ color: card.color }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-radius border border-border bg-grad-card p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-text-primary">
            {labels.funnelTitle ?? "Hiring funnel by stage"}
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary">
            <span className="h-2.5 w-2.5 rounded-sm bg-fill-accent" />
            {labels.funnelLegend ?? "Candidates at each stage"}
          </span>
        </div>
        <ul className="space-y-3">
          {funnel.map((row) => {
            const fillPct =
              row.value > 0
                ? Math.max(12, (row.value / maxFunnel) * 100)
                : 8;
            return (
              <li key={row.key} className="flex items-center gap-3">
                <span className="w-28 shrink-0 truncate text-[12.5px] text-text-secondary">
                  {row.label}
                </span>
                <div
                  className="h-3 flex-1 overflow-hidden rounded-full"
                  style={{ backgroundColor: stageTrackBackground(row.color) }}
                  title={row.label}
                >
                  <div
                    className="h-full rounded-full transition-[width]"
                    style={{
                      width: `${fillPct}%`,
                      backgroundColor: row.color,
                      opacity: row.value > 0 ? 1 : 0.55,
                    }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-[12px] text-text-primary">
                  {row.value}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-radius border border-border bg-grad-card p-4">
        <h2 className="mb-3 text-[14px] font-semibold text-text-primary">
          {labels.activeTitle ?? "Active candidates"}
        </h2>
        {matches.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">
            {labels.emptyState ?? "No candidates in pipeline yet. Browse the "}
            <Link
              href="/employer/talent-pool"
              className="font-medium text-fill-accent underline-offset-2 hover:underline"
            >
              {labels.talentPoolLink ?? "Talent Pool"}
            </Link>{" "}
            {labels.emptyStateSuffix ?? "to get started."}
          </p>
        ) : stages.length ? (
          <KanbanBoard columns={columns} items={items} onItemMove={handleMove} />
        ) : (
          <EmptyState title={labels.emptyState ?? "No stages configured"} />
        )}
      </section>
    </div>
  );
}
