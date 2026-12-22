import { mkdir, copyFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const site = dirname(dirname(fileURLToPath(import.meta.url)));
const catalog = JSON.parse(await readFile(join(site, "src/catalog.json"), "utf8"));
const paths = [
  "library",
  "docs",
  "docs/introduction",
  "docs/installation",
  "docs/theming",
  "docs/accessibility",
  "docs/ai",
  "docs/agent-skill",
  "ai",
  ...new Set(catalog.map(item => `library/${item.group}`)),
  ...catalog.map(item => `component/${item.slug}`),
];
for (const path of paths) {
  const folder = join(site, "dist", path);
  await mkdir(folder, { recursive: true });
  await copyFile(join(site, "dist/index.html"), join(folder, "index.html"));
}
await copyFile(join(site, "dist/index.html"), join(site, "dist/404.html"));
console.log(`Generated ${paths.length} static route entry points.`);
