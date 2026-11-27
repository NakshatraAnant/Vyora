import type { ImgKey } from "@/assets/images";

/**
 * Seed content for the database (see src/server/db/seed.ts). The live site reads
 * from the database through the admin-managed CMS; edit content in /admin, not here.
 * Projects are illustrative concepts and articles are sample editorial — the seed
 * marks them as such so the public site labels them honestly.
 */

export type Service = {
  slug: string;
  title: string;
  img: ImgKey;
  status: "launch" | "future";
  description: string;
  scope: string[];
  deliverables: string[];
  related: string[];
};

export const services: Service[] = [
  {
    slug: "residential",
    title: "Residential Design & Build",
    img: "living",
    status: "launch",
    description: "End-to-end interior design and execution for premium apartments and residences.",
    scope: [
      "Space planning",
      "Interior design",
      "Civil & finishing works",
      "Services coordination",
    ],
    deliverables: [
      "Concept & 3D visualisation",
      "Working drawings",
      "Costed BOQ",
      "Turnkey handover",
    ],
    related: ["Materials & Procurement", "Furniture & Modular"],
  },
  {
    slug: "villas",
    title: "Luxury Villas & Bespoke Residences",
    img: "courtyard",
    status: "launch",
    description:
      "Highly personalised interiors for private villas, delivered through VYORA Atelier. Architectural design, where required, is undertaken with independent registered architects.",
    scope: [
      "Interior detailing",
      "Bespoke joinery",
      "Landscape interface",
      "Art & lighting curation",
    ],
    deliverables: [
      "Design narrative",
      "Material library",
      "Custom furniture drawings",
      "Site supervision",
    ],
    related: ["Residential Design & Build", "Materials & Procurement"],
  },
  {
    slug: "interiors",
    title: "Interior Design & Execution",
    img: "bedroom",
    status: "launch",
    description:
      "Interior design with disciplined site execution for individual rooms or whole homes.",
    scope: ["Kitchens", "Bedrooms & wardrobes", "Bathrooms", "Living spaces"],
    deliverables: [
      "Layouts & elevations",
      "Specifications",
      "Execution programme",
      "Snag & handover",
    ],
    related: ["Furniture & Modular", "Renovation"],
  },
  {
    slug: "workplace",
    title: "Workplace Design & Build",
    img: "workplace",
    status: "launch",
    description:
      "Design-and-build delivery for corporate offices, studios and professional workplaces.",
    scope: ["Workplace strategy input", "Fit-out design", "MEP coordination", "Fit-out execution"],
    deliverables: [
      "Test fits",
      "Design & technical drawings",
      "Programme & cost plan",
      "Quality reports",
    ],
    related: ["Project Management", "Furniture & Modular"],
  },
  {
    slug: "renovation",
    title: "Renovation & Refurbishment",
    img: "kitchen",
    status: "launch",
    description:
      "Considered transformation of existing homes and workplaces, managed with minimal disruption.",
    scope: ["Condition review", "Redesign", "Strip-out & rebuild", "Upgrade of services"],
    deliverables: ["Survey & proposals", "Phased programme", "Execution", "Handover documentation"],
    related: ["Interior Design & Execution", "Maintenance & Aftercare"],
  },
  {
    slug: "hospitality",
    title: "Hospitality Environments",
    img: "lobby",
    status: "future",
    description: "Boutique hotels, restaurants and lounges. A planned capability as VYORA grows.",
    scope: ["Guest experience planning", "Interior design", "FF&E", "Fit-out"],
    deliverables: ["Concept", "Design documentation", "Procurement schedules", "Delivery"],
    related: ["Materials & Supply", "Furniture & Products"],
  },
  {
    slug: "project-management",
    title: "Project Management",
    img: "boardroom",
    status: "future",
    description:
      "Independent project management for clients with their own design teams. In development.",
    scope: ["Programme management", "Cost control", "Vendor coordination", "Reporting"],
    deliverables: ["Master programme", "Cost reports", "Progress dashboards", "Close-out"],
    related: ["Workplace Design & Build"],
  },
  {
    slug: "procurement",
    title: "Materials & Procurement",
    img: "materials",
    status: "future",
    description:
      "A curated materials and supply desk. Currently integrated within projects; standalone offering planned.",
    scope: ["Stone & surfaces", "Wood & veneers", "Hardware", "Lighting"],
    deliverables: ["Sample curation", "Specification support", "Sourcing", "Logistics"],
    related: ["Furniture & Modular"],
  },
  {
    slug: "furniture",
    title: "Furniture & Modular Solutions",
    img: "furniture",
    status: "future",
    description: "Custom and modular furniture, kitchens and wardrobes. A planned product line.",
    scope: ["Modular kitchens", "Wardrobes", "Loose furniture", "Bespoke pieces"],
    deliverables: ["Design", "Shop drawings", "Manufacture", "Installation"],
    related: ["Interior Design & Execution"],
  },
  {
    slug: "aftercare",
    title: "Maintenance & Aftercare",
    img: "bathroom",
    status: "future",
    description: "Ongoing care for completed spaces. Planned for introduction.",
    scope: ["Periodic inspections", "Material care", "Repairs", "Upgrades"],
    deliverables: ["Care plans", "Service visits", "Reports"],
    related: ["Renovation & Refurbishment"],
  },
];

