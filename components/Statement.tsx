import { AT, statement } from "@/lib/content";
import { Lines } from "./Lines";
import { Picture } from "./Picture";

export function Statement() {
  return (
    <section id="statement" className="scene late bg-mist text-ink" data-at={AT.statement}>
      <canvas className="beams" aria-hidden="true" />
      <div className="view">
        <Picture name="night" sizes="max(56vw, 118svh)" alt="Mountains and still water at night" className="view-photo" />
      </div>
      <div className="copy" data-copy>
        <h2 className="idea-title font-display">
          {statement.lines.map((line) => (
            <span key={line}>
              <Lines text={line} />{" "}
            </span>
          ))}
        </h2>
        <p className="idea-text">{statement.text}</p>
        <p className="idea-note idea-note-left" aria-hidden="true">
          The idea
        </p>
        <p className="idea-note idea-note-right" aria-hidden="true">
          Still water, soft light
        </p>
        <div className="card">
          <div className="card-stone">
            <Picture name="ring-stone" sizes="272px" alt="" />
          </div>
          <p>
            {statement.card}
            <br />
            <a href="#details" data-to={AT.stone}>
              See the details
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
