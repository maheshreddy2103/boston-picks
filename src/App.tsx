const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const CUSTOMER_PORTAL_URL = (import.meta.env.VITE_CUSTOMER_APP_URL || "https://maheshreddy2103.github.io/Boston-customer/").replace(/\/?$/, "/");
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  LayoutDashboard,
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
import { UnifiedAdminWorkspace, type WorkspaceUser } from "./AdminWorkspace";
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
          <Link to="/portal">Portal</Link>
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


function StaffActivatePage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isReset = params.get("reset") === "1";
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (password !== confirm) { setError("The passwords do not match."); return; }
    setLoading(true);
    try {
      const endpoint = isReset ? "/api/auth/reset-password" : "/api/staff/auth/activate";
      const body = isReset ? { token, newPassword: password } : { token, password };
      const response = await fetch(API_BASE + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await readApiJson<{ message?: string }>(response);
      if (!response.ok) throw new Error(payload.message || "Request failed.");
      setNotice(payload.message || "Password saved. You can now sign in to the Admin Workspace.");
      setToken("");
      setPassword("");
      setConfirm("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to complete request.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="portal-access page-width">
      <section className="admin-login">
        <div className="admin-logo"><Logo /></div>
        <Eyebrow>{isReset ? "Password reset" : "Invitation activation"}</Eyebrow>
        <h1>{isReset ? "Reset your password" : "Activate your employee account"}</h1>
        <p>{isReset ? "Enter your reset token and choose a new password (14+ characters)." : "Use the invitation token sent by your administrator to activate your Admin Workspace access."}</p>
        <form className="admin-login-form" onSubmit={submit}>
          <label>{isReset ? "Reset token" : "Invitation token"}<input required value={token} onChange={(e) => setToken(e.target.value)} /></label>
          <label>New password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <label>Confirm password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
          <button className="button button-dark" disabled={loading}>{loading ? "Saving…" : isReset ? "Reset password" : "Activate account"} <ArrowRight size={16} /></button>
        </form>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {notice && <p className="admin-success" role="status">{notice}</p>}
        <p className="admin-security-note">Already activated? <Link to="/admin" style={{ color: "#e5623e", textDecoration: "underline" }}>Sign in to the Admin Workspace</Link>.</p>
      </section>
    </main>
  );
}

function PortalAccessPage() {
  return (
    <>
      <Seo />
      <main className="portal-access page-width">
        <div className="portal-access-heading"><Eyebrow>Boston Picks</Eyebrow><h1>Choose your workspace.</h1><p>Visitors and customers can access the separate Customer Portal. Authorized employees and administrators sign in to the integrated Admin Workspace.</p></div>
        <div className="portal-choice-grid">
          <article className="portal-choice"><span className="portal-choice-icon"><LayoutDashboard size={25} /></span><small>FOR ADMINISTRATORS &amp; AUTHORIZED STAFF</small><h2>Admin Workspace</h2><p>Role-protected dashboard for enquiries, customers, projects, tasks, documents, finance, content, reports and settings.</p><Link className="button button-dark" to="/admin">Open Admin Workspace <ArrowRight size={15}/></Link><span className="portal-coming">Permission-based access</span></article>
          <article className="portal-choice"><span className="portal-choice-icon"><Compass size={25} /></span><small>FOR INVITED CUSTOMERS</small><h2>Customer Portal</h2><p>Separate customer application for tracking projects, milestones, documents, invoices and support conversations.</p><a className="button button-outline" href={CUSTOMER_PORTAL_URL}>Go to Customer Portal <ArrowUpRight size={15}/></a><span className="portal-coming">Invitation-only · External app</span></article>
        </div>
        <p className="portal-security-note">Public self-registration is disabled for both employees and customers. Accounts are created only by authorized administrators.</p>
      </main>
    </>
  );
}

function BusinessDashboardPage() {
  const [mode, setMode] = useState<"admin" | "staff" | "forgot">("admin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [modules, setModules] = useState<Array<{ id: string; label: string }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function restore() {
    const res = await fetch(API_BASE + "/api/workspace/me", { credentials: "include" });
    if (res.status === 401) return;
    const payload = await readApiJson<{ user?: WorkspaceUser; modules?: Array<{ id: string; label: string }>; message?: string }>(res);
    if (!res.ok || !payload.user) throw new Error(payload.message || "Unable to restore session.");
    setUser(payload.user);
    setModules(payload.modules || []);
  }

  useEffect(() => {
    restore().catch((reason) => {
      setError(reason instanceof Error ? reason.message : "Unable to restore workspace session.");
    });
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (mode === "forgot") {
        const res = await fetch(API_BASE + "/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: identifier }),
        });
        const payload = await readApiJson<{ message?: string }>(res);
        setNotice(payload.message || "If an active account matches that email, a reset link has been sent.");
        setLoading(false);
        return;
      }
      const endpoint = mode === "admin" ? "/api/auth/login" : "/api/staff/auth/login";
      const body = mode === "admin" ? { username: identifier, password } : { email: identifier, password };
      const res = await fetch(API_BASE + endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await readApiJson<{ message?: string }>(res);
      if (!res.ok) throw new Error(payload.message || "Sign-in failed.");
      setPassword("");
      await restore();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    await fetch(API_BASE + (user?.accountType === "staff" ? "/api/staff/auth/logout" : "/api/auth/logout"), {
      method: "POST",
      credentials: "include",
    });
    setUser(null);
    setModules([]);
    setIdentifier("");
    setPassword("");
  }

  if (user) {
    return <UnifiedAdminWorkspace user={user} modules={modules} onSignOut={() => void signOut()} />;
  }

  return (
    <main className="admin-shell">
      <section className="admin-login">
        <div className="admin-logo"><Logo /></div>
        <Eyebrow>Protected internal access</Eyebrow>
        <h1>{mode === "forgot" ? "Reset password" : "Admin Workspace"}</h1>
        <p>{mode === "forgot" ? "Enter your registered work email to receive a password reset link." : "Sign in with your administrator or authorized employee account. Public registration is disabled."}</p>
        {mode !== "forgot" && (
          <div className="ws-login-tabs" role="tablist">
            <button type="button" className={mode === "admin" ? "active" : ""} onClick={() => { setMode("admin"); setError(""); setNotice(""); }}>Administrator</button>
            <button type="button" className={mode === "staff" ? "active" : ""} onClick={() => { setMode("staff"); setError(""); setNotice(""); }}>Employee / Staff</button>
          </div>
        )}
        <form className="admin-login-form" onSubmit={signIn}>
          <label>{mode === "admin" ? "Administrator username" : "Work email"}
            <input required type={mode === "admin" ? "text" : "email"} autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
          </label>
          {mode !== "forgot" && (
            <label>Password
              <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          <button className="button button-dark" disabled={loading}>
            {loading ? "Please wait…" : mode === "forgot" ? "Send reset link" : "Open Admin Workspace"} <ArrowRight size={16} />
          </button>
        </form>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {notice && <p className="admin-success" role="status">{notice}</p>}
        <p className="admin-security-note">
          {mode === "forgot" ? (
            <button type="button" className="ws-link-btn" onClick={() => { setMode("staff"); setNotice(""); setError(""); }}>Back to sign in</button>
          ) : (
            <button type="button" className="ws-link-btn" onClick={() => { setMode("forgot"); setNotice(""); setError(""); }}>Forgot employee password?</button>
          )}
        </p>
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
  if (location.pathname === "/staff/login") return <BusinessDashboardPage />;
  if (location.pathname === "/staff/activate") return <StaffActivatePage />;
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