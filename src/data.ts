export type SitePage = {
  path: string;
  title: string;
  navLabel: string;
  description: string;
  eyebrow: string;
  headline: string;
  intro: string;
  image: string;
  imageAlt: string;
  features: { title: string; description: string }[];
  applications: string[];
  note?: string;
};

const office =
  "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1800&q=85";
const technology =
  "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1800&q=85";
const team =
  "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1800&q=85";
const digital =
  "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1800&q=85";
const recycle =
  "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1800&q=85";

export const pages: SitePage[] = [
  {
    path: "/about",
    navLabel: "About us",
    title: "About Boston Picks | Technology and Innovation",
    description: "Learn about Boston Picks and its software, digital, AI, automation and innovation services.",
    eyebrow: "Company profile",
    headline: "Transforming ideas into intelligent solutions.",
    intro: "Boston Picks is a technology and innovation company. We help organisations plan, build and improve software, digital experiences and intelligent systems.",
    image: team,
    imageAlt: "Professional technology team collaborating",
    features: [
      { title: "Innovation-led", description: "We approach each challenge by understanding the user, business context and desired outcome." },
      { title: "Technology-focused", description: "Our capabilities span software, digital marketing, creative, AI and automation." },
      { title: "Collaboration-first", description: "We work openly with organisations, institutions and specialist partners." },
    ],
    applications: ["Software", "Digital services", "AI and automation", "Business innovation"],
  },
  {
    path: "/services",
    navLabel: "Services",
    title: "Technology, Software and Digital Services | Boston Picks",
    description: "Explore Boston Picks' software, digital marketing, creative, AI and automation service portfolio.",
    eyebrow: "Our services",
    headline: "One team, multiple ways to move forward.",
    intro: "We help organisations plan, build, promote and improve practical technology solutions. Delivery scope and capabilities are confirmed through a defined proposal.",
    image: office,
    imageAlt: "Modern corporate technology workspace",
    features: [
      { title: "Web & software", description: "Corporate websites, applications, integrations and support." },
      { title: "Digital marketing", description: "SEO, paid campaigns, content and lead-generation programmes." },
      { title: "Creative & design", description: "Brand identity, graphic design, presentations and video." },
      { title: "AI & automation", description: "AI applications, chatbots and workflow automation." },
    ],
    applications: ["Startups", "Enterprises", "Public sector", "Institutions", "Corporate organisations"],
  },
  {
    path: "/services/web-software",
    navLabel: "Web & software",
    title: "Web and Software Development Services | Boston Picks",
    description: "Corporate websites, custom software, web applications, mobile applications, APIs and support services.",
    eyebrow: "Web & software development",
    headline: "Digital systems built around the way you work.",
    intro: "We design and develop business websites, corporate platforms, web applications and software integrations. Technology, scope and support are established before delivery.",
    image: technology,
    imageAlt: "Digital hardware and software technology",
    features: [
      { title: "Web development", description: "Corporate, business and e-commerce website development." },
      { title: "Custom applications", description: "Web and mobile application development shaped around operational needs." },
      { title: "Integrations & APIs", description: "API development and integration between systems and third-party platforms." },
      { title: "Maintenance", description: "Ongoing website and application maintenance within an agreed support scope." },
    ],
    applications: ["Corporate websites", "Business applications", "E-commerce", "Mobile experiences", "System integrations"],
  },
  {
    path: "/services/digital-marketing",
    navLabel: "Digital marketing",
    title: "Digital Marketing and Lead Generation | Boston Picks",
    description: "SEO, social media, paid advertising, content marketing, video, email and lead-generation services.",
    eyebrow: "Digital marketing",
    headline: "Reach the right audience with purpose.",
    intro: "We plan and deliver digital marketing programmes spanning search, social, paid media, content and campaign measurement. Strategy is aligned with audience, budget and business goals.",
    image: digital,
    imageAlt: "Marketing and business strategy meeting",
    features: [
      { title: "Search & content", description: "SEO, content marketing and structured topic planning." },
      { title: "Paid campaigns", description: "Google Ads and Meta advertising within approved budgets." },
      { title: "Social media", description: "Social content, brand awareness and campaign management." },
      { title: "Lead generation", description: "Campaign and conversion processes designed around measurable enquiry goals." },
    ],
    applications: ["Brand awareness", "Lead generation", "Search marketing", "Social campaigns", "Email marketing"],
  },
  {
    path: "/services/creative-design",
    navLabel: "Creative & design",
    title: "Branding, Graphic Design and Video Services | Boston Picks",
    description: "Corporate branding, graphic design, social creatives, presentations and promotional video production.",
    eyebrow: "Creative & design",
    headline: "Make every communication clear and consistent.",
    intro: "We create visual communication for brands, campaigns and organisations. Brand direction and approved business information guide every deliverable.",
    image: office,
    imageAlt: "Creative corporate workspace",
    features: [
      { title: "Brand identity", description: "Corporate branding, logos and visual identity systems." },
      { title: "Marketing design", description: "Posters, social creatives, infographics and presentations." },
      { title: "Video content", description: "Corporate and promotional video concepts within a defined production scope." },
      { title: "AI-assisted media", description: "AI-assisted ideation or editing where appropriate and approved." },
    ],
    applications: ["Brand launch", "Corporate communications", "Campaign creatives", "Presentations", "Product storytelling"],
  },
  {
    path: "/services/ai-automation",
    navLabel: "AI & automation",
    title: "AI Applications and Business Automation | Boston Picks",
    description: "AI-powered applications, chatbots, workflow automation, data processing and system integration.",
    eyebrow: "AI & automation",
    headline: "Intelligence that removes friction.",
    intro: "We explore AI-enabled applications and process automation to reduce repetitive work and improve information handling. Model choice, privacy, integration and human oversight are defined before implementation.",
    image: technology,
    imageAlt: "Artificial intelligence and digital automation technology",
    features: [
      { title: "AI applications", description: "Custom AI-powered tools based on a clearly defined use case." },
      { title: "Chatbots", description: "Conversational experiences for approved support and information workflows." },
      { title: "Workflow automation", description: "Automation across repetitive operational tasks and business tools." },
      { title: "Data & integration", description: "Intelligent data processing and AI integration into existing systems." },
    ],
    applications: ["Business operations", "Customer support", "Document workflows", "Data processing", "Internal tools"],
    note: "AI capabilities are proposal areas until feasibility, scope and pilot suitability are confirmed.",
  },
  {
    path: "/products",
    navLabel: "Products",
    title: "Products and Digital Platforms | Boston Picks",
    description: "Explore Boston Picks' verified product portfolio, including its digital waste management platform.",
    eyebrow: "Products & platforms",
    headline: "Purpose-built digital products for practical needs.",
    intro: "Our product portfolio is presented only to the level currently supported by verified information. Platform features and availability are confirmed before publication or procurement.",
    image: recycle,
    imageAlt: "Digital waste recovery and recycling environment",
    features: [
      { title: "Scrapify.ai", description: "A digital platform concept connecting waste generators and waste collectors." },
    ],
    applications: ["Waste discovery", "Digital coordination", "Resource recovery"],
  },
  {
    path: "/products/scrapify-ai",
    navLabel: "Scrapify.ai",
    title: "Scrapify.ai Digital Waste Management Platform",
    description: "Learn about Scrapify.ai, a digital platform concept for waste discovery and coordination.",
    eyebrow: "Digital waste management",
    headline: "Make useful material easier to discover.",
    intro: "Scrapify.ai is a digital waste management platform concept designed to connect waste generators and waste collectors. It focuses on listings, location-based discovery and recovery coordination.",
    image: recycle,
    imageAlt: "Sorted recyclable materials",
    features: [
      { title: "Waste listings", description: "A structured way for generators to describe materials available for recovery." },
      { title: "Location discovery", description: "Collectors can search for relevant listings based on location." },
      { title: "Segregation", description: "Support clearer categorisation of listed waste materials." },
      { title: "Recovery coordination", description: "Help participating organisations coordinate collection and recycling opportunities." },
    ],
    applications: ["Waste generators", "Waste collectors", "Recycling partners", "Recovery programmes"],
  },
  {
    path: "/industries",
    navLabel: "Industries",
    title: "Industries We Serve | Boston Picks",
    description: "Technology and digital services for public sector, enterprise, healthcare, education, retail, research and institutional organisations.",
    eyebrow: "Industries",
    headline: "Capabilities shaped by each organisation's reality.",
    intro: "Every industry has different users, constraints and priorities. We align software, marketing, creative and intelligent automation services with verified organisational needs.",
    image: team,
    imageAlt: "Professional cross-industry team",
    features: [
      { title: "Public sector", description: "Government departments, municipalities and public institutions." },
      { title: "Enterprise & industry", description: "Manufacturing, infrastructure, construction, retail and corporate organisations." },
      { title: "Knowledge institutions", description: "Healthcare, education, research and academic organisations." },
      { title: "Business ecosystem", description: "Startups, small businesses, CSR teams and ESG organisations." },
    ],
    applications: ["Government", "Enterprise", "Healthcare", "Education", "Retail", "Research"],
  },
  {
    path: "/our-work",
    navLabel: "Our work",
    title: "Projects and Work Portfolio | Boston Picks",
    description: "Learn about Boston Picks' approach to software, marketing, creative, AI and digital project delivery.",
    eyebrow: "Our work",
    headline: "A portfolio grounded in evidence.",
    intro: "Public case studies are only published when project details, implementation facts and outcomes are verified and authorised.",
    image: digital,
    imageAlt: "Project planning and delivery environment",
    features: [
      { title: "Web & software", description: "Website, application and integration project area." },
      { title: "Marketing & creative", description: "Campaign, content and visual production work." },
      { title: "AI & automation", description: "Approved intelligent application and automation implementations." },
      { title: "Digital platforms", description: "Platform and programme work with verified project evidence." },
    ],
    applications: ["Web projects", "Software projects", "Marketing campaigns", "Creative production", "Digital platforms"],
  },
  {
    path: "/projects",
    navLabel: "Verified projects",
    title: "Verified Projects | Boston Picks",
    description: "Verified project portfolio for Boston Picks, with customer details and outcomes published only with approval.",
    eyebrow: "Projects",
    headline: "Real work, represented honestly.",
    intro: "No public project customer, result or photograph is represented until it has been verified and approved for publication.",
    image: office,
    imageAlt: "Corporate project environment",
    features: [
      { title: "Project overview", description: "Problem, context and project scope." },
      { title: "Solution", description: "Technology and implementation approach." },
      { title: "Evidence", description: "Verified outcomes and approved media." },
    ],
    applications: ["Software", "Digital marketing", "Creative production", "AI", "Automation"],
  },
  {
    path: "/technology",
    navLabel: "Technology",
    title: "Technology and Innovation Expertise | Boston Picks",
    description: "Explore software, AI, machine learning, automation, cloud, mobile, data and digital platform capabilities.",
    eyebrow: "Technology expertise",
    headline: "A multidisciplinary technology foundation.",
    intro: "We explore AI, automation, software, cloud, mobile and data technologies for practical business applications. Relevant technologies are confirmed against project scope and delivery capability.",
    image: technology,
    imageAlt: "Advanced digital technology",
    features: [
      { title: "AI & machine learning", description: "Practical AI applications, subject to technical feasibility." },
      { title: "Web & mobile", description: "Modern web and mobile application development." },
      { title: "Automation", description: "Workflow, process and system automation." },
      { title: "Cloud & data", description: "Cloud platforms, data processing and system analytics." },
    ],
    applications: ["Digital products", "Business automation", "Data systems", "AI applications", "Cloud platforms"],
  },
  {
    path: "/partnerships",
    navLabel: "Partnerships",
    title: "Business and Technology Partnerships | Boston Picks",
    description: "Government, corporate, research, distribution and technology partnership opportunities with Boston Picks.",
    eyebrow: "Partnerships",
    headline: "Move further through purposeful collaboration.",
    intro: "We welcome conversations across government, enterprise, startups, research and institutional organisations. Partnership scope and responsibilities are confirmed before implementation.",
    image: team,
    imageAlt: "Business partners collaborating",
    features: [
      { title: "Government projects", description: "Public-sector project and institutional conversations." },
      { title: "Corporate partnerships", description: "Joint work across technology, marketing and operations." },
      { title: "Research collaboration", description: "Explore prototypes, studies and knowledge partnerships." },
      { title: "Distribution", description: "Discuss approved routes to market for verified products and services." },
    ],
    applications: ["Public projects", "Enterprise partnerships", "Research", "Distribution", "Technology collaboration"],
  },
  {
    path: "/insights",
    navLabel: "Insights",
    title: "Technology and Business Insights | Boston Picks",
    description: "Insight topics covering software, AI, digital transformation, business innovation and company updates.",
    eyebrow: "Insights",
    headline: "Ideas for organisations moving forward.",
    intro: "A growing editorial resource covering technology, artificial intelligence, digital transformation and business innovation.",
    image: digital,
    imageAlt: "Business technology discussion",
    features: [
      { title: "Technology", description: "Practical perspectives on digital platforms and systems." },
      { title: "Artificial intelligence", description: "AI opportunities, constraints and implementation considerations." },
      { title: "Digital transformation", description: "How organisations modernise processes and customer experiences." },
      { title: "Company updates", description: "Verified announcements, work and milestones." },
    ],
    applications: ["Technology", "AI", "Digital transformation", "Business innovation", "Company news"],
  },
  {
    path: "/careers",
    navLabel: "Careers",
    title: "Careers at Boston Picks",
    description: "Explore career and internship opportunities at Boston Picks. Current vacancies are published only when confirmed.",
    eyebrow: "Careers",
    headline: "Bring curiosity to work that moves forward.",
    intro: "We welcome introductions from people interested in software, AI, marketing, design and technology delivery. Current vacancies are published only when they are open.",
    image: team,
    imageAlt: "Technology team at work",
    features: [
      { title: "Software & engineering", description: "Web, mobile, data and application development." },
      { title: "AI & automation", description: "Applied AI and workflow automation." },
      { title: "Digital & creative", description: "Marketing, design and content disciplines." },
    ],
    applications: ["Engineering", "Software", "AI", "Marketing", "Creative", "Internships"],
  },
];


