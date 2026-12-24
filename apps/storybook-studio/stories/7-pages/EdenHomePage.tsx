import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, Card, Cluster, Container, Dialog, EdenMainNavigation, Icon, IconButton, Link, List, ListItem, Media, ProgressBar, Stat } from "@uxms/components-react";
import { DigitalLandscape } from "../5-patterns/eden-mountain-hero/DigitalLandscape.js";
import "./eden-home-page.css";

const LOGO = new URL("../../../../src/assets/brand/logo-h.svg", import.meta.url).href;
const LOGO_MARK = new URL("../../../../src/assets/brand/logomark.svg", import.meta.url).href;
const PHOTOS = {
  sellers: new URL("../../../../src/assets/images/enor-sellers.jpeg", import.meta.url).href,
  buyers: new URL("../../../../src/assets/images/enor-buyers.jpeg", import.meta.url).href,
  coffee: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_768dc463b307798f.jpeg", import.meta.url).href,
  florist: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_3402ae1a9dec5e23.jpeg", import.meta.url).href,
  furniture: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_25aa0f3e98685b92.jpeg", import.meta.url).href,
  crafts: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_aa16bc73a7f37273.jpeg", import.meta.url).href,
  motorcycles: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_5fb0bf42536df1b8.jpeg", import.meta.url).href,
  cars: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_6a0db4eb962b56d2.jpeg", import.meta.url).href,
  books: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_bf96cec661a6eb95.jpeg", import.meta.url).href,
  bakery: new URL("../../../../src/assets/images/enors/Gemini_Generated_Image_53e98abbbfda2e72.jpeg", import.meta.url).href,
};
export const EDEN_HOME_LINKS = {
  browse: "./?path=/story/studio-7-pages-eden-mountain--browse-eno-rs",
  howItWorks: "./?path=/story/studio-7-pages-eden-mountain--how-it-works",
};
const { browse: browseHref, howItWorks: howItWorksHref } = EDEN_HOME_LINKS;
const CATEGORIES = ["Food & Beverage", "Tech", "Media & Entertainment", "Consumer Products", "Industrial", "Manufacturing"];
const METRICS = [
  { label: "Brands", value: 16, precision: 0, prefix: "", suffix: "" },
  { label: "ENORs Listed", value: 308, precision: 0, prefix: "", suffix: "" },
  { label: "Value of Business ENORs", value: 33.6, precision: 1, prefix: "$", suffix: "B" },
];
const LISTINGS: Array<{ id: string; brand: string; territory?: string; originator?: string; image?: string; logo?: string }> = [
  { id: "new-york", brand: "Stage Test Coffee C...", territory: "New York", image: PHOTOS.coffee },
  { id: "belgium", brand: "AYDIN BRAND", territory: "Belgium", image: PHOTOS.crafts },
  { id: "benin", brand: "AYDIN BRAND", territory: "Benin", image: PHOTOS.furniture },
  { id: "placeholder-1", brand: "Listing placeholder", image: PHOTOS.cars },
  { id: "afghanistan", brand: "AYDIN BRAND", territory: "Afghanistan", image: PHOTOS.motorcycles },
  { id: "cambodia", brand: "AYDIN pokopk", territory: "Cambodia", image: PHOTOS.florist },
  { id: "placeholder-2", brand: "Listing placeholder", image: PHOTOS.books },
];
const TESTIMONIAL_DURATION = 15000;
const TESTIMONIAL_IMAGES = [
  new URL("../../../../src/assets/images/testimonials/Gemini_Generated_Image_660a215f0195c35a.jpeg", import.meta.url).href,
  new URL("../../../../src/assets/images/testimonials/Gemini_Generated_Image_4b3ad600f0fc8aa3.jpeg", import.meta.url).href,
  new URL("../../../../src/assets/images/testimonials/Gemini_Generated_Image_7840aed7466187be.jpeg", import.meta.url).href,
  new URL("../../../../src/assets/images/testimonials/Gemini_Generated_Image_ad33cebcf7793500.jpeg", import.meta.url).href,
  new URL("../../../../src/assets/images/testimonials/Gemini_Generated_Image_b31865ef2f376172.jpeg", import.meta.url).href,
];
const TESTIMONIALS: Array<{ quote?: string; name?: string; title?: string; country?: string; image?: string; example?: boolean }> = [
  {
    quote: "As an entrepreneur & venture capitalist I am fascinated by EdenMountain. The platform will provide a brand new way for scale-ups & established businesses to raise funds without diluting the shareholders. At the same time it is creating a whole new class of assets to purchase.",
    title: "Entrepreneur & venture capitalist",
    country: "Germany",
    image: TESTIMONIAL_IMAGES[0],
  },
  { quote: "A clearer view of non-operating rights can help businesses explore new possibilities.", example: true, image: TESTIMONIAL_IMAGES[1] },
  { quote: "Exploring opportunities across different markets starts with understanding the rights available.", example: true, image: TESTIMONIAL_IMAGES[2] },
  { quote: "Thinking differently about unused rights can open up new conversations about growth.", example: true, image: TESTIMONIAL_IMAGES[3] },
  { quote: "A dedicated marketplace can make it easier to discover opportunities and consider their potential.", example: true, image: TESTIMONIAL_IMAGES[4] },
];
const AUDIENCES = [
  {
    id: "for-sellers",
    label: "For Sellers",
    title: "Transform unused assets into capital",
    subtitle: "Turn dormant Non-Operating Rights into capital for your next stage of growth, while maintaining ownership and protecting the integrity of your brand.",
    image: PHOTOS.sellers,
    benefits: [
      { text: "Raise capital without debt, nor interest.", icon: "lucide:hand-coins" },
      { text: "Finance growth without selling shares or diluting ownership.", icon: "lucide:trending-up" },
      { text: "Maintain brand integrity and ownership.", icon: "lucide:shield-check" },
      { text: "Set prices and list assets for free.", icon: "lucide:tags" },
      { text: "No negotiations, no expensive legal fees – just streamlined transactions with standard-form English law agreements.", icon: "lucide:file-check" },
    ],
  },
  {
    id: "for-buyers",
    label: "For Buyers",
    title: "Secure limited, sought-after assets early",
    subtitle: "Explore Non-Operating Rights in successful trends and emerging markets. Gain a competitive edge and take the first step towards your next venture.",
    image: PHOTOS.buyers,
    benefits: [
      { text: "Gain a competitive edge with exclusive ownership of these unique assets.", icon: "lucide:key-round" },
      { text: "Take the first step towards your next venture.", icon: "lucide:rocket" },
      { text: "Browse listings anonymously & for free.", icon: "lucide:search" },
      { text: "Easily resell your assets on the EdenMountain platform.", icon: "lucide:refresh-cw" },
    ],
  },
];
const PROTOTYPE_DESTINATIONS: Record<string, string> = {
  login: "Login", register: "Register", about: "About EdenMountain", press: "Press",
  contact: "Contact EdenMountain", faq: "FAQs", support: "Support", guides: "Guides", team: "The team",
  privacy: "Privacy policy", terms: "Terms and conditions", disclaimer: "Disclaimer",
  "transfer-agreement": "Transfer Agreement", instagram: "Instagram", linkedin: "LinkedIn", facebook: "Facebook",
};
const DEPTH_LINKS = [
  { label: "How it works", href: howItWorksHref, icon: "lucide:book-open", description: "Learn how ENORs can be bought and sold.", target: "_top" as const },
  { label: "FAQ", href: "#faq", icon: "status.help", description: "Find answers to common questions." },
  { label: "Support", href: "#support", icon: "lucide:headset", description: "Explore help with using the platform." },
  { label: "Contact Us", href: "#contact", icon: "object.mail", description: "Get in touch with the EdenMountain team." },
];

