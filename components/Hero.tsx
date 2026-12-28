import { AT } from "@/lib/content";
import { Picture } from "./Picture";

export function Hero() {
  return (
    <section id="top" className="scene bg-mist text-ink" data-at={AT.hero}>
      <div className="hero-frame">
        <Picture
          name="hero-plate"
          phone={{ name: "hero-plate-phone", sizes: "82svh" }}
          sizes="max(100vw, 179svh)"
          alt=""
          priority
          className="hero-plate"
        />
        <Picture
          name="ring-hero"
          sizes="(max-width: 760px) 40svh, max(31vw, 55svh)"
          alt="Yellow gold ring with one emerald-cut stone, standing in a beam of light"
          priority
          className="hero-ring"
        />
      </div>
      <div className="copy" data-copy>
        <h1 className="hero-title font-display">
          <span>
            Cut fo<span className="flourish">r</span>
          </span> <span>the light</span>
        </h1>
        <p className="hero-text">One gold ring with one emerald-cut stone.</p>
        <a className="button hero-button" href="#details" data-to={AT.stone}>
          See the details
        </a>
      </div>
    </section>
  );
}
