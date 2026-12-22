import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Add01Icon, ArrowRight01Icon, CheckmarkCircle02Icon, Copy01Icon, Folder01Icon,
  Search01Icon, SparklesIcon, Settings01Icon, File01Icon, Globe02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { YohoMark } from "./brand";
import { ChatComposer as PairedChatComposer } from "../../components/chat-composer-clean";
import type { AgentTask } from "../../components/agent-inbox-clean";
import type { Checkpoint } from "../../components/agent-checkpoints-clean";

// Each independently loaded library file exposes its own component API. These examples
// are shared by the Clean and Classic versions of the same component.
export type DemoModule = Record<string, ComponentType<any>>;
type Demo = (module: DemoModule) => ReactNode;

const icon = (value: typeof Add01Icon, size = 17) => <HugeiconsIcon icon={value} size={size} strokeWidth={1.7} />;
const Row = ({ children }: { children: ReactNode }) => <div className="demo-row">{children}</div>;
const Stack = ({ children }: { children: ReactNode }) => <div className="demo-stack">{children}</div>;
const demoButton = (label: string) => <button type="button" className="sample-button">{label}</button>;
const avatar = (name: string, color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${color}"/><text x="40" y="47" font-size="27" text-anchor="middle" fill="white" font-family="Arial" font-weight="600">${name}</text></svg>`)}`;
const avatars = [avatar("A", "#6e876f"), avatar("M", "#7584aa"), avatar("J", "#c38d73")];
const steps = [{ id: "1", label: "Read source documents", done: true }, { id: "2", label: "Research key findings", done: true }, { id: "3", label: "Draft the report" }, { id: "4", label: "Review and deliver" }];
const decisions = [{ id: "1", title: "Send the summary?", detail: "The weekly report is ready for the team.", primary: "Approve", secondary: "Review" }, { id: "2", title: "Include archived sources?", detail: "3 older documents found.", primary: "Include", secondary: "Skip", collapsed: true }];
const menuItems = [{ label: "Open file", icon: File01Icon }, { label: "Duplicate", icon: Copy01Icon, shortcut: "⌘D" }, { label: "Rename", icon: Settings01Icon }, { label: "Delete", danger: true }];

function PaginationDemo({ m }: { m: DemoModule }) {
  const [page, setPage] = useState(2);
  return <m.Pagination page={page} onPageChange={setPage} total={128} pageSize={10} />;
}

function PopoverDemo({ m }: { m: DemoModule }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return <><button ref={anchor} className="sample-button" onClick={() => setOpen(!open)} aria-expanded={open}>Update settings {icon(Settings01Icon, 15)}</button><m.Popover open={open} anchor={anchor} onClose={() => setOpen(false)} title="Run settings" description="Change how your agent works."><label className="sample-check"><input type="checkbox" defaultChecked /> Require approval before sending</label></m.Popover></>;
}

function NotificationDemo({ m }: { m: DemoModule }) {
  const [notices, setNotices] = useState([{ id: "1", title: "Report is ready", text: "Your research agent completed the task.", badge: "Just now" }, { id: "2", title: "Review needed", text: "2 decisions are waiting for you.", badge: "5 min ago" }]);
  return <m.NotificationStack notices={notices} onDismiss={(notice: { id: string }) => setNotices((current) => current.filter((item) => item.id !== notice.id))} />;
}

function CommentDemo({ m }: { m: DemoModule }) {
  const user = { name: "Alex Chen", avatar: avatars[0] };
  const assistant = { name: "Research Agent", assistant: true };
  return <m.CommentThread title="Review" currentUser={user} assistant={assistant} messages={[{ id: "1", author: user, createdAt: Date.now() - 3600000, text: "Can we include the latest figures?" }, { id: "2", author: assistant, createdAt: Date.now() - 120000, text: "I’ve updated the report with the latest data.", status: "Done", details: ["Checked 4 sources", "Updated revenue figures"] }]} onReply={(text: string) => ({ id: String(Date.now()), author: user, createdAt: Date.now(), text })} />;
}

function TickerDemo({ m }: { m: DemoModule }) {
  const [value, setValue] = useState(1284);
  useEffect(() => { const timer = window.setInterval(() => setValue((n) => n + 7), 2600); return () => window.clearInterval(timer); }, []);
  return <div className="demo-metric"><span>Tasks completed</span><strong><m.NumberTicker value={value} /></strong><button className="sample-button" onClick={() => setValue((n) => n + 25)}>Add 25 tasks</button></div>;
}

export const demos: Record<string, Demo> = {
  "tool-call-card": (m) => <Stack><m.ToolCallCard name="search_web" summary="Found 12 relevant sources" status="success" duration={1240} args={{ query: "AI agent design patterns" }} result={{ sources: 12, relevant: true }} /><m.ToolCallCard name="read_document" summary="Analyzing the report" status="running" args={{ file: "research-notes.pdf" }} /></Stack>,
  "agent-checkpoints": (m) => <AgentCheckpointsGallery m={m} />,
  "agent-inbox": (m) => <AgentInboxGallery m={m} />,
  "decision-card": (m) => <DecisionCardGallery m={m} />,
  "decision-inbox": (m) => <m.DecisionInbox decisions={decisions} />,
  "thinking-loader": (m) => <Stack><m.ThinkingLoader phases={["Thinking…", "Reviewing sources…", "Preparing response…"]} loop /><m.ThinkingLoader phases={["Thinking…"]} done /></Stack>,
  "progress-tracker": (m) => <m.ProgressTracker title="Research workflow" steps={steps} />,
  "smart-recommendation": (m) => <m.SmartRecommendation title="Suggested next step" options={[{ id: "1", label: "Summarize findings", reason: "All sources have been reviewed.", signal: 3 }, { id: "2", label: "Gather more data", reason: "Verify additional sources first.", signal: 1 }]} defaultOpen />,
  "email-draft": (m) => <m.EmailDraft agent="Research Agent" contacts={[{ name: "Jamie Lee", email: "jamie@example.com" }]} tones={[{ id: "plain", label: "Professional", body: (c: { name: string }) => `Hi ${c.name},\n\nThe research report is ready for your review. I've attached the key findings.\n\nBest,\nYOHO Agent` }]} attachment="research-summary.pdf" />,
  "change-summary": (m) => <m.ChangeSummary title="Weekly performance" period="Last 7 days" changes={[{ label: "Completed tasks", change: "+24%", tone: "good", direction: "up" }, { label: "Average runtime", change: "−12%", tone: "good", direction: "down" }, { label: "Failed runs", change: "+2", tone: "bad", direction: "up" }]} />,
  "tips-panel": (m) => <m.TipsPanel title="Get started" tips={[{ id: "1", title: "Create an agent", description: "Set up a new workflow.", action: "Create", primary: true }, { id: "2", title: "Connect tools", description: "Give your agent the right resources.", action: "Connect" }]} />,
  "chat-composer": (m) => <m.ChatComposer />,
  "message-actions": (m) => <Stack><p className="demo-message">I found three relevant sources and summarized the key findings for you.</p><m.MessageActions text="I found three relevant sources and summarized the key findings for you." versions={3} /></Stack>,
  "comment-thread": (m) => <CommentDemo m={m} />,
  "reaction-bar": (m) => <m.ReactionBar reactions={{ like: { count: 24 }, comment: { count: 8 }, repost: { count: 3 } }} />,
  "rating": (m) => <Stack><m.Rating defaultValue={4} size="lg" /><m.Rating variant="thumbs" /></Stack>,
  "avatar": (m) => <Row><m.Avatar name="Alex Chen" size={40} status="online" /><m.Avatar name="Mia Lee" size={40} status="away" /><m.Avatar name="Research Agent" kind="agent" size={40} working /><m.AvatarGroup size={32} max={3} total={5}><m.Avatar name="Ari" /><m.Avatar name="Ben" /><m.Avatar name="Jules" /></m.AvatarGroup></Row>,
  "badge": (m) => <Row><m.Badge tone="info" live>Running</m.Badge><m.Badge tone="success" dot>Completed</m.Badge><m.Badge tone="warning" dot>Review</m.Badge><m.Badge tone="danger">Failed</m.Badge></Row>,
  "button": (m) => <Row><m.Button icon={icon(Add01Icon)}>Create agent</m.Button><m.Button variant="secondary">Cancel</m.Button><m.Button variant="ghost">More</m.Button></Row>,
  "icon-button": (m) => <Row><m.IconButton icon={Add01Icon} label="Add" variant="primary" /><m.IconButton icon={Copy01Icon} label="Copy" variant="secondary" /><m.IconButton icon={Settings01Icon} label="Settings" variant="ghost" /></Row>,
  "card": (m) => <m.Card><m.CardHeader title="Research Agent" description="Ready to run" icon={icon(SparklesIcon)} /><m.CardContent><p className="demo-message">Collect, analyze and summarize information.</p></m.CardContent><m.CardFooter>Last run · 2 min ago</m.CardFooter></m.Card>,
  "code-block": (m) => <m.CodeBlock filename="agent.ts" language="typescript" code={'const agent = await run({\n  task: "Summarize research",\n  model: "gpt-5",\n});'} highlightLines={[2]} />,
  "kbd": (m) => <Row><m.Kbd keys={["mod", "K"]} /><m.Kbd keys={["shift", "enter"]} /><m.Kbd keys="esc" /></Row>,
  "resizable": (m) => <m.ResizablePanelGroup direction="horizontal" style={{ height: 136, border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden" }}><m.ResizablePanel defaultSize={38} minSize={20}><div className="demo-pane">Files<br /><small>3 documents</small></div></m.ResizablePanel><m.ResizableHandle withHandle /><m.ResizablePanel defaultSize={62} minSize={20}><div className="demo-pane">Workspace<br /><small>Drag to resize</small></div></m.ResizablePanel></m.ResizablePanelGroup>,
  "scroll-area": (m) => <m.ScrollArea maxHeight={140} type="always" fade><Stack>{Array.from({ length: 8 }, (_, i) => <div className="demo-list-row" key={i}>{icon(File01Icon, 14)} Research notes {i + 1}.md</div>)}</Stack></m.ScrollArea>,
  "separator": (m) => <Stack><p className="demo-message">Continue with your account</p><m.Separator label="or" />{demoButton("Sign in with email")}</Stack>,
  "checkbox": (m) => <Stack><m.Checkbox label="Enable tool calls" defaultChecked /><m.Checkbox label="Human approval" description="Review sensitive actions before execution." /><m.Checkbox label="Send notifications" defaultChecked /></Stack>,
  "color-picker": (m) => <m.ColorPicker label="Accent color" defaultValue="#1d93d2" showValue presets={["#1d93d2", "#4376d0", "#e2a043", "#ca6a66", "#292929"]} />,
  "date-picker": (m) => <m.DatePicker label="Scheduled run" defaultValue={new Date(2026, 11, 22)} />,
  "form-field": (m) => <m.FormField label="Agent name" required hint="Give your agent a clear name."><input className="sample-input" placeholder="Research agent" /></m.FormField>,
  "number-input": (m) => <m.NumberInput label="Token budget" defaultValue={4000} min={0} max={100000} step={500} unit="tokens" />,
  "otp-input": (m) => <m.OtpInput label="Verification code" length={6} defaultValue="12" />,
  "select": (m) => <m.Select label="Model" defaultValue="gpt" options={[{ value: "gpt", label: "GPT-5" }, { value: "claude", label: "Claude" }, { value: "gemini", label: "Gemini" }]} />,
  "switch": (m) => <Stack><m.Switch label="Automatic runs" description="Run on schedule" defaultChecked placement="end" /><m.Switch label="Require approval" placement="end" /></Stack>,
  "tag-input": (m) => <m.TagInput label="Tools" defaultValue={["Search", "Files", "Email"]} placeholder="Add a tool…" />,
  "text-area": (m) => <m.TextArea label="Instructions" placeholder="Describe what the agent should do…" defaultValue="Review recent activity and summarize the key findings." maxLength={220} counter expandable />,
  "text-field": (m) => <m.TextField label="Search workspace" prefix={icon(Search01Icon, 15)} placeholder="Find a document…" clearable />,
  "time-picker": (m) => <m.TimePicker label="Run at" defaultValue="09:30" />,
  "breadcrumb": (m) => <m.Breadcrumb items={[{ label: "Workspace" }, { label: "Agents" }, { label: "Research" }]} />,
  "context-menu": (m) => <m.ContextMenu items={menuItems}><div className="demo-context" tabIndex={0}>{icon(Folder01Icon, 24)}<span>Right-click here</span></div></m.ContextMenu>,
  "dropdown-menu": (m) => <m.DropdownMenu items={menuItems} trigger={({ triggerProps }: { triggerProps: Record<string, unknown> }) => <button className="sample-button" {...triggerProps}>Actions <span aria-hidden="true">⌄</span></button>} />,
  "filter-menu": (m) => <m.FilterMenu groups={[{ id: "status", label: "Status", options: [{ id: "running", label: "Running", color: "#4c83c4" }, { id: "done", label: "Completed", color: "#43856b" }, { id: "failed", label: "Failed", color: "#c56e6e" }] }, { id: "type", label: "Agent type", options: [{ id: "research", label: "Research" }, { id: "writer", label: "Writing" }] }]} defaultOpen={["status"]} />,
  "pagination": (m) => <PaginationDemo m={m} />,
  "profile-menu": (m) => <m.ProfileMenu name="Alex Chen" email="alex@example.com" avatar={<span className="demo-person">AC</span>} items={[{ id: "settings", label: "Settings", icon: icon(Settings01Icon) }, { id: "docs", label: "Documentation", icon: icon(File01Icon) }]} setup={{ done: 2, total: 4, next: "Connect a tool" }} />,
  "segmented-control": (m) => <m.SegmentedControl options={[{ value: "all", label: "All" }, { value: "active", label: "Active", count: 3 }, { value: "done", label: "Done" }]} defaultValue="all" />,
  "toggle-group": (m) => <m.ToggleGroup items={[{ value: "table", label: "Table" }, { value: "cards", label: "Cards" }, { value: "list", label: "List" }]} defaultValue={["table"]} />,
  "tree-view": (m) => <m.TreeView defaultExpanded={["project"]} defaultSelected="notes" items={[{ id: "project", label: "Research project", icon: icon(Folder01Icon), children: [{ id: "notes", label: "notes.md", icon: icon(File01Icon) }, { id: "sources", label: "sources.json", icon: icon(File01Icon) }] }, { id: "results", label: "Results", icon: icon(Folder01Icon) }]} />,
  "dialog": (m) => <m.Dialog trigger={demoButton("Open dialog")} title="Create agent" description="Configure a new AI agent for this workspace."><label className="sample-label">Agent name<input className="sample-input" placeholder="Research agent" /></label></m.Dialog>,
  "empty-state": (m) => <m.EmptyState title="No tasks yet" text="Create a task to get your agent started." action={demoButton("Create task")} />,
  "hover-card": (m) => <m.HoverCard content={<Stack><strong>Research Agent</strong><span className="demo-message">Specializes in finding and analyzing sources.</span></Stack>}>{demoButton("Hover to preview")}</m.HoverCard>,
  "notification-stack": (m) => <NotificationDemo m={m} />,
  "popover": (m) => <PopoverDemo m={m} />,
  "skeleton": (m) => <Stack><Row><m.Skeleton width={42} height={42} radius="50%" /><Stack><m.Skeleton width={140} height={11} /><m.Skeleton width={95} height={10} /></Stack></Row><m.Skeleton width="100%" height={52} /></Stack>,
  "spinner": (m) => <Row><m.Spinner size={16} /><m.Spinner size={24} /><m.Spinner size={32} /><span className="demo-message">Loading…</span></Row>,
  "tooltip": (m) => <m.Tooltip content="Search all components" shortcut="⌘K">{demoButton("Hover for tooltip")}</m.Tooltip>,
  "logo-marquee": (m) => <m.LogoMarquee logos={[{ name: "Studio", color: "#518067" }, { name: "Northstar", color: "#7894c4" }, { name: "Orbit", color: "#c69155" }, { name: "Daylight", color: "#bb7a80" }, { name: "Field", color: "#679385" }]} labels="beside" />,
  "testimonial-wall": (m) => <m.TestimonialWall columns={2} items={[{ name: "Alex Chen", role: "Sample role", quote: "The workflow is clear at every step." }, { name: "Jamie Lee", role: "Sample role", quote: "I can see exactly what the agent is doing." }, { name: "Mia Wong", role: "Sample role", quote: "Reviewing the work is straightforward." }, { name: "Casey Park", role: "Sample role", quote: "The components are easy to combine." }]} />,
  "agent-team": (m) => <m.AgentTeam prompt="Analyze the latest research" members={[{ role: "Researcher", avatar: avatars[0] }, { role: "Analyst", avatar: avatars[1] }, { role: "Writer", avatar: avatars[2] }]} />,
  "cover-flow": (m) => <m.CoverFlow itemWidth={120} itemHeight={145} items={[{ id: 1, title: "Research", cover: <div className="demo-cover" style={{ background: "#476e59" }}>Research</div> }, { id: 2, title: "Field notes", cover: <div className="demo-cover" style={{ background: "#7d91ab" }}>Field<br />notes</div> }, { id: 3, title: "Analysis", cover: <div className="demo-cover" style={{ background: "#c98e66" }}>Analysis</div> }, { id: 4, title: "Summary", cover: <div className="demo-cover" style={{ background: "#42666b" }}>Summary</div> }]} defaultIndex={1} />,
  "empty-calendar": (m) => <m.EmptyCalendar />,
  "enrichment-orbit": (m) => <m.EnrichmentOrbit />,
  "frost-cloud": (m) => <m.FrostCloud />,
  "ghosted-chat": (m) => <m.GhostedChat />,
  "glow-cloud": (m) => <m.GlowCloud />,
  "integration-beam": (m) => <m.IntegrationBeam center={{ name: "YOHO Design", logo: <YohoMark className="yoho-logo-beam" /> }} />,
  "integration-grid": (m) => <m.IntegrationGrid mark={<YohoMark className="yoho-logo-grid" />} />,
  "layer-stack": (m) => <m.LayerStack />,
  "lead-sourcing": (m) => <m.LeadSourcing />,
  "logo-cluster": (m) => <m.LogoCluster />,
  "model-orbit": (m) => <m.ModelOrbit />,
  "model-wheel": (m) => <m.ModelWheel />,
  "region-dach": (m) => <m.RegionDach showSwitcher />,
  "side-folder": (m) => <m.SideFolder />,
  "tab-overload": (m) => <m.TabOverload />,
  "team-invite": (m) => <m.TeamInvite avatars={[{ src: avatars[0], name: "Alex" }, { src: avatars[1], name: "Mia" }, { src: avatars[2], name: "Jamie" }]} />,
  "grid-background": (m) => <m.GridBackground><div className="demo-grid-content">{icon(Globe02Icon, 25)}<strong>Connected by design</strong></div></m.GridBackground>,
  "number-ticker": (m) => <TickerDemo m={m} />,
  "shimmer-loader": (m) => <Stack><m.ShimmerText>Analyzing content…</m.ShimmerText><m.Skeleton width="100%" height={13} /><m.Skeleton width="75%" height={13} /><m.Skeleton width="45%" height={13} /></Stack>,
  "text-reveal": (m) => <div className="demo-reveal"><m.TextReveal text="Better interfaces for human and agent collaboration." once={false} stagger={70} /></div>,
};

function ExampleSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="demo-example-section"><h3>{title}</h3><Row>{children}</Row></section>;
}

function ButtonDetail({ m }: { m: DemoModule }) {
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setLoading(false), 1300);
    return () => window.clearTimeout(timer);
  }, [loading]);
  return <div className="demo-examples">
    <ExampleSection title="Variants">
      <m.Button>Run agent</m.Button><m.Button variant="secondary">Cancel</m.Button><m.Button variant="ghost">Details</m.Button><m.Button variant="destructive">Remove</m.Button>
    </ExampleSection>
    <ExampleSection title="Sizes and icons">
      <m.Button size="sm" variant="secondary" icon={icon(Add01Icon, 13)}>New task</m.Button><m.Button size="md" iconRight={icon(ArrowRight01Icon)}>Continue</m.Button><m.Button size="lg" variant="secondary">Open workspace</m.Button>
    </ExampleSection>
    <ExampleSection title="Interaction states">
      <m.Button variant="secondary" icon={icon(Copy01Icon)}>Duplicate</m.Button><m.Button variant="secondary" icon={icon(Settings01Icon)} aria-label="Settings" /><m.Button loading={loading} onClick={() => setLoading(true)}>Run analysis</m.Button><m.Button disabled variant="secondary">Unavailable</m.Button>
    </ExampleSection>
  </div>;
}

