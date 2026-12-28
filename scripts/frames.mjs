// Turns the rendered turn of the ring into web frames.
// Run: node scripts/frames.mjs <folder with motion-000.png …>
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";

const from = process.argv[2];
const files = (await readdir(from)).filter((name) => /^motion-\d+\.png$/.test(name)).sort();
const sizes = [720, 1080];
const quality = [70, 80]; // phones show the small ones at three pixels per point, where less is enough

const frames = await Promise.all(
  files.map((name) =>
    Promise.all(
      sizes.map((size, k) => sharp(`${from}/${name}`).resize(size).webp({ quality: quality[k], alphaQuality: 80, effort: 5 }).toBuffer()),
    ),
  ),
);
const hash = createHash("sha1").update(Buffer.concat(frames.flat())).digest("hex").slice(0, 8);
await rm("public/ring", { recursive: true, force: true });
await mkdir(`public/ring/${hash}`, { recursive: true });
for (const [i, set] of frames.entries())
  for (const [k, data] of set.entries())
    await writeFile(`public/ring/${hash}/${sizes[k]}-${String(i).padStart(3, "0")}.webp`, data);
await writeFile("lib/frames.json", JSON.stringify({ base: `/ring/${hash}`, count: files.length }) + "\n");
for (const [k, size] of sizes.entries())
  console.log(size, files.length, "frames", Math.round(frames.reduce((sum, set) => sum + set[k].length, 0) / 1024), "KB");
