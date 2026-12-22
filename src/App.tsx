const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  FileText,
  LayoutDashboard,
  Users,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Compass,
  Leaf,
  Menu,
  Recycle,
  Send,
  X,
} from "lucide-react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { pages, productLinks, portfolioItems, insightItems, industryItems, type SitePage } from "./data";
import { staffDepartments } from "./portalRoles";
import {
  CustomerAdminPanel,
  ProjectOperationsPanel,
  StaffAccountPanel,
  StaffTaskAdminPanel,
  StaffWorkspace,
  TicketManagementPanel,
} from "./CustomerPortal";
import "./header-account.css";

const imageOptions = {
  hero: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2200&q=90",
  office: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1500&q=85",
  team: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=85",
  technology: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85",
  digital: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1400&q=85",
};

async function readApiJson<T>(response: Response): Promise<T> {
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The backend API is out of date or unavailable. Restart the site with `npm run dev`, then reload this page.");
  }
  return (await response.json()) as T;
}

function Seo({ page }: { page?: SitePage }) {
  const { pathname } = useLocation();

  useEffect(() => {
    const title = page?.title ?? "Boston Picks | Technology and Innovation";
    const description =
      page?.description ??
      "Boston Picks delivers software, digital services, AI and automation solutions.";
    const canonical = `${window.location.origin}${pathname === "/" ? "/" : pathname.replace(/\/+$/, "")}`;
    document.title = title;

    const setMeta = (selector: string, attribute: string, value: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement("meta");
        const [key, content] = attribute.split(":");
        element.setAttribute(key, content);
        document.head.appendChild(element);
      }
      element.setAttribute("content", value);
    };

    setMeta('meta[name="description"]', "name:description", description);
    setMeta('meta[property="og:title"]', "property:og:title", title);
    setMeta('meta[property="og:description"]', "property:og:description", description);
    setMeta('meta[property="og:url"]', "property:og:url", canonical);
    setMeta('meta[name="twitter:title"]', "name:twitter:title", title);
    setMeta('meta[name="twitter:description"]', "name:twitter:description", description);

    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.rel = "canonical";
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonical;

    const schema = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Boston Picks",
      description,
      url: window.location.origin,
    };
    let jsonLd = document.getElementById("organization-schema");
    if (!jsonLd) {
      jsonLd = document.createElement("script");
      jsonLd.id = "organization-schema";
      jsonLd.setAttribute("type", "application/ld+json");
      document.head.appendChild(jsonLd);
    }
    jsonLd.textContent = JSON.stringify(schema);
  }, [page, pathname]);

  return null;
}

function Analytics() {
  useEffect(() => {
    const verification = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;
    if (verification) {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="google-site-verification"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "google-site-verification";
        document.head.appendChild(meta);
      }
      meta.content = verification;
    }

    const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID;
    const gtmId = import.meta.env.VITE_GTM_ID;
    if (gaId || gtmId) {
      const analyticsScript = document.createElement("script");
      const params = new URLSearchParams();
      if (gaId) params.set("ga", gaId);
      if (gtmId) params.set("gtm", gtmId);
      analyticsScript.src = `${import.meta.env.BASE_URL}analytics-init.js?${params.toString()}`;
      analyticsScript.async = true;
      document.head.appendChild(analyticsScript);
    }
  }, []);

  return null;
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link className={`brand${light ? " brand-light" : ""}`} to="/" aria-label="Boston Picks home">
      <img className="brand-mark" src={`${import.meta.env.BASE_URL}boston-picks-mark-light.svg`} alt="" aria-hidden="true" />
      <span className="brand-word">
        Boston <span>Picks</span>
      </span>
    </Link>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const dropdown = (title: string, links: typeof productLinks) => (
    <details className="nav-dropdown">
      <summary>
        {title} <ChevronDown size={14} />
      </summary>
      <div className="dropdown-panel">
        {links.map((item) => (
          <Link to={item.to} className="dropdown-link" key={item.to}>
            <span>{item.label}</span>
            <small>{item.detail}</small>
          </Link>
        ))}
      </div>
    </details>
  );

  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link to="/">Home</Link>
          <Link to="/about">About us</Link>
          {dropdown("Services", [
            { label: "Web & software", to: "/services/web-software", detail: "Websites, applications and integrations" },
            { label: "Digital marketing", to: "/services/digital-marketing", detail: "SEO, campaigns and lead generation" },
            { label: "Creative & design", to: "/services/creative-design", detail: "Branding, content and video" },
            { label: "AI & automation", to: "/services/ai-automation", detail: "AI applications and workflows" },
          ])}
          {dropdown("Products", productLinks)}
          {dropdown("Industries", [
            { label: "Public sector", to: "/industries/public-sector", detail: "Government, municipalities and institutions" },
            { label: "Enterprise & industry", to: "/industries/enterprise", detail: "Manufacturing, infrastructure and corporate" },
            { label: "Education & research", to: "/industries/education", detail: "Universities and research organisations" },
            { label: "Healthcare", to: "/industries/healthcare", detail: "Healthcare providers and organisations" },
            { label: "Retail & e-commerce", to: "/industries/retail", detail: "Retailers and digital commerce" },
          ])}
          <Link to="/our-work">Our work</Link>
          <Link to="/insights">Insights</Link>
          <Link to="/portal">Portal</Link>
        </nav>
        <div className="header-account-actions">
          <Link className="button button-outline header-login-button" to="/staff/login">Staff login</Link>
          <Link className="button button-dark header-cta" to="/staff/activate">Staff signup</Link>
        </div>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <Link to="/">Home</Link>
          <Link to="/about">About us</Link>
          <Link to="/services">Services</Link>
          <Link className="mobile-sub-link" to="/services/web-software">Web & software</Link>
          <Link className="mobile-sub-link" to="/services/digital-marketing">Digital marketing</Link>
          <Link className="mobile-sub-link" to="/services/creative-design">Creative & design</Link>
          <Link className="mobile-sub-link" to="/services/ai-automation">AI & automation</Link>
          <Link to="/products">Products</Link>
          {productLinks.map((item) => <Link className="mobile-sub-link" to={item.to} key={item.to}>{item.label}</Link>)}
          <Link to="/industries">Industries</Link>
          {industryItems.map((item) => <Link className="mobile-sub-link" to={item.path} key={item.path}>{item.title}</Link>)}
          <Link to="/our-work">Our work</Link>
          <Link to="/technology">Technology</Link>
          <Link to="/insights">Insights</Link>
          <Link to="/partnerships">Partnerships</Link>
          <Link to="/careers">Careers</Link>
          <Link to="/portal">Staff portal</Link>
          <Link className="mobile-sub-link" to="/staff/login">Staff login</Link>
          <Link className="mobile-sub-link" to="/staff/activate">Staff signup</Link>
          <Link className="mobile-sub-link" to="/admin">Admin dashboard</Link>
        </nav>
      )}
    </header>
  );
}

function ButtonLink({ to, children, variant = "dark" }: { to: string; children: ReactNode; variant?: "dark" | "light" | "outline" }) {
  return (
    <Link className={`button button-${variant}`} to={to}>
      {children} <ArrowUpRight size={16} />
    </Link>
  );
}

function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <div className={`eyebrow${light ? " eyebrow-light" : ""}`}><span />{children}</div>;
}

