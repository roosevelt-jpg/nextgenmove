"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdminContentEditGuide } from "@/components/admin/admin-content-edit-guide";
import { AdminCmsRevisionsPanel } from "@/components/admin/admin-cms-revisions-panel";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

type ChatTurn = { role: "user" | "model"; text: string };

type AppliedChange = {
  collection: string;
  id: string;
  fields: string[];
  editorHref: string;
  action: "updated" | "created";
};

const PROMPT_CHIPS = [
  {
    key: "homeHeadline",
    fallback: "Update homepage headline",
    prompt: "Update the homepage headline to something clearer and more confident. Read page_home first, then propose and apply a short improved headline.",
  },
  {
    key: "aboutIntro",
    fallback: "Rewrite About intro",
    prompt: "Rewrite the About page intro (heroHeadline / mission) to be warmer and clearer. Read page_about first, then apply the change.",
  },
  {
    key: "draftTestimonial",
    fallback: "Add a draft testimonial",
    prompt: "Create a draft testimonial with a short placeholder quote and name. Keep status as draft so I can review before publishing.",
  },
  {
    key: "siteTagline",
    fallback: "Change site tagline",
    prompt: "Read the current site tagline from site_settings, then update it to a short, sharper marketing tagline.",
  },
] as const;

const ERROR_FALLBACKS: Record<string, string> = {
  gemini_not_configured:
    "Gemini is not connected. Add an API key under Admin → Integrations.",
  gemini_invalid_key: "Gemini API key is invalid. Check Integrations.",
  gemini_model_unavailable: "Gemini model is unavailable. Try again shortly.",
  gemini_quota_exhausted: "Gemini quota is exhausted. Try again later.",
  gemini_empty_response: "No reply from Gemini. Try a shorter request.",
  rate_limited: "Too many requests. Wait a moment and try again.",
  unauthorized: "Sign in as an admin to use the AI Editor.",
  cms_ai_failed: "Something went wrong. Try again.",
};

export function AdminCmsAiEditor({
  labels,
}: {
  labels: Record<string, string>;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [changes, setChanges] = useState<AppliedChange[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  const placeholder =
    labels.aiEditorPlaceholder?.trim() ||
    "e.g. Change the homepage headline to…";
  const sendLabel = labels.aiEditorSend?.trim() || "Send";
  const emptyHint =
    labels.aiEditorEmpty?.trim() ||
    "Ask in plain language. The assistant can update Home, About, Pricing, and other marketing pages.";
  const chipsLabel = labels.aiEditorChipsLabel?.trim() || "Try one of these";
  const changesTitle =
    labels.aiEditorChangesTitle?.trim() || "Last applied changes";
  const openEditorLabel =
    labels.aiEditorOpenManual?.trim() || "Open manual editor";

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [turns, busy, changes]);

  async function sendMessage(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;

    setError(null);
    setBusy(true);
    const history = turns.slice(-16);
    setTurns((prev) => [...prev, { role: "user", text: message }]);
    setInput("");

    try {
      const response = await fetch("/api/admin/cms-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      const payload = (await response.json()) as {
        reply?: string;
        changes?: AppliedChange[];
        error?: string;
      };

      if (!response.ok) {
        const code = payload.error ?? "cms_ai_failed";
        setError(
          labels[`aiEditorError_${code}`]?.trim() ||
            ERROR_FALLBACKS[code] ||
            ERROR_FALLBACKS.cms_ai_failed,
        );
        return;
      }

      const reply =
        payload.reply?.trim() ||
        labels.aiEditorNoReply?.trim() ||
        "Done.";
      setTurns((prev) => [...prev, { role: "model", text: reply }]);
      if (payload.changes?.length) {
        setChanges(payload.changes);
      }
    } catch {
      setError(
        labels.aiEditorError_network?.trim() ||
          "Network error. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminContentEditGuide labels={labels} />
      <AdminCmsRevisionsPanel labels={labels} />

      <section className="overflow-hidden rounded-radius border border-border bg-surface-1">
        <div className="border-b border-border bg-surface-2/50 px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-label">
            {chipsLabel}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PROMPT_CHIPS.map((chip) => {
              const label =
                labels[`aiEditorChip_${chip.key}`]?.trim() || chip.fallback;
              return (
                <button
                  key={chip.key}
                  type="button"
                  disabled={busy}
                  onClick={() => void sendMessage(chip.prompt)}
                  className="rounded-full border border-border bg-surface-1 px-2.5 py-1 text-xs text-text-secondary transition-colors hover:border-fill-accent/40 hover:text-text-primary disabled:opacity-50"
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={listRef}
          className="flex max-h-[min(52vh,420px)] min-h-[220px] flex-col gap-3 overflow-y-auto px-3 py-3"
        >
          {!turns.length && !busy ? (
            <p className="text-sm text-text-secondary">{emptyHint}</p>
          ) : null}
          {turns.map((turn, index) => (
            <div
              key={`${turn.role}-${index}`}
              className={cn(
                "max-w-[92%] rounded-radius px-3 py-2 text-sm",
                turn.role === "user"
                  ? "ml-auto bg-fill-accent text-on-accent"
                  : "bg-surface-2 text-text-primary",
              )}
            >
              <p className="whitespace-pre-wrap">{turn.text}</p>
            </div>
          ))}
          {busy ? (
            <p className="text-sm text-text-secondary">
              {labels.aiEditorThinking?.trim() || "Working…"}
            </p>
          ) : null}
        </div>

        <form
          className="flex gap-2 border-t border-border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage(input);
          }}
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={placeholder}
            disabled={busy}
            className="min-h-10 flex-1 rounded-radius border border-border bg-surface-1 px-3 text-sm text-text-primary outline-none ring-fill-accent/30 placeholder:text-text-muted focus:ring-2"
          />
          <Button type="submit" disabled={busy || !input.trim()} size="sm">
            {sendLabel}
          </Button>
        </form>

        {error ? (
          <p className="border-t border-border px-3 py-2 text-sm text-text-warning" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      {changes.length ? (
        <section className="rounded-radius border border-border bg-surface-2/60 p-4">
          <h2 className="text-sm font-medium text-text-primary">{changesTitle}</h2>
          <ul className="mt-2 space-y-2">
            {changes.map((change) => (
              <li
                key={`${change.collection}-${change.id}-${change.action}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-radius border border-border bg-surface-1 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-text-primary">
                    {change.action === "created" ? "Created" : "Updated"}{" "}
                    {change.collection}/{change.id}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {change.fields.join(", ") || "fields"}
                  </p>
                </div>
                <Link
                  href={change.editorHref}
                  className="text-xs font-medium text-fill-accent hover:underline"
                >
                  {openEditorLabel}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
