import { AT, mailto } from "@/lib/content";
import { Picture } from "./Picture";

const words = [null, <>You<span className="flourish flourish-small">r</span>s</>, "Now", null];

export function Closing() {
  return (
    <section id="closing" className="scene late bg-mist text-ink" data-at={AT.contact}>
      <div className="bands" aria-hidden="true">
        {words.map((word, i) => (
          <div className={`band band-${i}`} key={i}>
            <Picture name="ring-hero" sizes="(max-width: 1100px) and (orientation: portrait) 132vw, 107svh" alt="" />
            {word && <p className="band-word font-display">{word}</p>}
          </div>
        ))}
      </div>
      <div className="copy" data-copy>
        <h2 className="sr-only">Yours now</h2>
        <p className="closing-text">Have a project of your own in mind? Tell us about it by email.</p>
        <a className="button closing-button" href={mailto("Start a project")}>
          Start a project
        </a>
      </div>
    </section>
  );
}
