import { mkdir, readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const site = dirname(dirname(fileURLToPath(import.meta.url)));
const library = dirname(site);
const publicDir = join(site, "public");
const catalog = JSON.parse(await readFile(join(site, "src/catalog.json"), "utf8"));
const license = await readFile(join(library, "LICENSE"), "utf8");
const notice = `/*\n * YOHO Design\n * ${license.trim().replaceAll("\n", "\n * ")}\n */\n\n`;
const entries = [];
const expected = new Set();
const registryDir = join(publicDir, "r");
await mkdir(registryDir, { recursive: true });

for (const item of catalog) {
  for (const variant of item.variants) {
    const name = `${item.slug}${variant === "clean" ? "-clean" : ""}`;
    const file = `${name}.tsx`;
    const source = `${item.folder}/${file}`;
    expected.add(source);
    const content = await readFile(join(library, source), "utf8");
    // The CLI can discard comments before the client directive during installation.
    const clientDirective = content.match(/^["']use client["'];\r?\n(?:\r?\n)?/)?.[0] ?? "";
    const licensedSource = `${clientDirective}${notice}${content.slice(clientDirective.length)}`;
    const entry = {
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      name,
      type: "registry:ui",
      title: `${item.title}${variant === "clean" ? " (Clean)" : ""}`,
      description: item.description,
      categories: [item.category],
      dependencies: [],
      files: [{ path: `registry/${item.folder}/${file}`, type: "registry:ui", content: licensedSource }],
    };
    await writeFile(join(registryDir, `${name}.json`), JSON.stringify(entry, null, 2) + "\n");
    const { $schema, ...summary } = entry;
    entries.push({ ...summary, files: summary.files.map(({ content, ...file }) => file) });
  }
}

for (const folder of ["components", "blocks", "illustrations", "motion"]) {
  for (const file of await readdir(join(library, folder))) {
    if (file.endsWith(".tsx") && !expected.has(`${folder}/${file}`)) throw new Error(`Missing catalog entry: ${folder}/${file}`);
  }
}

const registry = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "yoho-design",
  homepage: process.env.YOHO_SITE_URL ?? "http://localhost:5173",
  items: entries,
};
for (const target of [join(publicDir, "registry.json"), join(registryDir, "registry.json")]) {
  await writeFile(target, JSON.stringify(registry, null, 2) + "\n");
}

const origin = (process.env.YOHO_SITE_URL ?? "http://localhost:5173").replace(/\/$/, "");
const llms = `# YOHO Design\n\nOpen-source React UI for AI agents. ${catalog.length} component families, ${entries.length} source variants.\n\n- React 19, TypeScript and CSS included in each component.\n- MIT license. Preserve the notice included with each registry file.\n- Install an item with \`npx shadcn@latest add ${origin}/r/<name>.json\`.\n- Registry index: ${origin}/r/registry.json\n- Skill: ${origin}/skills/yoho-design/SKILL.md\n\n## Components\n\n${catalog.map(item => `- [${item.title}](${origin}/component/${item.slug}) — ${item.description} Registry variants: ${item.variants.map(variant => item.slug + (variant === "clean" ? "-clean" : "")).join(", ")}.`).join("\n")}\n`;
await writeFile(join(publicDir, "llms.txt"), llms);
await copyFile(join(library, "LICENSE"), join(publicDir, "LICENSE.txt"));
const skillDir = join(publicDir, "skills", "yoho-design");
await mkdir(skillDir, { recursive: true });
await writeFile(join(skillDir, "SKILL.md"), `---\nname: yoho-design\ndescription: Find and install YOHO Design React UI components for AI agents, chat, and application interfaces.\n---\n\n# YOHO Design\n\n1. Read ${origin}/llms.txt or query the registry at ${origin}/r/registry.json.\n2. Select a component and style that match the user's task.\n3. Inspect the TSX source in the registry item to learn its props and intended behavior.\n4. Install using \`npx shadcn@latest add ${origin}/r/<name>.json\` or copy the source into a React 19 project.\n5. Connect the component to the application's runtime data, callbacks, and permissions. Preserve its MIT notice.\n`);
console.log(`Generated ${entries.length} registry items for ${catalog.length} component families.`);
