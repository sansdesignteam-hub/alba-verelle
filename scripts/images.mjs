// Builds public/img and lib/images.json from the masters in art/. Run: npm run images, or only some: npm run images -- hand-day silk-ivory
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

const only = process.argv.slice(2); // names to rebuild; all without any
const jobs = [
  { name: "hero-plate", file: "hero-plate.png", widths: [1440, 2048, 2752], quality: 78 },
  { name: "hero-plate-phone", file: "hero-plate-phone.png", widths: [640, 960, 1400], quality: 74 },
  { name: "hero-mirror", file: "hero-mirror.png", widths: [360, 720], quality: 74 },
  { name: "details-plate", file: "details-plate.png", widths: [1032, 2064], quality: 88 },
  { name: "ring-hero", file: "ring-hero.png", widths: [440, 660, 900, 1400], quality: 78 },
  { name: "ring-stone", file: "ring-stone.png", widths: [900, 1500, 2100, 2880], quality: 78 },
  { name: "ring-setting", file: "ring-setting.png", widths: [900, 1700, 2400], quality: 78 },
  { name: "ring-band", file: "ring-band.png", widths: [900, 1300, 1800], quality: 78 },
  { name: "ring-worn", file: "ring-worn.png", widths: [240, 480, 800], quality: 82 },
  { name: "ring-worn-front", file: "ring-worn-front.png", widths: [240, 480, 800], quality: 82 },
  { name: "ring-shadow", file: "ring-shadow.png", widths: [240, 480], quality: 70 },
  { name: "hand-night", file: "hand-night.png", widths: [800, 1200, 1600, 2400], quality: 80 },
  { name: "hand-day", file: "hand-day.png", widths: [800, 1200, 1600, 2400], quality: 80 },
  { name: "cloth-night", file: "cloth-night.png", widths: [1200, 2400], quality: 52 },
  { name: "cloth-day", file: "cloth-day.png", widths: [1200, 2400], quality: 52 },
  { name: "making-hammer", file: "making-hammer.png", widths: [1200, 1920, 2880], quality: 74 },
  { name: "making-vise", file: "making-vise.png", widths: [1200, 1920, 2880], quality: 74 },
  { name: "making-ring", file: "making-ring.png", widths: [800, 1200, 1920], quality: 78 },
  { name: "silk-ivory", file: "silk-ivory.png", widths: [1200, 1920, 2400], quality: 82 },
  { name: "hand-worn", file: "hand-worn.png", widths: [800, 1200, 2400], quality: 78 },
  { name: "making-room", file: "making-room.png", widths: [960], quality: 78 },
  { name: "gold-white", file: "gold-white.png", widths: [480, 760, 1077], quality: 72 },
  { name: "gold-yellow", file: "gold-yellow.png", widths: [480, 760, 1077], quality: 72 },
  { name: "gold-rose", file: "gold-rose.png", widths: [480, 760, 1077], quality: 72 },
];

if (!only.length) await rm("public/img", { recursive: true, force: true });
await mkdir("public/img", { recursive: true });
const before = only.length ? JSON.parse(await readFile("lib/images.json", "utf8")) : {};
const manifest = Object.fromEntries(jobs.map((job) => [job.name, before[job.name] ?? null]));
for (const file of only.length ? await readdir("public/img") : [])
  if (only.some((name) => new RegExp(`^${name}-\\d+\\.`).test(file))) await rm(`public/img/${file}`);

async function build({ name, file, widths, quality }) {
  const master = await sharp(`art/${file}`).png().toBuffer({ resolveWithObject: true });
  const entry = { width: master.info.width, height: master.info.height, avif: "", webp: "", src: "" };
  for (const [format, options] of [
    ["avif", { quality: quality - 8, effort: 4 }],
    ["webp", { quality: Math.min(quality + 10, 92), effort: 4 }],
  ]) {
    const set = [];
    for (const width of widths) {
      const data = await sharp(master.data).resize({ width })[format](options).toBuffer();
      const hash = createHash("sha1").update(data).digest("hex").slice(0, 8);
      const path = `/img/${name}-${width}.${hash}.${format}`;
      await writeFile(`public${path}`, data);
      set.push(`${path} ${width}w`);
      if (format === "webp") entry.src = path;
      console.log(path, Math.round(data.length / 1024) + " KB");
    }
    entry[format] = set.join(", ");
  }
  manifest[name] = entry;
}

await Promise.all(jobs.filter((job) => !only.length || only.includes(job.name)).map(build));

await mkdir("public/masks", { recursive: true });
// Masks used by the CSS: the ring finger, and everything but the ring finger.
for (const name of ["finger", "finger-out"])
  await sharp(`art/${name}.png`).webp({ quality: 40, alphaQuality: 90 }).toFile(`public/masks/${name}.webp`);

// The fog in the hero, stretched a lot, so it can stay small.
await sharp("art/hero-fog.png").resize({ width: 800 }).webp({ quality: 30, alphaQuality: 80 }).toFile("public/masks/fog.webp");

await writeFile("lib/images.json", JSON.stringify(manifest, null, 2) + "\n");
