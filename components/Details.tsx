import { AT, steps } from "@/lib/content";
import { Lines } from "./Lines";
import { Picture } from "./Picture";

const ringSizes = {
  stone: "(max-width: 760px) and (orientation: portrait) 104svh, min(234svh, 132vw)",
  setting: "(max-width: 760px) and (orientation: portrait) 94svh, 180svh",
  band: "(max-width: 760px) and (orientation: portrait) 62svh, 108svh",
};

export function Details() {
  return (
    <section id="details" className="scene late bg-ink text-snow" data-at={AT.stone} aria-label="Details">
      <canvas className="shade" aria-hidden="true" />
      <Picture name="details-plate" sizes="max(100vw, 179svh)" alt="" className="details-plate" />
      <div className="ring-box" id="ring">
        <canvas className="ring-motion" />
        {(["stone", "setting", "band"] as const).map((view, i) => (
          <Picture
            key={view}
            name={`ring-${view}`}
            sizes={ringSizes[view]}
            alt={i === 0 ? "The ring seen from above, with the emerald-cut stone on top" : ""}
            className="contents"
            imgClassName={`ring-still ring-still-${view}`}
          />
        ))}
      </div>
      <div className="copy" data-copy>
        {steps.map((step, i) => (
          <div className="step" key={step.tab}>
            <p className="step-count" aria-hidden="true">{`0${i + 1} / 03`}</p>
            <h2 className="step-title font-display">
              <Lines text={step.title} />
            </h2>
            <p className="step-text">{step.text}</p>
          </div>
        ))}
        <div className="tabs step-tabs text-snow" role="group" aria-label="Details of the ring">
          {steps.map((step, i) => (
            <button type="button" key={step.tab} data-to={step.at} aria-pressed={i === 0}>
              {step.tab}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
