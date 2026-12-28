import { AT, golds, mailto } from "@/lib/content";
import { Picture } from "./Picture";

export function Colors() {
  return (
    <section id="colors" className="scene late bg-mist text-ink" data-at={AT.white}>
      <div className="copy" data-copy>
        <h2 className="title colors-title font-display">
          Pick <span className="flourish">y</span>our gold
        </h2>
        {golds.map((gold, i) => (
          <Picture
            key={gold.name}
            name={gold.image}
            sizes="(max-width: 760px) and (orientation: portrait) 94vw, 434px"
            alt={`The ring in ${gold.name.toLowerCase()}`}
            className={`gold gold-${i}`}
          />
        ))}
        <p className="gold-names font-display" aria-hidden="true">
          {golds.map((gold, i) => (
            <span key={gold.name} className={`gold-name gold-name-${i}`}>{gold.name}</span>
          ))}
        </p>
        <div className="tabs gold-tabs" role="group" aria-label="Gold color">
          {golds.map((gold, i) => (
            <button type="button" key={gold.name} data-to={gold.at} aria-pressed={i === 1} className={`gold-tab gold-tab-${i}`}>
              {gold.name.split(" ")[0]}
              <span className="phone:sr-only"> gold</span>
            </button>
          ))}
        </div>
        <a className="button gold-button" id="ask" href={mailto("Ask about this gold (Yellow gold)")}>
          Ask about this gold
        </a>
      </div>
    </section>
  );
}