function ToolCallDetail({ m }: { m: DemoModule }) {
  const [phase, setPhase] = useState(0);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (phase >= 2) return;
    const timer = window.setTimeout(() => setPhase(value => value + 1), phase === 0 ? 1500 : 2200);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (!retrying) return;
    const timer = window.setTimeout(() => { setPhase(3); setRetrying(false); }, 1250);
    return () => window.clearTimeout(timer);
  }, [retrying]);
  return <div className="demo-tool-session">
    <p className="demo-user-query">Find the latest project notes and prepare a short summary.</p>
    <m.ToolCallGroup defaultOpen>
      <m.ToolCallCard name="search_web" icon={icon(Search01Icon)} summary={phase ? "Found 12 relevant sources" : "Searching project resources"} status={phase ? "success" : "running"} duration={phase ? 1500 : undefined} args={{ query: "AI agent design patterns" }} result={phase ? { sources: 12, relevant: true } : undefined} />
      {phase >= 1 && <m.ToolCallCard name="read_document" icon={icon(File01Icon)} summary={phase === 3 ? "Read 4 project documents" : "Reading research notes"} status={phase === 3 ? "success" : retrying || phase === 1 ? "running" : "error"} args={{ file: "research-notes.pdf" }} result={phase === 3 ? { pages: 4, status: "complete" } : undefined} duration={phase >= 2 && !retrying ? 2200 : undefined} error={phase === 2 && !retrying ? "The document could not be reached. Try again." : undefined} onRetry={() => setRetrying(true)} />}
      {phase === 3 && <m.ToolCallCard name="summarize" icon={icon(SparklesIcon)} summary="Prepared the research brief" status="success" duration={840} result={{ findings: 3 }} />}
    </m.ToolCallGroup>
    {phase === 3 && <p className="demo-message">The project notes have been reviewed. Your research brief is ready.</p>}
  </div>;
}

function SlackMiniIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 2447.6 2452.5" fill="none">
      <g clipRule="evenodd" fillRule="evenodd">
        <path d="m897.4 0c-135.3.1-244.8 109.9-244.7 245.2-.1 135.3 109.5 245.1 244.8 245.2h244.8v-245.1c.1-135.3-109.5-245.1-244.9-245.3.1 0 .1 0 0 0m0 654h-652.6c-135.3.1-244.9 109.9-244.8 245.2-.2 135.3 109.4 245.1 244.7 245.3h652.7c135.3-.1 244.9-109.9 244.8-245.2.1-135.4-109.5-245.2-244.8-245.3z" fill="#36C5F0" />
        <path d="m2447.6 899.2c.1-135.3-109.5-245.1-244.8-245.2-135.3.1-244.9 109.9-244.8 245.2v245.3h244.8c135.3-.1 244.9-109.9 244.8-245.3zm-652.7 0v-654c.1-135.2-109.4-245-244.7-245.2-135.3.1-244.9 109.9-244.8 245.2v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.3z" fill="#2EB67D" />
        <path d="m1550.1 2452.5c135.3-.1 244.9-109.9 244.8-245.2.1-135.3-109.5-245.1-244.8-245.2h-244.8v245.2c-.1 135.2 109.5 245 244.8 245.2zm0-654.1h652.7c135.3-.1 244.9-109.9 244.8-245.2.2-135.3-109.4-245.1-244.7-245.3h-652.7c-135.3.1-244.9 109.9-244.8 245.2-.1 135.4 109.4 245.2 244.7 245.3z" fill="#ECB22E" />
        <path d="m0 1553.2c-.1 135.3 109.5 245.1 244.8 245.2 135.3-.1 244.9-109.9 244.8-245.2v-245.2h-244.8c-135.3.1-244.9 109.9-244.8 245.2zm652.7 0v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.2v-653.9c.2-135.3-109.4-245.1-244.7-245.3-135.4 0-244.9 109.8-244.8 245.1 0 0 0 .1 0 0" fill="#E01E5A" />
      </g>
    </svg>
  );
}

function GitHubMiniIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function NotionMiniIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
    </svg>
  );
}

function FigmaMiniIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 38 57" fill="none">
      <path d="M19 28.5A9.5 9.5 0 1 1 28.5 19 9.5 9.5 0 0 1 19 28.5Z" fill="#1ABCFE" />
      <path d="M9.5 47.5A9.5 9.5 0 0 1 19 38v9.5a9.5 9.5 0 0 1-9.5 0Z" fill="#0ACF83" />
      <path d="M19 0v19h9.5a9.5 9.5 0 0 0 0-19H19Z" fill="#FF7262" />
      <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5Z" fill="#F24E1E" />
      <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5Z" fill="#A259FF" />
    </svg>
  );
}

function StripeMiniIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="5" fill="#635BFF" />
      <path
        d="M11.6 9.3c0-.72.6-1.01 1.56-1.01 1.39 0 3.15.42 4.54 1.18V5.17C16.18 4.56 14.68 4.3 13.16 4.3c-3.71 0-6.18 1.94-6.18 5.18 0 5.05 6.95 4.24 6.95 6.42 0 .85-.74 1.13-1.78 1.13-1.54 0-3.51-.63-5.07-1.49v4.36c1.73.74 3.48 1.06 5.07 1.06 3.8 0 6.41-1.88 6.41-5.16-.02-5.45-6.96-4.48-6.96-6.5Z"
        fill="#ffffff"
      />
    </svg>
  );
}

