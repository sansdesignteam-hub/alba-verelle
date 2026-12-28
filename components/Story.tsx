import { AT } from "@/lib/content";
import { Picture } from "./Picture";

// Large enough for the close-up, when the ring slides on.
const handSizes = "(max-width: 760px) and (orientation: portrait) 150vw, 120svh";
const wornSizes = "(max-width: 760px) and (orientation: portrait) 24vw, 19svh";

export function Story() {
  return (
    <section id="story" className="scene late bg-ink" data-at={AT.night}>
      <div className="hand">
        <div className="hand-glow" />
        <canvas className="hand-motion" aria-hidden="true" />
        <div className="hand-frame">
          <Picture
            name="hand-day"
            sizes={handSizes}
            alt=""
            className="contents"
            imgClassName="hand-photo hand-day"
          />
          <Picture
            name="hand-night"
            sizes={handSizes}
            alt="Hand in evening light, wearing the ring"
            className="contents"
            imgClassName="hand-photo hand-night"
          />
          {/* The band goes around the finger: its lower half is hidden by it, its upper half lies on it. */}
          <div className="finger finger-out">
            <Picture name="ring-worn" sizes={wornSizes} alt="" className="contents" imgClassName="hand-ring" />
          </div>
          <div className="finger finger-on">
            <Picture name="ring-shadow" sizes={wornSizes} alt="" className="contents" imgClassName="hand-ring" />
          </div>
          <div className="finger">
            <Picture name="ring-worn-front" sizes={wornSizes} alt="" className="contents" imgClassName="hand-ring" />
          </div>
        </div>
      </div>
      <canvas className="spotlight" aria-hidden="true" />
      <div className="copy text-fg" data-copy>
        <div className="story-copy">
          <h2 className="title font-display">
            It changes with
            <br />
            your da<span className="flourish">y</span>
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
