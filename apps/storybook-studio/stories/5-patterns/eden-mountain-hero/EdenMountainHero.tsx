import { useEffect, useRef, type CSSProperties } from "react";
import { DottedWorldMap } from "./DottedWorldMap.js";
import { ContourWorldMap } from "./ContourWorldMap.js";
import { DigitalLandscape } from "./DigitalLandscape.js";
import { CITIES } from "./cities.js";
import "./eden-mountain-hero.css";

const SKY = new URL("../../../../../src/assets/images/graphic-sky.jpeg", import.meta.url).href;
const CLOUDS = new URL("../../../../../src/assets/images/graphic-clouds.webp", import.meta.url).href;
const MOUNTAIN = new URL("../../../../../src/assets/images/graphic-mountain.webp", import.meta.url).href;
const MOUNTAIN_FRONT = new URL("../../../../../src/assets/images/graphic-mountain-front.webp", import.meta.url).href;
const WORLD_LAND = new URL("../../../../../src/assets/images/world-land.svg", import.meta.url).href;

function cityStyle(city: (typeof CITIES)[number], index: number): CSSProperties & { "--eden-city-delay": string } {
  return {
    left: `${(city.longitude + 180) / 360 * 100}%`,
    top: `${(85 - city.latitude) / 145 * 100}%`,
    "--eden-city-delay": `${index * 0.65}s`,
  };
}

export function EdenMountainHero({ mapVariant = "perspective", sceneVariant = "mountain-map" }: {
  mapVariant?: "perspective" | "dotted" | "contour";
  sceneVariant?: "mountain-map" | "digital-landscape";
}) {
  return sceneVariant === "digital-landscape" ? <DigitalLandscape /> : <MountainMapHero mapVariant={mapVariant} />;
}

function MountainMapHero({ mapVariant }: { mapVariant: "perspective" | "dotted" | "contour" }) {
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    let parent = hero.parentElement;
    while (parent && !/(auto|scroll|overlay)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement;
    if (parent === document.body || parent === document.documentElement) parent = null;
    const target = parent ?? window;
    let frame = 0;

    const update = () => {
      frame = 0;
      const viewportHeight = parent ? parent.clientHeight : window.innerHeight;
      const viewportTop = parent ? parent.getBoundingClientRect().top + parent.clientTop : 0;
      const distance = Math.max(1, hero.offsetHeight - viewportHeight);
      const progress = Math.max(0, Math.min(1, (viewportTop - hero.getBoundingClientRect().top) / distance));
      hero.style.setProperty("--eden-hero-progress", String(progress));
      hero.toggleAttribute("data-map-settled", progress >= 0.995);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      target.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section ref={heroRef} className="eden-home__hero" aria-label="Mountain-to-map hero">
      <div className="eden-home__stage">
        <div className="eden-home__scene" aria-hidden="true">
          <img className="eden-home__sky" src={SKY} alt="" />
          <div className="eden-home__cloud-layer">
            <img className="eden-home__clouds" src={CLOUDS} alt="" />
            <img className="eden-home__clouds eden-home__clouds--alternate" src={CLOUDS} alt="" />
          </div>
          <img className="eden-home__mountain" src={MOUNTAIN} alt="" />
          <img className="eden-home__mountain-front" src={MOUNTAIN_FRONT} alt="" />
        </div>
        <div className={`eden-home__world${mapVariant !== "perspective" ? ` eden-home__world--${mapVariant}` : ""}`} role="img" aria-label={`Illustrative world map featuring ${CITIES.map(city => city.name).join(", ")}.`}>
          <div className="eden-home__world-motion" aria-hidden="true">
            <div className="eden-home__world-plane">
              {mapVariant === "contour" ? (
                <ContourWorldMap landSrc={WORLD_LAND} />
              ) : mapVariant === "dotted" ? (
                <DottedWorldMap landSrc={WORLD_LAND} />
              ) : (
                <img className="eden-home__world-land" src={WORLD_LAND} alt="" />
              )}
              {CITIES.map((city, index) => (
                <span
                  className="eden-home__city"
                  key={city.name}
                  style={cityStyle(city, index)}
                >
                  <span className="eden-home__city-name">{city.name}</span>
                  <span className="eden-home__city-stem" />
                  <span className="eden-home__city-dot" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
