import { mkdir, readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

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

/* ---------- TypeScript AST Docs Extractor ---------- */

function cleanJsDoc(sf, node) {
  const full = sf.getFullText();
  const ranges = ts.getLeadingCommentRanges(full, node.getFullStart()) ?? [];
  for (let i = ranges.length - 1; i >= 0; i--) {
    const raw = full.slice(ranges[i].pos, ranges[i].end);
    if (raw.startsWith("/**")) {
      return raw
        .replace(/^\/\*\*/, "")
        .replace(/\*\/$/, "")
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*\*\s?/, "").trim())
        .filter(Boolean)
        .join(" ");
    }
  }
  return "";
}

function normalizeType(text) {
  return text.replace(/\s+/g, " ").replace(/\{\s+/g, "{ ").replace(/\s+\}/g, " }").trim();
}

function collectDefaults(sf) {
  /** Map<ComponentName, Map<propName, defaultText>> */
  const map = new Map();

  function recordBinding(fnName, param) {
    if (!param || !ts.isObjectBindingPattern(param.name)) return;
    const defaults = map.get(fnName) ?? new Map();
    for (const el of param.name.elements) {
      if (!el.initializer) continue;
      const propName = el.propertyName ? el.propertyName.getText(sf) : el.name.getText(sf);
      const defText = el.initializer.getText(sf).replace(/\s+/g, " ").trim();
      if (defText.length <= 42) {
        defaults.set(propName.replace(/^["']|["']$/g, ""), defText);
      } else {
        defaults.set(propName.replace(/^["']|["']$/g, ""), `${defText.slice(0, 32)}…`);
      }
    }
    map.set(fnName, defaults);
  }

  for (const stmt of sf.statements) {
    const exported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.parameters.length > 0) {
      recordBinding(stmt.name.text, stmt.parameters[0]);
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
        let fn = decl.initializer;
        if (ts.isCallExpression(fn) && fn.arguments.length > 0) fn = fn.arguments[0];
        if ((ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && fn.parameters.length > 0) {
          recordBinding(decl.name.text, fn.parameters[0]);
        }
      }
    }
  }
  return map;
}

function extractApis(filePath, content) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const defaultsMap = collectDefaults(sf);
  const localTypes = new Map();
  for (const stmt of sf.statements) {
    if (ts.isTypeAliasDeclaration(stmt)) localTypes.set(stmt.name.text, stmt.type);
    else if (ts.isInterfaceDeclaration(stmt)) localTypes.set(stmt.name.text, stmt);
  }
  const apis = [];

  function collectTypeMembers(typeNode, out, seen = new Set()) {
    if (!typeNode) return;
    if (ts.isParenthesizedTypeNode(typeNode)) {
      collectTypeMembers(typeNode.type, out, seen);
    } else if (ts.isTypeLiteralNode(typeNode)) {
      for (const m of typeNode.members) out.push(m);
    } else if (ts.isInterfaceDeclaration(typeNode)) {
      for (const m of typeNode.members) out.push(m);
    } else if (ts.isIntersectionTypeNode(typeNode)) {
      for (const t of typeNode.types) collectTypeMembers(t, out, seen);
    } else if (ts.isUnionTypeNode(typeNode)) {
      // Collect first branch plus any unique props from subsequent branches
      for (const t of typeNode.types) collectTypeMembers(t, out, seen);
    } else if (ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)) {
      const refName = typeNode.typeName.text;
      if (!seen.has(refName) && localTypes.has(refName)) {
        seen.add(refName);
        collectTypeMembers(localTypes.get(refName), out, seen);
      }
    }
  }

  function extractMembers(componentName, members) {
    const fnDefaults = defaultsMap.get(componentName) ?? new Map();
    const byName = new Map();
    for (const m of members) {
      if (!ts.isPropertySignature(m) || !m.name) continue;
      const name = m.name.getText(sf).replace(/^["']|["']$/g, "");
      if (name === "className" && members.length > 10) continue;
      const type = m.type ? normalizeType(m.type.getText(sf)) : "unknown";
      const defaultValue = fnDefaults.get(name) ?? null;
      const description = cleanJsDoc(sf, m);
      const existing = byName.get(name);
      if (existing) {
        if (!existing.type.split(" | ").includes(type)) existing.type = `${existing.type} | ${type}`;
        if (!existing.description && description) existing.description = description;
      } else {
        byName.set(name, {
          name,
          type,
          defaultValue,
          description,
          required: !m.questionToken && defaultValue === null,
        });
      }
    }
    const props = [...byName.values()];
    if (props.length > 0) apis.push({ componentName, props });
  }

  for (const stmt of sf.statements) {
    const exported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;

    if (ts.isTypeAliasDeclaration(stmt) && stmt.name.text.endsWith("Props")) {
      const compName = stmt.name.text.slice(0, -5);
      const members = [];
      collectTypeMembers(stmt.type, members);
      extractMembers(compName, members);
    } else if (ts.isInterfaceDeclaration(stmt) && stmt.name.text.endsWith("Props")) {
      const compName = stmt.name.text.slice(0, -5);
      extractMembers(compName, stmt.members);
    }
  }
  return apis;
}

function buildAutoDocs(item, content, apis) {
  const accessibility = [];
  const motion = [];
  const responsive = [];
  const keyboard = [];

  const hasLive = /aria-live=["'](polite|assertive)["']/.test(content);
  const hasRoleMenu = /role=["'](menu|listbox|tablist|dialog|alertdialog|radiogroup|tree|slider|switch|combobox)["']/.test(content);
  const hasRoleImg = /role=["']img["']/.test(content);
  const hasActiveDesc = /aria-activedescendant/.test(content);
  const hasExpanded = /aria-expanded/.test(content);
  const hasFocusVisible = /:focus-visible/.test(content);
  const hasReducedMotion = /prefers-reduced-motion/.test(content);
  const hasKeyframes = /@keyframes\b/.test(content);
  const hasTransition = /transition\s*:/.test(content);
  const hasContainer = /@container\b|container-type\s*:/.test(content);
  const hasCoarse = /pointer\s*:\s*coarse/.test(content);
  const hasDark = /:where\(\.dark|data-theme=["']dark["']/.test(content);
  const maxWidthMatch = content.match(/max-width:\s*(\d+px)/);

  // Accessibility
  if (hasRoleImg && item.folder === "illustrations") {
    accessibility.push("Exposed as a single semantic image (`role=\"img\"`) with a customizable `label` prop for screen readers; decorative SVG layers are hidden with `aria-hidden=\"true\"`");
  } else if (hasRoleMenu) {
    const roles = [...new Set([...content.matchAll(/role=["']([a-z-]+)["']/g)].map((m) => m[1]).filter((r) => !["presentation", "none"].includes(r)))].slice(0, 5);
    accessibility.push(`Uses standard WAI-ARIA roles (${roles.join(", ")}) so assistive technology announces structure and selection state accurately`);
  } else {
    accessibility.push(`Built on native semantic HTML elements with clear accessible labels and proper state attributes`);
  }
  if (hasLive) {
    accessibility.push("State and status updates are announced asynchronously through a polite `aria-live` region without stealing keyboard focus");
  }
  if (hasExpanded) {
    accessibility.push("Interactive triggers report `aria-expanded` and restore focus cleanly when popovers or collapsible panels close");
  }
  if (hasActiveDesc) {
    accessibility.push("Keyboard-navigated menus track highlight state with `aria-activedescendant`, and closed popovers are unmounted from layout");
  }
  if (hasFocusVisible) {
    accessibility.push("Keyboard navigation displays a crisp `:focus-visible` ring on interactive controls without showing outline noise on pointer clicks");
  }

  // Keyboard (auto-detected)
  const hasArrowNav = /ArrowDown|ArrowUp/.test(content);
  const hasHorizNav = /ArrowLeft|ArrowRight/.test(content);
  const hasHomeEnd = /"Home"|'Home'/.test(content);
  const hasEscape = /"Escape"|'Escape'/.test(content);
  const hasEnterSpace = /"Enter"|'Enter'/.test(content);

  if (hasArrowNav) keyboard.push({ keys: ["↑", "↓"], join: "or", action: "Move focus or highlight across options" });
  if (hasHorizNav) keyboard.push({ keys: ["←", "→"], join: "or", action: "Navigate between adjacent items or controls" });
  if (hasHomeEnd) keyboard.push({ keys: ["Home", "End"], join: "or", action: "Jump to the first or last item" });
  if (hasEnterSpace) keyboard.push({ keys: ["Enter", "Space"], join: "or", action: "Activate or select the focused control" });
  if (hasEscape) keyboard.push({ keys: ["Esc"], action: "Dismiss the open overlay or cancel the active interaction" });

  // Motion
  if (hasKeyframes && hasTransition) {
    motion.push("Combines keyframe entrances with GPU-friendly CSS transitions (`transform`, `opacity`) tuned with smooth deceleration curves");
  } else if (hasKeyframes) {
    motion.push("Uses lightweight CSS `@keyframes` animations scoped to the component without JavaScript animation loops");
  } else if (hasTransition) {
    motion.push("Hover, active, and state changes animate with subtle CSS transitions tuned for responsive feedback");
  } else {
    motion.push("Minimal static presentation with instant state updates and zero distracting motion");
  }
  if (hasReducedMotion) {
    motion.push("Respects `prefers-reduced-motion: reduce`: continuous animations pause and transitions collapse to instant updates");
  } else {
    motion.push("Lightweight visual updates avoid large viewport shifts and remain comfortable for motion-sensitive users");
  }

  // Responsive behavior
  if (hasContainer) {
    responsive.push("Uses CSS container queries (`@container`) so controls adapt automatically to the component's own width rather than only the viewport");
  } else if (maxWidthMatch) {
    responsive.push(`Scales fluidly to fill its parent container up to ${maxWidthMatch[1]} wide without horizontal overflow`);
  } else if (item.folder === "illustrations") {
    responsive.push("Vector artwork scales smoothly to match its container width while preserving crisp proportions across retina displays");
  } else {
    responsive.push("Adapts cleanly to its parent container width and wraps or truncates long labels safely on narrow viewports");
  }
  if (hasCoarse) {
    responsive.push("Expands interactive hit targets automatically on coarse-pointer (touch) devices via `@media (pointer: coarse)`");
  }
  if (hasDark) {
    responsive.push('Dark mode built in: switches automatically when an ancestor (usually `<html>`) has the `.dark` class or `data-theme="dark"`');
  }

  return { apis, keyboard, accessibility, motion, responsive };
}

/** Curated high-detail overrides for featured components (e.g. ChatComposer) */
const CURATED_DOCS = {
  "assistant-home": {
    apis: [
      {
        componentName: "AIChat/Start",
        props: [
          { name: "onNavigate", type: "(label: string) => void", defaultValue: null, required: false, description: "Called with the label of a sidebar item or project" },
          { name: "workspace", type: "string", defaultValue: '"Acme"', required: false, description: "Workspace name in the sidebar" },
          { name: "user", type: "{ name: string; avatar?: string }", defaultValue: '{ name: "Alex Morgan" }', required: false, description: "Account at the bottom of the sidebar" },
          { name: "loading", type: "boolean", defaultValue: null, required: false, description: "While your data loads: the quick prompts and the connected apps in the composer's tray show gray placeholders in the shape of the real ones (the shared Skeleton), so nothing jumps when the data lands; the composer stays and sending waits" },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the root" },
        ],
      },
    ],
    keyboard: [],
    accessibility: [
      "Sidebar items, projects and the collapse toggle are real buttons with labels",
      "The work area (folded away to start, its icon in the top right corner) has the App Shell's tabs: a New tab with the address field, Tools and Suggested; + opens another, × closes one, Delete closes the focused tab, and closing the last folds the work area – the focus moves to its open button",
      "Icons are decorative and hidden from screen readers",
    ],
    motion: [],
    responsive: [
      "Fills its container – give it the full viewport height in your app",
      "Suggested in a New tab opens the sample artifacts – the launch checklist and the naming guide as documents, the launch budget as a sheet with formulas – in their own tab",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"; colors are CSS variables on .ui-as',
    ],
  },
  "setup-guide": {
    apis: [
      {
        componentName: "SetupGuide",
        props: [
          { name: "groups", type: "SetupGroup[]", defaultValue: null, required: true, description: "Groups with an id, a title and tasks; each task has an id, a label and an optional done flag" },
          { name: "title", type: "string", defaultValue: '"Setup guide"', required: false, description: "Heading above the bar" },
          { name: "onEdit", type: "() => void", defaultValue: null, required: false, description: "Shows an Edit link in the header" },
          { name: "onClose", type: "() => void", defaultValue: null, required: false, description: "Shows a close button in the header" },
          { name: "onChange", type: "(done: string[]) => void", defaultValue: null, required: false, description: "Called with the ids of all finished tasks" },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the panel" },
        ],
      },
    ],
    keyboard: [
      { keys: ["Tab"], action: "Move between groups, tasks and header buttons" },
      { keys: ["Enter", "Space"], join: "or", action: "Open or close a group, tick or untick a task" },
    ],
    accessibility: [
      "Group headers are buttons with aria-expanded, the closed panels are inert",
      "Tasks that are not unlocked yet are disabled; finished ones are pressed toggle buttons",
      "The bar is a progressbar with its percentage as value",
    ],
    motion: [
      "Groups unfold smoothly; a finished group is struck through, folds away and opens the next one",
      "Reduced motion turns the transitions off",
    ],
    responsive: [
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "context-compaction": {
    apis: [
      {
        componentName: "ContextCompaction",
        props: [
          { name: "entries", type: "ContextEntry[]", defaultValue: null, required: true, description: "What sits in the window, in order – { id, kind, label, tokens, replaces?, before?, count?, apps?, total? }. kind is system, tools, user, assistant, tool, file or summary. apps – { name, path?, icon?, color?, tile? } – shows up to three overlapping logo tiles and +N for the rest of total; path is a one-color logo on a 24 grid, icon any node (a multi-color logo, a glyph)" },
          { name: "limit", type: "number", defaultValue: null, required: true, description: "The window's size in tokens" },
          { name: "threshold", type: "number", defaultValue: "0.8", required: false, description: "Share of the limit where it compacts on its own – the dashed mark; from there the percentage turns amber. Default 0.8" },
          { name: "compacting", type: "string[]", defaultValue: null, required: false, description: "Ids of the entries being compacted right now – they shimmer, and the bar says Compacting" },
          { name: "title", type: "string", defaultValue: '"Context"', required: false, description: "The name in the bar – default Context" },
          { name: "model", type: "string", defaultValue: null, required: false, description: "A small tag beside the title, e.g. the model" },
          { name: "onCompact", type: "() => void", defaultValue: null, required: false, description: "Shows the last row with the colors and a Compact now button" },
          { name: "rows", type: "number", defaultValue: "7", required: false, description: "Rows the list shows before it scrolls – default 7" },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the root – set the color variables on it, e.g. --ui-cpxc-k-file" },
        ],
      },
    ],
    keyboard: [
      { keys: ["Tab"], action: "One stop for the list, then Compact now" },
      { keys: ["↑", "↓"], join: "or", action: "The entry before or after – its slice lights up, a summary or a row with apps shows its card" },
      { keys: ["Enter", "Space"], join: "or", action: "Keeps a row's card open; Esc closes it" },
      { keys: ["Home", "End"], join: "or", action: "The first or the newest entry" },
      { keys: ["Space", "Enter"], join: "or", action: "Compact now, on the button" },
    ],
    accessibility: [
      'The bar is a meter – "148K of 200K tokens"',
      "Every entry reads its kind, what it is and its tokens – a summary also what it was before",
      "When a summary has folded its entries, a polite live region says how many and from how much to how much",
      "A row with apps or a summary opens a card on hover, focus or click – every app it brings in, or the entries the summary holds with their sizes",
      "Focus rings show for the keyboard only (:focus-visible)",
    ],
    motion: [
      "A new entry slides in at the bottom and its slice grows in the bar",
      "Entries being compacted shimmer, in the list and in the bar",
      "Folding: the rows slide up into the summary and fade, their slices squeeze together and shrink to its size, the numbers follow – worked out from the clock, so it stays right whatever the frame rate",
      "With prefers-reduced-motion nothing moves – the summary simply takes their place",
    ],
    responsive: [
      "The bar and the rows fit the width; labels shorten with an ellipsis",
      "Narrow: the colors in the last row and the before-numbers on summaries go",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "approval-gates": {
    apis: [
      {
        componentName: "ApprovalGates",
        props: [
          { name: "gates", type: "ApprovalGate[]", defaultValue: null, required: true, description: "Every gate of the run, in the order they came up – open ones form the stack, the rest the Decided list" },
          { name: "task", type: "string", defaultValue: null, required: false, description: "What the run is about – shown muted next to the title" },
          { name: "live", type: "boolean", defaultValue: "false", required: false, description: "The run is still going: with nothing open it reads Running, and new requests slide in behind the stack" },
          { name: "onDecide", type: '(id, decision: "approved" | "edited" | "rejected", value?: string) => void', defaultValue: null, required: false, description: "A gate was decided – with edited, value is the changed input, or for a file change what should change" },
          { name: "title", type: "string", defaultValue: '"Approvals"', required: false, description: "Heading of the block on top" },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the root" },
          { name: "ApprovalGate", type: "{ id, agent, avatar?, kind, action, reason, status, at?, input?, diff?, files?, context?, holds?, note? }", defaultValue: null, required: false, description: 'kind: "tool" | "file" | "agent" | "message"; status: "open" | "approved" | "edited" | "rejected"; input – the arguments, prompt or message; diff – lines per file; context – the steps before it; holds – the steps that wait for it; note – what the person changed or said' },
        ],
      },
    ],
    keyboard: [
      { keys: ["←", "→"], join: "or", action: "In the stack: the previous and next open request – the focus moves to its Approve" },
      { keys: ["Tab"], action: "Through the card on top – its data scrolls with the arrow keys – to Edit, Reject and Approve" },
      { keys: ["⌘", "Enter"], join: "+", action: "While editing: approve with your changes" },
      { keys: ["Esc"], action: "While editing: back without changes – the focus returns to Edit" },
      { keys: ["Enter", "Space"], join: "or", action: "On a decided row: open or close it" },
    ],
    accessibility: [
      "The stack is a group that says how many requests wait and which one is on top; after a decision, focus moves on to the next card's Approve",
      "Every decision is announced politely – what was decided and how many requests are left",
      "Diff lines say Added and Removed for screen readers; status is never color alone – Blocking, Approved and Stopped the run are words",
    ],
    motion: [
      "The open requests lie like a stack of toasts – a decided card drops out towards the list, the next one rises; a rejected one shakes once first",
      "A request that comes in while you decide slides in behind the stack",
      "The stack keeps the height of its tallest card, so Holds and Decided below never move",
      "With prefers-reduced-motion everything simply appears",
    ],
    responsive: [
      "No layer of its own around it – the block, the cards and the list share one width (--ui-gatec-w, 560px) and sit straight in your panel",
      "Narrow, the numbers wrap onto two rows and the decided rows drop the agent's name",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "approval-card": {
    apis: [
      {
        componentName: "ApprovalCard",
        props: [
          { name: "title", type: "string", defaultValue: null, required: true, description: 'The action, e.g. "Send campaign email" – also the card\'s accessible name' },
          { name: "description", type: "ReactNode", defaultValue: null, required: false, description: "One line of context below the title; truncates" },
          { name: "risk", type: '"low" | "medium" | "high"', defaultValue: null, required: false, description: "Tinted badge in the header (gray, amber, red); leave out to hide it" },
          { name: "icon", type: "ReactNode", defaultValue: "shield", required: false, description: "Icon in the 32px header tile; SVGs get a 16px stroke style" },
          { name: "details", type: "{ label: string; value: ReactNode }[]", defaultValue: null, required: false, description: "Key-value rows in the preview panel" },
          { name: "preview", type: "ReactNode", defaultValue: null, required: false, description: "Custom content above the details, e.g. recipients or a diff – children work the same" },
          { name: "children", type: "ReactNode", defaultValue: null, required: false, description: "Used as the preview when preview isn't set" },
          { name: "status", type: '"pending" | "approved" | "denied"', defaultValue: null, required: false, description: 'Controlled status; setting it back to "pending" starts a fresh request' },
          { name: "defaultStatus", type: '"pending" | "approved" | "denied"', defaultValue: '"pending"', required: false, description: "Starting status when uncontrolled" },
          { name: "onApprove", type: "({ always }) => void | Promise", defaultValue: null, required: false, description: "Called on Approve or ⌘/Ctrl+Enter. Return a promise to show a spinner and lock the card; a rejection keeps it pending" },
          { name: "onDeny", type: '({ reason: "user" | "timeout" }) => void', defaultValue: null, required: false, description: "Called on Deny, Escape, or when the countdown runs out" },
          { name: "onEdit", type: "() => void", defaultValue: null, required: false, description: "Shows an Edit button before Deny" },
          { name: "expiresIn", type: "number", defaultValue: null, required: false, description: 'Seconds until the request expires; shown as quiet "Expires in 0:42" text in the tray next to the buttons, amber in the last 10 seconds, paused while hovered or focused' },
          { name: "onExpire", type: "() => void", defaultValue: null, required: false, description: 'Called when the countdown runs out, right before onDeny({ reason: "timeout" })' },
          { name: "allowAlways", type: "boolean", defaultValue: "true", required: false, description: 'Show the "Always allow this action" checkbox' },
          { name: "alwaysLabel", type: "string", defaultValue: '"Always allow this action"', required: false, description: "Label of the checkbox" },
          { name: "approveLabel", type: "string", defaultValue: '"Approve"', required: false, description: "Primary button label" },
          { name: "denyLabel", type: "string", defaultValue: '"Deny"', required: false, description: "Quiet button label" },
          { name: "editLabel", type: "string", defaultValue: '"Edit"', required: false, description: "Edit button label" },
          { name: "shortcuts", type: "boolean", defaultValue: "true", required: false, description: "Show the ⌘↵ / Esc hints on the buttons – the shortcuts work either way" },
          { name: "label", type: "ReactNode", defaultValue: null, required: false, description: 'Small label on the gray tray above the card, e.g. "Step 4 · gmail.send"' },
          { name: "actions", type: '"card" | "tray"', defaultValue: '"card"', required: false, description: 'Where the buttons sit: in the last row of the white card next to "Always allow" (one clean card), or on a gray tray below it' },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the root" },
        ],
      },
    ],
    keyboard: [
      { keys: ["⌘", "Enter"], join: "+", action: "Approve while focus is anywhere in the card (Ctrl+Enter on Windows and Linux)" },
      { keys: ["Escape"], action: "Deny while focus is in the card" },
      { keys: ["Tab"], action: "Moves through the checkbox, Edit, Deny and Approve" },
    ],
    accessibility: [
      'role="group" named by the title and described by the description and the countdown',
      "Real buttons with aria-keyshortcuts; the kbd hints are aria-hidden",
      'The decision is announced through a polite live region ("Approved: Send campaign email")',
      'The countdown has a full text description ("Expires in 24 seconds unless approved…") linked via aria-describedby; the visible clock is aria-hidden so it isn\'t read every second, and it pauses while the card is hovered or focused',
      "While an approval is processing the card is aria-busy and the buttons are aria-disabled, so focus is never lost",
      "After a decision focus moves to the resolved row (tabIndex -1) if it was inside the card",
    ],
    motion: [
      "On a decision the card and its tray footer fade and blur out, the height glides down to a compact row inside the tray and the check or cross draws itself in",
      "The countdown text ticks down once per second without animation and turns amber in the last 10 seconds",
      "Buttons press in slightly; the checkbox tick scales in",
      "With prefers-reduced-motion everything switches instantly and only the spinner keeps turning slowly",
    ],
    responsive: [
      "Fills its container; below 400px card width the buttons share a full-width row and the shortcut hints hide",
      'Below 340px the risk badge drops the word "risk" and the resolved row drops its time',
      "Titles, descriptions and detail values truncate instead of wrapping; works down to 320px",
      "Shortcut hints are hidden on touch screens",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-crew": {
    apis: [
      {
        componentName: "AgentCrew",
        props: [
          { name: "root", type: "CrewAgent", defaultValue: null, required: true, description: "The lead – its children sit side by side below it, their children hang under them as smaller cards" },
          { name: "CrewAgent.status", type: '"active" | "idle" | "paused" | "waiting" | "done" | "failed"', defaultValue: null, required: true, description: "active twinkles its pixel mark and shimmers its line; idle, paused and done rest; waiting and failed show their color – every card stays fully visible" },
          { name: "CrewAgent.activity", type: "string", defaultValue: null, required: false, description: "One line – what it's doing, or resting, what it did last" },
          { name: "CrewAgent.context / contextLimit", type: "number / number", defaultValue: null, required: false, description: 'How full its context window is (0–1), as a thin bar in the agent\'s color – orange from 80%, red from 95% – and its size in tokens for "136k / 200k"' },
          { name: "CrewAgent.model / tools / last", type: "string / { logo, name }[] / { from, text }", defaultValue: null, required: false, description: "The model under its name, the tools as small tiles (by name in the details) and the last thing it was handed" },
          { name: "CrewAgent.task / modelLogo / started / ended / cost", type: "string / ReactNode / number / number / number", defaultValue: null, required: false, description: "In the details a click opens, as wide as the card: what it was asked, its model with the maker's logo, its usage (time – counting while it works – cost and tokens), its tools by name and the last thing it was handed" },
          { name: "CrewAgent.logo", type: "ReactNode", defaultValue: null, required: false, description: "A mark instead of its pixel pattern" },
          { name: "handoffs", type: "{ id, from, to, label? }[]", defaultValue: null, required: false, description: "Each new id runs a light along the connectors – through the agents between them – and the card it reaches lights up: a Gradient Floor in that agent's color rises from the edge it came in by and fades. The ones there on mount don't run" },
          { name: "title", type: "string", defaultValue: null, required: false, description: "The header's name, with how many agents work, need you and how many there are" },
          { name: "projects / project / onProjectChange", type: "{ id, name, working?, needsYou? }[] / string / (id) => void", defaultValue: null, required: false, description: "A project switcher takes the title's place, top left – each project with how many of its agents work or need you. Pass the chosen project's crew as root: its cards rise in and the connectors draw themselves" },
          { name: "onSteer", type: "(agent, action, message?) => void", defaultValue: null, required: false, description: "Adds steering to the details: Message (a short instruction) always, Pause and Stop while it works, Resume when paused, Approve / Decline when it needs you, Retry when it failed – update the agent from your data" },
          { name: "onSelect", type: "(agent) => void", defaultValue: null, required: false, description: "A click or Enter on a card – its details open as well" },
          { name: "formatCost", type: "(amount) => string", defaultValue: "dollars", required: false, description: 'Formats the cost in the details – "$0.52", "<$0.01"' },
          { name: "className", type: "string", defaultValue: null, required: false, description: "Extra class on the root – set the color variables on it" },
        ],
      },
    ],
    keyboard: [
      { keys: ["Tab"], action: "Moves into the crew – one stop for all cards – then to the project switcher" },
      { keys: ["←", "→", "↑", "↓"], join: "or", action: "Walks the cards" },
      { keys: ["Home", "End"], join: "or", action: "The lead, the last card" },
      { keys: ["Enter", "Space"], join: "or", action: "Opens or closes the card's details" },
      { keys: ["Esc"], action: "Closes the message field, then the details – focus goes back to the card" },
      { keys: ["↑", "↓", "Enter"], join: "or", action: "In the project switcher: picks a project; Esc closes it" },
    ],
    accessibility: [
      'A tree; every card is named with its status, activity and context – "Coder: Working, Editing cart.ts, context 38%" – and says it opens a dialog',
      "The details are a dialog named after the agent; its close button, the steering buttons and the message field are reachable by Tab",
      "The project switcher is a button with a listbox; the current project is marked as selected",
      'A polite live region reads each handoff and each steering action – "Lead handed to Coder: Guard empty carts", "Paused Coder"',
      "Focus rings show for the keyboard only, in light and dark; the message field firms its edge instead of a ring",
    ],
    motion: [
      "A handoff runs as a short light along the connectors in the parent's color, hop by hop – clear in the middle, fading to nothing at both ends",
      "The card it reaches lights up with a Gradient Floor in its agent's color: full at the edge the light came in by, rising across the card while it fades",
      "Working agents' pixel marks twinkle in a wave and their line shimmers; context bars fill smoothly",
      "A new project's cards rise in and its connectors draw themselves; the details pop in under the card, or above it where the crew ends",
      "Reduced motion turns it all off – handoffs only update the cards",
    ],
    responsive: [
      "Wide: sub-agents side by side under the lead; narrow: every level indented, the cards as wide as there's room",
      "Rows are fixed, so a changing activity or context never moves a card or a connector",
      "The details float in the top layer, as wide as their card – they never push the page or get cut off, stay inside the crew where they fit and follow the card on scroll",
      "Long names, activities, tasks and messages end in … with the full text on hover",
      'More than four tools show three tiles and "+N"; a long sender in the last handoff gives way to the message',
      'Broken numbers from an API hold: a context of NaN, below 0 or above 1 is kept in 0–100%, a NaN cost is left out, a start in the future reads 0s, and times past a day read "3d 0h"',
      "Touch screens get bigger buttons, close button and project rows to tap; on phones the switcher's list uses the width there is",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "inline-diff": {
    keyboard: [
      { keys: ["Tab", "Shift+Tab"], join: "or", action: "Move between pending changes" },
      { keys: ["‹", "›"], join: "or", action: "Toolbar arrows: highlight the previous / next pending change (wrapping around) and open its popover" },
      { keys: ["Y", "Enter"], join: "or", action: "Accept the focused change and move to the next one" },
      { keys: ["N", "Backspace"], join: "or", action: "Reject the focused change and move to the next one" },
      { keys: ["Esc"], action: "Leave the change or clear the arrow highlight" },
    ],
    accessibility: [
      'Every pending change is a focusable button labelled like "Suggestion 2 of 4: replace “available” with “live”. Press Y to accept, N to reject"',
      "Removed words are a <del>, new words an <ins>; the side that was dropped is hidden from screen readers once decided",
      "Each decision, Accept all, Reject all and Undo are announced in a polite live region with the number left",
      "After the last decision focus moves to Undo, so the keyboard is never stranded; the hidden toolbar is inert",
      "Popover buttons are labelled and keep focus on the change; visible focus rings throughout",
      "The prev/next arrows never steal focus: a focused change hands focus to the next one, otherwise the change is highlighted while focus stays on the arrow",
      "Deleted words sit on a red tint and are struck, added words on a green one – color is never the only cue (strike-through, <del> and <ins>)",
    ],
    motion: [
      "Accepting shrinks the struck words to nothing while the green tint fades and the new words settle into the text",
      "Rejecting does the opposite – the new words shrink away, the strike-through and red tint fade",
      "The popover fades up above a change and steps quickly from one change to the next",
      "The arrows only scroll the page when the next change is out of view (smoothly, or instantly with reduced motion)",
      'The toolbar cross-fades into "All changes reviewed" and the check draws itself',
      "With prefers-reduced-motion every change happens instantly",
    ],
    responsive: [
      "Fills its container; the paragraph wraps freely and changes wrap across lines with their tints",
      "The popover stays inside the card horizontally, down to 320px wide",
      "In cards narrower than 360px the prev/next arrows step aside; on touch screens the popover buttons grow and drop the key hints",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "computer-use": {
    keyboard: [
      { keys: ["Tab"], action: "Moves focus to the Take over or Hand back button" },
      { keys: ["Enter", "Space"], join: "or", action: "Takes over control from the agent or hands control back" },
    ],
    accessibility: [
      "The badge is a polite live region: screen readers hear Working, You're in control, Done or Stopped",
      "All steps are in a list for screen readers, each with done, in progress, paused or stopped – on screen only the current one shows",
      "The cursor and its name tag are decorative and hidden from screen readers",
      "Take over and Hand back are real buttons with a keyboard focus ring; nothing is told by color alone",
    ],
    motion: [
      "The cursor glides to its next target and presses in on every click; its name tag always sits at its corner",
      "While the agent works a light shimmers over the current step, and the line slides in anew with every step",
      "When the run ends the cursor fades out; with Take over it fades back to half",
      "The agent's pixel mark twinkles while it works",
      "With reduced motion the glide, press, shimmer and twinkle are off – the cursor moves straight to its place",
    ],
    responsive: [
      "Under 420px the window turns 16:10, the step's detail is left out and the address bar keeps one dot",
      "Near the right edge the name tag may reach past the window, so it never leaves the cursor's corner",
      "Long agent, model, step and address names end in an ellipsis",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "ai-answer": {
    keyboard: [
      { keys: ["Tab"], action: "Moves through source cards, citation chips, follow-ups and actions" },
      { keys: ["Esc"], action: "Closes the source preview of the focused chip" },
    ],
    accessibility: [
      "Citation chips are buttons named after their sources; the preview is a tooltip linked to the chip",
      "The answer is marked busy while it streams, so screen readers read it once it's complete",
      "Copy, feedback and status changes are announced in a polite live region",
    ],
    motion: [
      'Source cards pop in one after another while the label reads "Reading 6 sources"',
      "Words fade in out of a light blur, citation chips pop in, a pulsing dot marks where the text grows",
      'Hovering a chip lights up its source card (or the "+N" tile), hovering a card or the tile lights up its chips',
      "The answer glides to its new height; with prefers-reduced-motion the answer appears at once",
    ],
    responsive: [
      'Fills its container up to 640px; up to three source cards fit the row, the rest are a "+N" tile – two cards below 480px',
      "Tap a citation chip to open its preview on touch screens",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-steering": {
    keyboard: [
      { keys: ["↵"], action: "Queues the note for the next step" },
      { keys: ["⌘", "↵"], join: "+", action: "Applies the note to the active step right away (Ctrl ↵ on Windows)" },
      { keys: ["Shift", "↵"], join: "+", action: "New line in the note" },
      { keys: ["Esc"], action: "Clears the field" },
      { keys: ["Tab"], action: "Moves to Pause, the queued notes' Now and ✕ buttons and the send button" },
    ],
    accessibility: [
      'The plan is an ordered list labelled "Plan"; the active step has aria-current="step"',
      "Queuing, interrupting and every note the agent picks up are announced in a polite live region",
      'The field is labelled "Steer the agent" and described by the shortcut hint below it',
      'Icon buttons have labels: Pause, Resume, Remove "…", Queue for the next step',
    ],
    motion: [
      "A note the agent takes in glides from the queue into its step (620 ms) and lights up softly once it lands",
      "The card's height follows its content, so the queue opening and closing never jumps",
      "The active step spins and shimmers; done steps pop their check in",
      "With prefers-reduced-motion everything switches instantly and the shimmer stops",
    ],
    responsive: [
      "Fills its container up to 460px",
      "Below 380px the padding gets tighter",
      "Touch screens get larger buttons",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-plan": {
    keyboard: [
      { keys: ["Tab"], action: "Moves between steps, their remove buttons, the Add step field and the actions" },
      { keys: ["↑", "↓"], join: "or", action: "Moves focus to the previous or next step" },
      { keys: ["Alt", "↑", "↓"], join: "+", action: "Moves the focused step up or down" },
      { keys: ["Enter"], action: "Renames the focused step; Enter again saves. In Add step: adds the step at the end and keeps the field ready for the next one" },
      { keys: ["Esc"], action: "Cancels a rename" },
      { keys: ["Delete"], action: "Removes the focused step" },
    ],
    accessibility: [
      "The steps are an ordered list labelled with the plan's title; each step is focusable in review and describes its shortcuts",
      'Moves, renames, removals and additions are announced in a polite live region ("Moved \'Draft the board memo\' to position 3 of 5")',
      'While running, each step carries its status as text, the active one has aria-current="step", and finished or failed steps are announced',
      "The drag grip is pointer-only; Alt+arrow keys do the same from the keyboard",
      "Icon buttons are labelled, focus rings show on keyboard focus only, and the folded-away Add step is inert while running",
    ],
    motion: [
      "Reordering is live: the dragged step follows the pointer, the others slide aside, and everything settles with a FLIP glide – also for keyboard moves and order changes from props",
      "Removed steps collapse and the list closes the gap; added steps fade up into place",
      "Numbers in a hairline ring turn into a ray spinner, then into a white check on a blue fill that draws itself; the progress line fills blue segment by segment",
      'Add step folds away when the plan starts, and the card\'s last row swaps its actions for the run\'s status – a shimmering "Running · 2 of 5" with the elapsed time, then "Done in 14s"',
      "With prefers-reduced-motion everything switches instantly and the spinner stands still",
    ],
    responsive: [
      "Fills its container up to 440px; titles and details wrap, tool chips stay on one line",
      "Below 400px the footer hint drops away, below 340px gutters tighten – works down to 320px",
      "On touch screens the grip and remove button are always visible",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-island": {
    extraProps: [
      {
        name: "kind",
        type: '"think" | "search" | "read" | "edit" | "run" | "write" | "tool"',
        defaultValue: null,
        description: "Picks the step's glyph in the panel – and its color while the agent is on it",
        required: false,
      },
      {
        name: "label / detail",
        type: "string / string",
        defaultValue: null,
        description: 'What the agent does ("Reading session.ts"), and a short fact on the right in the panel ("212 lines", "+12 −4")',
        required: false,
      },
    ],
    keyboard: [
      { keys: ["Enter", "Space"], join: "or", action: "Open the panel from the pill, or activate the panel head to close it back" },
      { keys: ["Esc"], action: "Close the open panel and return focus to the pill" },
      { keys: ["Tab"], action: "Move focus across the panel head, Pause/Resume, and Stop buttons" },
    ],
    accessibility: [
      'The pill is a button with aria-expanded; its name says the agent, what it is doing and "Show details"',
      "In the panel the head is the button that closes it again; Escape and a click outside close it too, and focus goes back to the pill",
      "A polite live region says each new step and when the run is done",
      "Pause, Resume and Stop are plain buttons with their words; a focus ring shows only for the keyboard",
      "Colors only add to the glyphs and words – the state is always in text as well",
    ],
    motion: [
      "The pill changes width to fit each new step with a small spring, while the old words blur out upwards and the new ones blur in",
      "Opening grows the same shape into the panel – the ring stays in its corner",
      "The ring fills as the run goes on and turns into a green check; the agent's pixel mark twinkles while it works and the current step shimmers",
      "A finished step's colored glyph fades into a grey check",
      "Reduced motion turns all of it off – the shape and the words just change",
    ],
    responsive: [
      "The pill is as wide as its words, up to 360px or the room it has; long steps end in …",
      "The panel is 340px wide, narrower in a smaller container",
      "Three step rows at a fixed height, so the panel doesn't jump while steps come in",
      "It overlays what's below when it opens – give it a place at the top, like an island",
      'White in light mode, black in dark mode: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-group": {
    extraProps: [
      {
        name: "task",
        type: "string",
        defaultValue: null,
        description: "What the lead handed this subagent – shimmers while it works",
        required: false,
      },
      {
        name: "state",
        type: '"queued" | "working" | "done"',
        defaultValue: '"queued"',
        description: "A dashed ring and a faint row, a turning arc, or a check",
        required: false,
      },
      {
        name: "logo / color",
        type: "ReactNode / string",
        defaultValue: null,
        description:
          "The agent's logo in a circle – white, dark in dark mode; without it its pixel mark, in color if given",
        required: false,
      },
    ],
    keyboard: [
      { keys: ["Enter", "Space"], join: "or", action: "Unfold the group from the folded pill, or press ✕ to fold it back" },
      { keys: ["Esc"], action: "Fold the open group back into the pill and return focus to the pill" },
      { keys: ["↑", "↓"], join: "or", action: "Scroll the subagents list when more than eight subagents are shown" },
    ],
    accessibility: [
      'The folded pill is one button with aria-expanded; its name says the job, who leads how many subagents, how many are at work and done, and "Show the group"',
      'Open, the card is a group named by its title; ✕ folds it and so does Escape anywhere inside – focus moves to ✕ on opening and back to the pill on folding',
      "Each subagent reads out its name, its state and its task; the logos and status icons are hidden from screen readers",
      'The message reads "Last message, from Grok to Claude: …"; the full text is its tooltip when it ends in …',
      "✕ has a 44px touch target, larger than the 28px it shows",
      "The state is never color alone – queued, at work and done each have their own icon; a focus ring shows only for the keyboard",
    ],
    motion: [
      "Unfolding is one shared morph: the white shape grows from the pill to the card while every logo flies from the stack to its place – the lead's to the top, each subagent's to its row – fading straight to its own opacity, faint for the queued ones",
      "What only the open card has – the title, the line, the tasks, the status icons, the message – blurs in; the subagents that weren't in the pill blur in at their rows",
      "Folding runs it backwards: the card's contents stay inside the shrinking shape and the logos fly back into the pill",
      "While a subagent works its task shimmers and its arc turns; a new status pops in, a new message blurs in",
      "Reduced motion turns all of it off – the card just switches",
    ],
    responsive: [
      "Open 340px wide, narrower in a smaller box; the pill is as wide as its logos",
      "The card grows around the pill – give it room, or put it where it can open over the page",
      "Long titles, names, tasks and the message end in …; the at-work tag and the status icons always stay",
      "More than eight subagents scroll inside the card, with a soft edge at the bottom; the list can be focused and scrolled with the arrow keys",
      'A group without subagents yet shows only its head: "Claude has no subagents yet"',
      "Mirrors in RTL – the line, the arrow in the message and the corners",
      'Light and dark: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"; the logo circles turn dark and dark logos light',
    ],
  },
  "agent-checkpoints": {
    extraProps: [
      {
        name: "parent",
        type: "string",
        defaultValue: null,
        description:
          "Per checkpoint, the one it follows – a checkpoint whose parent already has a later one starts a new attempt on its own lane",
        required: false,
      },
      {
        name: "status",
        type: '"running" | "done" | "failed" | "stopped"',
        defaultValue: '"done"',
        description:
          "Per checkpoint – running shimmers, failed gets a badge, stopped means you rewound away while the agent worked toward it",
        required: false,
      },
    ],
    keyboard: [
      { keys: ["↑", "↓"], join: "or", action: "Moves between the checkpoints" },
      { keys: ["Home", "End"], join: "or", action: "Jumps to the first or the last checkpoint" },
      { keys: ["Enter", "Space"], join: "or", action: "Rewinds to the focused checkpoint" },
    ],
    accessibility: [
      "The checkpoints are an ordered list with one tab stop; the arrow keys move between them",
      'Every row says its title, its attempt, its status and whether it\'s current or left behind; the current one has aria-current="step"',
      "The Rewind button is a pointer shortcut – from the keyboard, Enter on the row does the same",
      'The count in the bar on top is announced politely when it changes (aria-live="polite")',
      "Status is never color alone: failed has a badge, stopped says so, the current checkpoint is announced",
    ],
    motion: [
      "A new checkpoint rises in, its dot pops and the line to it draws itself down – the card grows smoothly to make room",
      "A rewind bends a new lane out of the checkpoint you picked and draws it down to the new attempt; the attempt you left turns gray and fades back",
      "A new checkpoint's dot gets one short glint as it arrives; while the agent works toward it, its title shimmers",
      "With prefers-reduced-motion everything simply appears",
    ],
    responsive: [
      "Every row has a fixed height, so nothing jumps when a checkpoint finishes or fails – Rewind takes the place of files and time",
      "Past fourteen checkpoints the list scrolls inside the card and keeps the current one in view",
      "Narrow, the task and the file counts give way first",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "agent-inbox": {
    keyboard: [
      { keys: ["Tab"], action: "Through the layout switch, the cards and the buttons inside an open card" },
      { keys: ["Enter", "Space"], join: "or", action: "Opens or closes a card, presses Approve, Reject, Retry or Open" },
      { keys: ["Esc"], action: "Closes the open card and puts focus back on it" },
    ],
    accessibility: [
      'Each column is a labeled section ("Needs you", "Running", "Done"); each card\'s main trigger reports aria-expanded and aria-controls, and a closed card\'s details are inert',
      'Board / List is a radiogroup ("Layout") with radio options reporting aria-checked',
      "A polite live region announces how many tasks need you and how many are running",
      "All interactive controls show crisp :focus-visible rings for keyboard navigation without outline noise on pointer clicks",
    ],
    motion: [
      "Running tasks spin a small ring (900ms linear infinite) and their clock ticks every second with tabular numerals",
      "When a status changes, the card shows its new state in place first (~750ms), then FLIP-glides over to its new column",
      "Cards open in place (grid-template-rows 0fr → 1fr over 460ms) to reveal the last steps timeline and available action buttons",
      "With prefers-reduced-motion: reduce, everything switches immediately without movement",
    ],
    responsive: [
      "Three columns from about 620px; narrower containers (@container max-width: 620px) always switch to the list and hide the Board/List toggle – works down to 300px",
      "Narrow Board cards (≤ 300px via @container) compact status labels cleanly while keeping live timers and activity counts legible",
      "On touch screens (@media (pointer: coarse)), view buttons and action buttons grow taller for comfortable tap targets",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "decision-card": {
    extraProps: [
      {
        name: "Decision",
        type: "{ id, question, task?, kind?, options?, facts? }",
        defaultValue: null,
        description:
          'kind: "decision" (default) | "pick" | "approval"; options: three to five { id, title, summary?, recommended?, preview?, blocks? }; facts: two or three { label, value } for an approval',
        required: false,
      },
    ],
    keyboard: [
      { keys: ["1", "5"], join: "–", action: "Answer with that row at once; the next number goes into the field" },
      { keys: ["Home", "End"], join: "or", action: "First or last row" },
      { keys: ["↑", "↓"], join: "or", action: "Move between the rows (← → on tiles); ↓ from the last row goes into the field, ↑ from an empty field back" },
      { keys: ["Enter", "Space"], join: "or", action: "Answer with the row in focus; in the field, Enter sends your own words" },
      { keys: ["Esc"], action: "Later – folds the card to one line" },
    ],
    accessibility: [
      "The card is a group labelled by the question; the rows are a listbox with one tab stop that moves with the arrows",
      "Every row says its number key (aria-keyshortcuts); Later says Escape",
      "Answers and Later are announced politely – what you picked and how many still wait",
      "Focus rings show only for the keyboard (:focus-visible); the field for your own words gets no ring, only a firmer edge",
      "After an answer the focus moves to the next decision, the pager arrows keep it while you page, Later moves it to Show and Show back to the row – it never falls back to the page, even when your array drops the decision in focus",
      "After the last answer the card folds away and can't know your composer: move the focus there yourself in onDecide, e.g. if (open.length === 1) composerRef.current?.focus()",
    ],
    motion: [
      "The next decision fades in; after the last answer the card folds away – its height to zero, then gone",
      "Brought up with reveal, the card pulses gray once",
      "With prefers-reduced-motion everything simply appears",
    ],
    responsive: [
      "One white card with a hairline edge and a soft lift, no gray layer around it – it takes the width of your composer",
      "Long titles and fact values wrap to a second line, then end in …; summaries and the task stay on one line – nothing leaves the card on phones",
      "One or two tiles keep the size of three; below 420px the tiles turn into rows",
      "On touch screens rows are 44px tall and buttons 32px to see, 40px to hit",
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
  "chat-composer": {
    keyboard: [
      { keys: ["Enter"], action: "Send the message when the field is non-empty" },
      { keys: ["Shift", "Enter"], join: "+", action: "Insert a new line inside the message field" },
      { keys: ["↑", "↓"], join: "or", action: "Move through an open menu" },
      { keys: ["Home", "End"], join: "or", action: "Jump to the first or last entry of a menu" },
      { keys: ["Enter", "Space"], join: "or", action: "Pick the highlighted entry (in a menu); in the apps menu it connects or disconnects the app" },
      { keys: ["Esc"], action: "Close a menu and return to its button, or discard a recording" },
      { keys: ["Tab"], action: "Close a menu and move on from its button" },
    ],
    accessibility: [
      "Picked modes, models, folders and connected apps are announced through a polite live region",
      "The plus button opens a menu (menuitems, plan mode a menuitemcheckbox); approval, model and folder open listboxes; the apps menu uses menuitemcheckboxes; each button reports aria-expanded",
      "A long folder name shortens with an ellipsis – the full name is in its tooltip and in the picker",
      "Clicking anywhere on the white writing area focuses the message field; the last row sits on a gray layer under it",
      "Menus use aria-activedescendant, so screen readers follow the highlight; a closed menu leaves the layout",
    ],
    motion: [
      "Picking an approval mode blurs the new icon and label into the button; Full access turns it red",
      "The menus morph out of the corner next to their button, open toward the side with more room and stay inside the visible frame; the plus menu spans the composer; the folder menu lines up with its button's left edge, the apps menu with its right edge",
      "A hover fill fades in under the pointer and glides between rows",
      "While recording, the heard words appear in gray and turn dark once confirmed; a dotted audio trace scrolls next to the controls",
      "All transitions collapse to instant changes with prefers-reduced-motion",
    ],
    responsive: [
      "Clean fills its container up to 560px wide with 13px type and 28px controls (Classic up to 680px); below 400px the approval button keeps just its icon",
      'In the last row the folder\'s name shortens first, so "Connect apps" and its marks always keep their place on the right',
      'Dark mode built in: switches when an ancestor (usually <html>) has the class dark or data-theme="dark"',
    ],
  },
};

const componentDocs = {};

for (const item of catalog) {
  let primaryContent = null;
  let primaryPath = null;

  for (const variant of item.variants) {
    const name = `${item.slug}${variant === "clean" ? "-clean" : ""}`;
    const file = `${name}.tsx`;
    const source = `${item.folder}/${file}`;
    expected.add(source);
    const fullPath = join(library, source);
    const content = await readFile(fullPath, "utf8");
    if (primaryContent === null) {
      primaryContent = content;
      primaryPath = fullPath;
    }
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

  if (primaryContent && primaryPath) {
    const apis = extractApis(primaryPath, primaryContent);
    const curated = CURATED_DOCS[item.slug];
    if (curated?.extraProps && apis.length > 0) {
      apis[0] = { ...apis[0], props: [...apis[0].props, ...curated.extraProps] };
    }
    const auto = buildAutoDocs(item, primaryContent, apis);
    if (curated) {
      const { extraProps: _extra, ...restCurated } = curated;
      componentDocs[item.slug] = { ...auto, ...restCurated };
    } else {
      componentDocs[item.slug] = auto;
    }
  }
}

await writeFile(
  join(site, "src/component-docs.generated.json"),
  JSON.stringify(componentDocs, null, 2) + "\n",
);

for (const folder of ["components", "screens", "blocks", "illustrations", "motion"]) {
  for (const file of await readdir(join(library, folder))) {
    if (file.endsWith(".tsx") && !expected.has(`${folder}/${file}`)) throw new Error(`Missing catalog entry: ${folder}/${file}`);
  }
}

const origin = (process.env.YOHO_SITE_URL ?? "https://design.yohoia.cn").replace(/\/$/, "");
const registry = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "yoho-design",
  homepage: origin,
  items: entries,
};
for (const target of [join(publicDir, "registry.json"), join(registryDir, "registry.json")]) {
  await writeFile(target, JSON.stringify(registry, null, 2) + "\n");
}

const llms = `# YOHO Design\n\nOpen-source React UI for AI agents. ${catalog.length} component families, ${entries.length} source variants.\n\n- React 19, TypeScript and CSS included in each component.\n- MIT license. Preserve the notice included with each registry file.\n- Install an item with \`npx shadcn@latest add ${origin}/r/<name>.json\`.\n- Documentation: ${origin}/docs\n- Registry index: ${origin}/r/registry.json\n- Skill: ${origin}/skills/yoho-design/SKILL.md\n\n## Components\n\n${catalog.map(item => `- [${item.title}](${origin}/component/${item.slug}) — ${item.description} Registry variants: ${item.variants.map(variant => item.slug + (variant === "clean" ? "-clean" : "")).join(", ")}.`).join("\n")}\n`;
await writeFile(join(publicDir, "llms.txt"), llms);
await copyFile(join(library, "LICENSE"), join(publicDir, "LICENSE.txt"));
const skillDir = join(publicDir, "skills", "yoho-design");
await mkdir(skillDir, { recursive: true });
await writeFile(join(skillDir, "SKILL.md"), `---\nname: yoho-design\ndescription: Find and install YOHO Design React UI components for AI agents, chat, and application interfaces.\n---\n\n# YOHO Design\n\n1. Read ${origin}/llms.txt or query the registry at ${origin}/r/registry.json.\n2. Select a component and style that match the user's task.\n3. Inspect the TSX source in the registry item to learn its props and intended behavior.\n4. Install using \`npx shadcn@latest add ${origin}/r/<name>.json\` or copy the source into a React 19 project.\n5. Connect the component to the application's runtime data, callbacks, and permissions. Preserve its MIT notice.\n`);
console.log(`Generated ${entries.length} registry items and docs for ${catalog.length} component families.`);