const CHECKPOINT_TIMELINE: Checkpoint[] = [
  { id: "brief", title: "Read the brief", icon: <SlackMiniIcon />, at: 9_000, cost: 0.02 },
  { id: "scaffold", title: "Scaffolded the pricing page", parent: "brief", icon: <GitHubMiniIcon />, files: 4, at: 30_000, cost: 0.06 },
  { id: "copy", title: "Wrote the plan copy", parent: "scaffold", icon: <NotionMiniIcon />, files: 1, at: 47_000, cost: 0.05 },
  { id: "table", title: "Built the pricing table", parent: "copy", icon: <FigmaMiniIcon />, files: 3, at: 81_000, cost: 0.11 },
  { id: "checkout", title: "Added Stripe checkout", parent: "table", icon: <StripeMiniIcon />, files: 5, at: 122_000, cost: 0.14 },
  { id: "fail", title: "Tests failing – 4 of 12", parent: "checkout", icon: <GitHubMiniIcon />, status: "failed", at: 148_000, cost: 0.04 },
  { id: "elements", title: "Switched to Stripe Elements", parent: "table", icon: <StripeMiniIcon />, files: 3, at: 186_000, cost: 0.12 },
  { id: "pass", title: "Tests pass – 12 of 12", parent: "elements", icon: <GitHubMiniIcon />, at: 210_000, cost: 0.04 },
  { id: "pr", title: "Opened the pull request", parent: "pass", icon: <GitHubMiniIcon />, files: 1, at: 221_000, cost: 0.03 },
];

function AgentCheckpointsGallery({ m }: { m: DemoModule }) {
  const [items] = useState<Checkpoint[]>(CHECKPOINT_TIMELINE);
  return <m.AgentCheckpoints checkpoints={items} task="Ship the pricing page" />;
}

function AgentCheckpointsDetail({ m }: { m: DemoModule }) {
  const [items, setItems] = useState<Checkpoint[]>(() => [CHECKPOINT_TIMELINE[0]]);
  const [head, setHead] = useState<string>(CHECKPOINT_TIMELINE[0].id);
  const [autoPlay, setAutoPlay] = useState(true);
  const rewindTimersRef = useRef<number[]>([]);
  const seqRef = useRef(0);

  // Auto-play the full 9-checkpoint 2-attempt git-style run (stops permanently on user rewind)
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setItems(CHECKPOINT_TIMELINE);
      setHead(CHECKPOINT_TIMELINE[CHECKPOINT_TIMELINE.length - 1].id);
      return;
    }

    const scheduleMs = [0, 1000, 2600, 4000, 5600, 7000, 8200, 9800, 11000];
    const timers: number[] = [];

    for (let i = 1; i < CHECKPOINT_TIMELINE.length; i++) {
      const idx = i;
      timers.push(
        window.setTimeout(() => {
          const slice = CHECKPOINT_TIMELINE.slice(0, idx + 1).map((cp, j) =>
            j === idx && idx === 5 ? { ...cp, status: "running" as const } : cp,
          );
          setItems(slice);
          setHead(CHECKPOINT_TIMELINE[idx].id);
        }, scheduleMs[idx]),
      );
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay]);

  useEffect(() => {
    return () => {
      for (const id of rewindTimersRef.current) window.clearTimeout(id);
    };
  }, []);

  function handleRewind(target: Checkpoint) {
    setAutoPlay(false);
    for (const id of rewindTimersRef.current) window.clearTimeout(id);
    rewindTimersRef.current = [];

    seqRef.current += 1;
    const tag = seqRef.current;
    const lastAt = items.reduce((max, cp) => Math.max(max, cp.at ?? 0), 0);
    const branchId = `branch-${tag}`;
    const passId = `pass-${tag}`;
    const prId = `pr-${tag}`;

    const prevHeadId = head;
    setItems((prev) => [
      ...prev.map((cp) =>
        cp.id === prevHeadId && cp.status !== "failed"
          ? { ...cp, status: "stopped" as const }
          : cp,
      ),
      {
        id: branchId,
        title: "Switched to Stripe Elements",
        parent: target.id,
        icon: <StripeMiniIcon />,
        status: "running",
        files: 3,
        at: lastAt + 3_000,
        cost: 0.06,
      },
    ]);
    setHead(branchId);

    rewindTimersRef.current.push(
      window.setTimeout(() => {
        setItems((prev) =>
          prev.map((cp) => (cp.id === branchId ? { ...cp, status: "done" } : cp)),
        );
      }, 650),
      window.setTimeout(() => {
        setItems((prev) => [
          ...prev,
          {
            id: passId,
            title: "Tests pass – 12 of 12",
            parent: branchId,
            icon: <GitHubMiniIcon />,
            status: "done",
            at: lastAt + 27_000,
            cost: 0.03,
          },
        ]);
        setHead(passId);
      }, 1500),
      window.setTimeout(() => {
        setItems((prev) => [
          ...prev,
          {
            id: prId,
            title: "Opened the pull request",
            parent: passId,
            icon: <GitHubMiniIcon />,
            status: "done",
            files: 1,
            at: lastAt + 38_000,
            cost: 0.03,
          },
        ]);
        setHead(prId);
      }, 2500),
    );
  }

  return (
    <m.AgentCheckpoints
      checkpoints={items}
      head={head}
      task="Ship the pricing page"
      onRewind={handleRewind}
    />
  );
}

