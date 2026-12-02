"use client";

import Link from "next/link";

const GUIDE_CARDS = [
  {
    key: "aiEditor",
    href: "/admin/content/ai-editor",
    fallbackTitle: "AI Editor",
    fallbackBody: "Describe a change in plain language. AI updates website copy for you.",
  },
  {
    key: "home",
    href: "/admin/content/home",
    fallbackTitle: "Homepage",
    fallbackBody: "Hero headline, CTAs, corridor strip, and homepage sections.",
  },
  {
    key: "about",
    href: "/admin/content/about",
    fallbackTitle: "About",
    fallbackBody: "Company story and About page copy.",
  },
  {
    key: "pricing",
    href: "/admin/content/pricing",
    fallbackTitle: "Pricing",
    fallbackBody: "Public pricing page headlines and supporting text.",
  },
  {
    key: "testimonials",
    href: "/admin/content/testimonials",
    fallbackTitle: "Testimonials",
    fallbackBody: "Reviews shown on the homepage and marketing pages.",
  },
  {
    key: "journal",
    href: "/admin/content/journal",
    fallbackTitle: "Journal",
    fallbackBody: "Articles and journal posts.",
  },
] as const;

export function AdminContentEditGuide({
  labels,
}: {
  labels: Record<string, string>;
}) {
  const title =
    labels.editGuideTitle?.trim() || "Where to edit the website";
  const subtitle =
    labels.editGuideSubtitle?.trim() ||
    "Pick a page below, or use AI Editor to change copy without digging through fields.";

  return (
    <section className="mb-6 space-y-3 rounded-radius border border-border bg-surface-2/60 p-4">
      <div className="space-y-1">
        <h2 className="font-medium text-text-primary">{title}</h2>
        <p className="text-sm text-text-secondary">{subtitle}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {GUIDE_CARDS.map((card) => {
          const cardTitle =
            labels[`editGuide_${card.key}_title`]?.trim() ||
            labels[card.key]?.trim() ||
            card.fallbackTitle;
          const cardBody =
            labels[`editGuide_${card.key}_body`]?.trim() || card.fallbackBody;
          return (
            <Link
              key={card.key}
              href={card.href}
              className="rounded-radius border border-border bg-surface-1 px-3 py-2.5 transition-colors hover:border-fill-accent/40"
            >
              <p className="text-sm font-medium text-text-primary">{cardTitle}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{cardBody}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
