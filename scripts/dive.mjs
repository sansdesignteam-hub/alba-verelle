// Turns the flight to the stone into web frames. Run: node scripts/dive.mjs <folder with wide-000.png … and tall-000.png …>
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const from = process.argv[2];
const path = JSON.parse(await readFile("lib/dive-path.json", "utf8"));
const cuts = { wide: 70, tall: 66 };
const files = [];
for (const [cut, quality] of Object.entries(cuts))
  for (let i = 0; i < path.count; i++) files.push({ name: `${cut}-${String(i).padStart(3, "0")}`, quality });
const data = await Promise.all(files.map(({ name, quality }) => sharp(`${from}/${name}.png`).webp({ quality, alphaQuality: 80, effort: 5 }).toBuffer()));
const base = `/dive/${createHash("sha1").update(Buffer.concat(data)).digest("hex").slice(0, 8)}`;
await rm("public/dive", { recursive: true, force: true });
await mkdir(`public${base}`, { recursive: true });
await Promise.all(files.map(({ name }, i) => writeFile(`public${base}/${name}.webp`, data[i])));
const { width, height } = await sharp(data[0]).metadata();
const tall = await sharp(data[path.count]).metadata();
await writeFile(
  "lib/dive.json",
  JSON.stringify({ base, count: path.count, table: path.table, wide: { size: [width, height], path: path.wide }, tall: { size: [tall.width, tall.height], path: path.tall } }) + "\n",
);
for (const cut of Object.keys(cuts)) console.log(cut, Math.round(files.reduce((sum, f, i) => sum + (f.name.startsWith(cut) ? data[i].length : 0), 0) / 1024), "KB");