export type ShowcaseItem = {
  path: string;
  title: string;
  category: string;
  summary: string;
  image: string;
  imageAlt: string;
  status: string;
};

export const portfolioItems: ShowcaseItem[] = [
  {
    path: "/our-work/sample-corporate-website",
    title: "Corporate website experience",
    category: "Web & software",
    summary: "An illustrative example of a clear, responsive corporate website with service discovery and enquiry journeys.",
    image: office,
    imageAlt: "Illustrative modern workspace for a corporate website concept",
    status: "DEMO CONCEPT",
  },
  {
    path: "/our-work/sample-scrapify-platform",
    title: "Digital waste coordination platform",
    category: "Digital product",
    summary: "An illustrative product story showing how listings, discovery and recovery coordination could work together.",
    image: recycle,
    imageAlt: "Illustrative sorted recyclable materials",
    status: "PRODUCT CONCEPT",
  },
  {
    path: "/our-work/sample-awareness-campaign",
    title: "Public awareness campaign",
    category: "Creative & digital",
    summary: "A sample campaign framework combining clear messaging, visual assets and digital distribution planning.",
    image: digital,
    imageAlt: "Illustrative team planning a communication campaign",
    status: "DEMO CONCEPT",
  },
];

export const insightItems: ShowcaseItem[] = [
  {
    path: "/insights/website-project-planning",
    title: "A practical checklist before starting a website project",
    category: "Web & software",
    summary: "Clarify users, content, functionality, ownership and success criteria before development begins.",
    image: technology,
    imageAlt: "Technology hardware representing website planning",
    status: "SAMPLE ARTICLE",
  },
  {
    path: "/insights/seo-foundations",
    title: "SEO foundations every business website should get right",
    category: "Digital growth",
    summary: "Build a strong foundation with useful pages, crawlable structure, fast experiences and clear measurement.",
    image: digital,
    imageAlt: "Team reviewing digital marketing strategy",
    status: "SAMPLE ARTICLE",
  },
  {
    path: "/insights/ai-workflow-automation",
    title: "Where AI workflow automation can help a business",
    category: "AI & automation",
    summary: "Start with repetitive, well-defined tasks and keep human review where decisions carry risk.",
    image: technology,
    imageAlt: "Digital technology close-up",
    status: "SAMPLE ARTICLE",
  },
  {
    path: "/insights/digital-campaign-measurement",
    title: "Measure digital campaigns beyond clicks",
    category: "Analytics",
    summary: "Connect campaign activity to qualified enquiries, conversion quality and business outcomes.",
    image: team,
    imageAlt: "People collaborating on a business campaign",
    status: "SAMPLE ARTICLE",
  },
];