function createAgentInboxSeed(): AgentTask[] {
  const now = Date.now();
  return [
    {
      id: "migrate",
      title: "Migrate users table",
      description: "Split users into accounts and profiles on Postgres 17. The dry run on staging passed.",
      agent: "Opus 5.5",
      status: "waiting" as const,
      startedAt: now - (6 * 60 + 12) * 1000,
      sources: 9,
      tools: 14,
      steps: [
        { label: "Read schema and 14 migrations", time: "6m ago" },
        { label: "Wrote migration 0042_split_users", time: "4m ago" },
        { label: "Dry run on staging – no errors", time: "2m ago" },
        { label: "Wants to run it on production", time: "1m ago" },
      ],
    },
    {
      id: "crm",
      title: "Clean up CRM contacts",
      description: "Matched 1,312 likely duplicates, then the merge hit the API rate limit.",
      agent: "Haiku 5.5",
      status: "failed" as const,
      sources: 2,
      tools: 6,
      steps: [
        { label: "Loaded 18,240 contacts", time: "9m ago" },
        { label: "Matched 1,312 likely duplicates", time: "8m ago" },
        { label: "Merge stopped – API rate limit (429)", time: "7m ago" },
      ],
    },
    {
      id: "review",
      title: "Review PR #482",
      description: "Billing webhooks: reading the diff and the test run, writing comments.",
      agent: "Sonnet 5.5",
      status: "running" as const,
      startedAt: now - (3 * 60 + 40) * 1000,
      sources: 12,
      tools: 21,
      steps: [
        { label: "Read 12 changed files", time: "2m ago" },
        { label: "Ran the test suite – 214 passed", time: "1m ago" },
        { label: "Writing review comments", time: "now" },
      ],
    },
    {
      id: "notes",
      title: "Release notes v2.4",
      description: "Grouping 23 merged pull requests into features and fixes.",
      agent: "Sonnet 5.5",
      status: "running" as const,
      startedAt: now - (1 * 60 + 18) * 1000,
      sources: 23,
      tools: 5,
      steps: [
        { label: "Collected 23 merged pull requests", time: "1m ago" },
        { label: "Drafting the highlights", time: "now" },
      ],
    },
    {
      id: "digest",
      title: "Weekly metrics digest",
      description: "Pulled numbers from three dashboards and posted the summary to #metrics.",
      agent: "Haiku 5.5",
      status: "done" as const,
      elapsed: "4m 12s",
      sources: 3,
      tools: 8,
      steps: [
        { label: "Pulled numbers from 3 dashboards", time: "22m ago" },
        { label: "Posted to #metrics", time: "18m ago" },
      ],
    },
  ];
}

function AgentInboxGallery({ m }: { m: DemoModule }) {
  const [tasks] = useState(createAgentInboxSeed);
  return <m.AgentInbox tasks={tasks} />;
}

function AgentInboxDetail({ m }: { m: DemoModule }) {
  const [tasks, setTasks] = useState(createAgentInboxSeed);
  const [autoPlay, setAutoPlay] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Auto-demo matching affectUI: ~1s expand migrate -> ~3s approve in place (FLIP to Running at ~3.75s)
  // -> ~7s finish in place (FLIP to Done at ~7.75s). Any trusted user click/key stops auto-play.
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const t1 = window.setTimeout(() => {
      const btn = wrapRef.current?.querySelector<HTMLButtonElement>(
        ".ui-aic__card-main, .ui-ai__card-main",
      );
      if (btn && btn.getAttribute("aria-expanded") !== "true") btn.click();
    }, 1000);

    const t2 = window.setTimeout(() => {
      setTasks((list) =>
        list.map((t) =>
          t.id === "migrate"
            ? {
                ...t,
                status: "running" as const,
                steps: [
                  ...(t.steps ?? []),
                  { label: "Approved by you – running on production", time: "now" },
                ],
              }
            : t,
        ),
      );
    }, 3000);

    const t3 = window.setTimeout(() => {
      setTasks((list) =>
        list.map((t) =>
          t.id === "migrate"
            ? {
                ...t,
                status: "done" as const,
                elapsed: "6m 19s",
                steps: [
                  ...(t.steps ?? []),
                  { label: "Completed on production – 0 errors", time: "now" },
                ],
              }
            : t,
        ),
      );
    }, 7000);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [autoPlay]);

  return (
    <div
      ref={wrapRef}
      style={{ width: "100%" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <m.AgentInbox
        tasks={tasks}
        onApprove={(task: { id: string }) => {
          setAutoPlay(false);
          setTasks((list) =>
            list.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    status: "running" as const,
                    steps: [
                      ...(t.steps ?? []),
                      { label: "Approved by you – running on production", time: "now" },
                    ],
                  }
                : t,
            ),
          );
        }}
        onReject={(task: { id: string }) => {
          setAutoPlay(false);
          setTasks((list) =>
            list.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    status: "failed" as const,
                    steps: [...(t.steps ?? []), { label: "Rejected by you", time: "now" }],
                  }
                : t,
            ),
          );
        }}
        onRetry={(task: { id: string }) => {
          setAutoPlay(false);
          setTasks((list) =>
            list.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    status: "running" as const,
                    startedAt: Date.now(),
                    steps: [
                      ...(t.steps ?? []),
                      { label: "Retrying with a slower pace", time: "now" },
                    ],
                  }
                : t,
            ),
          );
        }}
        onOpen={() => {
          setAutoPlay(false);
        }}
      />
    </div>
  );
}

