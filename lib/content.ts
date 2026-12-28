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
  night: 4.4,
  day: 5.6,
  white: 6.8,
  yellow: 7.7,
  rose: 8.6,
  end: 8.9,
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
