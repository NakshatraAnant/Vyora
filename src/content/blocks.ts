/**
 * Registry of editable content blocks (site settings and page copy).
 * Defaults reproduce the original hand-written frontend copy exactly, so the
 * public site renders identically before anything is edited in the admin.
 */
import { PLATFORM_BLOCKS } from "./blocks-platform";
import type { BlockSpec } from "./fields";
import { hero, seo, titleBody } from "./fields-shared";

export const BLOCKS = {
  ...PLATFORM_BLOCKS,
  "site.general": {
    spec: {
      key: "site.general",
      label: "General",
      group: "Site",
      description: "Brand lines used in the footer and across the site.",
      fields: [
        { type: "text", key: "descriptor", label: "Brand descriptor" },
        { type: "text", key: "tagline", label: "Positioning line" },
        { type: "text", key: "copyrightNote", label: "Footer note", multiline: true },
      ],
    },
    defaults: {
      descriptor: "Integrated Design & Build Enterprise",
      tagline: "Authored Design. Delivered with Engineering Discipline.",
      copyrightNote: "Imagery shown is concept visualisation.",
    },
  },
  "site.navigation": {
    spec: {
      key: "site.navigation",
      label: "Navigation",
      group: "Site",
      description: "Primary navigation (header, mobile menu and footer).",
      fields: [
        {
          type: "items",
          key: "items",
          label: "Menu items",
          max: 12,
          fields: [
            { type: "text", key: "label", label: "Label" },
            { type: "text", key: "to", label: "Path", path: true },
          ],
        },
      ],
    },
    defaults: {
      items: [
        { to: "/homes", label: "Homes" },
        { to: "/atelier", label: "Atelier" },
        { to: "/workplace", label: "Workplace" },
        { to: "/projects", label: "Projects" },
        { to: "/materials", label: "Materials" },
        { to: "/inspiration", label: "Inspiration" },
        { to: "/about", label: "About" },
      ],
    },
  },
  "site.contact": {
    spec: {
      key: "site.contact",
      label: "Contact & locations",
      group: "Site",
      description:
        "Shown on the contact page and footer. Leave placeholders until real details are confirmed. Social links without a URL are hidden.",
      fields: [
        { type: "text", key: "email", label: "Email" },
        { type: "text", key: "phone", label: "Phone" },
        {
          type: "text",
          key: "whatsapp",
          label: "WhatsApp number",
          max: 20,
          help: "With country code, e.g. +91… Leave empty to hide the WhatsApp links.",
        },
        { type: "list", key: "studios", label: "Studios / locations" },
        { type: "text", key: "citiesLine", label: "Cities line (footer)" },
        {
          type: "items",
          key: "social",
          label: "Social links",
          max: 8,
          fields: [
            { type: "text", key: "label", label: "Network" },
            { type: "text", key: "url", label: "URL (https://…)" },
          ],
        },
      ],
    },
    defaults: {
      email: "[hello@your-domain.com]",
      phone: "[+91 00000 00000]",
      whatsapp: "",
      studios: ["Delhi NCR — address to be confirmed", "Jaipur — address to be confirmed"],
      citiesLine: "Delhi NCR · Jaipur",
      social: [
        { label: "Instagram", url: "" },
        { label: "LinkedIn", url: "" },
        { label: "Pinterest", url: "" },
      ],
    },
  },
  "site.seo": {
    spec: {
      key: "site.seo",
      label: "SEO defaults",
      group: "Site",
      fields: [
        { type: "text", key: "defaultTitle", label: "Default title" },
        { type: "text", key: "defaultDescription", label: "Default description", multiline: true },
        { type: "image", key: "shareImage", label: "Default social share image" },
      ],
    },
    defaults: {
      defaultTitle: "VYORA — Integrated Design & Build Enterprise",
      defaultDescription:
        "VYORA is a design-led integrated design-and-build enterprise for premium residences, workplaces and hospitality.",
      shareImage: "heroVilla",
    },
  },
  "site.enquiry": {
    spec: {
      key: "site.enquiry",
      label: "Enquiry form options",
      group: "Site",
      description:
        "Choices offered on the Start a Project form. The server only accepts these values.",
      fields: [
        { type: "list", key: "projectTypes", label: "Project types" },
        { type: "list", key: "propertyTypes", label: "Property types" },
        { type: "list", key: "budgets", label: "Budget ranges" },
        { type: "list", key: "timelines", label: "Timelines" },
      ],
    },
    defaults: {
      projectTypes: [
        "Residential",
        "Luxury Residence",
        "Workplace",
        "Hospitality",
        "Renovation",
        "Other",
      ],
      propertyTypes: [
        "Apartment",
        "Penthouse",
        "Villa",
        "Independent house",
        "Office",
        "Hotel / Restaurant",
        "Other",
      ],
      budgets: [
        "Under ₹50 lakh",
        "₹50 lakh – ₹1 crore",
        "₹1 – 3 crore",
        "₹3 crore +",
        "Prefer to discuss",
      ],
      timelines: ["Within 3 months", "3 – 6 months", "6 – 12 months", "Exploring options"],
    },
  },
  "section.cta": {
    spec: {
      key: "section.cta",
      label: "Call-to-action band",
      group: "Shared sections",
      fields: [
        { type: "text", key: "title", label: "Title" },
        { type: "text", key: "text", label: "Text" },
        { type: "text", key: "cta", label: "Button label" },
      ],
    },
    defaults: {
      title: "Let's Create Something Exceptional.",
      text: "Every remarkable space begins with a conversation.",
      cta: "Start a Project",
    },
  },
  "section.philosophy": {
    spec: {
      key: "section.philosophy",
      label: "Philosophy",
      group: "Shared sections",
      description: "Used on the homepage and About page.",
      fields: [{ type: "items", key: "items", label: "Commitments", fields: titleBody }],
    },
    defaults: {
      items: [
        {
          title: "Design Excellence",
          body: "Every space begins with an authored idea, considered in proportion, light and use.",
        },
        {
          title: "Technical Discipline",
          body: "Drawings resolved before site. Decisions made once, executed precisely.",
        },
        {
          title: "Material Intelligence",
          body: "Materials chosen for how they age, perform and feel — not only how they photograph.",
        },
        {
          title: "Execution Quality",
          body: "Craft standards defined, inspected and upheld through every stage.",
        },
        {
          title: "Transparency",
          body: "Clear scope, clear costing and clear reporting from first meeting to handover.",
        },
        {
          title: "Long-term Performance",
          body: "Spaces designed to endure: durable detailing, serviceable systems, timeless language.",
        },
      ],
    },
  },
  "section.process": {
    spec: {
      key: "section.process",
      label: "Delivery process",
      group: "Shared sections",
      description: "The seven delivery stages (homepage timeline and About page).",
      fields: [
        {
          type: "items",
          key: "items",
          label: "Stages",
          max: 12,
          fields: [{ type: "text", key: "n", label: "Number" }, ...titleBody],
        },
      ],
    },
    defaults: {
      items: [
        {
          n: "01",
          title: "Discovery",
          body: "Listening first: site, brief, aspirations, budget and timeline are understood before a line is drawn.",
        },
        {
          n: "02",
          title: "Design Development",
          body: "Concepts evolve into spatial plans, material palettes and visualisations refined with the client.",
        },
        {
          n: "03",
          title: "Technical Planning",
          body: "Drawings, services coordination, specifications and costing are resolved in detail before site work.",
        },
        {
          n: "04",
          title: "Procurement",
          body: "Materials, furniture and fittings are sourced, sampled and scheduled through a single procurement desk.",
        },
        {
          n: "05",
          title: "Execution",
          body: "Site work is sequenced and supervised against programme, with transparent progress reporting.",
        },
        {
          n: "06",
          title: "Quality Assurance",
          body: "Stage-wise inspections and snag reviews against defined finish standards.",
        },
        {
          n: "07",
          title: "Handover",
          body: "A finished space, documentation and care guidance — handed over complete.",
        },
      ],
    },
  },
  "section.horizon": {
    spec: {
      key: "section.horizon",
      label: "On the horizon",
      group: "Shared sections",
      description:
        "Future capabilities. Keep wording clear that these are not yet operating divisions.",
      fields: [
        { type: "text", key: "note", label: "Note", multiline: true },
        { type: "list", key: "items", label: "Capabilities" },
      ],
    },
    defaults: {
      note: "Capabilities in development as VYORA grows. Not yet offered as standalone divisions.",
      items: [
        "Hospitality",
        "Materials & Supply",
        "Furniture & Products",
        "Project Management",
        "Maintenance & Care",
      ],
    },
  },
  "page.home": {
    spec: {
      key: "page.home",
      label: "Homepage",
      group: "Pages",
      fields: [
        ...seo,
        { type: "text", key: "heroLine1", label: "Hero headline — line 1" },
        { type: "text", key: "heroLine2", label: "Hero headline — line 2 (italic)" },
        { type: "text", key: "heroIntro", label: "Hero introduction", multiline: true },
        { type: "image", key: "heroImage", label: "Hero image" },
        { type: "text", key: "heroAlt", label: "Hero image alt text" },
        { type: "text", key: "introTitle1", label: "Introduction title — line 1" },
        { type: "text", key: "introTitle2", label: "Introduction title — line 2 (italic)" },
        { type: "list", key: "introParagraphs", label: "Introduction paragraphs" },
        { type: "text", key: "verticalsTitle", label: "Verticals title" },
        { type: "text", key: "workTitle", label: "Selected work title" },
        { type: "text", key: "workIntro", label: "Selected work introduction", multiline: true },
        { type: "text", key: "processTitle", label: "Process title" },
        { type: "text", key: "processIntro", label: "Process introduction", multiline: true },
        { type: "text", key: "materialsTitle", label: "Materials title" },
        { type: "text", key: "insightsTitle", label: "Insights title" },
      ],
    },
    defaults: {
      seoTitle: "VYORA — Spaces That Inspire. Precision That Endures.",
      seoDescription:
        "An integrated design-and-build enterprise shaping exceptional residential, workplace and hospitality environments in Delhi NCR and Jaipur.",
      heroLine1: "Spaces That Inspire.",
      heroLine2: "Precision That Endures.",
      heroIntro:
        "An integrated design-and-build enterprise shaping exceptional residential, workplace and hospitality environments.",
      heroImage: "heroVilla",
      heroAlt: "Concept visualisation of a contemporary travertine villa at dusk",
      introTitle1: "Beyond Design.",
      introTitle2: "Into Every Detail.",
      introParagraphs: [
        "VYORA connects what is usually fragmented. Design, engineering, execution, materials, procurement and craftsmanship sit within one integrated enterprise — with one point of accountability.",
        "The result is authored design that survives contact with site: resolved in detail, built with discipline and finished to a standard that endures.",
      ],
      verticalsTitle: "Three verticals. One standard.",
      workTitle: "Illustrative studies in space and material.",
      workIntro:
        "Concept visualisations exploring the VYORA design language across residential, workplace and hospitality.",
      processTitle: "One continuous line, from idea to handover.",
      processIntro:
        "Every stage is held within one enterprise — so nothing is lost between design intent and the finished space.",
      materialsTitle: "Chosen to be touched, lived with, and aged gracefully.",
      insightsTitle: "Notes on architecture, interiors and making.",
    },
  },
  "page.about": {
    spec: {
      key: "page.about",
      label: "About",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("courtyard"),
        { type: "text", key: "statement", label: "Introduction statement", multiline: true },
        { type: "text", key: "statementBody", label: "Introduction body", multiline: true },
        { type: "text", key: "vision", label: "Vision", multiline: true },
        { type: "text", key: "mission", label: "Mission", multiline: true },
        { type: "items", key: "principles", label: "Design principles", fields: titleBody },
        {
          type: "text",
          key: "modelIntro",
          label: "Integrated business model text",
          multiline: true,
          help: "Keep the statement that architectural design is undertaken with independent registered architects.",
        },
        { type: "list", key: "modelSteps", label: "Integrated business model steps" },
        { type: "list", key: "standards", label: "Quality & execution standards" },
        { type: "text", key: "longTermVision", label: "Long-term vision", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "About",
      seoDescription:
        "VYORA's vision, mission and philosophy: an integrated design-and-build enterprise for premium environments.",
      heroEyebrow: "About VYORA",
      heroTitle1: "An enterprise built",
      heroTitle2: "around the detail.",
      heroIntro:
        "VYORA is a design-led integrated design-and-build enterprise focused on premium residential environments, workplaces and hospitality.",
      heroImage: "courtyard",
      heroAlt: "Courtyard with stone jaali screen",
      statement:
        "We believe exceptional spaces come from holding design and delivery together — under one roof, with one standard and one line of accountability.",
      statementBody:
        "VYORA is beginning in Delhi NCR and Jaipur, with an intention to grow into other cities, such as Mumbai and Bengaluru, as the business is ready.",
      vision: "To set a new standard for how premium spaces are designed and delivered in India.",
      mission:
        "To author considered environments and deliver them with engineering discipline, transparency and lasting quality.",
      principles: [
        {
          title: "Proportion before decoration",
          body: "Good rooms begin with light, scale and flow. Ornament is earned, never applied.",
        },
        {
          title: "Few materials, well detailed",
          body: "A restrained palette, resolved at every junction, reads as calm and lasts.",
        },
        {
          title: "Design for use",
          body: "Spaces are composed around how people actually live and work in them.",
        },
        {
          title: "Resolve before site",
          body: "Decisions are made in drawings, not on scaffolding.",
        },
      ],
      modelIntro:
        "Where most projects pass between separate consultants and contractors, VYORA holds the whole sequence. Architectural design, where required, is undertaken in collaboration with independent registered architects.",
      modelSteps: ["Design", "Technical", "Procurement", "Execution"],
      standards: [
        "Defined finish standards agreed before execution",
        "Stage-wise quality inspections and snag reviews",
        "Single procurement and vendor accountability",
        "Transparent programme and cost reporting",
        "Documented handover with care guidance",
      ],
      longTermVision:
        "To grow into a respected national design-and-build enterprise — city by city, project by project, only as fast as quality allows.",
    },
  },
  "page.what-we-do": {
    spec: {
      key: "page.what-we-do",
      label: "What We Do",
      group: "Pages",
      description: "Page framing. Individual services are edited under Services.",
      fields: [
        ...seo,
        ...hero("kitchen"),
        { type: "text", key: "launchTitle", label: "Launch services title" },
        {
          type: "text",
          key: "futureIntro",
          label: "Future capabilities introduction",
          multiline: true,
        },
        { type: "text", key: "ctaTitle", label: "CTA title" },
        { type: "text", key: "ctaText", label: "CTA text" },
      ],
    },
    defaults: {
      seoTitle: "What We Do",
      seoDescription:
        "Residential, villa, interior, workplace and renovation design-and-build services, with future capabilities in development.",
      heroEyebrow: "What We Do",
      heroTitle1: "Integrated services,",
      heroTitle2: "one accountable team.",
      heroIntro:
        "From a single room to a complete residence or workplace, every VYORA service joins design and delivery.",
      heroImage: "kitchen",
      heroAlt: "Designer kitchen with marble island",
      launchTitle: "Available now in Delhi NCR & Jaipur.",
      futureIntro:
        "These capabilities are planned as VYORA grows. Some are currently delivered only as part of integrated projects; none are yet standalone divisions.",
      ctaTitle: "Discuss your project.",
      ctaText: "Tell us about your space, and we will suggest the right way to begin.",
    },
  },
  "page.homes": {
    spec: {
      key: "page.homes",
      label: "VYORA Homes",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("living"),
        { type: "text", key: "typesTitle", label: "Home types title" },
        { type: "items", key: "types", label: "Home types", fields: titleBody },
        {
          type: "items",
          key: "rooms",
          label: "Room gallery",
          max: 5,
          help: "The layout is designed for five rooms.",
          fields: [
            { type: "image", key: "image", label: "Image" },
            { type: "text", key: "title", label: "Room" },
            { type: "text", key: "body", label: "Caption" },
          ],
        },
        { type: "text", key: "storyTitle", label: "Project story title" },
        { type: "text", key: "storyBody", label: "Project story text", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "VYORA Homes",
      seoDescription:
        "Premium residential design and turnkey execution for apartments, penthouses, villas and family homes.",
      heroEyebrow: "VYORA Homes",
      heroTitle1: "Homes, authored",
      heroTitle2: "and delivered complete.",
      heroIntro:
        "Premium residential design and turnkey execution — one team from first sketch to the day you move in.",
      heroImage: "living",
      heroAlt: "Luxury living room concept",
      typesTitle: "Residences of quiet confidence.",
      types: [
        {
          title: "Premium Apartments",
          body: "Considered layouts and integrated joinery that make every square foot work.",
        },
        {
          title: "Luxury Residences",
          body: "Whole-home interiors with a single design narrative.",
        },
        {
          title: "Penthouse Interiors",
          body: "Skyline living with layered light and material richness.",
        },
        { title: "Villas", body: "Indoor–outdoor living around courtyards, terraces and gardens." },
      ],
      rooms: [
        {
          image: "living",
          title: "Living Spaces",
          body: "Generous, light-filled rooms for gathering.",
        },
        { image: "bedroom", title: "Bedrooms", body: "Quiet retreats in natural textures." },
        { image: "kitchen", title: "Kitchens", body: "Monolithic stone and precise joinery." },
        {
          image: "wardrobe",
          title: "Wardrobes",
          body: "Dressing rooms as considered as any living space.",
        },
        {
          image: "bathroom",
          title: "Bathrooms",
          body: "Stone, light and water composed for calm.",
        },
      ],
      storyTitle: "From a bare shell to a finished home.",
      storyBody:
        "A typical VYORA Homes journey begins with a site walk and a conversation about how you live. We develop a design narrative, resolve every drawing, procure materials through a single desk and execute on site against a clear programme — then hand over a home that is finished, documented and ready.",
    },
  },
  "page.atelier": {
    spec: {
      key: "page.atelier",
      label: "VYORA Atelier",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("atelier"),
        { type: "text", key: "quote", label: "Approach quote", multiline: true },
        {
          type: "items",
          key: "chapters",
          label: "Chapters",
          max: 8,
          fields: [
            { type: "text", key: "numeral", label: "Numeral" },
            { type: "text", key: "title", label: "Title" },
            { type: "text", key: "body", label: "Text", multiline: true },
            { type: "image", key: "image", label: "Image" },
          ],
        },
        { type: "text", key: "appointmentTitle", label: "Appointment title" },
        { type: "text", key: "appointmentBody", label: "Appointment text", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "VYORA Atelier",
      seoDescription:
        "A bespoke design experience for private villas and singular residences — rare materials, custom furniture and craftsmanship.",
      heroEyebrow: "VYORA Atelier",
      heroTitle1: "The art of the",
      heroTitle2: "singular home.",
      heroIntro: "A curated, by-appointment practice for bespoke residences and private villas.",
      heroImage: "atelier",
      heroAlt: "Bespoke villa interior with onyx wall",
      quote:
        "“Fewer projects. Deeper attention. Every surface considered, every object meant to be there.”",
      chapters: [
        {
          numeral: "I",
          title: "Bespoke Residences",
          body: "Each home begins without a template, shaped entirely around a single client's life and collection.",
          image: "atelier",
        },
        {
          numeral: "II",
          title: "Private Villas",
          body: "Interiors composed with landscape, light and the rhythm of the day.",
          image: "heroVilla",
        },
        {
          numeral: "III",
          title: "Custom Furniture",
          body: "Pieces drawn for their place, made by hand, finished to last generations.",
          image: "furniture",
        },
        {
          numeral: "IV",
          title: "Rare Materials",
          body: "Onyx, book-matched marble and aged bronze, selected slab by slab.",
          image: "marble",
        },
        {
          numeral: "V",
          title: "Craftsmanship",
          body: "Plaster, joinery and metalwork entrusted to skilled artisans.",
          image: "wood",
        },
      ],
      appointmentTitle: "By appointment.",
      appointmentBody:
        "Atelier engagements begin with a private conversation about your home, your timeline and your aspirations.",
    },
  },
  "page.workplace": {
    spec: {
      key: "page.workplace",
      label: "VYORA Workplace",
      group: "Pages",
      fields: [
        ...seo,
        ...hero("workplace"),
        { type: "text", key: "propositionTitle", label: "Proposition title" },
        { type: "items", key: "pillars", label: "Pillars", fields: titleBody },
        {
          type: "items",
          key: "settings",
          label: "Workplace settings",
          fields: [
            { type: "text", key: "title", label: "Setting" },
            { type: "image", key: "image", label: "Image" },
          ],
        },
        { type: "text", key: "growthTitle", label: "Growth title" },
        { type: "text", key: "growthBody", label: "Growth text", multiline: true },
        { type: "text", key: "ctaTitle", label: "CTA title" },
        { type: "text", key: "ctaBody", label: "CTA text", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "VYORA Workplace",
      seoDescription:
        "Design-led workplace design-and-build: corporate headquarters, offices, reception and collaboration spaces.",
      heroEyebrow: "VYORA Workplace",
      heroTitle1: "Workplaces that",
      heroTitle2: "perform.",
      heroIntro:
        "Commercial interiors, corporate offices and workplace design-and-build — delivered with technical rigour.",
      heroImage: "workplace",
      heroAlt: "Contemporary headquarters workspace concept",
      propositionTitle: "Design ambition, delivered on programme.",
      pillars: [
        {
          title: "Design-led transformation",
          body: "Workplaces shaped around culture, brand and the way teams actually work.",
        },
        // "Architecture" removed from VYORA's own service claims (Architects Act, s.37 — see docs/COMPLIANCE.md).
        {
          title: "Technical coordination",
          body: "Base-build interfaces, MEP, IT and AV resolved together before site work begins.",
        },
        {
          title: "Project delivery",
          body: "Programme-driven execution with a single point of accountability.",
        },
        {
          title: "Quality management",
          body: "Defined standards, stage inspections and documented close-out.",
        },
      ],
      settings: [
        { title: "Corporate Headquarters", image: "workplace" },
        { title: "Reception & Arrival", image: "boardroom" },
        { title: "Meeting & Boardrooms", image: "boardroom" },
        { title: "Collaboration Spaces", image: "workplace" },
        { title: "Executive Offices", image: "boardroom" },
        { title: "Flexible Workspaces", image: "workplace" },
      ],
      growthTitle: "Multi-location capability, as we grow.",
      growthBody:
        "VYORA Workplace currently serves Delhi NCR and Jaipur. Supporting organisations across multiple cities with consistent standards is a future goal, built step by step.",
      ctaTitle: "Planning a new office or relocation?",
      ctaBody:
        "Share your headcount, location and timeline — we will respond with a considered next step.",
    },
  },
  "page.projects": {
    spec: {
      key: "page.projects",
      label: "Projects",
      group: "Pages",
      description: "Page framing. Projects themselves are edited under Portfolio.",
      fields: [...seo, ...hero("lobby")],
    },
    defaults: {
      seoTitle: "Projects",
      seoDescription:
        "Illustrative concept projects across residential, luxury, workplace and hospitality.",
      heroEyebrow: "Projects",
      heroTitle1: "Concept studies",
      heroTitle2: "in space and material.",
      heroIntro:
        "All projects shown are illustrative concept visualisations, presented to express the VYORA design language.",
      heroImage: "lobby",
      heroAlt: "Hotel lobby concept",
    },
  },
  "page.materials": {
    spec: {
      key: "page.materials",
      label: "Materials & Craft",
      group: "Pages",
      description: "Page framing. Library entries are edited under Materials.",
      fields: [
        ...seo,
        ...hero("marble"),
        { type: "text", key: "craftTitle", label: "Craftsmanship title" },
        {
          type: "items",
          key: "craft",
          label: "Craft cards",
          max: 6,
          fields: [{ type: "image", key: "image", label: "Image" }, ...titleBody],
        },
        { type: "text", key: "ctaTitle", label: "CTA title" },
        { type: "text", key: "ctaText", label: "CTA text" },
      ],
    },
    defaults: {
      seoTitle: "Materials & Craft",
      seoDescription:
        "A luxury materials library: natural stone, marble, wood, veneers, metals, glass, textiles, lighting and finishes.",
      heroEyebrow: "Materials & Craft",
      heroTitle1: "A library of",
      heroTitle2: "the tactile.",
      heroIntro:
        "Materials chosen for how they feel, perform and age — explored here as a curated library, not a catalogue.",
      heroImage: "marble",
      heroAlt: "Calacatta marble close-up",
      craftTitle: "Where material meets the hand.",
      craft: [
        { image: "wood", title: "Joinery", body: "Mitred edges, inlays and hand-oiled finishes." },
        {
          image: "lighting",
          title: "Metalwork",
          body: "Cast and brushed bronze that patinates over time.",
        },
        {
          image: "materials",
          title: "Specification",
          body: "Every sample reviewed in natural light before approval.",
        },
      ],
      ctaTitle: "Explore materials together.",
      ctaText: "Material sessions are part of every VYORA design process.",
    },
  },
  "page.insights": {
    spec: {
      key: "page.insights",
      label: "Insights",
      group: "Pages",
      fields: [...seo],
    },
    defaults: {
      seoTitle: "Insights",
      seoDescription:
        "The VYORA journal: sample editorial on architecture, interiors, materials, workplace and hospitality.",
    },
  },
  "page.contact": {
    spec: {
      key: "page.contact",
      label: "Start a Project",
      group: "Pages",
      fields: [
        ...seo,
        { type: "text", key: "heroEyebrow", label: "Eyebrow" },
        { type: "text", key: "heroTitle", label: "Headline" },
        { type: "image", key: "heroImage", label: "Image" },
        { type: "text", key: "heroAlt", label: "Image alt text" },
        { type: "text", key: "consentText", label: "Consent statement", multiline: true },
        { type: "text", key: "successText", label: "Success message", multiline: true },
      ],
    },
    defaults: {
      seoTitle: "Start a Project",
      seoDescription: "Tell VYORA about your residence, villa, workplace or hospitality project.",
      heroEyebrow: "Start a Project",
      heroTitle: "Every remarkable space begins with a conversation.",
      heroImage: "courtyard",
      heroAlt: "Courtyard concept",
      consentText:
        "I agree that VYORA may use these details to respond to my enquiry, as described in the Privacy Policy.",
      successText: "Our team will be in touch to arrange a first conversation.",
    },
  },
  "page.privacy": {
    spec: {
      key: "page.privacy",
      label: "Privacy Policy",
      group: "Pages",
      description: "Must be drafted and approved by legal counsel (DPDP Act 2023) before launch.",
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
    },
    defaults: {
      seoTitle: "Privacy Policy",
      seoDescription: "Privacy Policy for the VYORA website.",
      approved: false,
      body: "## What this page is\n\nThis describes what the website does with personal data today. It is a working draft for legal review under the Digital Personal Data Protection Act, 2023.\n\n## What we collect\n\n- What you type into a form: name, email, phone, city and details of your project.\n- Files you choose to attach.\n- The time you gave consent.\n- A one-way coded form of your IP address, used to limit spam. We do not store the address itself.\n\nBoards you save in the inspiration studio, and an unfinished design brief, stay in your own browser until you send them.\n\n## Why\n\nTo reply to you, prepare for a conversation and, if you go ahead, plan your project.\n\n## Who sees it\n\nVYORA team members whose role includes enquiries. Service providers that host the website, database and files and that deliver email: [to be confirmed].\n\n## How long we keep it\n\n[To be confirmed]\n\n## Your choices\n\nYou can ask what we hold, correct it, or withdraw consent and have it erased. Write to [to be confirmed].\n\n## Grievance contact\n\n[To be confirmed]\n\n## Cookies\n\nThis website sets no advertising or analytics cookies. A sign-in cookie is used only for VYORA staff.",
    },
  },
  "page.terms": {
    spec: {
      key: "page.terms",
      label: "Terms & Conditions",
      group: "Pages",
      description: "Must be drafted and approved by legal counsel before launch.",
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
    },
    defaults: {
      seoTitle: "Terms & Conditions",
      seoDescription: "Terms & Conditions for the VYORA website.",
      approved: false,
      body: "## Using this website\n\nThis website introduces VYORA and lets you contact us. Nothing on it is an offer or a contract. Work begins only under a signed agreement.\n\n## Images and projects\n\nImages are concept visualisations unless marked otherwise. Materials vary in colour and grain, and finished spaces will differ from visualisations.\n\n## Estimates\n\nAny figure shown by the budget tool is preliminary and is not a quotation.\n\n## What you send us\n\nSend only files you have the right to share.\n\n## Ownership\n\n[To be confirmed: ownership of website content, drawings and designs]\n\n## Liability, governing law and disputes\n\n[To be confirmed by legal advisers]",
    },
  },
} satisfies Record<string, { spec: BlockSpec; defaults: Record<string, unknown> }>;

export type BlockKey = keyof typeof BLOCKS;
export type BlockValue<K extends BlockKey> = (typeof BLOCKS)[K]["defaults"];
export const BLOCK_KEYS = Object.keys(BLOCKS) as BlockKey[];
export const isBlockKey = (k: string): k is BlockKey => k in BLOCKS;