function MarketplaceMetrics() {
  const metricsRef = useRef<HTMLDivElement>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    const metrics = metricsRef.current;
    if (!metrics) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!reducedMotion.matches) setRolling(true);
    }, { threshold: 0.25 });
    const handleMotionChange = () => {
      if (reducedMotion.matches) {
        observer.disconnect();
        setRolling(false);
      }
    };
    observer.observe(metrics);
    reducedMotion.addEventListener("change", handleMotionChange);
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <div ref={metricsRef} className="eden-homepage__metrics" aria-label="Marketplace metrics">
      {METRICS.map(metric => {
        const format = (value: number) => `${metric.prefix}${value.toFixed(metric.precision)}${metric.suffix}`;
        const value = format(metric.value);
        return (
          <div key={metric.label} className="eden-homepage__metric" role="group" aria-label={`${metric.label}: ${value}`} data-rolling={rolling || undefined}>
            <Stat label={metric.label} value={value} delta="" comparison="" aria-hidden="true" />
            {rolling && <span className="eden-homepage__metric-roll" dir="ltr" aria-hidden="true" onAnimationEnd={() => setRolling(false)}>
              {[...value].map((character, index) => {
                if (!/^\d$/.test(character)) return <span key={index}>{character}</span>;
                return (
                  <span key={index} className="eden-homepage__metric-digit">
                    <span className="eden-homepage__metric-reel">
                      {Array.from({ length: 3 }, (_, digit) => <span key={digit}>{(Number(character) + 8 + digit) % 10}</span>)}
                    </span>
                  </span>
                );
              })}
            </span>}
          </div>
        );
      })}
    </div>
  );
}

