# YOHO Design website

The independent catalog application for YOHO Design. It uses React 19, TypeScript, Vite, React Router, Inter, Hugeicons, and CSS. The catalog contains 75 component families and 128 styles/source files. The interactive previews import the original TSX files from the library directories in the parent project.

## Run locally

From this directory:

```sh
npm install
npm run dev
```

Open `http://localhost:5173`.

## Build and serve

```sh
npm run build
npm run preview
```

The production build is written to `dist/`. It includes a static entry point for each component, category and documentation route. Serve `dist/` at the root of your domain. To generate fully qualified URLs in the public registry and agent resources for a deployed site, set the site URL during the build:

```sh
YOHO_SITE_URL=https://design.yohoia.cn npm run build
```

## Catalog and registry

- `src/catalog.json` describes the component families, categories and available variants.
- `src/demos.tsx` provides the interactive examples.
- `scripts/generate-registry.mjs` validates the catalog against the library sources and generates the installable JSON files under `public/r/` (128 variants), plus the registry index, license, `llms.txt` and the YOHO Design skill.
- The generated registry files carry the original MIT copyright and permission notice.

Install a component from the public registry:

```sh
npx shadcn@latest add https://design.yohoia.cn/r/tool-call-card-clean.json
```

For AI coding assistants, configure the YOHO namespace in the consuming application's `components.json`, then connect the shadcn MCP server. See the website's AI Integration page for the configuration, registry index, `llms.txt` and agent skill.

## License

YOHO Design is available under the [MIT License](../LICENSE). The original copyright and permission notice are included in distributed source files. Sample company marks belong to their respective owners.

## Gallery previews

The gallery displays live React examples. Previews mount near the viewport and are released when scrolled sufficiently far away. Each example is fitted proportionally to its card.
