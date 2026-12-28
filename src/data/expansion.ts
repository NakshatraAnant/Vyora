import type { ImgKey } from "@/assets/images";

/**
 * Second seed set: material details, city pages and case-study detail for the concept projects.
 * Applied once per database (see seed.ts); afterwards everything is edited in /admin.
 * Rules: general facts only, no invented projects, prices, clients or availability.
 */

export type MaterialDetail = {
  applications: string[];
  properties: string[];
  finishes: string[];
};
export const MATERIAL_DETAILS: Record<string, MaterialDetail> = {
  "natural-stone": {
    applications: ["Flooring", "Wall cladding", "Courtyards", "Thresholds"],
    properties: [
      "Stays cool underfoot",
      "Porous, so it needs sealing",
      "Varies from block to block",
    ],
    finishes: ["Honed", "Leathered", "Flamed", "Split face"],
  },
  marble: {
    applications: ["Bathroom walls", "Table tops", "Fireplace surrounds", "Low-traffic floors"],
    properties: [
      "Marks with acids such as lemon",
      "Can be polished again",
      "Veins can be book-matched",
    ],
    finishes: ["Polished", "Honed", "Brushed"],
  },
  wood: {
    applications: ["Furniture", "Stair treads", "Door frames", "Handrails"],
    properties: ["Moves with humidity", "Can be sanded and renewed", "Darkens or lightens in sun"],
    finishes: ["Hardwax oil", "Matt lacquer", "Smoked"],
  },
  veneers: {
    applications: ["Wardrobes", "Wall panelling", "Doors", "Office joinery"],
    properties: [
      "More stable than solid timber",
      "Grain can run across several doors",
      "Edges need care",
    ],
    finishes: ["Open-pore matt", "Semi-gloss", "Stained"],
  },
  metals: {
    applications: ["Trims and inlays", "Lighting", "Screens", "Table frames"],
    properties: ["Bronze and brass change colour with touch", "Lacquer slows that change"],
    finishes: ["Brushed", "Aged", "Blackened"],
  },
  glass: {
    applications: ["Partitions", "Cabinet doors", "Shower screens", "Meeting rooms"],
    properties: [
      "Fluted glass blurs without darkening",
      "Toughened or laminated where safety requires",
    ],
    finishes: ["Fluted", "Smoked", "Low-iron clear"],
  },
  textiles: {
    applications: ["Curtains", "Upholstery", "Wall panels", "Rugs"],
    properties: ["Softens echo", "Natural fibres crease and fade", "Lining protects against sun"],
    finishes: ["Stonewashed", "Dry-clean only weaves", "Performance-treated"],
  },
  flooring: {
    applications: ["Living areas", "Bedrooms", "Lobbies", "Terraces"],
    properties: ["Check slip rating where wet", "Large formats need a flat base"],
    finishes: ["Honed", "Oiled", "Anti-slip"],
  },
  lighting: {
    applications: ["Ambient", "Task", "Accent", "Joinery lighting"],
    properties: ["Warm white flatters stone and timber", "Dimming matters more than brightness"],
    finishes: ["Bronze", "Plaster-in", "Matt black"],
  },
  furniture: {
    applications: ["Living rooms", "Dining", "Reception areas"],
    properties: ["Built-in pieces save space", "Loose pieces move with you"],
    finishes: ["Oiled timber", "Leather", "Woven cane"],
  },
  hardware: {
    applications: ["Doors", "Kitchens", "Wardrobes", "Bathrooms"],
    properties: [
      "Solid metal feels heavier and wears better",
      "Soft-close hinges need regular adjustment",
    ],
    finishes: ["Aged brass", "Bronze", "Brushed nickel"],
  },
  finishes: {
    applications: ["Walls", "Ceilings", "Joinery"],
    properties: ["Lime plaster lets walls breathe", "Matt surfaces hide less but calm a room"],
    finishes: ["Limewash", "Micro-cement", "Matt lacquer"],
  },
};

