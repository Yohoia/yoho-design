<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/mark-dark.png">
    <img src="./assets/readme/mark-light.png" alt="YOHO Design" width="72" height="72">
  </picture>
</p>

<h1 align="center">YOHO Design</h1>

<p align="center">
  <strong>React components for AI agents and agent-powered applications.</strong>
</p>

<p align="center">
  An open-source UI library for building agent workflows, conversational experiences, and modern applications.
</p>

<p align="center">
  <a href="https://design.yohoia.cn">Website</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#component-library">Components</a> ·
  <a href="#ai-integration">AI Integration</a> ·
  <a href="./LICENSE">MIT License</a>
</p>

<p align="center">
  <strong>75</strong> component families &nbsp;·&nbsp; <strong>128</strong> source variants &nbsp;·&nbsp; React 19 &nbsp;·&nbsp; TypeScript
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/gallery-dark.png">
    <img src="./assets/readme/gallery-light.png" alt="YOHO Design component gallery with interactive agent UI, tool calls, decision inbox, thinking loader, task progress, and smart recommendations" width="100%">
  </picture>
</p>

## Built for AI applications

- **Agent-native UI** — Tool calls, human approvals, thinking states, task progress, recommendations, and message actions.
- **Interactive gallery** — Explore real components, test interactions, and copy their TypeScript source.
- **Flexible design** — Clean and Classic variants for supported components, with light and dark themes.
- **Own your code** — Self-contained React components with embedded CSS, ready to customize in your application.

## Quick start

Browse the [component library](https://design.yohoia.cn/library) to explore and preview all 75 component families.

### Install a component

Add a component to a React 19 application that has shadcn configured.

```sh
npx shadcn@latest add https://design.yohoia.cn/r/tool-call-card-clean.json
```

For shorter install commands, add the `@yoho` registry to your project's `components.json`.

```json
{
  "registries": {
    "@yoho": "https://design.yohoia.cn/r/{name}.json"
  }
}
```

```sh
npx shadcn@latest add @yoho/tool-call-card-clean
```

You can also copy the Tool Call Card source from its [component page](https://design.yohoia.cn/component/tool-call-card?style=clean). Render a completed agent tool call like this.

```tsx
import { ToolCallCard } from "@/components/ui/tool-call-card-clean";

<ToolCallCard
  name="search_web"
  status="success"
  summary="Found relevant resources"
  duration={1200}
/>
```

## Component library

| Collection | What you can build | Families |
| :--- | :--- | ---: |
| [Agent UI](components/) | Tool activity, approvals, reasoning, and progress | 8 |
| [Chat & collaboration](components/) | Messages and collaboration experiences | 4 |
| [Foundations](components/) | Buttons, cards, badges, and UI primitives | 10 |
| [Inputs & forms](components/) | Fields, selection controls, and settings | 12 |
| [Navigation](components/) | Menus, tabs, breadcrumbs, and pagination | 9 |
| [Feedback & overlays](components/) | Notifications, dialogs, and loading states | 8 |
| [Blocks](blocks/) | Reusable page sections | 2 |
| [Illustrations](illustrations/) | Interactive visual elements | 18 |
| [Motion](motion/) | Animation and loading effects | 4 |
| **Total** | | **75** |

## AI integration

YOHO Design includes a shadcn-compatible registry and resources that help AI coding assistants discover and install components.

| Resource | Purpose |
| :--- | :--- |
| [Registry](https://design.yohoia.cn/r/registry.json) | Component registry and installable source variants |
| [llms.txt](https://design.yohoia.cn/llms.txt) | Machine-readable component catalog |
| [YOHO Design Skill](https://design.yohoia.cn/skills/yoho-design/SKILL.md) | Instructions for AI coding agents |

See the [AI integration guide](https://design.yohoia.cn/ai) and [website documentation](site/README.md) for MCP setup and deployment.

## Local development

```sh
cd site
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) to run the gallery locally. For a production build, run the following from `site/`.

```sh
npm run build
npm run preview
```

## License

Released under the [MIT License](LICENSE). Preserve the original copyright and permission notice when distributing copies or substantial portions of the source.