function SectionTitle({ eyebrow, title, copy, light = false }: { eyebrow: string; title: string; copy?: string; light?: boolean }) {
  return (
    <div className={`section-title${light ? " section-title-light" : ""}`}>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}

function ImageFrame({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`image-frame ${className}`}>
      <img src={src} alt={alt} loading="lazy" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Logo light />
          <p>Transforming ideas into intelligent solutions for a better future.</p>
          <span className="footer-location"><Compass size={15} /> Technology and digital solutions</span>
        </div>
        <div className="footer-column">
          <h3>Explore</h3>
          <Link to="/about">About us</Link>
          <Link to="/services">Services</Link>
          <Link to="/products">Products</Link>
          <Link to="/industries">Industries</Link>
          <Link to="/portal">Staff portal</Link>
          <Link to="/admin">Business dashboard</Link>
        </div>
        <div className="footer-column">
          <h3>Our work</h3>
          <Link to="/our-work">Portfolio</Link>
          <Link to="/projects">Verified projects</Link>
          <Link to="/technology">Technology expertise</Link>
          <Link to="/partnerships">Partnerships</Link>
        </div>
        <div className="footer-column">
          <h3>Discover</h3>
          <Link to="/technology">Technology</Link>
          <Link to="/insights">News & insights</Link>
          <Link to="/careers">Careers</Link>
          <Link to="/projects">Projects</Link>
        </div>
        <div className="footer-connect">
          <h3>Let&apos;s make a difference.</h3>
          <p>Have a technology or business challenge to solve? Let&apos;s start a conversation.</p>
          <ButtonLink to="/contact" variant="light">Talk to our team</ButtonLink>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Boston Picks</span>
        <span>Technology, thoughtfully applied.</span>
      </div>
    </footer>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function ScrollAnimations() {
  const { pathname } = useLocation();

  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>("main > section:not(.home-hero)");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return;
    }

    document.documentElement.classList.add("motion-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -35px 0px" },
    );
    targets.forEach((target) => {
      target.classList.add("reveal-target");
      observer.observe(target);
    });

    return () => {
      observer.disconnect();
      targets.forEach((target) => target.classList.remove("reveal-target", "is-visible"));
      document.documentElement.classList.remove("motion-ready");
    };
  }, [pathname]);

  return null;
}