export const industryItems: ShowcaseItem[] = [
  { path: "/industries/public-sector", title: "Government & public sector", category: "Public sector", summary: "Digital services and information experiences for public bodies, municipalities and institutions.", image: office, imageAlt: "Illustrative public sector office environment", status: "CAPABILITY OVERVIEW" },
  { path: "/industries/enterprise", title: "Enterprise & manufacturing", category: "Enterprise", summary: "Software, workflow and digital communication ideas for enterprise and industrial organisations.", image: technology, imageAlt: "Illustrative industrial technology", status: "CAPABILITY OVERVIEW" },
  { path: "/industries/education", title: "Education & research", category: "Education", summary: "Digital platforms and communication experiences for learning and research organisations.", image: team, imageAlt: "Illustrative collaborative learning environment", status: "CAPABILITY OVERVIEW" },
  { path: "/industries/healthcare", title: "Healthcare", category: "Healthcare", summary: "Accessible information, digital workflows and responsible technology concepts for healthcare organisations.", image: digital, imageAlt: "Illustrative digital planning workspace", status: "CAPABILITY OVERVIEW" },
  { path: "/industries/retail", title: "Retail & e-commerce", category: "Retail", summary: "Customer-facing digital experiences, e-commerce journeys and marketing systems for retail businesses.", image: office, imageAlt: "Illustrative customer-focused workspace", status: "CAPABILITY OVERVIEW" },
];

