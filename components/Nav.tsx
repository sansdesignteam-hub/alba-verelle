import { AT, mailto } from "@/lib/content";

export function Nav() {
  return (
    <header id="nav" className="nav">
      <a className="nav-name" href="#top" data-to={AT.hero} aria-label="ALBA VERELLE, back to top">
        ALBA VERELLE
      </a>
      <nav className="nav-links" aria-label="Main">
        <a href="#details" data-to={AT.stone}>Details</a>
        <a href="#story" data-to={AT.night}>Story</a>
        <a href="#colors" data-to={AT.white}>Colors</a>
        <a href={mailto("Start a project")}>Start a project</a>
      </nav>
    </header>
  );
}