function TestimonialCarousel() {
  const sectionRef = useRef<HTMLElement>(null);
  const elapsedRef = useRef(0);
  const rotationDescriptionId = useId();
  const [elapsed, setElapsed] = useState(0);
  const [rotationRequested, setRotationRequested] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(() => !document.hidden);
  const [{ index: testimonialIndex, direction: testimonialDirection, exitingIndex }, setTestimonial] = useState<{
    index: number;
    direction: "previous" | "next" | null;
    exitingIndex: number | null;
  }>({ index: 0, direction: null, exitingIndex: null });
  const testimonial = TESTIMONIALS[testimonialIndex];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting === true));
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const updateVisibility = () => setDocumentVisible(!document.hidden);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      if (motion.matches) setRotationRequested(false);
    };
    document.addEventListener("visibilitychange", updateVisibility);
    motion.addEventListener("change", updateMotion);
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      motion.removeEventListener("change", updateMotion);
    };
  }, []);

  const rotating = rotationRequested && visible && documentVisible && !hovered;
  useEffect(() => {
    if (exitingIndex === null) return;
    const timer = window.setTimeout(() => {
      setTestimonial(current => ({ ...current, exitingIndex: null }));
    }, 750);
    return () => window.clearTimeout(timer);
  }, [testimonialIndex, exitingIndex]);

  useEffect(() => {
    if (!rotating) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsedRef.current += now - last;
      last = now;
      if (elapsedRef.current >= TESTIMONIAL_DURATION) {
        elapsedRef.current = 0;
        setElapsed(0);
        setTestimonial(current => ({ index: (current.index + 1) % TESTIMONIALS.length, direction: "next", exitingIndex: current.index }));
      } else {
        setElapsed(elapsedRef.current);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [rotating]);

  if (!testimonial) throw new Error(`Invalid testimonial index: ${testimonialIndex}`);
  const changeTestimonial = (step: -1 | 1) => {
    setRotationRequested(false);
    elapsedRef.current = 0;
    setElapsed(0);
    setTestimonial(current => ({
      index: (current.index + TESTIMONIALS.length + step) % TESTIMONIALS.length,
      direction: step === 1 ? "next" : "previous",
      exitingIndex: current.index,
    }));
  };

  return (
    <section ref={sectionRef} className="eden-homepage__section eden-homepage__testimonial" aria-labelledby="eden-testimonials-title" aria-roledescription="carousel" data-direction={testimonialDirection ?? undefined}>
      <div className="eden-homepage__testimonial-copy"
        onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
        onPointerLeave={event => { if (event.pointerType === "mouse") setHovered(false); }}
        onFocusCapture={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setRotationRequested(false);
        }}>
        <p className="eden-homepage__eyebrow">Testimonials</p>
        <h2 id="eden-testimonials-title">A new perspective on value.</h2>
        <div className="eden-homepage__testimonial-slides" aria-live={rotating ? "off" : "polite"} aria-atomic="true">
          {TESTIMONIALS.map((item, index) => (
            <div key={index} className="eden-homepage__testimonial-slide" role="group" aria-roledescription="slide"
              aria-label={`${index + 1} of ${TESTIMONIALS.length}`} aria-hidden={index !== testimonialIndex}
              data-active={index === testimonialIndex || undefined} data-exiting={index === exitingIndex || undefined}>
              {item.quote
                ? <blockquote>“{item.quote}”</blockquote>
                : <p className="eden-homepage__testimonial-placeholder">Testimonial {index + 1} not supplied</p>}
              <p className="eden-homepage__testimonial-author">
                {item.example && "Illustrative example · "}{item.name ?? "Name not supplied"}{item.title && ` · ${item.title}`}
              </p>
              <p className="eden-homepage__testimonial-country">{item.country ?? "Country not supplied"}</p>
            </div>
          ))}
        </div>
        <div className="eden-homepage__testimonial-navigation">
          <p id={rotationDescriptionId} className="eden-homepage__visually-hidden">Focusing or using the arrows stops automatic rotation. Reload the page to restart it.</p>
          <div className="eden-homepage__testimonial-controls">
            <IconButton appearance="outline" iconStart="action.arrow-back" label="Previous testimonial" aria-describedby={rotationDescriptionId} title="Using the arrows stops automatic rotation." onClick={() => changeTestimonial(-1)} />
            <IconButton appearance="outline" iconStart="action.arrow-forward" label="Next testimonial" aria-describedby={rotationDescriptionId} title="Using the arrows stops automatic rotation." onClick={() => changeTestimonial(1)} />
            <span aria-hidden="true">{testimonialIndex + 1} / {TESTIMONIALS.length}</span>
            <ProgressBar className="eden-homepage__testimonial-progress" label={rotationRequested ? "Time until next testimonial" : "Automatic testimonial rotation stopped"} value={Math.min(100, Math.floor(elapsed / TESTIMONIAL_DURATION * 100))} showValue={false} size="sm" />
          </div>
        </div>
      </div>
      <div key={testimonialIndex} className="eden-homepage__testimonial-media-frame">
        <Media className="eden-homepage__testimonial-media" mediaSrc={testimonial.image} mediaAspect="3:4" mediaAlt=""
          overlayContent={<span className="eden-homepage__stock-label">Illustrative image, not the author</span>} />
      </div>
    </section>
  );
}

