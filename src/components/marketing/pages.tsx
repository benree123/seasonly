"use client";

import { useState, useSyncExternalStore } from "react";
import ServicesSection from "@/components/home/ServicesSection";
import HowItWorks from "@/components/home/HowItWorks";
import MarketingPage from "./MarketingPage";
import { defaultSeason, type Season } from "./MarketingHeader";
import {
  AiSection,
  CitiesSection,
  ClosingCta,
  PaySection,
  PropertiesSection,
  ProsSection,
  VoiceSection,
  WeatherSection,
} from "./sections";

const subscribe = () => () => {};

// Season follows the visitor's calendar (winter Nov–Apr); they can switch it where it matters.
// The server renders "winter", the browser corrects it (no date is read during pre-rendering).
function useSeason(): [Season, (s: Season) => void] {
  const auto = useSyncExternalStore(subscribe, defaultSeason, () => "winter" as Season);
  const [chosen, setChosen] = useState<Season | null>(null);
  return [chosen ?? auto, setChosen];
}

export function ServicesPageContent() {
  const [season, setSeason] = useSeason();
  return (
    <MarketingPage
      season={season}
      eyebrow="Services"
      title="Snow removal in winter. Landscaping in summer."
      intro="One app for your property all year: pick a service, get an upfront price and book a vetted local crew."
    >
      <ServicesSection season={season} onSeasonChange={setSeason} />
      <PropertiesSection />
      <CitiesSection />
      <ClosingCta season={season} />
    </MarketingPage>
  );
}

export function AiPageContent() {
  const [season] = useSeason();
  return (
    <MarketingPage
      season={season}
      eyebrow="✨ AI features"
      title="AI at every step of the job"
      intro="Seasonly's AI prices the work, talks to customers, watches the weather and checks the results. Try the voice assistant below, no account needed."
    >
      <AiSection />
      <VoiceSection />
      <WeatherSection />
      <ClosingCta season={season} />
    </MarketingPage>
  );
}

export function HowItWorksPageContent() {
  const [season] = useSeason();
  return (
    <MarketingPage
      season={season}
      eyebrow="How it works"
      title="Book in a minute. Pay after the job."
      intro="Get an upfront price, choose your crew, and only pay once the photos show the work is done right."
    >
      <HowItWorks season={season} />
      <PaySection season={season} />
      <ClosingCta season={season} />
    </MarketingPage>
  );
}

export function ForCompaniesPageContent() {
  const [season] = useSeason();
  return (
    <MarketingPage
      season={season}
      eyebrow="For companies"
      title="More jobs for your crew, all year"
      intro="Plowing and salting in winter, mowing and cleanups in summer. Seasonly brings you customers and handles the payments."
    >
      <ProsSection />
      <ClosingCta season={season} />
    </MarketingPage>
  );
}
