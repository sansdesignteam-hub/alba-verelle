import { Colors } from "@/components/Colors";
import { Details } from "@/components/Details";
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
        <div className="glint" aria-hidden="true">
          <canvas className="halo" width="256" height="256" />
          <canvas className="ray" width="1024" height="16" />
          <canvas className="ray" width="1024" height="16" />
        </div>
      </main>
      <div className="run" />
      <Journey />
    </>
  );
}
