import { AT, chapters } from "@/lib/content";
import { Lines } from "./Lines";
import { Picture } from "./Picture";

export function Behind() {
  return (
    <section id="behind" className="scene late bg-ink text-snow" data-at={AT.shape} aria-label="Behind the design">
      <canvas className="strips" aria-hidden="true" />
      <Picture name="ring-band" sizes="50vw" alt="" className="contents" imgClassName="strips-still" />
      <div className="copy" data-copy>
        {chapters.map((chapter) => (
          <div className="chapter" key={chapter.tab}>
            <h2 className="chapter-title font-display">
              <Lines text={chapter.title} />
            </h2>
            <p className="chapter-text">{chapter.text}</p>
          </div>
        ))}
        <div className="tabs step-tabs chapter-tabs text-snow" role="group" aria-label="Behind the design">
          {chapters.map((chapter, i) => (
            <button type="button" key={chapter.tab} data-to={chapter.at} aria-pressed={i === 0}>
              {chapter.tab}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
