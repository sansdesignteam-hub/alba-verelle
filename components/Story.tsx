import { AT } from "@/lib/content";
import { Picture } from "./Picture";

export function Story() {
  return (
    <section id="story" className="scene late bg-ink" data-at={AT.night}>
      <div className="hand">
        <div className="hand-glow" />
        <Picture
          name="hand-day"
          sizes="(max-width: 760px) 118svh, max(100vw, 179svh)"
          alt=""
          className="contents"
          imgClassName="hand-photo hand-day"
        />
        <Picture
          name="hand-night"
          sizes="(max-width: 760px) 118svh, max(100vw, 179svh)"
          alt="Hand wearing the ring, lit softly from the side"
          className="contents"
          imgClassName="hand-photo hand-night"
        />
      </div>
      <div className="copy text-fg" data-copy>
        <div className="story-copy">
          <h2 className="title font-display">
            It changes with
            <br />
            your day
          </h2>
          <p className="story-text">
            Soft in morning light, <br className="hidden phone:inline" />
            sharp under evening lamps.
          </p>
          <div className="switch" role="group" aria-label="Light">
            <span className="switch-thumb" />
            <button type="button" data-to={AT.day} aria-pressed="false">Day</button>
            <button type="button" data-to={AT.night} aria-pressed="true">Night</button>
          </div>
        </div>
      </div>
    </section>
  );
}