function SuccessStory() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let frame = 0;
    const updateZoom = () => {
      frame = 0;
      const bounds = section.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (window.innerHeight - bounds.top) / (window.innerHeight + bounds.height)));
      section.style.setProperty("--eden-story-scale", String(1 + progress * 0.08));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateZoom);
    };
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(section);
    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true, capture: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <section ref={sectionRef} className="eden-homepage__section eden-homepage__success" aria-labelledby="eden-success-title">
      <div className="eden-homepage__success-backdrop" aria-hidden="true">
        <Media className="eden-homepage__success-media" mediaSrc={PHOTOS.bakery} mediaAlt="" />
      </div>
      <div className="eden-homepage__success-copy">
        <p className="eden-homepage__eyebrow">Buyer <span className="eden-homepage__story-image-note">· Illustrative image</span></p>
        <h2 id="eden-success-title">Success story</h2>
        <blockquote>“I have always wanted to find a way to derive value from the growth of companies that have something unique to offer. With EdenMountain, this is done in an excellent frictionless manner that is win-win for all. The ENOR is the best new invention for the ignition of innovation, finance, and commerce across the globe.”</blockquote>
        <p className="eden-homepage__testimonial-author">International institutional and private investor.</p>
        <p className="eden-homepage__testimonial-country">Success Story: Buyer, bought multiple ENORs in Japan, the UAE, and the Kingdom of Saudi Arabia.</p>
      </div>
    </section>
  );
}

