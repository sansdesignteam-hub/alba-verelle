// Builds public/img and lib/images.json from the masters in art/. Run: npm run images
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";

const jobs = [
  { name: "hero-plate", file: "hero-plate.png", widths: [1440, 2048, 2752], quality: 78 },
  { name: "hero-plate-phone", file: "hero-plate-phone.png", widths: [640, 960, 1400], quality: 74 },
  // Only the ring itself, cut from the full photo. lib/content.ts holds the same box.
  { name: "hero-ring", file: "hero-ring.png", widths: [280, 420, 566], quality: 74, crop: { left: 1092, top: 375, width: 566, height: 739 } },
  { name: "details-stone", file: "details-stone.jpg", widths: [1200, 2048, 2752], quality: 76 },
  { name: "hand-night", file: "hand-night.png", widths: [1200, 2048, 2752], quality: 76 },
  { name: "hand-day", file: "hand-day.png", widths: [1200, 2048, 2752], quality: 76 },
  { name: "gold-white", file: "gold-white.png", widths: [480, 718], quality: 72 },
  { name: "gold-yellow", file: "gold-yellow.png", widths: [480, 718], quality: 72 },
  { name: "gold-rose", file: "gold-rose.png", widths: [480, 718], quality: 72 },
];

await rm("public/img", { recursive: true, force: true });
await mkdir("public/img", { recursive: true });
const manifest = Object.fromEntries(jobs.map((job) => [job.name, null]));

async function build({ name, file, widths, quality, crop }) {
  let source = sharp(`art/${file}`);
  if (crop) source = source.extract(crop);
  const master = await source.png().toBuffer({ resolveWithObject: true });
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

await Promise.all(jobs.map(build));

await writeFile("lib/images.json", JSON.stringify(manifest, null, 2) + "\n");
