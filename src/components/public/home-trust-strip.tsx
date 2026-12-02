import Link from "next/link";

type TrustItem = {
  label: string;
  value: string;
};

export function HomeTrustStrip({
  items,
  eyebrow,
  ctaLabel,
  ctaHref,
}: {
  items: TrustItem[];
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  if (!items.length) return null;

  return (
    <section className="page-container pb-4 pt-2">
      <div className="rounded-radius border border-border bg-surface-2/70 px-4 py-3">
        {eyebrow ? (
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-label">
            {eyebrow}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
          {items.map((item) => (
            <div key={`${item.label}-${item.value}`}>
              <p className="font-serif text-lg text-text-accent">{item.value}</p>
              <p className="text-[11px] text-text-secondary">{item.label}</p>
            </div>
          ))}
          {ctaLabel && ctaHref ? (
            <Link
              href={ctaHref}
              className="ml-auto text-xs font-medium text-fill-accent hover:underline"
            >
              {ctaLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