export type NewMaterial = MaterialDetail & {
  slug: string;
  name: string;
  category: string;
  origin: string;
  note: string;
  img: ImgKey;
  projects: string[];
};
export const NEW_MATERIALS: NewMaterial[] = [
  {
    slug: "travertine",
    name: "Travertine",
    category: "Stone & Surfaces",
    origin: "Banded limestone, warm beige to walnut",
    note: "A limestone laid down by mineral springs, which is where its small holes come from. Left open they catch shadow; filled, the stone reads smoother and is easier to clean.",
    img: "travertine",
    applications: ["Bathroom walls", "Flooring", "Tables", "Exterior walls"],
    properties: ["Open or filled pores", "Marks with acids", "Warm in low light"],
    finishes: ["Honed and filled", "Unfilled", "Brushed"],
    projects: ["travertine-house"],
  },
  {
    slug: "sandstone",
    name: "Sandstone",
    category: "Stone & Surfaces",
    origin: "Rajasthan, buff to pink",
    note: "The stone of much of Rajasthan. It carves well, takes fluting cleanly and softens at the edges over decades outdoors.",
    img: "limestone",
    applications: ["Facades", "Fluted panels", "Paving", "Screens"],
    properties: ["Carves cleanly", "Absorbs water, so detail for run-off", "Colour varies by bed"],
    finishes: ["Sawn", "Fluted", "Hand-dressed"],
    projects: ["travertine-house", "meridian-workplace"],
  },
  {
    slug: "grey-quartzite",
    name: "Grey Quartzite",
    category: "Stone & Surfaces",
    origin: "Dense, veined grey stone",
    note: "Harder than marble and far less sensitive to acids, with movement of its own. A leathered face hides fingerprints and gives dark kitchens some depth.",
    img: "slate",
    applications: ["Kitchen islands", "Splashbacks", "Counters", "Fireplaces"],
    properties: ["Hard-wearing", "Seal before use", "Heavy: check floor loading"],
    finishes: ["Leathered", "Honed"],
    projects: ["stone-kitchen"],
  },
  {
    slug: "walnut",
    name: "Walnut",
    category: "Wood & Veneers",
    origin: "Straight and crown-cut veneer",
    note: "Mid-brown with a calm, straight grain when quarter-cut. It lightens in strong sun, unlike oak, so placement matters.",
    img: "walnut",
    applications: ["Wall panelling", "Wardrobes", "Media units", "Desks"],
    properties: ["Lightens with sun", "Softer than oak", "Warm next to plaster"],
    finishes: ["Open-pore matt", "Oiled"],
    projects: ["linen-residence", "hall-of-light"],
  },
  {
    slug: "linen",
    name: "Linen",
    category: "Textiles",
    origin: "Flax, sheer to heavy weights",
    note: "Linen diffuses hard sun without blocking the view. Hung full height it does more for a room than most artworks.",
    img: "linen",
    applications: ["Sheers", "Curtains", "Bed covers", "Wall panels"],
    properties: [
      "Creases by nature",
      "Drops slightly after hanging",
      "Needs lining on west windows",
    ],
    finishes: ["Stonewashed", "Sheer", "Heavy slub"],
    projects: ["linen-residence"],
  },
  {
    slug: "boucle",
    name: "Bouclé",
    category: "Textiles",
    origin: "Looped wool and cotton blends",
    note: "A looped yarn that rounds off furniture and absorbs sound. Pale shades are lovely and unforgiving; homes with pets should choose a tighter loop.",
    img: "boucle",
    applications: ["Sofas", "Armchairs", "Headboards"],
    properties: ["Absorbs sound", "Loops can catch on claws", "Vacuum, don't brush"],
    finishes: ["Loose loop", "Tight loop"],
    projects: ["linen-residence"],
  },
  {
    slug: "saddle-leather",
    name: "Saddle Leather",
    category: "Textiles",
    origin: "Thick vegetable-tanned hide",
    note: "Stiff at first, then shaped by use. It darkens where hands rest, which is the reason to choose it.",
    img: "leather",
    applications: ["Sling chairs", "Drawer linings", "Handles", "Desk tops"],
    properties: ["Darkens with handling", "Dries out near vents", "Condition once or twice a year"],
    finishes: ["Natural", "Waxed"],
    projects: ["onyx-atelier", "hall-of-light"],
  },
  {
    slug: "alabaster",
    name: "Alabaster",
    category: "Lighting",
    origin: "Translucent soft stone",
    note: "Soft enough to turn thin, translucent enough to glow. Light passes through the veins, so no two shades match.",
    img: "alabaster",
    applications: ["Pendants", "Wall lights", "Backlit panels"],
    properties: [
      "Dissolves slowly in water: dry use only",
      "Scratches easily",
      "Best with warm, cool-running lamps",
    ],
    finishes: ["Satin", "Polished"],
    projects: ["hall-of-light"],
  },
  {
    slug: "carved-jaali",
    name: "Carved Jaali",
    category: "Stone & Surfaces",
    origin: "Pierced stone screens",
    note: "A pierced screen that shades, ventilates and gives privacy at once. The pattern on the floor changes by the hour.",
    img: "jaali",
    applications: ["Courtyard walls", "Stair screens", "West-facing openings"],
    properties: ["Cuts glare, keeps air moving", "Collects dust: plan access for cleaning"],
    finishes: ["Hand-carved", "Machine-cut, hand-finished"],
    projects: ["travertine-house"],
  },
];

