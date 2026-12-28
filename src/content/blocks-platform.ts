/** Content blocks for enquiry tools, studio pages, settings and legal pages (merged into BLOCKS). */
import type { BlockSpec, FieldSpec } from "./fields";
import { hero, seo, titleBody } from "./fields-shared";

const legal = (key: string, label: string, description: string): BlockSpec => ({
  key,
  label,
  group: "Pages",
  description,
  fields: [
    ...seo,
    {
      type: "boolean",
      key: "approved",
      label: "Approved for publication",
      help: "Turn on once counsel has approved the text. Until then the page carries a draft notice and is hidden from search engines.",
    },
    { type: "text", key: "body", label: "Body (Markdown)", multiline: true, max: 40000 },
  ],
});

const boardFields: FieldSpec[] = [
  { type: "text", key: "slug", label: "Short id (used in shared links)", max: 40 },
  { type: "text", key: "title", label: "Title" },
  { type: "text", key: "room", label: "Room" },
  { type: "text", key: "style", label: "Style" },
  { type: "text", key: "body", label: "Text", multiline: true },
  { type: "image", key: "image", label: "Main image" },
  { type: "image", key: "detail1", label: "Material image 1" },
  { type: "image", key: "detail2", label: "Material image 2" },
  { type: "list", key: "palette", label: "Palette (hex colours, one per line)", max: 6 },
  { type: "list", key: "materials", label: "Materials", max: 8 },
  { type: "list", key: "furniture", label: "Furniture ideas", max: 8 },
];

