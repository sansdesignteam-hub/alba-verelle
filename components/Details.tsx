import { AT, steps } from "@/lib/content";
import { Lines } from "./Lines";
import { Picture } from "./Picture";

export function Details() {
  return (
    <section id="details" className="scene late bg-ink text-snow" data-at={AT.stone} aria-label="Details">
      <div className="stone">
        <Picture
          name="details-stone"
          sizes="(max-width: 760px) 101svh, 145vw"
          alt="Close view of the emerald-cut stone, its four prongs and the shoulders of the band"
          className="contents"
          imgClassName="stone-photo"
        />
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
