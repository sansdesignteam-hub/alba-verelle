import { AT, statement } from "@/lib/content";
import { Lines } from "./Lines";
import { Picture } from "./Picture";

export function Statement() {
  return (
    <section id="statement" className="scene late bg-mist text-ink" data-at={AT.statement}>
      {(["making-hammer", "making-vise"] as const).map((name) => (
        <Picture key={name} name={name} sizes="max(100vw, 178svh)" alt="" className={`making ${name}`} />
      ))}
      <canvas className="beams" aria-hidden="true" />
      <div className="view">
        <Picture name="making-ring" sizes="max(56vw, 96svh)" alt="The finished ring in yellow gold" className="view-photo" />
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
          The ring
        </p>
      </div>
    </section>
  );
}