function NoraOrb() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) {
      console.error("Unable to initialize the Nora particle canvas.");
      return;
    }

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
    const styles = getComputedStyle(context.canvas);
    const colors = context.createLinearGradient(0, 0, 0, 144);
    for (const [stop, shade] of [[0, 400], [0.3, 50], [0.56, 300], [0.8, 500], [1, 200]] as const) {
      const color = styles.getPropertyValue(`--uxms-brand-accent-${shade}`).trim();
      if (!CSS.supports("color", color)) {
        console.error(`Nora orb requires a valid brand accent ${shade} color.`);
        return;
      }
      colors.addColorStop(stop, color);
    }
    context.fillStyle = colors;

    const draw = (time: number) => {
      context.clearRect(0, 0, 144, 144);
      const sway = Math.cos(time);
      const lift = Math.sin(time);
      // Project a rippling sphere in two passes so the far side shows through the dots.
      for (const side of [-1, 1]) {
        context.globalAlpha = side < 0 ? 0.16 : 1;
        context.beginPath();
        for (let row = 1; row < 24; row++) {
          const latitude = row * Math.PI / 24;
          const y = Math.cos(latitude);
          const ring = Math.sin(latitude);
          for (let column = 0; column < 24; column++) {
            const longitude = (column + 0.5) * Math.PI / 24;
            const x = ring * Math.cos(longitude);
            const z = side * ring * Math.sin(longitude);
            // Opposite dots share a radius and move in opposite directions around the fixed center.
            const radius = 59 + 1.6 * Math.cos(5 * x + 2 * y) * Math.sin(time + 3 * z)
              + 0.8 * Math.cos(6 * y - 3 * x) * Math.cos(time - 4 * z);
            const px = 72 + x * radius + z * 4 * Math.sin(3 * y) * sway;
            const py = 72 + y * radius + z * 4 * Math.sin(3 * x) * lift;
            const dot = 1.2 + 0.7 * ring;
            context.moveTo(px + dot, py);
            context.arc(px, py, dot, 0, 2 * Math.PI);
          }
        }
        context.fill();
      }
    };

    let frame = 0;
    let lastTime = 0;
    const animate = (now: number) => {
      if (now - lastTime >= 1000 / 30) {
        draw(now * 0.0007);
        lastTime = now;
      }
      frame = requestAnimationFrame(animate);
    };
    const synchronize = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      if (motion.matches) frame = requestAnimationFrame(animate);
      else draw(0);
    };
    synchronize();
    motion.addEventListener("change", synchronize);
    document.addEventListener("visibilitychange", synchronize);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", synchronize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, []);

  return <canvas ref={canvasRef} className="eden-homepage__nora-orb" width={144} height={144} aria-hidden="true" />;
}