const DECISION_CARD_SEED = [
  {
    id: "queue",
    task: "Ingest pipeline",
    question: "Which queue should the ingest service use?",
    kind: "decision" as const,
    options: [
      { id: "kafka", title: "Kafka", summary: "A durable log – a day of events to replay after a bad deploy", recommended: true },
      { id: "sqs", title: "SQS", summary: "Managed, nothing to run – but no replay" },
      { id: "postgres", title: "Postgres queue", summary: "The database you already have – won't keep up with the bursts" },
      { id: "nats", title: "NATS JetStream", summary: "Light, with replay – a smaller community" },
    ],
  },
  {
    id: "empty-state",
    task: "Client dashboard",
    question: "Which empty state for the dashboard?",
    kind: "pick" as const,
    options: [
      {
        id: "illustration",
        title: "Illustration",
        blocks: [
          { x: 48, y: 16, w: 24, h: 20, rx: 5, tone: "mid" as const },
          { x: 34, y: 44, w: 52, h: 4, rx: 2, tone: "mid" as const },
          { x: 42, y: 52, w: 36, h: 3, rx: 2, tone: "soft" as const },
          { x: 50, y: 61, w: 20, h: 7, rx: 3, tone: "ink" as const },
        ],
      },
      {
        id: "checklist",
        title: "Setup checklist",
        recommended: true,
        blocks: [
          { x: 12, y: 12, w: 44, h: 5, rx: 2, tone: "mid" as const },
          { x: 12, y: 22, w: 96, h: 3, rx: 1.5, tone: "soft" as const },
          { x: 12, y: 22, w: 32, h: 3, rx: 1.5, tone: "ink" as const },
          { x: 12, y: 34, w: 8, h: 8, rx: 4, tone: "ink" as const },
          { x: 26, y: 36, w: 54, h: 4, rx: 2, tone: "mid" as const },
          { x: 12, y: 48, w: 8, h: 8, rx: 4, tone: "soft" as const },
          { x: 26, y: 50, w: 46, h: 4, rx: 2, tone: "soft" as const },
          { x: 12, y: 62, w: 8, h: 8, rx: 4, tone: "soft" as const },
          { x: 26, y: 64, w: 38, h: 4, rx: 2, tone: "soft" as const },
        ],
      },
      {
        id: "sample",
        title: "Sample data",
        blocks: [
          { x: 14, y: 46, w: 10, h: 22, rx: 2, tone: "soft" as const },
          { x: 30, y: 36, w: 10, h: 32, rx: 2, tone: "soft" as const },
          { x: 46, y: 50, w: 10, h: 18, rx: 2, tone: "soft" as const },
          { x: 62, y: 28, w: 10, h: 40, rx: 2, tone: "soft" as const },
          { x: 78, y: 40, w: 10, h: 28, rx: 2, tone: "soft" as const },
          { x: 94, y: 22, w: 10, h: 46, rx: 2, tone: "soft" as const },
          { x: 34, y: 12, w: 52, h: 12, rx: 6, tone: "ink" as const },
        ],
      },
    ],
  },
  {
    id: "weekly-update",
    task: "Weekly update",
    question: "Send the weekly update to Northwind?",
    kind: "approval" as const,
    facts: [
      { label: "To", value: "Dana Reyes, Northwind" },
      { label: "Subject", value: "Week 45: ingest is live, dashboard in review" },
      { label: "Body", value: "Ingest runs on staging and took Tuesday's spike without losing an event…" },
    ],
  },
];

function DecisionCardGallery({ m }: { m: DemoModule }) {
  const [open, setOpen] = useState(DECISION_CARD_SEED);
  return (
    <m.DecisionCard
      decisions={open}
      onDecide={(id: string) => setOpen((list) => list.filter((d) => d.id !== id))}
    />
  );
}

function DecisionCardDetail({ m }: { m: DemoModule }) {
  const [open, setOpen] = useState(DECISION_CARD_SEED);
  const [status, setStatus] = useState("Three tasks wait on you – everything else keeps running.");
  const [reveal, setReveal] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  // Auto-cycle through the 3 decisions (Kafka -> Setup checklist -> Approve -> fold -> loop)
  // just like the live showcase, stopping permanently once the user answers or folds.
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    if (open.length === 0) {
      const resetTimer = window.setTimeout(() => {
        setOpen(DECISION_CARD_SEED);
        setStatus("Three tasks wait on you – everything else keeps running.");
      }, 2600);
      return () => window.clearTimeout(resetTimer);
    }

    const stepTimer = window.setTimeout(() => {
      const current = open[0];
      if (!current) return;
      if (current.kind === "approval") {
        setStatus("Approved – on it.");
      } else {
        const picked = current.options?.find((o) => o.recommended) ?? current.options?.[0];
        setStatus(`${picked?.title ?? "Chosen"} – on it.`);
      }
      setOpen((list) => list.slice(1));
    }, 3400);

    return () => window.clearTimeout(stepTimer);
  }, [autoPlay, open]);

  function handleDecide(id: string, answer: { option: string } | { text: string } | "approve" | "decline") {
    setAutoPlay(false);
    const item = open.find((d) => d.id === id);
    let picked = "";
    if (answer === "approve") picked = "Approved";
    else if (answer === "decline") picked = "Declined";
    else if ("text" in answer) picked = `“${answer.text}”`;
    else {
      const opt = item?.options?.find((o) => o.id === answer.option);
      picked = opt?.title ?? answer.option;
    }
    setStatus(`${picked} – on it.`);
    setOpen((list) => list.filter((d) => d.id !== id));
  }

  return (
    <div className="dc-demo-stack" onInputCapture={() => setAutoPlay(false)}>
      <div className="dc-demo-status">
        <span className="dc-demo-dotgrid" aria-hidden="true">
          <span /><span /><span />
          <span /><span /><span />
          <span /><span /><span />
        </span>
        <span className="dc-demo-status-text">{status}</span>
        {open.length === 0 && !autoPlay && (
          <button
            type="button"
            className="dc-demo-reset"
            onClick={() => {
              setOpen(DECISION_CARD_SEED);
              setStatus("Three tasks wait on you – everything else keeps running.");
              setReveal((n) => n + 1);
            }}
          >
            Replay
          </button>
        )}
      </div>

      <m.DecisionCard
        decisions={open}
        reveal={reveal}
        onDecide={handleDecide}
        onLater={() => {
          setAutoPlay(false);
          setStatus("Folded – bring it back anytime.");
        }}
      />

      <PairedChatComposer
        placeholder="Ask for anything..."
        tray={false}
        onSend={(msg: string) => {
          setAutoPlay(false);
          setStatus(`Prompt sent: “${msg}”`);
        }}
      />
    </div>
  );
}

