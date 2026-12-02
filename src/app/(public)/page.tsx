import { AnimatedGlobeHero } from "@/components/public/animated-globe-hero";
import { CorridorIntelligenceStrip } from "@/components/public/corridor-intelligence-strip";
import { HomeAudienceCtaSection } from "@/components/public/home-audience-cta-section";
import { HomeBenchTeaserSection } from "@/components/public/home-bench-teaser-section";
import { HomeGlobalReachSection } from "@/components/public/home-global-reach-section";
import { HomeMoveOsSection } from "@/components/public/home-move-os-section";
import { HomePodcastSection } from "@/components/public/home-podcast-section";
import { HomeStoriesSection } from "@/components/public/home-stories-section";
import { HomeTalentStoriesSection } from "@/components/public/home-talent-stories-section";
import { HomeTestimonialsSection } from "@/components/public/home-testimonials-section";
import { HomeTrustStrip } from "@/components/public/home-trust-strip";
import { StatBlocksSection } from "@/components/public/stat-blocks-section";
import { StepsSection } from "@/components/public/steps-section";
import { SectionEyebrow } from "@/components/ui";
import {
  getLivePodcastEpisodes,
  getLiveVideoCards,
  getPageHome,
} from "@/lib/collections/pages";
import { getPublishedTestimonials } from "@/lib/collections/testimonials";
import { getPublishedTalentStories } from "@/lib/collections/talent-stories";
import { resolveHomeStoryCards } from "@/lib/public/demo-story-videos";
import {
  getPublicHomeMetrics,
  resolveHomeStatBlocks,
} from "@/lib/public/home-stats";
import { getCorridorIntelligence } from "@/lib/public/corridor-intelligence";
import { getBenchTeaser } from "@/lib/public/bench-teaser";
import { getSiteSettings } from "@/lib/collections/site-settings";

export const revalidate = 30;

export default async function HomePage() {
  const [
    page,
    videoCards,
    podcastEpisodes,
    testimonials,
    talentStories,
    corridorIntel,
    benchTeaser,
    settings,
  ] = await Promise.all([
    getPageHome(),
    getLiveVideoCards(),
    getLivePodcastEpisodes(),
    getPublishedTestimonials(),
    getPublishedTalentStories(6),
    getCorridorIntelligence(),
    getBenchTeaser(),
    getSiteSettings(),
  ]);

  const storyCards = resolveHomeStoryCards(videoCards);

  const metrics = await getPublicHomeMetrics(page.originCities?.length ?? 0);
  const statBlocks = resolveHomeStatBlocks(page.statBlocks, metrics);
  const trustLabels = settings.pageLabels ?? {};
  const verifiedStories = testimonials.filter(
    (item) => item.verifiedPlacement,
  ).length;
  const trustItems = [
    {
      label:
        trustLabels.trustPlacedLabel ||
        page.testimonialsVerifiedLabel ||
        "Verified placements",
      value: String(
        metrics.placedThisYear || verifiedStories || testimonials.length || 0,
      ),
    },
    {
      label: trustLabels.trustCorridorsLabel || "Active corridors",
      value: String(
        metrics.originCities ||
          page.originCities?.length ||
          corridorIntel.topCities?.length ||
          0,
      ),
    },
    {
      label: trustLabels.trustResponseLabel || "Typical response",
      value: trustLabels.trustResponseValue || "≤ 24h",
    },
  ].filter((item) => item.value && item.value !== "0");

  return (
    <div className="overflow-x-hidden">
      <AnimatedGlobeHero content={page} />

      <HomeTrustStrip
        eyebrow={trustLabels.trustEyebrow || "Trust"}
        items={trustItems}
        ctaLabel={trustLabels.trustCtaLabel || "Read stories"}
        ctaHref={trustLabels.trustCtaHref || "/stories"}
      />

      <section className="page-container pb-2 pt-6">
        <StatBlocksSection statBlocks={statBlocks} valueTone />
      </section>

      <HomeGlobalReachSection page={page} />

      <CorridorIntelligenceStrip labels={page} initialData={corridorIntel} />

      <HomeBenchTeaserSection
        page={page}
        initialData={{
          readyCount: benchTeaser.readyCount,
          corridors: benchTeaser.corridors,
          generatedAt: benchTeaser.generatedAt,
        }}
      />

      {(page.itineraryEyebrow ||
        page.itineraryHeadline ||
        page.steps?.length) && (
        <section className="page-section space-y-5">
          <div className="space-y-2">
            {page.itineraryEyebrow ? (
              <SectionEyebrow>{page.itineraryEyebrow}</SectionEyebrow>
            ) : null}
            {page.itineraryHeadline ? (
              <h2 className="font-serif text-2xl text-text-primary md:text-3xl">
                {page.itineraryHeadline}
              </h2>
            ) : null}
          </div>
          <StepsSection steps={page.steps} />
        </section>
      )}

      <HomeStoriesSection page={page} cards={storyCards} />
      <HomeTalentStoriesSection page={page} items={talentStories} />
      <HomePodcastSection page={page} episodes={podcastEpisodes} />

      <HomeMoveOsSection labels={page} />

      <HomeAudienceCtaSection
        talentCta={page.talentCta}
        companyCta={page.companyCta}
        rolesCta={page.rolesCta}
      />

      <HomeTestimonialsSection page={page} items={testimonials} />
    </div>
  );
}
