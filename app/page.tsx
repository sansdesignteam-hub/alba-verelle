import { Behind } from "@/components/Behind";
import { Closing } from "@/components/Closing";
import { Colors } from "@/components/Colors";
import { Details } from "@/components/Details";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { Journey } from "@/components/Journey";
import { Nav } from "@/components/Nav";
import { Picture } from "@/components/Picture";
import { Story } from "@/components/Story";

export default function Page() {
  return (
    <>
      <Nav />
      <main id="stage" className="stage">
        <div id="wash" className="wash" />
        {/* Silk behind the hand and the three golds: one weave for the night, one for the day */}
        <Picture name="cloth-night" alt="" sizes="108vw" className="cloth cloth-night" />
        <Picture name="cloth-day" alt="" sizes="108vw" className="cloth cloth-day" />
        <Hero />
        <Details />
        <Story />
        <Colors />
        <Behind />
        <Closing />
        <Footer />
        <div className="glint" aria-hidden="true">
          <canvas className="halo" width="256" height="256" />
        </div>
      </main>
      <div className="run" />
      <Journey />
    </>
  );
}