const showcasePages: SitePage[] = [
  ...portfolioItems.map((item) => ({
    path: item.path,
    navLabel: item.title,
    title: `${item.title} | Boston Picks — Demonstration`,
    description: item.summary,
    eyebrow: `Illustrative example · ${item.category}`,
    headline: item.title,
    intro: item.summary,
    image: item.image,
    imageAlt: item.imageAlt,
    features: [
      { title: "The challenge", description: "A sample project brief describing the audience, context and problem to solve. Replace this with approved project facts." },
      { title: "The approach", description: "A demonstration of how discovery, planning, design and implementation could be structured." },
      { title: "The deliverables", description: "Example deliverables are shown for layout planning only. Replace them with the actual approved scope." },
      { title: "Evidence & outcomes", description: "No client, deployment, performance result or business outcome is claimed on this sample page." },
    ],
    applications: ["Discovery", "Planning", "Design", "Implementation", "Review"],
    note: "DEMONSTRATION CONTENT — this is a replaceable sample, not a claim of completed client work. Update or remove it before presenting the website as a verified portfolio.",
  })),
  ...industryItems.map((item) => ({
    path: item.path,
    navLabel: item.title,
    title: `${item.title} | Boston Picks`,
    description: item.summary,
    eyebrow: `Industry capability · ${item.category}`,
    headline: item.title,
    intro: item.summary,
    image: item.image,
    imageAlt: item.imageAlt,
    features: [
      { title: "Understand the context", description: "Map the audience, operational requirements, accessibility needs and relevant constraints." },
      { title: "Select the right capability", description: "Explore suitable software, digital communication, creative or automation options based on the actual brief." },
      { title: "Plan responsible delivery", description: "Confirm scope, data handling, security, approvals and support requirements before implementation." },
    ],
    applications: ["Digital platforms", "Web and software", "Content and communication", "Workflow improvement"],
    note: "Capability overview only. This page does not claim a specific client engagement, sector accreditation or completed deployment.",
  })),
  ...insightItems.map((item) => ({
    path: item.path,
    navLabel: item.title,
    title: `${item.title} | Boston Picks`,
    description: item.summary,
    eyebrow: `Sample editorial draft · ${item.category}`,
    headline: item.title,
    intro: item.summary,
    image: item.image,
    imageAlt: item.imageAlt,
    features: [
      { title: "Start with the objective", description: "Define the audience, the problem to solve and what a useful outcome would look like." },
      { title: "Build a practical plan", description: "Break the work into manageable steps, assign ownership and confirm the resources required." },
      { title: "Review and improve", description: "Use relevant evidence and feedback to improve the next iteration rather than relying on assumptions." },
    ],
    applications: ["Planning", "Execution", "Measurement", "Continuous improvement"],
    note: "SAMPLE ARTICLE — editorial starter content for the website. Review, expand and approve before publication.",
  })),
];

pages.push(...showcasePages);

export const productLinks = [
  { label: "Scrapify.ai", to: "/products/scrapify-ai", detail: "Digital waste management" },
];
