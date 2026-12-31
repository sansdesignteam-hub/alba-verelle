import { AT } from "@/lib/content";
import { Picture } from "./Picture";

export function Worn() {
  return (
    <>
      <section id="worn" className="scene late text-ink" data-at={AT.worn}>
        <Picture name="silk-ivory" sizes="max(100vw, 160svh)" alt="" className="silk" />
        <canvas className="silk-motion" aria-hidden="true" />
        <div className="copy" data-copy>
          <h2 className="worn-title font-display">
            Made to be <br className="hidden phone:inline" />
            <span className="flourish">Y</span>ours
          </h2>
        </div>
        {/* The hand lies over the words; the journey moves its canvas in here */}
        <div className="worn-hand">
          <div className="worn-frame">
            <Picture
              name="hand-worn"
              sizes="(max-width: 1100px) and (orientation: portrait) 166svh, 313svh"
              alt="A hand resting on ivory silk, wearing the ring"
              className="contents"
              imgClassName="hand-photo"
            />
          </div>
        </div>
        <canvas className="worn-shade" aria-hidden="true" />
        <p className="worn-text">A quiet presence, in every moment.</p>
      </section>
      {/* The flight from the finished ring to its stone */}
      <Picture name="making-room" sizes="50vw" alt="" className="dive-room" />
      <canvas className="dive" aria-hidden="true" />
    </>
  );
}
