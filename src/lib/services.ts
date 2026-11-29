import type { Season } from "./constants";

// Display details for each service shown on the homepage.
// `name` must match the service names in constants.ts so links pre-fill the request form.
export type ServiceDetail = {
  name: string;
  description: string;
  tag: string;
  image: string;
  alt: string;
};

const photo = (id: string) => `https://images.unsplash.com/${id}?w=1200&q=80`;

export const SERVICE_DETAILS: Record<Season, ServiceDetail[]> = {
  winter: [
    {
      name: "Driveway plowing",
      description: "Cleared fast after every snowfall, so you can get out the door on time.",
      tag: "Most requested",
      image: photo("photo-1771547733567-db0d92768db6"),
      alt: "Loader clearing snow from a street",
    },
    {
      name: "Sidewalk & steps shoveling",
      description: "Careful hand shoveling for walkways, porches, steps and entrances.",
      tag: "Hand-cleared",
      image: photo("photo-1769078166308-a5c2fc248e3b"),
      alt: "Person shoveling snow outside a home",
    },
    {
      name: "Salting & de-icing",
      description: "Salt and ice melt applied after storms to prevent slips and falls.",
      tag: "After every storm",
      image: photo("photo-1769438934318-e98df9b194b4"),
      alt: "Tractor with a salt spreader on a snowy street",
    },
    {
      name: "Roof snow removal",
      description: "Heavy snow safely cleared from roofs to help prevent leaks and ice dams.",
      tag: "Prevents ice dams",
      image: photo("photo-1613225950728-d008fc84a5ec"),
      alt: "Thick snow covering the roof of a cabin",
    },
  ],
  summer: [
    {
      name: "Lawn mowing",
      description: "Weekly or one-time cuts with clean edges along driveways and paths.",
      tag: "Weekly or one-time",
      image: photo("photo-1748893790747-fc2646924cbe"),
      alt: "Lawn mower on a freshly cut lawn next to a garden",
    },
    {
      name: "Hedges & garden care",
      description: "Hedge trimming, weeding, planting and mulching to keep gardens tidy.",
      tag: "Shaped & tidy",
      image: photo("photo-1734079692079-172d8243ebd3"),
      alt: "Gardener trimming a hedge with a hedge trimmer",
    },
    {
      name: "Yard cleanup",
      description: "Leaves, branches and debris cleared for spring and fall cleanups.",
      tag: "Spring & fall",
      image: photo("photo-1634081727680-fa43e3237d5a"),
      alt: "Rake gathering colourful autumn leaves",
    },
    {
      name: "Landscaping project",
      description: "New garden beds, patios, sod and planting, designed around your space.",
      tag: "Custom projects",
      image: photo("photo-1719324924230-63781a3f18b9"),
      alt: "Landscaped backyard with lawn, patio and garden shed",
    },
  ],
};