export type SeedLanding = {
  slug: string;
  title: string;
  titleAccent: string;
  city: string;
  vertical: string | null;
  img: ImgKey;
  intro: string;
  sections: { title: string; body: string }[];
  faqs: { question: string; answer: string }[];
  seoTitle: string;
  seoDescription: string;
};
export const LANDINGS: SeedLanding[] = [
  {
    slug: "interior-design-delhi-ncr",
    title: "Interior design",
    titleAccent: "in Delhi NCR.",
    city: "Delhi NCR",
    vertical: null,
    img: "living",
    intro:
      "Designing here means planning for dust, hard water, forty-five-degree summers and winter air you would rather keep outside.",
    sections: [
      {
        title: "Dust is a design brief",
        body: "Open shelving and deep mouldings look good in photographs and need daily cleaning in Delhi. We favour closed storage, flush details and floors that don't show every footprint. Entrances get a place to leave shoes before the main room begins.",
      },
      {
        title: "Two climates in one home",
        body: "Rooms have to stay cool in June and hold warmth in January. Curtain layers, window film, ceiling fans planned with the lighting, and air-conditioning placed so nobody sleeps under it all belong on the first drawings.",
      },
      {
        title: "Winter air",
        body: "On poor-air days windows stay shut, so filtration and fresh-air supply matter as much as the sofa. We leave space, power and drainage for them early, because adding them later means opening ceilings.",
      },
      {
        title: "Construction pauses",
        body: "Authorities in the region can restrict building work when pollution is severe. We plan the programme so that dusty work doesn't fall in the riskiest weeks where possible, and we say so in writing when it might.",
      },
    ],
    faqs: [
      {
        question: "Do you work across Gurugram, Noida and Delhi?",
        answer:
          "Yes, Delhi NCR is one of our two launch regions. Tell us the locality in your enquiry so we can check access and building rules.",
      },
      {
        question: "Can work go on while we live there?",
        answer:
          "Sometimes, room by room. It is slower and noisier, and we will tell you honestly when moving out is the better choice.",
      },
    ],
    seoTitle: "Interior design in Delhi NCR",
    seoDescription:
      "Interior design-and-build for homes and workplaces in Delhi, Gurugram and Noida, planned for dust, heat and winter air.",
  },
  {
    slug: "home-interiors-delhi-ncr",
    title: "Home interiors",
    titleAccent: "for flats and floors.",
    city: "Delhi NCR",
    vertical: "homes",
    img: "bedroom",
    intro:
      "Most homes in the region are either a flat in a managed tower or a floor in a plotted colony. They ask for quite different work.",
    sections: [
      {
        title: "In a tower",
        body: "The society sets working hours, lift use, debris rules and often a deposit. Shafts and beams are fixed, so the plan works around them. We ask for the society's fit-out rules before we draw anything that depends on them.",
      },
      {
        title: "On a builder floor",
        body: "You usually have more freedom and more unknowns: older wiring, uneven levels, seepage from the floor above. A proper survey comes first. Light often enters only from front and back, so the middle of the plan needs the most thought.",
      },
      {
        title: "Hard water",
        body: "Much of the region has hard water, which leaves marks on dark stone, glass and matt-black taps. We choose bathroom finishes with that in mind and allow space for a softener.",
      },
      {
        title: "Storage first",
        body: "Quilts, suitcases, festival things, a second fridge. We count what you own before we draw wardrobes, so the calm in the drawings survives moving in.",
      },
    ],
    faqs: [
      {
        question: "Can you start before I get possession?",
        answer:
          "Design can begin from the builder's plans. We measure again at possession, because built dimensions often differ.",
      },
      {
        question: "Do you take on single rooms?",
        answer:
          "Yes. Kitchens, bathrooms and wardrobes are common starting points. Choose the scope in the enquiry form.",
      },
    ],
    seoTitle: "Home interiors in Delhi NCR",
    seoDescription:
      "Interiors for apartments and builder floors in Delhi NCR: society rules, surveys, storage and finishes that cope with hard water.",
  },
  {
    slug: "turnkey-interior-design-jaipur",
    title: "Turnkey interiors",
    titleAccent: "in Jaipur.",
    city: "Jaipur",
    vertical: "homes",
    img: "courtyard",
    intro:
      "One team for design, drawings, materials and site, in a city where many of the best materials are made close by.",
    sections: [
      {
        title: "What turnkey covers",
        body: "Survey, design, working drawings, a costed bill of quantities, procurement, site work, snagging and handover. You sign one agreement and speak to one team. What is excluded is listed as clearly as what is included.",
      },
      {
        title: "Stone, close at hand",
        body: "Rajasthan supplies sandstone, Makrana marble and Kota stone among many others. Being near the source lets us look at blocks and slabs in person, match them, and keep offcuts for later repairs.",
      },
      {
        title: "Craft, used with restraint",
        body: "Lime plaster, stone carving, inlay, block print and metalwork are still practised here. One carved screen or one hand-finished wall usually says more than a house full of motifs.",
      },
      {
        title: "Building in the heat",
        body: "Lime and cement both suffer when they dry too fast. In peak summer, curing and plastering need shade, water and earlier hours, and the programme should allow for it.",
      },
    ],
    faqs: [
      {
        question: "I live outside Jaipur. Can this work remotely?",
        answer:
          "Yes. Reviews can be held by video, with samples sent to you. We suggest at least two visits: one to approve materials and one for the final walk-through.",
      },
      {
        question: "Is my property in the walled city a problem?",
        answer:
          "Not necessarily, but external changes in heritage areas may need permission from the local authority. We check that before proposing any.",
      },
    ],
    seoTitle: "Turnkey interior design in Jaipur",
    seoDescription:
      "Design, drawings, materials and site work through one team in Jaipur, with local stone and craft used carefully.",
  },
  {
    slug: "premium-home-interiors-jaipur",
    title: "Villas and private homes",
    titleAccent: "in Jaipur.",
    city: "Jaipur",
    vertical: "atelier",
    img: "atelier",
    intro:
      "Larger plots, strong light and a long tradition of living around a court. Atelier takes on a small number of these homes by appointment.",
    sections: [
      {
        title: "Begin with shade",
        body: "Verandahs, screens and deep openings decide which rooms are pleasant in May. We study the sun path on your plot before we choose a single finish.",
      },
      {
        title: "The court, brought up to date",
        body: "A courtyard still works: it brings light to the centre of a deep plan and gives a family somewhere to gather after sunset. It also needs drainage, insect screens and a plan for dust storms.",
      },
      {
        title: "Rooms for guests",
        body: "Many homes here host often and generously. We separate the formal rooms from the private ones, and give the kitchen a second route so that service doesn't cross the living room.",
      },
      {
        title: "Working with your architect",
        body: "If you are building new, we work alongside your registered architect on interiors, lighting and joinery. If you don't have one yet, architectural design is undertaken with independent registered architects.",
      },
    ],
    faqs: [
      {
        question: "What does “by appointment” mean?",
        answer:
          "Atelier starts with a private conversation rather than a quotation. If the project suits a bespoke process, we propose how to begin.",
      },
      {
        question: "Can you include furniture and art?",
        answer:
          "Custom furniture is part of Atelier. For art we can advise on placement, lighting and framing.",
      },
    ],
    seoTitle: "Premium home interiors in Jaipur",
    seoDescription:
      "Bespoke villa and private-home interiors in Jaipur, planned around shade, courtyards and hosting. By appointment.",
  },
  {
    slug: "workplace-interiors",
    title: "Workplace interiors",
    titleAccent: "people come in for.",
    city: "Delhi NCR and Jaipur",
    vertical: "workplace",
    img: "workplace",
    intro:
      "Teams have a choice about where they work. An office has to offer what home can't: focus rooms that are quiet, tables big enough to share, and good light.",
    sections: [
      {
        title: "Count the work, not the people",
        body: "We ask how many calls happen at once, how often teams sit together and which days are full. That sets the mix of desks, rooms and soft seating better than headcount does.",
      },
      {
        title: "Quiet by design",
        body: "Hard floors, glass and open ceilings make noise. Timber slats with absorbent backing, curtains, carpets under tables and phone rooms near the desks bring it down.",
      },
      {
        title: "Power, air and data early",
        body: "In leased towers the landlord fixes the main plant and the slab. We check what you are given, what you must return at the end of the lease and what the fire system allows, before the layout is agreed.",
      },
      {
        title: "Moving without stopping",
        body: "Phased work, weekend shifts and a dry run of IT before the first Monday. The programme is built backwards from your lease dates.",
      },
    ],
    faqs: [
      {
        question: "Can you do a test fit before we sign a lease?",
        answer:
          "Send us the floor plan and headcount through the enquiry form. A test fit shows whether the floor works for you before you commit.",
      },
      {
        question: "Do you work in occupied offices?",
        answer:
          "Yes, in phases. Noisy and dusty work is scheduled outside working hours where the building allows it.",
      },
    ],
    seoTitle: "Workplace interiors, Delhi NCR and Jaipur",
    seoDescription:
      "Office interiors designed around how teams work: acoustics, services, lease limits and phased moves in Delhi NCR and Jaipur.",
  },
  {
    slug: "commercial-design-and-build",
    title: "Commercial",
    titleAccent: "design and build.",
    city: "Delhi NCR and Jaipur",
    vertical: "workplace",
    img: "boardroom",
    intro:
      "Studios, clinics, showrooms and professional offices, where every week before opening costs rent.",
    sections: [
      {
        title: "Why one contract helps",
        body: "When design and site work sit with one team, long-lead items can be ordered while drawings finish, and nobody argues about whose gap it was. The price of that is discipline: decisions need to be made on the dates agreed.",
      },
      {
        title: "Approvals and landlord rules",
        body: "Commercial fit-outs can involve the building management, fire safety and signage. We list what applies to your premises at the start, who obtains it and how long it tends to take.",
      },
      {
        title: "Finishes for traffic",
        body: "Entrance floors, counter edges, door handles and toilets take the wear. We spend there first and keep the quieter surfaces simple.",
      },
      {
        title: "A clear end",
        body: "Testing of services, a snag list with dates, drawings of what was built and care instructions for whoever looks after the space.",
      },
    ],
    faqs: [
      {
        question: "Do you design restaurants and hotels?",
        answer:
          "Hospitality is a planned capability rather than a current service. Write to us if you have a project in mind and we will tell you where we stand.",
      },
      {
        question: "Can you price from drawings we already have?",
        answer:
          "Often, yes. Share them with your enquiry and mention who prepared them, so we can agree how to work together.",
      },
    ],
    seoTitle: "Commercial design and build",
    seoDescription:
      "Design-and-build for studios, clinics, showrooms and professional offices in Delhi NCR and Jaipur, with approvals planned early.",
  },
];