function ChatComposerDetail({ m }: { m: DemoModule }) {
  const [lastEvent, setLastEvent] = useState<string>("");
  return (
    <div className="demo-stack" style={{ paddingTop: 180, paddingBottom: 32 }}>
      <m.ChatComposer
        onSend={(msg: string, details: { model: string }) =>
          setLastEvent(`Sent with ${details.model}: “${msg.length > 52 ? `${msg.slice(0, 52)}…` : msg}”`)
        }
        onAttach={(item: string) => setLastEvent(`Picked “${item}” from the plus menu`)}
        onLearnMore={() => setLastEvent("Opened approval permissions guide")}
      />
      <p className="demo-message" style={{ textAlign: "center", minHeight: 18 }}>
        {lastEvent}
      </p>
    </div>
  );
}

/** The full-size detail view demonstrates additional source-supported states when useful.
 * Compact catalog and homepage previews keep their smaller, representative examples. */
export const detailedDemos: Partial<Record<string, Demo>> = {
  "agent-checkpoints": (m) => <AgentCheckpointsDetail m={m} />,
  "agent-inbox": (m) => <AgentInboxDetail m={m} />,
  "decision-card": (m) => <DecisionCardDetail m={m} />,
  "chat-composer": (m) => <ChatComposerDetail m={m} />,
  "button": (m) => <ButtonDetail m={m} />,
  "tool-call-card": (m) => <ToolCallDetail m={m} />,
  "decision-inbox": (m) => <m.DecisionInbox decisions={decisions.map(decision => ({ ...decision, collapsed: false }))} />,
  "progress-tracker": (m) => <m.ProgressTracker title="Research workflow" steps={[...steps, { id: "5", label: "Save to workspace" }]} autoPlay interval={1900} />,
  "avatar": (m) => <div className="demo-examples"><ExampleSection title="Sizes"><m.Avatar name="Alex Chen" size={20} /><m.Avatar name="Mia Lee" size={24} /><m.Avatar name="Jamie Park" size={32} /><m.Avatar name="Casey Lin" size={40} /></ExampleSection><ExampleSection title="People and agents"><m.Avatar name="Alex Chen" size={40} status="online" /><m.Avatar name="Mia Lee" size={40} status="away" /><m.Avatar name="Research Agent" kind="agent" size={40} working /><m.Avatar name="Review Agent" kind="agent" size={40} color="#8b86d2" /></ExampleSection><ExampleSection title="Workspace team"><m.AvatarGroup size={40} max={3} total={6}><m.Avatar name="Ari" /><m.Avatar name="Ben" /><m.Avatar name="Jules" /></m.AvatarGroup></ExampleSection></div>,
  "badge": (m) => <div className="demo-examples"><ExampleSection title="Status"><m.Badge tone="neutral">Idle</m.Badge><m.Badge tone="info" live>Running</m.Badge><m.Badge tone="success" dot>Complete</m.Badge><m.Badge tone="warning">Review</m.Badge><m.Badge tone="danger">Failed</m.Badge></ExampleSection><ExampleSection title="Count and icon"><m.Badge tone="info" count={12} /><m.Badge tone="danger" count={126} /><m.Badge tone="success" icon={CheckmarkCircle02Icon}>Verified</m.Badge><m.Badge tone="purple" size="md">Beta</m.Badge></ExampleSection></div>,
  "checkbox": (m) => <Stack><m.Checkbox label="Select all tasks" indeterminate /><m.Checkbox label="Research complete" defaultChecked description="All relevant sources were reviewed." /><m.Checkbox label="Include draft results" variant="card" description="Add unfinished work to the report." /><m.Checkbox label="Unavailable" disabled /></Stack>,
  "switch": (m) => <Stack><m.Switch label="Automatic runs" description="Run the agent on its schedule" defaultChecked placement="end" /><m.Switch label="Require approval" description="Review sensitive actions" placement="end" /><m.Switch label="Notifications" size="sm" defaultChecked /><m.Switch label="Restricted setting" disabled /></Stack>,
  "thinking-loader": (m) => <div className="demo-examples"><ExampleSection title="Working"><m.ThinkingLoader phases={["Thinking…", "Reviewing sources…", "Preparing response…"]} loop /></ExampleSection><ExampleSection title="Inline"><m.ThinkingLoader phases={["Analyzing…", "Checking results…"]} variant="plain" size="sm" loop /></ExampleSection><ExampleSection title="Complete"><m.ThinkingLoader done doneLabel="Analysis complete" /></ExampleSection></div>,
  "segmented-control": (m) => <div className="demo-examples"><ExampleSection title="Tray"><m.SegmentedControl options={[{ value: "all", label: "All" }, { value: "active", label: "Active", count: 3 }, { value: "done", label: "Done" }]} defaultValue="all" /></ExampleSection><ExampleSection title="Underline"><m.SegmentedControl variant="underline" options={[{ value: "overview", label: "Overview" }, { value: "activity", label: "Activity" }, { value: "sources", label: "Sources" }]} defaultValue="activity" /></ExampleSection></div>,
  "text-field": (m) => <Stack><m.TextField label="Search workspace" prefix={icon(Search01Icon, 15)} defaultValue="Research" clearable /><m.TextField label="Project URL" prefix="https://" suffix=".example" placeholder="project" /><m.TextField label="Agent name" defaultValue="" error="Enter a name for the agent" /></Stack>,
};

/** Gallery-specific examples keep their layout compact while retaining live behavior. */
export const galleryDemos: Partial<Record<string, Demo>> = {
  "color-picker": (m) => <m.ColorPickerPanel defaultValue="#1d93d2" presets={["#1d93d2", "#4376d0", "#e2a043", "#ca6a66", "#292929"]} />,
  "thinking-loader": (m) => <m.ThinkingLoader phases={["Thinking…", "Reviewing sources…", "Preparing response…"]} loop />,
  "badge": (m) => <div className="demo-badge-board"><div className="demo-badge-title">Agent runs <m.Badge count={5} /></div>{[{ name: "Research project", tone: "info", label: "Running" }, { name: "Review draft", tone: "warning", label: "Review" }, { name: "Summarize notes", tone: "success", label: "Complete" }, { name: "Import documents", tone: "danger", label: "Failed" }, { name: "Schedule report", tone: "neutral", label: "Idle" }].map(run => <div className="demo-badge-row" key={run.name}><span>{run.name}</span><m.Badge tone={run.tone} live={run.tone === "info"}>{run.label}</m.Badge></div>)}</div>,
};
