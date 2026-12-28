export const EMAIL = "hello@sansbrothers.com";

/** Every call to action opens an email whose subject names the project and the button. */
export const mailto = (button: string) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(`ALBA VERELLE - ${button}`)}`;

/**
 * Where each view rests on the scroll journey, counted in screens.
 * The journey in lib/journey.ts moves between these points.
 */
export const AT = {
  hero: 0,
  stone: 1.3,
  setting: 2.25,
  band: 3.1,
  night: 5.2,
  day: 6.4,
  white: 7.6,
  yellow: 8.5,
  rose: 9.4,
  shape: 10.8,
  light: 11.9,
  motion: 13,
  contact: 14.6,
  credits: 16,
  end: 16,
} as const;

/** `|` breaks the line everywhere, `^` only on wide screens. */
export const steps = [
  {
    tab: "Stone",
    at: AT.stone,
    title: "Long facets,|long lines ^of light",
    text: "An emerald cut has straight, stepped facets. Light returns in long lines, not small sparkles.",
  },
  {
    tab: "Setting",
    at: AT.setting,
    title: "Four prongs,|nothing more",
    text: "A small prong at each corner holds the stone and lets light in from the side.",
  },
  {
    tab: "Band",
    at: AT.band,
    title: "Shoulders ^that lead|the eye",
    text: "The band thickens gently toward the stone, so your eye always returns to the center.",
  },
];

export const golds = [
  { name: "White gold", image: "gold-white", at: AT.white },
  { name: "Yellow gold", image: "gold-yellow", at: AT.yellow },
  { name: "Rose gold", image: "gold-rose", at: AT.rose },
] as const;

/** Behind the design. `*` marks the letter written by hand. */
export const chapters = [
  {
    tab: "Shape",
    at: AT.shape,
    title: "One stone,|fou*r|prongs",
    text: "Every line of the ring leads up to the stone. Nothing is added around it.",
  },
  {
    tab: "Light",
    at: AT.light,
    title: "Fi*rst dark,|then|bright",
    text: "Turn an emerald cut a little and its steps change places: the dark ones light up.",
  },
  {
    tab: "Motion",
    at: AT.motion,
    title: "One tu*rn,|seven|views",
    text: "The ring is finished on every side. Keep scrolling to turn it.",
  },
];

/** The credit of every Sans Brothers concept project. */
export const social = [
  { name: "Dribbble", href: "https://dribbble.com/sansbrothers" },
  { name: "Behance", href: "https://www.behance.net/sansbrothers" },
  { name: "Instagram", href: "https://www.instagram.com/hellosansbrothers/" },
  { name: "LinkedIn", href: "https://www.linkedin.com/company/hello-sans-brothers/" },
  { name: "Contra", href: "https://contra.com/sansbrothers/work" },
];