export function EdenHomePage({ footer }: { footer: ReactNode }) {
  const pageRef = useRef<HTMLDivElement>(null);
  const cursorGlowRef = useRef<HTMLDivElement>(null);
  const [destination, setDestination] = useState<string | null>(null);
  useEffect(() => {
    const page = pageRef.current;
    const glow = cursorGlowRef.current;
    if (!page || !glow) return;
    const enabled = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
    let active = false;
    let frame = 0;
    let lastTime = 0;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;

    const draw = () => { glow.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`; };
    const hide = () => {
      active = false;
      glow.removeAttribute("data-visible");
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    };
    const animate = (time: number) => {
      const elapsed = lastTime ? Math.min(time - lastTime, 64) : 16;
      lastTime = time;
      const ease = 1 - Math.exp(-elapsed / 380);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      if (Math.hypot(targetX - x, targetY - y) < 0.25) {
        x = targetX;
        y = targetY;
        draw();
        frame = 0;
        lastTime = 0;
      } else {
        draw();
        frame = window.requestAnimationFrame(animate);
      }
    };
    const move = (event: PointerEvent) => {
      if (!enabled.matches || document.hidden || event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!active) {
        active = true;
        x = targetX;
        y = targetY;
        draw();
        glow.setAttribute("data-visible", "");
      } else if (!frame) {
        frame = window.requestAnimationFrame(animate);
      }
    };
    const visibilityChanged = () => { if (document.hidden) hide(); };
    const preferencesChanged = () => { if (!enabled.matches) hide(); };
    page.addEventListener("pointermove", move);
    page.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", visibilityChanged);
    enabled.addEventListener("change", preferencesChanged);
    return () => {
      page.removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", visibilityChanged);
      enabled.removeEventListener("change", preferencesChanged);
      hide();
    };
  }, []);
  useEffect(() => {
    const update = () => setDestination(PROTOTYPE_DESTINATIONS[window.location.hash.slice(1)] ?? null);
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const closeDestination = () => {
    setDestination(null);
    if (PROTOTYPE_DESTINATIONS[window.location.hash.slice(1)]) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  };

  return (
    <div ref={pageRef} id="top" className="eden-page eden-editorial eden-homepage">
      <div className="eden-homepage__cursor-light" aria-hidden="true">
        <div ref={cursorGlowRef} className="eden-homepage__cursor-glow" />
      </div>
      <EdenMainNavigation
        logoSrc={LOGO}
        logoMarkSrc={LOGO_MARK}
        items={[
          { id: "enors", label: "ENORs", href: "#enors" },
          { id: "how-it-works", label: "How it works", href: "#what-is-enor" },
          { id: "about", label: "About us", href: "#platform-depth" },
          { id: "press", label: "Press", href: "#press" },
        ]}
      />
      <main aria-label="Homepage content">
        <DigitalLandscape />
        <Container containerWidth="xl" className="eden-homepage__content">
        <section id="what-is-enor" className="eden-homepage__section eden-homepage__section--enor" aria-labelledby="eden-enor-title">
          <div className="eden-homepage__explanation">
            <div className="eden-homepage__enor-heading">
              <p className="eden-homepage__eyebrow">A new asset class</p>
              <h2 id="eden-enor-title">A pathway to capital without debt, dilution, or liabilities</h2>
              <Link href={howItWorksHref} target="_top" label="Find out more" className="eden-homepage__action" underline="none" />
            </div>
            <div className="eden-homepage__prose">
              <p>Every business possesses these Non-Operating Rights, yet they are often unaware of them and will rarely ever use them. These latent assets have remained hidden, unrecognised, and unmonetised—until now. The ability to transact Non-Operating Rights has opened new avenues for businesses.</p>
              <p>For Sellers, it means converting dormant assets into capital to propel growth.</p>
              <p>For Buyers, it presents an opportunity to partake in successful trends and emerging markets. With the advent of ENOR transactions, EdenMountain's marketplace facilitates global monetisation of assets, expansion of market share, and exploration of growth opportunities for both Sellers and Buyers.</p>
            </div>
          </div>
        </section>

        {AUDIENCES.map(audience => (
          <section key={audience.id} id={audience.id}
            className={`eden-homepage__section eden-homepage__audience${audience.id === "for-buyers" ? " eden-homepage__audience--reverse" : ""}`}
            aria-labelledby={`${audience.id}-title`}>
            <div className="eden-homepage__audience-copy">
              <p className="eden-homepage__eyebrow">{audience.label}</p>
              <h2 id={`${audience.id}-title`}>{audience.title}</h2>
              <p className="eden-homepage__audience-subtitle">{audience.subtitle}</p>
              <List ordered={false} divided gap="spacing.md" className="eden-homepage__benefits" aria-label={`Benefits ${audience.label.toLowerCase()}`}>
                {audience.benefits.map(benefit => <ListItem key={benefit.text} label={benefit.text} iconStart={benefit.icon} iconWeight="light" />)}
              </List>
              <Button className="eden-homepage__audience-cta" size="lg" label="Register" onClick={() => setDestination("Register")} />
            </div>
            <Media className="eden-homepage__audience-media" mediaSrc={audience.image} mediaAspect="3:4" mediaAlt=""
              overlayContent={<span className="eden-homepage__stock-label">Illustrative image</span>} />
          </section>
        ))}

        <section id="enors" className="eden-homepage__section" aria-labelledby="eden-featured-title">
          <MarketplaceMetrics />
          <div className="eden-homepage__section-head">
            <p className="eden-homepage__eyebrow">The marketplace</p>
            <h2 id="eden-featured-title">Featured ENORs</h2>
            <div className="eden-homepage__section-support">
              <p>Explore our latest selection of ENORs, expertly curated vetted by our industry leading team, and discover exclusive opportunities spanning across a variety of industries.</p>
              <Link href={browseHref} target="_top" className="eden-homepage__title-link uxms-link--expand" underline="none">
                Browse all ENORs <Icon name="action.arrow-forward" size="1em" />
              </Link>
            </div>
          </div>
          <nav className="eden-homepage__categories" aria-label="Browse ENORs by industry">
            {CATEGORIES.map(category => <Link key={category} href={browseHref} target="_top" label={category} aria-label={`Browse ${category} ENORs`} underline="none" />)}
          </nav>
          <div className="eden-homepage__listings" role="region" aria-label="Featured ENORs, scroll horizontally" tabIndex={0}>
            {LISTINGS.map(listing => (
              <div key={listing.id} className="eden-homepage__listing-item">
                <Media className="eden-homepage__listing-glow" mediaSrc={listing.image} mediaAspect="3:4" mediaAlt="" aria-hidden="true" />
                <Card className="eden-homepage__listing" media mediaSrc={listing.image} mediaAspect="3:4" mediaAlt="" contentPlacement="overlay" overlayType="gradient" overlayOpacity={100} interactive={Boolean(listing.territory)} href={listing.territory ? browseHref : undefined} target="_top" ctaVariant="none" title={listing.brand}
                  mediaBadges={<span className="eden-homepage__stock-label">Illustrative image</span>}
                  leading={<Media className="eden-homepage__brand-media" mediaSrc={listing.logo} mediaAspect="1:1" mediaAlt="" />}>
                  <p className="eden-homepage__origin">{listing.originator ? `Originator · ${listing.originator}` : "Originator not supplied"}</p>
                  <p className="eden-homepage__territory">{listing.territory ?? "Territory not supplied"}</p>
                </Card>
              </div>
            ))}
            <Link href={browseHref} target="_top" label="Browse all ENORs" className="eden-homepage__browse-all" underline="none" />
          </div>
        </section>

        <TestimonialCarousel />

        <SuccessStory />

        <section id="platform-depth" className="eden-homepage__section" aria-labelledby="eden-depth-title">
          <h2 id="eden-depth-title">EdenMountain in depth</h2>
          <div className="eden-homepage__depth">
            {DEPTH_LINKS.map(({ label, href, icon, target, description }) => (
              <Card key={label} className="eden-homepage__depth-card" surface="surface.glass" media={false} interactive href={href} target={target}
                ctaVariant="none" titleLevel="h3" leading={<Icon name={icon} size="2xl" weight="light" />}
                title={<>{label}<Icon name="action.arrow-forward" size="lg" /></>}>
                <p>{description}</p>
              </Card>
            ))}
          </div>
        </section>
        </Container>
      </main>
      <Container containerWidth="xl" className="eden-homepage__content eden-homepage__footer">{footer}</Container>
      <Button className="eden-homepage__nora" appearance="solid" onClick={() => setDestination("Ask Nora")}>
        <span className="eden-homepage__nora-label"><span>Ask Nora</span></span>
        <NoraOrb />
      </Button>
      <Dialog open={destination !== null} onClose={closeDestination} title={destination ?? ""} dismissible description="This service is not connected in the prototype.">
        <p>Explore the available marketplace and platform previews below.</p>
        <Cluster gap="spacing.md">
          <Link href={browseHref} target="_top" label="Browse ENORs" />
          <Link href={howItWorksHref} target="_top" label="How it works" />
        </Cluster>
      </Dialog>
    </div>
  );
}
