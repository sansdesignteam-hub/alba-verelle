import { Colors } from "@/components/Colors";
import { Details } from "@/components/Details";
import { Hero } from "@/components/Hero";
import { Journey } from "@/components/Journey";
import { Nav } from "@/components/Nav";
import { Story } from "@/components/Story";

export default function Page() {
  return (
    <>
      <Nav />
      <main id="stage" className="stage">
        <div id="wash" className="wash" />
        <Hero />
        <Details />
        <Story />
        <Colors />
        <div className="glint" />
      </main>
      <div className="run" />
      <Journey />
    </>
  );
}