export type Project = {
  slug: string;
  title: string;
  category: "Residential" | "Luxury" | "Workplace" | "Hospitality" | "Concept";
  location: string;
  img: ImgKey;
  gallery: ImgKey[];
  summary: string;
  narrative: string[];
  palette: string[];
};

export const projects: Project[] = [
  {
    slug: "travertine-house",
    title: "The Travertine House",
    category: "Luxury",
    location: "Jaipur (illustrative)",
    img: "heroVilla",
    gallery: ["heroVilla", "courtyard", "living", "bathroom"],
    summary: "A low, horizontal villa arranged around a reflecting pool and shaded courtyards.",
    narrative: [
      "This concept explores a residence that turns inward to its courtyards, filtering the desert light through stone screens and deep overhangs.",
      "Travertine, bronze and oak form a quiet palette that warms at dusk.",
    ],
    palette: ["Travertine", "Antique bronze", "Smoked oak", "Lime plaster"],
  },
  {
    slug: "linen-residence",
    title: "Linen Residence",
    category: "Residential",
    location: "Gurugram (illustrative)",
    img: "living",
    gallery: ["living", "bedroom", "kitchen", "wardrobe"],
    summary: "A serene apartment of soft textures and calm proportion.",
    narrative: [
      "Rooms are opened to light and edited to a few honest materials.",
      "Joinery is integrated to keep surfaces clear and the architecture legible.",
    ],
    palette: ["Linen", "Walnut", "Honed marble", "Ivory limewash"],
  },
  {
    slug: "meridian-workplace",
    title: "Meridian Workplace",
    category: "Workplace",
    location: "Delhi NCR (illustrative)",
    img: "workplace",
    gallery: ["workplace", "boardroom", "facade"],
    summary: "A headquarters concept balancing focus, collaboration and arrival.",
    narrative: [
      "A slatted oak ceiling unifies a floorplate of varied work settings.",
      "Reception and boardroom share a stone language that expresses permanence.",
    ],
    palette: ["Oak slats", "Exposed concrete", "Charcoal textile", "Stone"],
  },
  {
    slug: "hall-of-light",
    title: "Hall of Light",
    category: "Hospitality",
    location: "Concept",
    img: "lobby",
    gallery: ["lobby", "restaurant", "lighting"],
    summary: "A boutique hotel lobby and restaurant concept built on warmth and ritual.",
    narrative: [
      "Monumental stone meets intimate lighting to create a lobby that feels generous yet personal.",
      "The restaurant continues the palette with leather and dark walnut.",
    ],
    palette: ["Stone", "Walnut", "Leather", "Alabaster"],
  },
  {
    slug: "onyx-atelier",
    title: "Onyx Atelier Villa",
    category: "Luxury",
    location: "Concept",
    img: "atelier",
    gallery: ["atelier", "furniture", "marble", "wardrobe"],
    summary: "A bespoke villa interior composed around rare stone and custom furniture.",
    narrative: [
      "Arches, hand-finished plaster and a backlit onyx wall define a sequence of quiet rooms.",
      "Each piece of furniture is drawn for its place.",
    ],
    palette: ["Onyx", "Plaster", "Oak", "Bronze"],
  },
  {
    slug: "stone-kitchen",
    title: "Monolith Kitchen",
    category: "Concept",
    location: "Concept",
    img: "kitchen",
    gallery: ["kitchen", "marble", "wood"],
    summary: "A study in a single monolithic island and precise joinery.",
    narrative: [
      "A kitchen reduced to essentials: one block of stone, one plane of oak.",
      "Hardware disappears; the material does the work.",
    ],
    palette: ["Honed marble", "Smoked oak", "Bronze"],
  },
];

