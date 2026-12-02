"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Website pages first (non-technical editing), then media/library. */
const CONTENT_SECTIONS = [
  { key: "aiEditor", href: "/admin/content/ai-editor" },
  { key: "home", href: "/admin/content/home" },
  { key: "about", href: "/admin/content/about" },
  { key: "howItWorks", href: "/admin/content/how-it-works" },
  { key: "pricing", href: "/admin/content/pricing" },
  { key: "tracks", href: "/admin/content/tracks" },
  { key: "marketplace", href: "/admin/content/marketplace" },
  { key: "visaPath", href: "/admin/content/visa-path" },
  { key: "testimonials", href: "/admin/content/testimonials" },
  { key: "stories", href: "/admin/content/stories" },
  { key: "journal", href: "/admin/content/journal" },
  { key: "videos", href: "/admin/content/videos" },
  { key: "podcast", href: "/admin/content/podcast" },
  { key: "careers", href: "/admin/content/careers" },
  { key: "roles", href: "/admin/content/roles" },
  { key: "pages", href: "/admin/content/pages" },
  { key: "forms", href: "/admin/content/forms" },
  { key: "library", href: "/admin/content" },
] as const;

const CONTENT_SECTION_FALLBACKS: Record<string, string> = {
  aiEditor: "AI Editor",
  home: "Home",
  about: "About",
  howItWorks: "How it works",
  pricing: "Pricing",
  tracks: "Tracks",
  marketplace: "Marketplace",
  visaPath: "Visa path",
  testimonials: "Testimonials",
  stories: "Talent stories",
  journal: "Journal",
  videos: "Videos",
  podcast: "Podcast",
  careers: "Careers",
  roles: "Roles",
  pages: "Pages",
  forms: "Forms",
  library: "Library",
};

export function AdminContentNav({ labels }: { labels: Record<string, string> }) {
  const pathname = usePathname();

  return (
    <nav className="mb-5 flex flex-wrap gap-1.5" aria-label="Edit website content">
      {CONTENT_SECTIONS.map((section) => {
        const label =
          labels[section.key]?.trim() ||
          CONTENT_SECTION_FALLBACKS[section.key] ||
          section.key;

        const isActive =
          section.href === "/admin/content"
            ? pathname === "/admin/content"
            : pathname === section.href ||
              pathname.startsWith(`${section.href}/`);

        return (
          <Link
            key={section.key}
            href={section.href}
            className={cn(
              "inline-flex min-h-7 items-center rounded-full bg-grad-rouse px-2.5 py-1 text-[11px] font-semibold text-on-gradient transition-opacity",
              isActive
                ? "opacity-100 shadow-sm ring-2 ring-white/35"
                : "opacity-70 hover:opacity-100",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