function Home() {
  return (
    <>
      <Seo />
      <main>
        <section className="home-hero">
          <img className="hero-image" src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2200&q=90" alt="Modern technology organisation workspace" fetchPriority="high" />
          <div className="hero-shade" />
          <div className="hero-content page-width">
            <Eyebrow light>Technology · Innovation · Sustainability</Eyebrow>
            <h1 aria-label="Technology That Moves Businesses and the World Forward.">Technology That Moves <em>Businesses</em> and the World Forward.</h1>
            <p>We combine innovation, intelligent technology and sustainable thinking to create solutions that help organisations solve real-world challenges.</p>
            <div className="hero-actions">
              <ButtonLink to="/services" variant="light">Explore our services</ButtonLink>
              <Link className="text-link text-link-light" to="/contact">Let&apos;s work together <ArrowRight size={17} /></Link>
            </div>
          </div>
          <div className="hero-caption"><span className="caption-line" /> Intelligent solutions for organisations and industries.</div>
          <a href="#intro" className="hero-scroll" aria-label="Scroll to explore"><ArrowDownRight size={19} /></a>
          <div className="hero-index"><span>01</span> / 04</div>
        </section>

        <section className="intro-section section-pad" id="intro">
          <div className="page-width intro-grid">
            <div className="intro-aside">
              <span className="vertical-label">AN INNOVATION-LED TECHNOLOGY COMPANY</span>
              <div className="intro-mark"><Leaf size={26} /></div>
            </div>
            <div className="intro-copy">
              <Eyebrow>About Boston Picks</Eyebrow>
              <h2>Ideas are only valuable<br /><span>when they move forward.</span></h2>
              <p>Boston Picks works across software, digital services, AI and automation to help organisations turn complex challenges into practical solutions.</p>
              <Link to="/about" className="text-link">Get to know us <ArrowRight size={17} /></Link>
            </div>
            <div className="intro-image-wrap">
              <ImageFrame src={imageOptions.office} alt="Modern professional technology workspace" className="intro-image" />
              <div className="image-note"><span className="note-dot" /> Built for forward movement</div>
            </div>
          </div>
        </section>

        <section className="offer-section section-pad">
          <div className="page-width">
            <div className="offer-heading">
              <SectionTitle
                eyebrow="What we do"
                title="Integrated expertise. Practical outcomes."
                copy="We connect software, creativity and intelligent automation around each organisation’s goals."
              />
              <ButtonLink to="/services" variant="outline">Explore our services</ButtonLink>
            </div>
            <div className="offer-grid">
              <Link to="/services/web-software" className="offer-card offer-card-featured">
                <div className="offer-card-top"><span>01 / SOFTWARE</span><ArrowUpRight size={19} /></div>
                <div className="offer-card-icon"><Compass size={26} /></div>
                <h3>Web & software</h3>
                <p>Corporate websites, custom applications, mobile experiences and system integrations.</p>
                <span className="card-link">Explore software services <ArrowRight size={15} /></span>
              </Link>
              <Link to="/services/digital-marketing" className="offer-card">
                <div className="offer-card-top"><span>02 / GROWTH</span><ArrowUpRight size={19} /></div>
                <div className="offer-card-icon"><ArrowUpRight size={25} /></div>
                <h3>Digital marketing</h3>
                <p>SEO, paid campaigns, content marketing and lead-generation programmes.</p>
                <span className="card-link">Explore marketing services <ArrowRight size={15} /></span>
              </Link>
              <Link to="/services/ai-automation" className="offer-card">
                <div className="offer-card-top"><span>03 / INTELLIGENCE</span><ArrowUpRight size={19} /></div>
                <div className="offer-card-icon"><Compass size={25} /></div>
                <h3>AI & automation</h3>
                <p>Intelligent applications, chatbots, workflow automation and data processing.</p>
                <span className="card-link">Explore AI services <ArrowRight size={15} /></span>
              </Link>
            </div>
            <div className="offer-footnote"><span /> Solutions are shaped around each site, organisation and operating need.</div>
          </div>
        </section>

        <section className="growth-section section-pad">
          <div className="page-width growth-grid">
            <div className="growth-copy">
              <Eyebrow light>Digital growth studio</Eyebrow>
              <h2>Make every digital touchpoint work harder.</h2>
              <p>From search visibility to paid campaigns, connect the right message, channel and measurement to your growth goals.</p>
              <Link to="/services/digital-marketing" className="text-link text-link-light">Explore digital marketing <ArrowRight size={17} /></Link>
            </div>
            <div className="growth-toolkit">
              <div className="toolkit-label"><span className="live-dot" /> CHANNEL TOOLKIT <span>01 — 06</span></div>
              <div className="toolkit-grid">
                {[
                  ["01", "Search engine optimisation", "Build discoverability"],
                  ["02", "Google Ads", "Reach high-intent audiences"],
                  ["03", "Meta campaigns", "Grow social reach"],
                  ["04", "Content marketing", "Create useful stories"],
                  ["05", "Email campaigns", "Stay connected"],
                  ["06", "Analytics & conversion", "Learn and improve"],
                ].map(([number, name, detail]) => (
                  <div className="toolkit-item" key={number}>
                    <span>{number}</span><div><b>{name}</b><small>{detail}</small></div><ArrowUpRight size={15} />
                  </div>
                ))}
              </div>
              <div className="measurement-tools">
                <span>MEASUREMENT OPTIONS</span>
                <b>GA4</b><b>Search Console</b><b>Tag Manager</b><b>Conversion tracking</b>
              </div>
              <p className="toolkit-note">Channels and platforms are selected to fit each campaign scope.</p>
            </div>
          </div>
        </section>

        <section className="technology-showcase">
          <div className="tech-showcase-photo">
            <img src="https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85" alt="Technology circuit board and digital hardware" loading="lazy" />
            <span className="photo-tag"><span /> TECHNOLOGY WITH PURPOSE</span>
          </div>
          <div className="tech-showcase-content">
            <Eyebrow light>Our technology expertise</Eyebrow>
            <h2>Build for today.<br />Prepare for<br /><em>what comes next.</em></h2>
            <p>We bring together established digital tools and emerging technologies to design solutions around a clear business or operational need.</p>
            <ul className="tech-showcase-list">
              <li><Check size={16} /> Artificial intelligence and machine learning</li>
              <li><Check size={16} /> Web, mobile and cloud technologies</li>
              <li><Check size={16} /> Workflow automation and system integration</li>
            </ul>
            <div className="hero-actions">
              <ButtonLink to="/technology" variant="light">Explore technology</ButtonLink>
              <Link to="/contact" className="text-link text-link-light">Discuss a capability <ArrowRight size={17} /></Link>
            </div>
          </div>
        </section>

        <section className="scrapify-section section-pad">
          <div className="page-width scrapify-grid">
            <div className="scrapify-copy">
              <Eyebrow>Digital platform</Eyebrow>
              <h2>Connected systems make complex work simpler.</h2>
              <p>Scrapify.ai is a digital waste-management concept that brings listings, discovery and coordination into one practical platform experience.</p>
              <Link to="/products/scrapify-ai" className="text-link">Explore Scrapify.ai <ArrowRight size={17} /></Link>
              <div className="scrapify-flow">
                <div><span className="flow-icon"><Recycle size={18} /></span><b>Generate</b><small>List material</small></div>
                <span className="flow-dash" />
                <div><span className="flow-icon"><Compass size={18} /></span><b>Discover</b><small>Search locally</small></div>
                <span className="flow-dash" />
                <div><span className="flow-icon"><Recycle size={18} /></span><b>Coordinate</b><small>Arrange recovery</small></div>
              </div>
            </div>
            <div className="scrapify-visual">
              <ImageFrame src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=85" alt="Materials sorted for recycling" className="scrapify-image" />
              <div className="scrapify-sticker"><Recycle size={20} /><span>Waste into<br />opportunity</span></div>
              <span className="photo-disclaimer">Illustrative image · not a company deployment</span>
            </div>
          </div>
        </section>

        <section className="industries-section section-pad">
          <div className="page-width">
            <div className="industries-top">
              <SectionTitle
                eyebrow="Who we work with"
                title="For organisations shaping what comes next."
                copy="We work across public sector, enterprise, education, healthcare and research teams."
              />
              <Link to="/industries" className="text-link">View all sectors <ArrowRight size={17} /></Link>
            </div>
            <div className="industry-list">
              {[
                ["01", "Government & municipalities", "Public bodies · Smart City authorities"],
                ["02", "Industry & enterprise", "Manufacturing · Infrastructure · Corporate organisations"],
                ["03", "Education & healthcare", "Institutions · Providers · Academic organisations"],
                ["04", "Research & startups", "Research teams · Small businesses · Innovation programmes"],
              ].map(([num, name, detail]) => (
                <Link to="/industries" className="industry-row" key={num}>
                  <span className="industry-number">{num}</span><strong>{name}</strong><span className="industry-detail">{detail}</span><ArrowUpRight size={19} />
                </Link>
              ))}
            </div>
          </div>
        </section>


        <section className="showcase-section section-pad">
          <div className="page-width">
            <div className="offer-heading">
              <SectionTitle eyebrow="Selected examples" title="See how an idea can take shape." copy="These demonstration concepts show the kinds of work this website can present. Replace them with approved project stories when ready." />
              <ButtonLink to="/our-work" variant="outline">Explore all work</ButtonLink>
            </div>
            <div className="showcase-grid">
              {portfolioItems.map((item) => (
                <Link to={item.path} className="showcase-card" key={item.path}>
                  <div className="showcase-image"><img src={item.image} alt={item.imageAlt} loading="lazy" /><span>{item.status}</span></div>
                  <div className="showcase-copy"><small>{item.category}</small><h3>{item.title}</h3><p>{item.summary}</p><span className="card-link">View example <ArrowRight size={15} /></span></div>
                </Link>
              ))}
            </div>
            <p className="showcase-disclaimer">All examples are illustrative placeholders, not claims of completed client work or measured results.</p>
          </div>
        </section>

        <section className="project-preview section-pad">
          <div className="page-width project-grid">
            <div className="project-copy">
              <Eyebrow light>Projects & deployments</Eyebrow>
              <h2>Real impact starts with<br />real-world context.</h2>
              <p>Every organisation has its own context. We build our public project portfolio with care—sharing verified work only when it is ready and approved.</p>
              <ButtonLink to="/projects" variant="light">How we approach projects</ButtonLink>
            </div>
            <div className="project-image-wrap">
              <ImageFrame src={imageOptions.digital} alt="Team planning a professional digital project" className="project-image" />
              <div className="project-image-label"><span>01</span><span>Project stories, grounded in evidence.</span></div>
            </div>
          </div>
        </section>

        <section className="innovation-section section-pad">
          <div className="page-width">
            <div className="innovation-heading">
              <SectionTitle
                eyebrow="Technology & innovation"
                title="Not technology for its own sake."
                copy="AI, automation, software and digital platforms come together around clearly defined business needs."
              />
              <ButtonLink to="/technology" variant="outline">Explore our approach</ButtonLink>
            </div>
            <div className="innovation-grid">
              <div><span className="innovation-icon"><Compass size={22} /></span><b>AI applications</b><p>Build useful tools around clear, measurable use cases.</p></div>
              <div><span className="innovation-icon"><ArrowUpRight size={22} /></span><b>Automation</b><p>Streamline repeatable tasks and workflows.</p></div>
              <div><span className="innovation-icon"><Recycle size={22} /></span><b>Data systems</b><p>Structure information for better operational decisions.</p></div>
              <div><span className="innovation-icon"><Compass size={22} /></span><b>Digital platforms</b><p>Connect people, processes and information.</p></div>
            </div>
          </div>
        </section>

        <section className="process-section section-pad">
          <div className="page-width">
            <div className="innovation-heading">
              <SectionTitle
                eyebrow="How we work"
                title="A clear path from challenge to delivery."
                copy="We structure every engagement around context, decisions and accountable implementation."
              />
              <Link to="/contact" className="text-link">Start a project <ArrowRight size={17} /></Link>
            </div>
            <div className="process-grid">
              {[
                ["01", "Understand", "Requirements, users and business context"],
                ["02", "Analyse", "Research, constraints and options"],
                ["03", "Strategise", "Scope, approach and success measures"],
                ["04", "Design & build", "Prototype, develop and integrate"],
                ["05", "Test", "Validate quality and usability"],
                ["06", "Deliver & support", "Deploy, improve and maintain"],
              ].map(([number, title, copy]) => (
                <div className="process-card" key={number}>
                  <span>{number}</span><strong>{title}</strong><p>{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="partner-section">
          <div className="page-width partner-grid">
            <div>
              <Eyebrow>Partnership ecosystem</Eyebrow>
              <h2>Open to purposeful collaboration.</h2>
            </div>
            <p>We welcome conversations across government, enterprise, startups, institutions and research organisations.</p>
            <ButtonLink to="/partnerships" variant="outline">Explore partnerships</ButtonLink>
          </div>
        </section>

        <section className="impact-section">
          <div className="page-width impact-grid">
            <div>
              <Eyebrow light>Our impact</Eyebrow>
              <h2>Measure what matters.<br /><em>Be honest about the rest.</em></h2>
            </div>
            <div className="impact-copy">
              <p>Business progress deserves credible evidence. We focus on useful technologies and responsible delivery—and publish impact figures only when they are verified.</p>
              <Link to="/contact" className="text-link text-link-light">Start a conversation <ArrowRight size={17} /></Link>
            </div>
          </div>
        </section>

        <section className="insights-section section-pad">
          <div className="page-width">
            <div className="insights-heading">
              <SectionTitle eyebrow="Ideas in motion" title="Perspectives for a changing business landscape." />
              <Link to="/insights" className="text-link">Visit insights <ArrowRight size={17} /></Link>
            </div>
            <div className="showcase-grid">
              {insightItems.slice(0, 3).map((item) => (
                <Link to={item.path} className="showcase-card" key={item.path}>
                  <div className="showcase-image"><img src={item.image} alt={item.imageAlt} loading="lazy" /><span>{item.status}</span></div>
                  <div className="showcase-copy"><small>{item.category}</small><h3>{item.title}</h3><p>{item.summary}</p><span className="card-link">Read sample article <ArrowRight size={15} /></span></div>
                </Link>
              ))}
            </div>
            <p className="showcase-disclaimer">Sample editorial drafts are provided as editable starting points. Review and approve before publication.</p>
          </div>
        </section>

        <section className="home-cta">
          <div className="page-width home-cta-inner">
            <div><Eyebrow>Let’s build a better way forward</Eyebrow><h2>Have a technology or business challenge in mind?</h2></div>
            <ButtonLink to="/contact" variant="dark">Tell us about it</ButtonLink>
          </div>
        </section>
      </main>
    </>
  );
}

function PageHero({ page }: { page: SitePage }) {
  return (
    <section className="page-hero">
      <div className="page-width page-hero-grid">
        <div className="page-hero-copy">
          <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span><span>{page.navLabel}</span></div>
          <Eyebrow>{page.eyebrow}</Eyebrow>
          <h1>{page.headline}</h1>
          <p>{page.intro}</p>
          <div className="page-hero-actions">
            <ButtonLink to="/contact" variant="dark">Talk to our team</ButtonLink>
            <Link to="/products" className="text-link">Explore products <ArrowRight size={17} /></Link>
          </div>
        </div>
        <div className="page-hero-visual">
          <ImageFrame src={page.image} alt={page.imageAlt} className="page-hero-image" />
          <div className="page-hero-image-caption"><span className="caption-dot" /> Business and technology context</div>
        </div>
      </div>
    </section>
  );
}

function FeatureGrid({ page }: { page: SitePage }) {
  return (
    <section className="detail-features section-pad">
      <div className="page-width">
        <SectionTitle eyebrow="Our approach" title="Designed around the work that needs doing." copy="Capabilities and implementation are shaped to fit project context and confirmed requirements." />
        <div className={`detail-feature-grid${page.features.length === 3 ? " three-col" : ""}`}>
          {page.features.map((feature, index) => (
            <article className="detail-feature-card" key={feature.title}>
              <span className="feature-number">0{index + 1}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="feature-line" />
            </article>
          ))}
        </div>
        {page.note && <div className="accuracy-note"><span className="note-icon">i</span><p>{page.note}</p></div>}
      </div>
    </section>
  );
}

function Applications({ page }: { page: SitePage }) {
  return (
    <section className="applications-section">
      <div className="page-width applications-inner">
        <div><Eyebrow light>Where it can help</Eyebrow><h2>Applications shaped<br />around your goals.</h2></div>
        <div className="application-tags">
          {page.applications.map((application) => <span key={application}><Check size={14} />{application}</span>)}
        </div>
      </div>
    </section>
  );
}

function RelatedLinks({ page }: { page: SitePage }) {
  const related = page.path.startsWith("/products")
    ? productLinks.filter((item) => item.to !== page.path).slice(0, 3)
    : [
        { label: "Web & software", to: "/services/web-software", detail: "Technology delivery" },
        { label: "AI & automation", to: "/services/ai-automation", detail: "Intelligent systems" },
        { label: "Digital marketing", to: "/services/digital-marketing", detail: "Growth programmes" },
      ];
  return (
    <section className="related-section section-pad">
      <div className="page-width">
        <div className="related-heading"><SectionTitle eyebrow="Keep exploring" title="More ways to make progress." /></div>
        <div className="related-grid">
          {related.map((item) => (
            <Link to={item.to} className="related-card" key={item.to}>
              <span>{item.detail}</span><strong>{item.label}</strong><ArrowUpRight size={18} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function ShowcaseListing({ type }: { type: "work" | "insights" | "industries" }) {
  const items = type === "work" ? portfolioItems : type === "insights" ? insightItems : industryItems;
  const title = type === "work" ? "Demonstration project examples" : type === "insights" ? "Editorial starter articles" : "Explore industry capabilities";
  const copy = type === "work"
    ? "Use these sample layouts to see how future case studies can be presented. Replace each example with approved project details, images and evidence."
    : type === "insights" ? "These starter articles demonstrate the editorial structure. Expand and review each draft before publishing."
    : "Explore how the service portfolio can be considered in different operating contexts. These are capability overviews, not claims of completed sector work.";
  return (
    <section className="showcase-section section-pad">
      <div className="page-width">
        <SectionTitle eyebrow={type === "work" ? "Portfolio examples" : type === "insights" ? "Insights library" : "Industry capabilities"} title={title} copy={copy} />
        <div className="showcase-grid">
          {items.map((item) => (
            <Link to={item.path} className="showcase-card" key={item.path}>
              <div className="showcase-image"><img src={item.image} alt={item.imageAlt} loading="lazy" /><span>{item.status}</span></div>
              <div className="showcase-copy"><small>{item.category}</small><h3>{item.title}</h3><p>{item.summary}</p><span className="card-link">{type === "work" ? "View example" : type === "insights" ? "Read article" : "Explore sector"} <ArrowRight size={15} /></span></div>
            </Link>
          ))}
        </div>
        <p className="showcase-disclaimer">Placeholder content is clearly labelled and must be replaced or approved before public use.</p>
      </div>
    </section>
  );
}

function FAQSection() {
  const faqs = [
    ["How does a project usually begin?", "We start with a conversation about the organisation, users, goals and constraints. A scope and proposal are prepared once the requirements are understood."],
    ["How are timelines and costs decided?", "They depend on the confirmed scope, integrations, content, approvals and delivery requirements. We provide estimates after discovery rather than promising a generic timeline."],
    ["Can services be combined?", "Yes. Software, creative, marketing and automation capabilities can be considered together when they support the same project objective."],
    ["Do you provide ongoing support?", "Support and maintenance can be included when agreed in the proposal, with responsibilities and response expectations defined in writing."],
  ];
  return (
    <section className="faq-section section-pad">
      <div className="page-width faq-grid">
        <div><Eyebrow>Frequently asked questions</Eyebrow><h2>Good questions make better projects.</h2><p>Here are a few practical points to help start a conversation.</p></div>
        <div className="faq-list">{faqs.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={17} /></summary><p>{answer}</p></details>)}</div>
      </div>
    </section>
  );
}

function DetailPage({ page }: { page: SitePage }) {
  return (
    <>
      <Seo page={page} />
      <main>
        <PageHero page={page} />
        {page.path === "/our-work" || page.path === "/projects" ? <ShowcaseListing type="work" /> : null}
        {page.path === "/insights" ? <ShowcaseListing type="insights" /> : null}
        {page.path === "/industries" ? <ShowcaseListing type="industries" /> : null}
        {page.path !== "/our-work" && page.path !== "/projects" && page.path !== "/insights" && page.path !== "/industries" ? <FeatureGrid page={page} /> : null}
        {page.path !== "/our-work" && page.path !== "/projects" && page.path !== "/insights" && page.path !== "/industries" ? <Applications page={page} /> : null}
        {page.path !== "/our-work" && page.path !== "/projects" && page.path !== "/insights" && page.path !== "/industries" ? <RelatedLinks page={page} /> : null}
        {page.path !== "/our-work" && page.path !== "/projects" && page.path !== "/insights" && page.path !== "/industries" ? <FAQSection /> : null}
        {page.note && <section className="sample-note-section"><div className="page-width"><p>{page.note}</p></div></section>}
        <section className="detail-cta">
          <div className="page-width detail-cta-inner">
            <div><Eyebrow>Make it specific to your needs</Eyebrow><h2>Let’s talk about your project.</h2></div>
            <ButtonLink to="/contact" variant="dark">Request a proposal</ButtonLink>
          </div>
        </section>
      </main>
    </>
  );
}

function ProductIndex() {
  const page = pages.find((item) => item.path === "/products")!;
  return (
    <>
      <Seo page={page} />
      <PageHero page={page} />
      <main className="product-index section-pad">
        <div className="page-width">
          <div className="product-index-grid">
            {productLinks.map((item, index) => {
              const product = pages.find((candidate) => candidate.path === item.to);
              return (
                <Link className="product-index-card" to={item.to} key={item.to}>
                  <div className="product-index-image">
                    <img src={index === 0 ? "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=85" : imageOptions.technology} alt="Digital waste management and technology platform" loading="lazy" />
                    <span>0{index + 1}</span>
                  </div>
                  <div className="product-index-copy">
                    <span className="insight-category">{item.detail}</span>
                    <h2>{item.label}</h2>
                    <p>{product?.intro}</p>
                    <span className="card-link">Explore capability <ArrowRight size={15} /></span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
}

type FormFields = {
  name: string;
  organisation: string;
  designation: string;
  email: string;
  phone: string;
  industry: string;
  solution: string;
  projectLocation: string;
  category: string;
  message: string;
  website: string;
};

const emptyForm: FormFields = {
  name: "",
  organisation: "",
  designation: "",
  email: "",
  phone: "",
  industry: "",
  solution: "",
  projectLocation: "",
  category: "",
  message: "",
  website: "",
};

function EnquiryForm() {
  const [form, setForm] = useState<FormFields>(emptyForm);
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [sending, setSending] = useState(false);
  const update = (key: keyof FormFields, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    setSending(true);
    try {
      const response = await fetch(API_BASE + "/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await readApiJson<{ message?: string }>(response);
      if (!response.ok) throw new Error(payload.message || "We couldn't send your enquiry. Please try again.");
      setStatus({ kind: "success", message: payload.message || "Thank you. Your enquiry has been received." });
      setForm(emptyForm);
    } catch (error) {
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="enquiry-form" onSubmit={submit}>
      <div className="form-grid">
        <label>Full name <span>*</span><input required autoComplete="name" minLength={2} maxLength={120} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Your name" /></label>
        <label>Organisation <span>*</span><input required autoComplete="organization" minLength={2} maxLength={160} value={form.organisation} onChange={(event) => update("organisation", event.target.value)} placeholder="Company or organisation" /></label>
        <label>Designation<input autoComplete="organization-title" maxLength={120} value={form.designation} onChange={(event) => update("designation", event.target.value)} placeholder="Your role" /></label>
        <label>Work email <span>*</span><input required type="email" autoComplete="email" maxLength={254} value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@organisation.com" /></label>
        <label>Phone <span>*</span><input required type="tel" autoComplete="tel" minLength={7} maxLength={30} value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+91" /></label>
        <label>Industry <span>*</span>
          <select required value={form.industry} onChange={(event) => update("industry", event.target.value)}>
            <option value="">Select your industry</option>
            {["Government / Public sector", "Municipality / Smart City", "Industrial organisation", "Healthcare", "Education", "Retail / E-commerce", "Startup / Small business", "Research / Academia", "Other"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Product or solution <span>*</span>
          <select required value={form.solution} onChange={(event) => update("solution", event.target.value)}>
            <option value="">What are you interested in?</option>
            {["Web & software development", "Digital marketing", "Creative & design", "AI & automation", "Scrapify.ai", "Technology partnership", "Other"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Project location<input maxLength={160} value={form.projectLocation} onChange={(event) => update("projectLocation", event.target.value)} placeholder="City, state" /></label>
        <label className="form-full">Enquiry type <span>*</span>
          <select required value={form.category} onChange={(event) => update("category", event.target.value)}>
            <option value="">Choose an enquiry type</option>
            {["Government project", "Product demonstration", "Request a proposal", "Schedule a consultation", "Corporate partnership", "Research collaboration", "General enquiry", "Careers"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="form-full">Tell us about your requirement <span>*</span><textarea required minLength={10} maxLength={4000} rows={5} value={form.message} onChange={(event) => update("message", event.target.value)} placeholder="Share a little about the challenge, site or collaboration you have in mind." /></label>
        <label className="honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => update("website", event.target.value)} /></label>
      </div>
      <div className="form-submit-row">
        <p>We store your enquiry so our team can follow up. Submissions are automatically deleted after the stated retention period.</p>
        <button className="button button-dark" type="submit" disabled={sending}>{sending ? "Sending…" : "Send enquiry"} <Send size={15} /></button>
      </div>
      {status && <div className={`form-status form-status-${status.kind}`} role="status">{status.message}</div>}
    </form>
  );
}

type StaffMember = { id:number; name:string; email:string; departmentId:string; roleId:string; jobTitle:string; status:"active"|"inactive"; createdAt:string };
type Lead = {
  id: number;
  name: string;
  organisation: string;
  designation: string;
  email: string;
  phone: string;
  industry: string;
  solution: string;
  projectLocation: string;
  category: string;
  message: string;
  status: "new" | "contacted" | "qualified" | "closed";
  notificationStatus: "not_configured" | "sent" | "failed";
  createdAt: string;
};

function LeadsAdminPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authorization, setAuthorization] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [retentionDays, setRetentionDays] = useState(180);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Enquiry dashboard | Boston Picks";
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow";
    return () => robots?.remove();
  }, []);


  async function fetchLeads(offset = 0, append = false) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/admin/leads?limit=50&offset=${offset}`, { credentials: "include" });
      const payload = await readApiJson<{ message?: string; leads?: Lead[]; total?: number; retentionDays?: number }>(response);
      if (!response.ok) throw new Error(payload.message || "Unable to load enquiries.");
      const nextLeads = payload.leads || [];
      setLeads((current) => append ? [...current, ...nextLeads] : nextLeads);
      setTotal(payload.total || 0);
      setRetentionDays(payload.retentionDays || 180);
      setAuthorization("session");
      setPassword("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load enquiries.");
    } finally {
      setLoading(false);
    }
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const response = await fetch(API_BASE + "/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const payload = await readApiJson<{ message?: string }>(response);
      if (!response.ok) throw new Error(payload.message || "Sign-in failed.");
      await fetchLeads();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Sign-in failed."); }
    finally { setLoading(false); }
  }

  async function updateStatus(lead: Lead, status: Lead["status"]) {
    setError("");
    try {
      const response = await fetch(`${API_BASE}/api/admin/leads/${lead.id}`, {
        method: "PATCH",
        credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await readApiJson<{ message?: string }>(response);
      if (!response.ok) throw new Error(payload.message || "Unable to update lead.");
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status } : item));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update lead.");
    }
  }

  if (!authorization) {
    return (
      <main className="admin-shell">
        <section className="admin-login">
          <div className="admin-logo"><Logo /></div>
          <Eyebrow>Private access</Eyebrow>
          <h1>Enquiry dashboard</h1>
          <p>Sign in to review and manage project enquiries submitted through the website.</p>
          <form onSubmit={login} className="admin-login-form">
            <label>Dashboard username<input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} /></label>
            <label>Password<input required minLength={5} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <button type="submit" className="button button-dark" disabled={loading}>{loading ? "Signing in…" : "Sign in"} <ArrowRight size={16} /></button>
          </form>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <p className="admin-security-note">The administrator account is provisioned from ADMIN_USERNAME and ADMIN_PASSWORD when the database is first initialized. Use a unique password of at least 14 characters.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <div className="admin-dashboard">
        <header className="admin-topbar">
          <div><Logo /><span className="admin-label">ENQUIRY DASHBOARD</span></div>
          <button type="button" className="button button-outline" onClick={async () => { await fetch(API_BASE + "/api/auth/logout", { method: "POST", credentials: "include" }); setAuthorization(""); setLeads([]); setUsername(""); }}>Sign out</button>
        </header>
        <section className="admin-heading">
          <div><Eyebrow>Business enquiries</Eyebrow><h1>Project leads</h1><p>Review and update submissions from your website contact form.</p></div>
          <div className="lead-count"><strong>{total}</strong><span>total enquiries</span></div>
        </section>
        <div className="admin-notice"><Check size={17} /> Enquiries are stored in the shared PostgreSQL database and automatically removed after {retentionDays} days.</div>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {leads.length === 0 && !loading ? (
          <div className="admin-empty"><strong>No enquiries yet</strong><p>New website submissions will appear here.</p></div>
        ) : (
          <div className="admin-lead-list">
            {leads.map((lead) => (
              <article className="admin-lead-card" key={lead.id}>
                <div className="admin-lead-heading">
                  <div><span className="admin-category">{lead.category} · {lead.solution}</span><h2>{lead.name}</h2><p>{lead.organisation}{lead.designation ? ` · ${lead.designation}` : ""}</p></div>
                  <label className="admin-status-label">Lead status
                    <select value={lead.status} onChange={(event) => updateStatus(lead, event.target.value as Lead["status"])}>
                      {["new", "contacted", "qualified", "closed"].map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
                    </select>
                  </label>
                </div>
                <div className="admin-lead-meta">
                  <a href={`mailto:${encodeURIComponent(lead.email)}`}>{lead.email}</a>
                  <a href={`tel:${encodeURIComponent(lead.phone)}`}>{lead.phone}</a>
                  <span>{lead.industry}{lead.projectLocation ? ` · ${lead.projectLocation}` : ""}</span>
                  <time dateTime={lead.createdAt}>{new Date(lead.createdAt).toLocaleString()}</time>
                </div>
                <p className="admin-lead-message">{lead.message}</p>
                <span className={`notification-state notification-${lead.notificationStatus}`}>
                  Email notification: {lead.notificationStatus === "sent" ? "sent" : lead.notificationStatus === "failed" ? "failed (lead remains saved)" : "not configured"}
                </span>
              </article>
            ))}
          </div>
        )}
        {leads.length < total && <button className="button button-outline admin-load-more" type="button" disabled={loading} onClick={() => fetchLeads(leads.length, true)}>{loading ? "Loading…" : "Load more enquiries"}</button>}
      </div>
    </main>
  );
}


function StaffPortalPage() {
  const location = useLocation();
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [token, setToken] = useState(new URLSearchParams(location.search).get("token") || "");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupError, setSignupError] = useState("");
  const [signupNotice, setSignupNotice] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);

  const [staff, setStaff] = useState<{
    name: string;
    email: string;
    jobTitle: string;
    departmentId: string;
    roleId: string;
    permissions: string[];
  } | null>(null);

  const activating = location.pathname === "/staff/activate";

  useEffect(() => {
    const queryToken = new URLSearchParams(location.search).get("token");
    if (queryToken) setToken(queryToken);
  }, [location.search]);

  useEffect(() => {
    if (activating) return;
    let active = true;
    fetch(API_BASE + "/api/staff/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) return;
        const payload = await readApiJson<{ message?: string; staff?: typeof staff }>(response);
        if (!response.ok || !payload.staff) throw new Error(payload.message || "Unable to restore staff session.");
        if (active) setStaff(payload.staff);
      })
      .catch((reason) => {
        if (active) setLoginError(reason instanceof Error ? reason.message : "Unable to restore staff session.");
      });
    return () => { active = false; };
  }, [activating]);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    setLoginNotice("");
    setLoginLoading(true);
    try {
      const response = await fetch(API_BASE + "/api/staff/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const payload = await readApiJson<{ message?: string; staff?: typeof staff }>(response);
      if (!response.ok || !payload.staff) throw new Error(payload.message || "Staff sign-in failed.");
      setStaff(payload.staff);
      setLoginPassword("");
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Unable to sign in.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSignupError("");
    setSignupNotice("");
    if (signupPassword !== signupConfirm) {
      setSignupError("The passwords do not match.");
      return;
    }
    setSignupLoading(true);
    try {
      const response = await fetch(API_BASE + "/api/staff/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: signupPassword }),
      });
      const payload = await readApiJson<{ message?: string }>(response);
      if (!response.ok) throw new Error(payload.message || "Account activation failed.");
      setSignupNotice(payload.message || "Account activated. You can now sign in.");
      setToken("");
      setSignupPassword("");
      setSignupConfirm("");
    } catch (reason) {
      setSignupError(reason instanceof Error ? reason.message : "Unable to activate account.");
    } finally {
      setSignupLoading(false);
    }
  }

  async function signOut() {
    await fetch(API_BASE + "/api/staff/auth/logout", { method: "POST", credentials: "include" });
    setStaff(null);
    setLoginEmail("");
    setLoginNotice("You have signed out.");
  }

  if (staff) return <StaffWorkspace staff={staff} onSignOut={() => void signOut()} />;

  return (
    <main className="portal-access page-width">
      <div className="staff-auth-header">
        <div className="admin-logo"><Logo /></div>
        <Eyebrow>Staff portal</Eyebrow>
        <h1>Access your staff workspace.</h1>
        <p>Sign in to an existing staff account, or activate your new account using your administrator invitation token.</p>
      </div>
      <div className="staff-auth-grid">
        <section className={`admin-login staff-auth-card${!activating ? " staff-auth-active" : ""}`} id="staff-signin">
          <Eyebrow>Existing staff</Eyebrow>
          <h2>Staff sign in</h2>
          <p>Use your work email and password to open your workspace.</p>
          <form className="admin-login-form" onSubmit={submitLogin}>
            <label>Work email<input required type="email" autoComplete="username" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} /></label>
            <label>Password<input required type="password" autoComplete="current-password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} /></label>
            <button className="button button-dark" disabled={loginLoading}>{loginLoading ? "Signing in…" : "Sign in"} <ArrowRight size={16} /></button>
          </form>
          {loginError && <p className="admin-error" role="alert">{loginError}</p>}
          {loginNotice && <p className="admin-success" role="status">{loginNotice}</p>}
        </section>

        <section className={`admin-login staff-auth-card${activating ? " staff-auth-active" : ""}`} id="staff-signup">
          <Eyebrow>New staff account</Eyebrow>
          <h2>Staff sign up</h2>
          <p>Paste your invitation token and create a password to activate your account.</p>
          <form className="admin-login-form" onSubmit={submitSignup}>
            <label>Invitation token<input required value={token} onChange={(event) => setToken(event.target.value)} /></label>
            <label>Create password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={signupPassword} onChange={(event) => setSignupPassword(event.target.value)} /></label>
            <label>Confirm password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={signupConfirm} onChange={(event) => setSignupConfirm(event.target.value)} /></label>
            <button className="button button-dark" disabled={signupLoading}>{signupLoading ? "Activating…" : "Sign up & activate"} <ArrowRight size={16} /></button>
          </form>
          {signupError && <p className="admin-error" role="alert">{signupError}</p>}
          {signupNotice && <p className="admin-success" role="status">{signupNotice}</p>}
          <p className="admin-security-note">Staff sign-up requires an administrator invitation token. Passwords must contain at least 14 characters.</p>
        </section>
      </div>
    </main>
  );
}

function PortalAccessPage() {
  return (
    <>
      <Seo />
      <main className="portal-access page-width">
        <div className="portal-access-heading"><Eyebrow>Internal workspace</Eyebrow><h1>One company. Connected teams.</h1><p>Choose an option below to access the internal Boston Picks workspace. Access is restricted to accounts provisioned by the administrator.</p></div>
        <div className="portal-choice-grid portal-choice-grid-three">
          <article className="portal-choice"><span className="portal-choice-icon"><Users size={25} /></span><small>EXISTING STAFF</small><h2>Staff sign in</h2><p>Access assigned projects, milestones, tasks and support queues using your work email and password.</p><Link className="button button-dark" to="/staff/login">Sign in <ArrowRight size={15}/></Link><span className="portal-coming">Active staff accounts</span></article>
          <article className="portal-choice"><span className="portal-choice-icon"><Users size={25} /></span><small>NEW STAFF MEMBER</small><h2>Staff sign up</h2><p>Activate your new staff account and set your password using the invitation token sent by your administrator.</p><Link className="button button-outline" to="/staff/activate">Sign up / Activate <ArrowRight size={15}/></Link><span className="portal-coming">Invitation token required</span></article>
          <article className="portal-choice"><span className="portal-choice-icon"><LayoutDashboard size={25} /></span><small>FOR ADMINISTRATORS</small><h2>Admin dashboard</h2><p>Manage leads, staff accounts, customer records, projects, milestones, updates and support tickets.</p><Link className="button button-dark" to="/admin">Admin sign in <ArrowRight size={15}/></Link><span className="portal-coming">Restricted access</span></article>
        </div>
        <p className="portal-security-note">Internal access is invitation-only. Staff accounts receive activation tokens from the administrator; public self-registration is disabled.</p>
      </main>
    </>
  );
}


function StaffManagementPanel() {
  const [members,setMembers]=useState<StaffMember[]>([]);
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [departmentId,setDepartmentId]=useState(staffDepartments[0].id);
  const [roleId,setRoleId]=useState(staffDepartments[0].roles[0].id);
  const [jobTitle,setJobTitle]=useState(staffDepartments[0].roles[0].title);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(false);
  const selectedDepartment=staffDepartments.find((department)=>department.id===departmentId) || staffDepartments[0];
  async function loadMembers() {
    setLoading(true);setError("");
    try {
      const response=await fetch(API_BASE + "/api/admin/staff",{credentials:"include"});
      const payload=await readApiJson<{message?:string;staff?:StaffMember[]}>(response);
      if(!response.ok) throw new Error(payload.message||"Unable to load staff directory.");
      setMembers(payload.staff||[]);
    } catch(reason) {setError(reason instanceof Error?reason.message:"Unable to load staff.");}
    finally {setLoading(false);}
  }
  useEffect(()=>{void loadMembers();},[]);
  async function addMember(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");setNotice("");
    try {
      const response=await fetch(API_BASE + "/api/admin/staff",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email,departmentId,roleId,jobTitle})});
      const payload=await readApiJson<{message?:string}>(response);
      if(!response.ok) throw new Error(payload.message||"Unable to add staff member.");
      setNotice(payload.message||"Staff record created.");setName("");setEmail("");await loadMembers();
    } catch(reason) {setError(reason instanceof Error?reason.message:"Unable to add staff member.");}
  }
  async function toggleStatus(member:StaffMember) {
    setError("");setNotice("");
    try {
      const status=member.status==="active"?"inactive":"active";
      const response=await fetch(`${API_BASE}/api/admin/staff/${member.id}/status`,{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});
      const payload=await readApiJson<{message?:string}>(response);
      if(!response.ok) throw new Error(payload.message||"Unable to update staff status.");
      setNotice(payload.message||"Staff status updated.");await loadMembers();
    } catch(reason) {setError(reason instanceof Error?reason.message:"Unable to update status.");}
  }
  return <div className="business-staff-layout">
    <section className="business-panel">
      <div className="business-panel-heading"><h2>Staff directory</h2><span>{members.length} records</span></div>
      {loading&&<p>Loading staff records…</p>}
      {members.map((member)=><article className="business-activity" key={member.id}>
        <div><strong>{member.name}</strong><span>{member.jobTitle} · {staffDepartments.find((d)=>d.id===member.departmentId)?.name||member.departmentId}</span><span>{member.email}</span></div>
        <div className="business-staff-actions"><small className={member.status==="active"?"staff-active":"staff-inactive"}>{member.status}</small>{member.status==="active"&&<button type="button" className="button button-outline" onClick={async()=>{setError("");setNotice("");try{const response=await fetch(`${API_BASE}/api/admin/staff/${member.id}/invite`,{method:"POST",credentials:"include"});const payload=await readApiJson<{message?:string}>(response);if(!response.ok)throw new Error(payload.message||"Unable to send invitation.");setNotice(payload.message||"Invitation sent.");}catch(reason){setError(reason instanceof Error?reason.message:"Unable to send invitation.");}}}>Send invitation</button>}<button type="button" className="button button-outline" onClick={()=>void toggleStatus(member)}>{member.status==="active"?"Deactivate":"Reactivate"}</button></div>
      </article>)}
      {!loading&&!members.length&&<p>No staff records yet. Add the first team member using the form.</p>}
    </section>
    <section className="business-panel">
      <h2>Add a staff member</h2>
      <p>Create an internal staff record, then send an invitation from the directory to enable secure portal access.</p>
      <form className="business-staff-form" onSubmit={addMember}>
        <label>Full name<input required minLength={2} maxLength={120} value={name} onChange={(event)=>setName(event.target.value)} /></label>
        <label>Work email<input required type="email" maxLength={254} value={email} onChange={(event)=>setEmail(event.target.value)} /></label>
        <label>Department<select value={departmentId} onChange={(event)=>{const next=staffDepartments.find((d)=>d.id===event.target.value)||staffDepartments[0];setDepartmentId(next.id);setRoleId(next.roles[0].id);setJobTitle(next.roles[0].title);}}>{staffDepartments.map((department)=><option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
        <label>Job role<select value={roleId} onChange={(event)=>{const next=selectedDepartment.roles.find((role)=>role.id===event.target.value)||selectedDepartment.roles[0];setRoleId(next.id);setJobTitle(next.title);}}>{selectedDepartment.roles.map((role)=><option key={role.id} value={role.id}>{role.title}</option>)}</select></label>
        <button className="button button-dark" type="submit">Add staff record <ArrowRight size={15}/></button>
      </form>
      {error&&<p className="admin-error" role="alert">{error}</p>}
      {notice&&<p className="admin-success" role="status">{notice}</p>}
    </section>
  </div>;
}

function BusinessDashboardPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authorization, setAuthorization] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState("overview");

  useEffect(() => {
    let mounted = true;
    fetch(API_BASE + "/api/auth/me", { credentials: "include" })
      .then(async (sessionResponse) => {
        if (sessionResponse.status === 401) return;
        const session = await readApiJson<{ message?: string; user?: { username?: string } }>(sessionResponse);
        if (!sessionResponse.ok) throw new Error(session.message || "Unable to restore administrator session.");
        const leadsResponse = await fetch(API_BASE + "/api/admin/leads?limit=100&offset=0", { credentials: "include" });
        const payload = await readApiJson<{ message?: string; leads?: Lead[] }>(leadsResponse);
        if (!leadsResponse.ok) throw new Error(payload.message || "Unable to load dashboard.");
        if (mounted) {
          setLeads(payload.leads || []);
          setUsername(session.user?.username || "");
          setAuthorization("session");
        }
      })
      .catch((reason) => {
        if (mounted) setError(reason instanceof Error ? reason.message : "Unable to restore administrator session.");
      });
    return () => { mounted = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const loginResponse = await fetch(API_BASE + "/api/auth/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const loginPayload = await readApiJson<{ message?: string }>(loginResponse);
      if (!loginResponse.ok) throw new Error(loginPayload.message || "Sign-in failed.");
      const response = await fetch(API_BASE + "/api/admin/leads?limit=100&offset=0", { credentials: "include" });
      const payload = await readApiJson<{ message?: string; leads?: Lead[] }>(response);
      if (!response.ok) throw new Error(payload.message || "Unable to load dashboard.");
      setLeads(payload.leads || []); setAuthorization("session"); setPassword("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load dashboard."); }
    finally { setLoading(false); }
  }

  const counts = {
    total: leads.length,
    new: leads.filter((lead) => lead.status === "new").length,
    active: leads.filter((lead) => lead.status === "contacted" || lead.status === "qualified").length,
    closed: leads.filter((lead) => lead.status === "closed").length,
  };
  const solutions = [...new Set(leads.map((lead) => lead.solution))].map((solution) => ({ solution, count: leads.filter((lead) => lead.solution === solution).length })).sort((a,b) => b.count-a.count);

  if (!authorization) return (
    <main className="admin-shell"><section className="admin-login"><div className="admin-logo"><Logo /></div><Eyebrow>Business control centre</Eyebrow><h1>Admin dashboard</h1><p>Sign in with the existing lead-dashboard credentials to view live website enquiries and the current business overview.</p><form className="admin-login-form" onSubmit={signIn}><label>Username<input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} /></label><label>Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="button button-dark" disabled={loading}>{loading ? "Signing in…" : "Open dashboard"} <ArrowRight size={16} /></button></form>{error && <p className="admin-error">{error}</p>}<p className="admin-security-note">No demo credentials are provided. Configure the existing ADMIN_USERNAME and ADMIN_PASSWORD environment variables on the server.</p></section></main>
  );

  return (
    <main className="business-admin-shell">
      <aside className="business-sidebar"><Logo /><span className="business-sidebar-label">BUSINESS CONTROL</span>{[["overview","Overview"],["leads","Lead management"],["analytics","Business analytics"],["content","Content management"],["people","Staff & roles"],["tasks","Staff tasks"],["customers","Customer accounts"],["projects","Projects"],["tickets","Support tickets"],["account","Account"]].map(([id,label]) => <button key={id} className={active===id?"active":""} onClick={() => setActive(id)}>{label}</button>)}<button className="business-signout" onClick={async () => {await fetch(API_BASE + "/api/auth/logout", {method:"POST",credentials:"include"});setAuthorization("");setLeads([]);setUsername("");setActive("overview");}}>Sign out</button></aside>
      <section className="business-admin-main">
        <div className="business-admin-top"><div><Eyebrow>Boston Picks · Administration</Eyebrow><h1>{active === "overview" ? "Business overview" : active === "leads" ? "Lead management" : active === "analytics" ? "Business analytics" : active === "content" ? "Content management" : active === "people" ? "People & permissions" : active === "customers" ? "Customer accounts" : active === "tasks" ? "Staff task assignments" : active === "tickets" ? "Support tickets" : active === "account" ? "Account & security" : "Project operations"}</h1><p>Shared Boston Picks PostgreSQL workspace · latest 100 enquiries</p></div><span className="business-live-label">Connected to shared API</span></div>
        {active === "overview" || active === "analytics" ? <><div className="business-kpi-grid">{[["Total leads",counts.total],["New enquiries",counts.new],["In progress",counts.active],["Closed",counts.closed]].map(([label,value])=><article className="business-kpi" key={label}><span>{label}</span><strong>{value}</strong><small>From website enquiries</small></article>)}</div><div className="business-panel"><h2>Enquiries by service</h2>{solutions.length ? solutions.map((item)=><div className="business-bar-row" key={item.solution}><span>{item.solution}</span><div><i style={{width:`${Math.max(4,item.count/Math.max(1,counts.total)*100)}%`}} /></div><b>{item.count}</b></div>) : <p>No enquiry data yet. New contact-form submissions will appear here.</p>}</div><div className="business-panel"><h2>Recent activity</h2>{leads.slice(0,6).map((lead)=><div className="business-activity" key={lead.id}><div><strong>{lead.name}</strong><span>{lead.organisation} · {lead.solution}</span></div><small>{lead.status}</small></div>)}{!leads.length && <p>There are no enquiries to report yet.</p>}</div></> : null}
        {active === "leads" ? <div className="business-panel"><div className="business-panel-heading"><h2>Website enquiries</h2><span>{counts.total} loaded</span></div>{leads.map((lead)=><article className="business-lead-row" key={lead.id}><div><small>{lead.category} · {lead.solution}</small><h3>{lead.name} — {lead.organisation}</h3><p>{lead.email} · {lead.phone}</p><p>{lead.message}</p></div><span className={`lead-pill lead-${lead.status}`}>{lead.status}</span></article>)}{!leads.length && <p>No leads received yet.</p>}</div> : null}
        {active === "content" ? <div className="business-panel"><h2>Website content studio</h2><p>Content management is planned for editable pages, service descriptions, portfolio entries, blog posts, FAQs, SEO metadata and publishing approvals.</p><div className="business-feature-list"><span><FileText size={18}/> Page and landing-page editor</span><span><FileText size={18}/> Blog and insights publishing</span><span><FileText size={18}/> Portfolio and case-study library</span><span><FileText size={18}/> Media library and SEO fields</span><span><FileText size={18}/> Draft, review and publish workflow</span></div><p className="business-module-state">Not connected yet — this section is a planned module, not a live CMS. No content is being falsely shown as saved or published.</p></div> : null}
        {active === "people" ? <StaffManagementPanel /> : null}
        {active === "customers" ? <CustomerAdminPanel /> : null}
        {active === "tasks" ? <StaffTaskAdminPanel /> : null}
        {active === "projects" ? <ProjectOperationsPanel /> : null}
        {active === "tickets" ? <TicketManagementPanel /> : null}
        {active === "account" ? <StaffAccountPanel endpoint="/api/auth/password" accountName={username} /> : null}
        <div className="business-admin-footer"><span><LayoutDashboard size={15}/> Admin preview</span><span>Showing up to 100 enquiries</span></div>
      </section>
    </main>
  );
}

function ContactPage() {
  const page: SitePage = {
    path: "/contact",
    navLabel: "Contact us",
    title: "Contact Boston Picks",
    description:
      "Contact Boston Picks for product demonstrations, government projects, corporate partnerships and research collaborations.",
    eyebrow: "Start a conversation",
    headline: "What technology or business challenge can we help you explore?",
    intro:
      "Tell us a little about your organisation, project or idea. Our team welcomes enquiries about government projects, product demonstrations, corporate partnerships and research collaborations.",
    image: imageOptions.office,
    imageAlt: "Modern corporate workspace representing business collaboration",
    features: [],
    applications: [],
  };
  return (
    <>
      <Seo page={page} />
      <main>
        <section className="contact-hero">
          <div className="page-width contact-hero-grid">
            <div className="contact-intro">
              <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span><span>Contact</span></div>
              <Eyebrow>Contact Boston Picks</Eyebrow>
              <h1>Let’s talk about<br /><em>what’s possible.</em></h1>
              <p>{page.intro}</p>
              <div className="contact-location"><span className="location-icon"><Compass size={18} /></span><div><b>Let’s connect</b><span>Serving organisations and partners</span></div></div>
              <p className="contact-privacy">Your details are used only to respond to your enquiry. We don’t publish customer information or share it as a testimonial.</p>
            </div>
            <div className="contact-form-card">
              <div className="form-card-heading"><Eyebrow>Your enquiry</Eyebrow><h2>Tell us what you’re working on.</h2><p>Fields marked <span>*</span> are required.</p></div>
              <EnquiryForm />
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function NotFound() {
  return (
    <>
      <Seo />
      <main className="not-found page-width">
        <Eyebrow>404 · Page not found</Eyebrow>
        <h1>This path doesn’t lead anywhere.</h1>
        <p>The page may have moved. Let’s get you back to something useful.</p>
        <ButtonLink to="/" variant="dark">Return to home</ButtonLink>
      </main>
    </>
  );
}

function RoutedPage() {
  const location = useLocation();
  const page = pages.find((candidate) => candidate.path === location.pathname);
  if (location.pathname === "/") return <Home />;
  if (location.pathname === "/admin/leads") return <LeadsAdminPage />;
  if (location.pathname === "/admin") return <BusinessDashboardPage />;
  if (location.pathname === "/portal") return <PortalAccessPage />;
  if (location.pathname === "/staff/login" || location.pathname === "/staff/activate") return <StaffPortalPage />;
  if (location.pathname === "/contact") return <ContactPage />;
  if (location.pathname === "/products") return <ProductIndex />;
  if (page) return <DetailPage page={page} />;
  return <NotFound />;
}

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin") || pathname.startsWith("/staff") || pathname === "/portal";

  return (
    <>
      <Analytics />
      <ScrollToTop />
      <ScrollAnimations />
      {!isAdmin && <Header />}
      <Routes>
        <Route path="*" element={<RoutedPage />} />
      </Routes>
      {!isAdmin && <Footer />}
    </>
  );
}