export type Material = { name: string; img: ImgKey; origin: string; note: string };
export const materials: Material[] = [
  {
    name: "Natural Stone",
    img: "facade",
    origin: "Sandstone, travertine, limestone",
    note: "Grounding, tactile and enduring; selected for finish, density and how it weathers.",
  },
  {
    name: "Marble",
    img: "marble",
    origin: "Book-matched slabs",
    note: "Chosen slab by slab for veining and movement, with honed or polished finishes.",
  },
  {
    name: "Wood",
    img: "wood",
    origin: "Oak, walnut, ash",
    note: "Solid timber for warmth and touch, detailed to move with the seasons.",
  },
  {
    name: "Veneers",
    img: "wood",
    origin: "Sequence-matched",
    note: "Continuous grain across joinery for calm, uninterrupted surfaces.",
  },
  {
    name: "Metals",
    img: "lighting",
    origin: "Bronze, brass, blackened steel",
    note: "Living finishes that patinate gracefully over time.",
  },
  {
    name: "Glass",
    img: "wardrobe",
    origin: "Fluted, smoked, ribbed",
    note: "Light-filtering screens and cabinetry that reveal and conceal.",
  },
  {
    name: "Textiles",
    img: "bedroom",
    origin: "Linen, wool, bouclé",
    note: "Softness and acoustics, layered in natural fibres.",
  },
  {
    name: "Flooring",
    img: "living",
    origin: "Stone, timber, terrazzo",
    note: "The foundation of every room, specified for performance and comfort.",
  },
  {
    name: "Lighting",
    img: "lighting",
    origin: "Architectural & decorative",
    note: "Layered light designed with the architecture, not added after.",
  },
  {
    name: "Furniture",
    img: "furniture",
    origin: "Bespoke & curated",
    note: "Pieces drawn for their place or selected from considered makers.",
  },
  {
    name: "Hardware",
    img: "kitchen",
    origin: "Handles, hinges, fittings",
    note: "The details hands meet every day, weighted and precise.",
  },
  {
    name: "Finishes",
    img: "materials",
    origin: "Lime plaster, lacquer, oil",
    note: "Surface treatments that give depth, texture and longevity.",
  },
];

export type Article = {
  slug: string;
  title: string;
  category: string;
  img: ImgKey;
  minutes: number;
  excerpt: string;
  body: string[];
};
export const articles: Article[] = [
  {
    slug: "quiet-luxury-materials",
    title: "Quiet Luxury Begins With Material Honesty",
    category: "Materials",
    img: "marble",
    minutes: 6,
    excerpt: "Why the most enduring interiors rely on fewer, better materials.",
    body: [
      "Luxury in the built environment is increasingly measured by restraint. A short palette of honest materials, well detailed, outlasts trends.",
      "Stone, timber and metal that age with grace reward their owners over decades rather than seasons.",
      "The discipline lies in specification: understanding density, finish, maintenance and how each material meets the next.",
    ],
  },
  {
    slug: "courtyard-indian-home",
    title: "The Courtyard and the Contemporary Indian Home",
    category: "Architecture",
    img: "courtyard",
    minutes: 8,
    excerpt: "Revisiting an ancient spatial idea for light, air and privacy.",
    body: [
      "The courtyard has long organised Indian homes around light and shade.",
      "In contemporary residences it returns as a climatic and emotional centre — a place for water, planting and filtered light.",
      "Designing around it asks for careful thought about orientation, screens and the threshold between inside and out.",
    ],
  },
  {
    slug: "workplace-arrival",
    title: "Designing the Workplace Arrival",
    category: "Workplace",
    img: "boardroom",
    minutes: 5,
    excerpt: "The first thirty seconds that shape how a team and its visitors feel.",
    body: [
      "Reception is where an organisation's values become spatial.",
      "Material choices, acoustic calm and clear wayfinding matter more than spectacle.",
      "A considered arrival also works hard: meeting, waiting and informal work can share it.",
    ],
  },
  {
    slug: "lighting-layers",
    title: "Light in Layers",
    category: "Interior Design",
    img: "lighting",
    minutes: 4,
    excerpt: "Ambient, task and accent — composing light as part of the architecture.",
    body: [
      "Lighting is too often the last decision. It should be one of the first.",
      "Layered light — ambient, task and accent — gives rooms depth and flexibility through the day.",
      "Coordinating fittings with ceilings, joinery and furniture early avoids compromise later.",
    ],
  },
  {
    slug: "hospitality-at-home",
    title: "What Homes Can Learn From Hospitality",
    category: "Hospitality",
    img: "lobby",
    minutes: 6,
    excerpt: "Ritual, sequence and service as design principles.",
    body: [
      "The best hotels choreograph arrival, rest and ritual.",
      "Residential design can borrow this sequencing: a calm entry, generous storage, light that changes with the hour.",
      "The result is a home that feels effortless to live in.",
    ],
  },
  {
    slug: "build-to-last",
    title: "Building to Last: Notes on Durability",
    category: "Sustainability",
    img: "facade",
    minutes: 7,
    excerpt: "The most sustainable space is the one that never needs to be redone.",
    body: [
      "Longevity is a sustainability strategy. Spaces built well, from durable materials, avoid the waste of early refurbishment.",
      "Serviceable systems and repairable details keep a building useful for longer.",
      "Choosing timeless design language is as important as choosing the right material.",
    ],
  },
];
export const articleCategories = [
  "All",
  "Architecture",
  "Interior Design",
  "Materials",
  "Construction",
  "Workplace",
  "Hospitality",
  "Sustainability",
  "Industry Perspectives",
];
export const projectCategories = [
  "All",
  "Residential",
  "Luxury",
  "Workplace",
  "Hospitality",
  "Concept",
] as const;