export const PLATFORM_BLOCKS = {
  "site.leads": {
    spec: {
      key: "site.leads",
      label: "Lead handling",
      group: "Site",
      description: "Response target, assignment and the acknowledgement email. Not shown publicly.",
      fields: [
        {
          type: "number",
          key: "responseHours",
          label: "Respond within (hours)",
          min: 1,
          max: 240,
          help: "Leads with no contact after this are shown as late.",
        },
        {
          type: "boolean",
          key: "autoAssign",
          label: "Assign new leads automatically",
          help: "Gives each new lead to the active Sales Executive with the fewest open leads.",
        },
        {
          type: "list",
          key: "servedCities",
          label: "Cities served",
          help: "Used by the qualification score only.",
        },
        { type: "text", key: "ackSubject", label: "Acknowledgement: subject" },
        { type: "text", key: "ackHeading", label: "Acknowledgement: heading" },
        { type: "text", key: "ackBody", label: "Acknowledgement: text", multiline: true },
      ],
    },
    defaults: {
      // The lead-qualification SOP asks for a first response within one hour.
      responseHours: 1,
      autoAssign: false,
      servedCities: ["Delhi", "Gurugram", "Gurgaon", "Noida", "Ghaziabad", "Faridabad", "Jaipur"],
      ackSubject: "We have your enquiry",
      ackHeading: "Thank you for writing to us.",
      ackBody:
        "Your enquiry has reached the VYORA team. Someone will read it and reply to arrange a first conversation.\n\nIf anything changes in the meantime, mention the reference below and we will add it to your notes.",
    },
  },
  "site.brief": {
    spec: {
      key: "site.brief",
      label: "Design brief & consultation options",
      group: "Site",
      description: "Choices offered in the design brief, estimator and consultation forms.",
      fields: [
        {
          type: "items",
          key: "styles",
          label: "Styles",
          max: 9,
          fields: [
            { type: "text", key: "title", label: "Name", max: 80 },
            { type: "text", key: "body", label: "Description" },
            { type: "image", key: "image", label: "Image" },
          ],
        },
        { type: "list", key: "scopes", label: "Scope of work" },
        { type: "list", key: "rooms", label: "Room counts" },
        { type: "list", key: "priorities", label: "Priorities" },
        { type: "list", key: "timeWindows", label: "Consultation times of day" },
        { type: "list", key: "partnerTypes", label: "Partner types" },
      ],
    },
    defaults: {
      styles: [
        {
          title: "Warm minimal",
          body: "Pale plaster, soft forms, very few objects.",
          image: "living",
        },
        {
          title: "Earthen",
          body: "Arches, clay tones and hand-finished walls.",
          image: "atelier",
        },
        {
          title: "Dark and tailored",
          body: "Smoked timber, stone and precise lines.",
          image: "kitchen",
        },
        {
          title: "Quiet natural",
          body: "Linen, oak and daylight through sheers.",
          image: "bedroom",
        },
        {
          title: "Courtyard living",
          body: "Planting, screens and shade drawn indoors.",
          image: "courtyard",
        },
        {
          title: "Rich and intimate",
          body: "Leather, walnut and low pools of light.",
          image: "restaurant",
        },
      ],
      scopes: [
        "Full design and build",
        "Design only",
        "Kitchen",
        "Bedrooms and wardrobes",
        "Bathrooms",
        "Living and dining",
        "Lighting",
        "Furniture",
        "Office fit-out",
      ],
      rooms: [
        "A single room",
        "2 – 3 rooms",
        "4 – 6 rooms",
        "7 or more rooms",
        "Open office floor",
      ],
      priorities: [
        "Storage",
        "Natural light",
        "Entertaining",
        "Working from home",
        "Children",
        "Older family members",
        "Easy upkeep",
        "Acoustics",
        "Staying within budget",
        "A fixed move-in date",
      ],
      timeWindows: ["Morning (10 am – 1 pm)", "Afternoon (1 – 4 pm)", "Evening (4 – 7 pm)"],
      partnerTypes: [
        "Architect",
        "Builder or contractor",
        "Property developer",
        "Material or furniture supplier",
        "Craftsperson or workshop",
        "Other",
      ],
    },
  },
  "site.estimator": {
    spec: {
      key: "site.estimator",
      label: "Budget estimator rates",
      group: "Site",
      description:
        "The estimator only shows a figure when a rate below matches the visitor's choices. With no rates it collects the details and the team replies. Enter approved rates only.",
      fields: [
        { type: "list", key: "finishes", label: "Finish levels", max: 6 },
        {
          type: "items",
          key: "rates",
          label: "Approved rates",
          max: 60,
          fields: [
            { type: "text", key: "propertyType", label: "Property type (as in the enquiry form)" },
            { type: "text", key: "finish", label: "Finish level (as above)" },
            { type: "number", key: "low", label: "Low, ₹ per sq ft", min: 0, max: 1000000 },
            { type: "number", key: "high", label: "High, ₹ per sq ft", min: 0, max: 1000000 },
          ],
        },
        { type: "text", key: "basis", label: "What the range includes", multiline: true },
        { type: "text", key: "disclaimer", label: "Disclaimer", multiline: true },
      ],
    },
    defaults: {
      finishes: ["Essential", "Premium", "Bespoke"],
      rates: [] as { propertyType: string; finish: string; low: number; high: number }[],
      basis: "",
      disclaimer:
        "This is an early indication, not a quotation. The cost of a project depends on the site, the drawings and the materials chosen, and is confirmed only in a written proposal.",
    },
  },
  "section.testimonials": {
    spec: {
      key: "section.testimonials",
      label: "Testimonials",
      group: "Shared sections",
      description:
        "Hidden while empty. Add only genuine words from real clients who agreed in writing to be quoted.",
      fields: [
        {
          type: "items",
          key: "items",
          label: "Testimonials",
          max: 12,
          fields: [
            { type: "text", key: "quote", label: "Quote", multiline: true, max: 600 },
            { type: "text", key: "name", label: "Name as the client agreed" },
            { type: "text", key: "context", label: "Project or role" },
            { type: "boolean", key: "consent", label: "Written consent is on file" },
          ],
        },
      ],
    },
    defaults: {
      items: [] as { quote: string; name: string; context: string; consent: boolean }[],
    },
  },
  "page.philosophy": {
    spec: {
      key: "page.philosophy",
      label: "Design philosophy",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("bathroom"),
        { type: "text", key: "statement", label: "Statement", multiline: true },
        {
          type: "items",
          key: "ideas",
          label: "Ideas",
          max: 6,
          fields: [...titleBody, { type: "image", key: "image", label: "Image" }],
        },
      ],
    },
    defaults: {
      seoTitle: "Design philosophy",
      seoDescription:
        "How VYORA thinks about light, proportion, material and the way a room is used before anything is drawn.",
      heroEyebrow: "Design philosophy",
      heroTitle1: "The room before",
      heroTitle2: "the furniture.",
      heroIntro:
        "Light, proportion and material do most of the work in a good interior. We settle those first.",
      heroImage: "bathroom",
      heroAlt: "Concept bathroom in book-matched stone under a skylight",
      statement:
        "We start with how a space is lived in and what the daylight does through the year. Decoration comes last, and there is usually less of it than people expect.",
      ideas: [
        {
          title: "Light has a direction",
          body: "North Indian sun is strong and low in winter, harsh and high in summer. Screens, deep reveals and sheers decide whether a room is usable at three in the afternoon.",
          image: "bedroom",
        },
        {
          title: "Proportion is free",
          body: "Moving a door or aligning a ceiling line costs little on a drawing and changes the whole room. It is the cheapest luxury there is.",
          image: "living",
        },
        {
          title: "Three materials, properly joined",
          body: "Most of our studies use a stone, a timber and a metal. The character comes from how they meet at an edge, a corner and the floor.",
          image: "wood",
        },
        {
          title: "Let things age",
          body: "Limewash, oiled timber and bronze get better with handling. We say clearly what will mark, what will fade and what needs care.",
          image: "leather",
        },
      ],
    },
  },
  "page.process": {
    spec: {
      key: "page.process",
      label: "Process",
      group: "Pages",
      description: "Page framing. The stages come from Shared sections → Delivery process.",
      fields: [
        ...seo,
        ...hero("materials"),
        {
          type: "items",
          key: "clientSide",
          label: "What we need from you",
          fields: titleBody,
          max: 8,
        },
        { type: "items", key: "promises", label: "What you receive", fields: titleBody, max: 8 },
      ],
    },
    defaults: {
      seoTitle: "Process",
      seoDescription:
        "From first conversation to handover: the seven stages of a VYORA project, what you decide and what you receive.",
      heroEyebrow: "Process",
      heroTitle1: "Seven stages,",
      heroTitle2: "one team.",
      heroIntro:
        "You deal with the same people from the first conversation to the day the keys come back to you.",
      heroImage: "materials",
      heroAlt: "Stone, timber, brass, linen and glass samples arranged for a specification",
      clientSide: [
        {
          title: "How you live or work",
          body: "Who uses the space, at what hours, and what annoys you about it today.",
        },
        {
          title: "A budget range",
          body: "Even a rough one. It lets us design something that can be built, not something to cut back later.",
        },
        {
          title: "Decisions on time",
          body: "Each stage ends with a short list of decisions. Site work starts once they are made.",
        },
      ],
      promises: [
        {
          title: "Drawings you can check",
          body: "Plans, elevations and visualisations at each design stage, with revisions agreed before moving on.",
        },
        {
          title: "A costed scope",
          body: "A bill of quantities that says what is included, what is not, and who supplies it.",
        },
        {
          title: "Progress you can see",
          body: "Site updates against the programme, and a snag list you sign off at the end.",
        },
      ],
    },
  },
  "page.faqs": {
    spec: {
      key: "page.faqs",
      label: "FAQs",
      group: "Pages",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
        {
          type: "items",
          key: "items",
          label: "Questions",
          max: 40,
          fields: [
            { type: "text", key: "topic", label: "Topic" },
            { type: "text", key: "question", label: "Question" },
            { type: "text", key: "answer", label: "Answer", multiline: true },
          ],
        },
      ],
    },
    defaults: {
      seoTitle: "Questions",
      seoDescription:
        "Answers about working with VYORA: scope, budgets, timelines, materials and the work shown on this website.",
      title: "Before you write to us.",
      intro: "The questions people ask first. If yours isn't here, ask it in the enquiry form.",
      items: [
        {
          topic: "Working with us",
          question: "What does design-and-build mean here?",
          answer:
            "One team designs the space, prepares the drawings, buys the materials and runs the site. You have one agreement and one point of contact instead of separate designers, contractors and vendors.",
        },
        {
          topic: "Working with us",
          question: "Can I hire VYORA for design only?",
          answer:
            "Tell us in your enquiry. We are set up to design and deliver together, so we will say plainly whether design alone is a sensible fit for your project.",
        },
        {
          topic: "Working with us",
          question: "Which cities do you work in?",
          answer:
            "We are starting in Delhi NCR and Jaipur. If your project is elsewhere, write anyway and we will tell you if we can help.",
        },
        {
          topic: "Working with us",
          question: "Is VYORA a firm of architects?",
          answer:
            "No. VYORA is an interior design-and-build company. Where a project needs architectural design, it is undertaken with independent registered architects.",
        },
        {
          topic: "Budget and time",
          question: "How much will my project cost?",
          answer:
            "It depends on area, condition of the site, scope and finish. We give a written, itemised cost after the design is resolved. Before that, any figure is only an indication.",
        },
        {
          topic: "Budget and time",
          question: "How long does it take?",
          answer:
            "It depends on scope, approvals from your building or society, and material lead times. You receive a programme with dates before site work begins.",
        },
        {
          topic: "Budget and time",
          question: "Why do you ask for a budget range?",
          answer:
            "So the first design is one you could actually build. You can choose “Prefer to discuss” if you would rather talk first.",
        },
        {
          topic: "This website",
          question: "Are the projects shown here completed?",
          answer:
            "Not at present. They are concept visualisations made to show our design language, and each one is labelled. When completed projects are published they will be labelled as completed.",
        },
        {
          topic: "This website",
          question: "What happens to the details I send?",
          answer:
            "They go to the VYORA team so we can reply. The Privacy Policy explains what is stored and how to ask for it to be corrected or removed.",
        },
      ],
    },
  },
  "page.consultation": {
    spec: {
      key: "page.consultation",
      label: "Consultation",
      group: "Pages",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
        { type: "image", key: "image", label: "Image" },
        { type: "text", key: "imageAlt", label: "Image alt text" },
        { type: "items", key: "expect", label: "What to expect", fields: titleBody, max: 5 },
        { type: "text", key: "successText", label: "Success message", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "Request a consultation",
      seoDescription:
        "Choose how you would like to meet VYORA and up to three dates. We confirm the time with you directly.",
      title: "Let's sit down with it.",
      intro: "Pick how you'd like to meet and up to three dates that suit you.",
      image: "atelier",
      imageAlt: "Concept dining room seen through a plaster arch",
      expect: [
        { title: "Bring what you have", body: "A floor plan, phone photographs or a saved board." },
        {
          title: "Talk about use",
          body: "We ask how the space works today and what has to change.",
        },
        { title: "Leave with a next step", body: "We tell you what we would do first, and why." },
      ],
      successText:
        "This is a request, not a confirmed appointment. We will contact you to agree the time.",
    },
  },
  "page.brief": {
    spec: {
      key: "page.brief",
      label: "Design brief",
      group: "Pages",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "Write your design brief",
      seoDescription:
        "Answer a few questions about your home or workplace and get a structured brief you can keep or send to VYORA.",
      title: "Your brief, in ten questions.",
      intro:
        "Your answers become a one-page brief. Keep it, print it, or send it to us. Nothing leaves your browser until you choose to send it.",
    },
  },
  "page.estimate": {
    spec: {
      key: "page.estimate",
      label: "Budget estimator",
      group: "Pages",
      description: "Page framing. Rates are under Site → Budget estimator rates.",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
        { type: "text", key: "noRates", label: "Text when no rate applies", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "Project budget",
      seoDescription:
        "Set out the area, scope and finish of your project and get a preliminary view of the budget from VYORA.",
      title: "Start with the size of it.",
      intro: "Tell us the area, scope and finish. It takes about a minute.",
      noRates:
        "We don't publish an automatic figure for this kind of project. Send us these details and a person will reply with a considered range.",
    },
  },
  "page.partners": {
    spec: {
      key: "page.partners",
      label: "Partners",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("facade"),
        { type: "items", key: "types", label: "Who we work with", fields: titleBody, max: 6 },
        { type: "text", key: "formTitle", label: "Form title" },
      ],
    },
    defaults: {
      seoTitle: "Work with VYORA",
      seoDescription:
        "For registered architects, builders, developers, suppliers and workshops who would like to work with VYORA.",
      heroEyebrow: "Partners",
      heroTitle1: "Good work is",
      heroTitle2: "rarely done alone.",
      heroIntro: "For architects, builders, developers, suppliers and workshops.",
      heroImage: "facade",
      heroAlt: "Fluted sandstone fins on a facade concept",
      types: [
        {
          title: "Architects",
          body: "Independent registered architects who want an interiors and fit-out team that respects the drawings.",
        },
        {
          title: "Builders and developers",
          body: "Show homes, lobbies, amenity floors or fit-out for buyers. Tell us the location, unit count and stage.",
        },
        {
          title: "Suppliers and workshops",
          body: "Stone yards, joiners, metalworkers, weavers and lighting makers. Send samples of work you are proud of.",
        },
      ],
      formTitle: "Tell us what you do.",
    },
  },
  "page.inspiration": {
    spec: {
      key: "page.inspiration",
      label: "Inspiration studio",
      group: "Pages",
      description: "Boards visitors can filter, save and share.",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
        { type: "items", key: "boards", label: "Boards", max: 24, fields: boardFields },
      ],
    },
    defaults: {
      seoTitle: "Inspiration studio",
      seoDescription:
        "Room studies with their palettes, materials and furniture. Save the ones you like and share them as a board.",
      title: "Collect a feeling.",
      intro:
        "Each study comes with its colours, materials and furniture. Save what you like and send us the board.",
      boards: [
        {
          slug: "pale-living",
          title: "Afternoon in plaster",
          room: "Living",
          style: "Warm minimal",
          body: "A double-height room kept to plaster, walnut and one large curve of seating.",
          image: "living",
          detail1: "boucle",
          detail2: "walnut",
          palette: ["#E6DDCB", "#C9B79C", "#8A6A4A", "#4B3A2B", "#6F7A5C"],
          materials: ["Lime plaster", "Walnut", "Travertine", "Bouclé"],
          furniture: [
            "Curved modular sofa",
            "Solid stone coffee table",
            "Turned timber side table",
          ],
        },
        {
          slug: "smoked-kitchen",
          title: "One block of stone",
          room: "Kitchen",
          style: "Dark and tailored",
          body: "Smoked timber fronts without handles, and an island cut to read as a single piece.",
          image: "kitchen",
          detail1: "slate",
          detail2: "wood",
          palette: ["#2A2724", "#5C5A57", "#8F8C86", "#4A3527", "#B79A6C"],
          materials: ["Leathered grey stone", "Smoked oak", "Blackened steel", "Brass"],
          furniture: ["Backless timber stools", "Integrated appliances", "Stone splashback shelf"],
        },
        {
          slug: "linen-bedroom",
          title: "Morning, sheers drawn",
          room: "Bedroom",
          style: "Quiet natural",
          body: "Low bed, tall curtains, and nothing on the walls to compete with the daylight.",
          image: "bedroom",
          detail1: "linen",
          detail2: "travertine",
          palette: ["#EDE8DE", "#CFC6B6", "#A89C88", "#7C7263"],
          materials: ["Linen", "Limewash", "Pale oak", "Honed stone"],
          furniture: [
            "Low upholstered bed",
            "Floating ledge as bedside",
            "Floor-to-ceiling sheers",
          ],
        },
        {
          slug: "stone-bath",
          title: "Under the skylight",
          room: "Bathroom",
          style: "Quiet natural",
          body: "Book-matched stone behind a freestanding bath, lit from directly above.",
          image: "bathroom",
          detail1: "travertine",
          detail2: "alabaster",
          palette: ["#D9CDBB", "#B3A48E", "#857662", "#A9814F"],
          materials: ["Book-matched stone", "Aged brass", "Teak"],
          furniture: ["Freestanding stone bath", "Teak stool", "Wall-mounted brass spout"],
        },
        {
          slug: "arched-dining",
          title: "Table for eight",
          room: "Dining",
          style: "Earthen",
          body: "A plaster arch frames a round table and a single slab of onyx.",
          image: "atelier",
          detail1: "alabaster",
          detail2: "limestone",
          palette: ["#DCC7A8", "#B88F62", "#7D5637", "#3B2A20"],
          materials: ["Clay plaster", "Onyx", "Oak", "Aged bronze"],
          furniture: ["Pedestal dining table", "Rush-seat chairs", "Bronze pendant"],
        },
        {
          slug: "dressing-room",
          title: "Glass, walnut, low light",
          room: "Wardrobe",
          style: "Rich and intimate",
          body: "Lit shelves behind smoked glass, with an island for folding and packing.",
          image: "wardrobe",
          detail1: "walnut",
          detail2: "leather",
          palette: ["#2B1C14", "#5E3B25", "#9A6B3F", "#D1A867"],
          materials: ["Walnut", "Smoked glass", "Leather", "Bronze"],
          furniture: [
            "Central island with drawers",
            "Leather-lined trays",
            "Integrated shelf lighting",
          ],
        },
        {
          slug: "shaded-court",
          title: "Water and shade",
          room: "Courtyard",
          style: "Courtyard living",
          body: "A narrow water channel, one olive tree and a carved screen for the evening sun.",
          image: "courtyard",
          detail1: "jaali",
          detail2: "limestone",
          palette: ["#E3B774", "#B9834A", "#6E7A48", "#4C3A2A"],
          materials: ["Carved stone jaali", "Sandstone", "Water", "Native planting"],
          furniture: ["Built-in stone bench", "Lanterns at floor level"],
        },
        {
          slug: "open-office",
          title: "A floor with places to stop",
          room: "Workplace",
          style: "Warm minimal",
          body: "Timber slats overhead, soft seating by the glass and long tables beyond.",
          image: "workplace",
          detail1: "slate",
          detail2: "boucle",
          palette: ["#D8D2C6", "#A98B66", "#4F4B47", "#2C2B2A"],
          materials: ["Oak slats", "Polished concrete", "Wool", "Blackened steel"],
          furniture: ["Modular lounge seating", "Shared oak table", "Swivel armchairs"],
        },
        {
          slug: "evening-booth",
          title: "The corner booth",
          room: "Dining",
          style: "Rich and intimate",
          body: "Channelled leather, a pool of light on each table and very little else.",
          image: "restaurant",
          detail1: "leather",
          detail2: "wood",
          palette: ["#1E120C", "#5A2E1A", "#9B5A2C", "#D9A35B"],
          materials: ["Channelled leather", "Dark walnut", "Brushed brass"],
          furniture: ["Curved banquette", "Round pedestal table", "Low brass pendant"],
        },
      ],
    },
  },
  "page.locations": {
    spec: {
      key: "page.locations",
      label: "Locations",
      group: "Pages",
      description: "Index of city pages. The pages themselves are under Landing pages.",
      fields: [
        ...seo,
        { type: "text", key: "title", label: "Headline" },
        { type: "text", key: "intro", label: "Introduction", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "Where we work",
      seoDescription:
        "VYORA is beginning in Delhi NCR and Jaipur, for homes, villas and workplaces.",
      title: "Two places to begin.",
      intro:
        "Delhi NCR and Jaipur have different light, stone, dust and building habits. Each page sets out what changes when you design there.",
    },
  },
  "page.service-scope": {
    spec: legal(
      "page.service-scope",
      "Service scope",
      "What a VYORA engagement includes and excludes. Needs founder and legal approval.",
    ),
    defaults: {
      seoTitle: "Service scope",
      seoDescription: "What a VYORA engagement covers, what it does not, and who is responsible.",
      approved: false,
      body: "## What we do\n\nInterior design and execution for homes and workplaces: space planning, interior design, working drawings, procurement, site execution and handover.\n\n## What we do not do\n\nVYORA does not practise architecture. Where architectural design is required, it is undertaken in collaboration with independent registered architects.\n\n[To be confirmed: structural engineering, statutory approvals, society permissions]\n\n## What defines your scope\n\nYour signed proposal and bill of quantities define the work, not this page.\n\n## Changes\n\n[To be confirmed: how changes are requested, priced and approved]\n\n## Warranty and defects\n\n[To be confirmed by the business and legal advisers]",
    },
  },
  "page.cancellation": {
    spec: legal(
      "page.cancellation",
      "Cancellation & refunds",
      "Applies only if fees are taken. Terms must come from the business and be approved by counsel.",
    ),
    defaults: {
      seoTitle: "Cancellation and refunds",
      seoDescription: "How cancellations and refunds are handled by VYORA.",
      approved: false,
      body: "This website does not take payments. Any fees, and the terms for cancelling or refunding them, are set out in the agreement you sign with VYORA.\n\n## Consultations\n\nYou can cancel or move a consultation by replying to the message that confirmed it.\n\n## Design fees\n\n[To be confirmed: whether a design fee applies and when it is refundable]\n\n## Materials and site work\n\n[To be confirmed: treatment of orders already placed and work already done]",
    },
  },
  "page.disclosures": {
    spec: legal(
      "page.disclosures",
      "Business disclosures",
      "Company identity as required on Indian business websites. Enter verified details only.",
    ),
    defaults: {
      seoTitle: "Business disclosures",
      seoDescription: "Company details and statements about the content of this website.",
      approved: false,
      body: "## Company\n\n- Legal name: [to be confirmed]\n- Corporate identification number (CIN): [to be confirmed]\n- Registered office: [to be confirmed]\n- GSTIN: [to be confirmed]\n- Contact for complaints: [to be confirmed]\n\n## Images on this website\n\nThe projects and interiors shown are concept visualisations. They do not show completed work for clients unless a project is marked as completed.\n\n## Architecture\n\nVYORA is not a firm of architects. Architectural design, where required, is undertaken with independent registered architects.\n\n## Brand name\n\n[To be confirmed: trademark status of the VYORA name]",
    },
  },
} satisfies Record<string, { spec: BlockSpec; defaults: Record<string, unknown> }>;
