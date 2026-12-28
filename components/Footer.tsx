import type { CSSProperties } from "react";
import { AT, EMAIL, social } from "@/lib/content";

/** How far each strip has slipped, in hundredths of the screen's height. */
const slips = [0, -5.4, 3.7, -2.5, 5.4, -4.2, 2.5, -6.2];
const LIT = 5;

export function Footer() {
  return (
    <footer id="footer" className="scene late bg-ink text-snow" data-at={AT.credits}>
      <div className="slices" aria-hidden="true">
        {slips.map((off, k) => (
          <div className={k === LIT ? "slice slice-lit" : "slice"} key={k}>
            <p className="slice-word font-display" style={{ "--k": k, "--off": off } as CSSProperties}>
              Alba <br />
              Verelle
            </p>
          </div>
        ))}
      </div>
      <div className="copy" data-copy>
        <div className="credits">
          <p>
            <strong className="font-semibold">©ALBA VERELLE x SANS BROTHERS</strong>
            <br />A concept project by{" "}
            <a className="underlined" href="https://www.sansbrothers.com/" target="_blank" rel="noopener">
              Sans Brothers
            </a>
            .
          </p>
          <p>ALBA VERELLE is a concept project and is not for sale. Product images are AI-generated or edited.</p>
          <div>
            <p>Business enquiry</p>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </div>
          <div>
            <p>Follow Sans Brothers</p>
            <ul>
              {social.map(({ name, href }) => (
                <li key={name}>
                  <a href={href} target="_blank" rel="noopener">
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