type Line = { line: ImgKey; image: ImgKey };
export type ConceptDetail = {
  template: "residential" | "villa" | "apartment" | "workplace" | "commercial" | "bespoke";
  propertyType: string;
  designStyle: string;
  concept: string;
  scope: string[];
  challenges: { challenge: string; solution: string }[];
  board: { name: string; use: string; image: ImgKey }[];
  drawing?: Line;
};
export const CONCEPT_DETAILS: Record<string, ConceptDetail> = {
  "travertine-house": {
    template: "villa",
    propertyType: "Villa",
    designStyle: "Courtyard living",
    concept:
      "One long roof holds the house together. Beneath it, living spaces open to water on one side and a planted wall on the other, so every main room has two sources of light.",
    scope: ["Interior concept", "Courtyard and water", "Lighting mood", "Material palette"],
    challenges: [
      {
        challenge: "How does a glazed living room stay usable in a Rajasthan summer?",
        solution:
          "The roof runs well past the glass, and timber screens take the low western sun. The pool sits on the windward side to cool the evening air.",
      },
      {
        challenge: "How do you give a low house presence after dark?",
        solution:
          "Light washes the stone from below and spills from the ceiling edge. No fitting is visible from the garden.",
      },
    ],
    board: [
      { name: "Travertine", use: "Garden walls and bathroom", image: "travertine" },
      { name: "Carved jaali", use: "Courtyard screen", image: "jaali" },
      { name: "Smoked oak", use: "Joinery", image: "wood" },
    ],
    drawing: { line: "lineHeroVilla", image: "heroVilla" },
  },
  "linen-residence": {
    template: "apartment",
    propertyType: "Apartment",
    designStyle: "Warm minimal",
    concept:
      "A tall room is kept quiet so the sunlight can do the decorating. Storage disappears into walnut walls on either side of a plain plaster chimney.",
    scope: ["Living room", "Bedroom", "Kitchen", "Dressing room"],
    challenges: [
      {
        challenge: "How do you furnish a double-height room without it feeling like a lobby?",
        solution:
          "One continuous curved sofa sits low and close to the fire, and a paper-thin light sculpture brings the ceiling down to meet it.",
      },
      {
        challenge: "Where does everything go?",
        solution: "Full-height panels hide storage; only one niche is left open.",
      },
    ],
    board: [
      { name: "Linen", use: "Full-height sheers", image: "linen" },
      { name: "Walnut", use: "Wall panelling", image: "walnut" },
      { name: "Bouclé", use: "Sofa and armchair", image: "boucle" },
    ],
    drawing: { line: "lineLiving", image: "living" },
  },
  "meridian-workplace": {
    template: "workplace",
    propertyType: "Office",
    designStyle: "Warm minimal",
    concept:
      "A single slatted ceiling runs from the lift lobby to the far window. Under it, the floor shifts from soft seating to shared tables to enclosed rooms.",
    scope: ["Open work floor", "Boardroom", "Arrival", "Acoustic ceiling"],
    challenges: [
      {
        challenge: "Can an open floor be quiet?",
        solution:
          "The slats carry absorbent backing, and the noisiest settings sit furthest from the desks.",
      },
      {
        challenge: "Who gets the view?",
        solution: "Everyone. Lounge seating lines the glass, and enclosed rooms move to the core.",
      },
    ],
    board: [
      { name: "Oak slats", use: "Ceiling", image: "walnut" },
      { name: "Grey stone", use: "Reception and boardroom", image: "slate" },
      { name: "Sandstone", use: "Facade fins", image: "limestone" },
    ],
    drawing: { line: "lineWorkplace", image: "workplace" },
  },
  "hall-of-light": {
    template: "commercial",
    propertyType: "Hotel and restaurant",
    designStyle: "Rich and intimate",
    concept:
      "Guests move from a tall, dim hall into smaller pools of light. The columns are heavy; everything you touch is soft.",
    scope: ["Lobby", "Restaurant", "Decorative lighting"],
    challenges: [
      {
        challenge: "How does a grand room feel personal?",
        solution:
          "Seating is grouped in fours and lit from table height, so each cluster reads as its own room.",
      },
    ],
    board: [
      { name: "Alabaster", use: "Pendant lights", image: "alabaster" },
      { name: "Leather", use: "Banquettes", image: "leather" },
      { name: "Walnut", use: "Panelling and tables", image: "wood" },
    ],
  },
  "onyx-atelier": {
    template: "bespoke",
    propertyType: "Villa",
    designStyle: "Earthen",
    concept:
      "Each room is seen first through an arch, framed like a picture. The onyx wall closes the longest of those views.",
    scope: ["Dining room", "Custom furniture", "Stone selection", "Dressing room"],
    challenges: [
      {
        challenge: "How do you use a dramatic stone without tiring of it?",
        solution:
          "It appears once, at the end of a view, and everything around it is plain clay plaster.",
      },
    ],
    board: [
      { name: "Saddle leather", use: "Lounge chair", image: "leather" },
      { name: "Marble", use: "Table tops", image: "marble" },
      { name: "Alabaster", use: "Dining pendant", image: "alabaster" },
    ],
  },
  "stone-kitchen": {
    template: "bespoke",
    propertyType: "Kitchen",
    designStyle: "Dark and tailored",
    concept:
      "A kitchen that looks like a block of stone with a room built around it. Appliances, handles and sockets are kept out of sight.",
    scope: ["Island", "Tall storage", "Splashback shelf", "Lighting"],
    challenges: [
      {
        challenge: "How do you make stone look solid when it is made of slabs?",
        solution:
          "Mitred edges and veins that carry over the corner, with joints placed where the eye doesn't rest.",
      },
      {
        challenge: "Won't a dark kitchen feel heavy?",
        solution: "Low sun and a lit shelf give the back wall depth, and the floor stays pale.",
      },
    ],
    board: [
      { name: "Grey quartzite", use: "Island and splashback", image: "slate" },
      { name: "Smoked oak", use: "Tall units", image: "wood" },
      { name: "Marble", use: "Baking counter", image: "marble" },
    ],
    drawing: { line: "lineKitchen", image: "kitchen" },
  },
};
