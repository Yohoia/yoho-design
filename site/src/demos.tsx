import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Add01Icon, ArrowRight01Icon, CheckmarkCircle02Icon, Copy01Icon, Folder01Icon,
  Search01Icon, SparklesIcon, Settings01Icon, File01Icon, Globe02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { YohoMark } from "./brand";
import { ChatComposer as PairedChatComposer } from "../../components/chat-composer-clean";
import type { AgentTask } from "../../components/agent-inbox-clean";
import type { Checkpoint } from "../../components/agent-checkpoints-clean";
import type { GroupAgent, GroupMessage } from "../../components/agent-group-clean";
import type { IslandStatus, IslandStep } from "../../components/agent-island-clean";
import type { PlanStatus, PlanStep } from "../../components/agent-plan-clean";
import type { SteerNote, SteerRunStatus, SteerStep } from "../../components/agent-steering-clean";
import type { AnswerSource } from "../../components/ai-answer-clean";
import type { UseControl, UseCursor, UseStatus, UseStep } from "../../components/computer-use-clean";
import type { InlineDiffHandle } from "../../components/inline-diff-clean";
import type { CrewAction, CrewAgent, CrewHandoff, CrewProject, CrewStatus } from "../../components/agent-crew-clean";
import type { ApprovalCardHandle } from "../../components/approval-card-clean";
import type { ApprovalGate, GateDecision } from "../../components/approval-gates-clean";
import type { ContextApp, ContextEntry } from "../../components/context-compaction-clean";
import type { SetupGroup } from "../../components/setup-guide-clean";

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
  "assistant-home": (m) => <AssistantHomeStage m={m} />,
  "setup-guide": (m) => <SetupGuideGallery m={m} />,
  "tool-call-card": (m) => <Stack><m.ToolCallCard name="search_web" summary="Found 12 relevant sources" status="success" duration={1240} args={{ query: "AI agent design patterns" }} result={{ sources: 12, relevant: true }} /><m.ToolCallCard name="read_document" summary="Analyzing the report" status="running" args={{ file: "research-notes.pdf" }} /></Stack>,
  "context-compaction": (m) => <ContextCompactionGallery m={m} />,
  "approval-gates": (m) => <ApprovalGatesGallery m={m} />,
  "approval-card": (m) => <ApprovalCardGallery m={m} />,
  "agent-crew": (m) => <AgentCrewGallery m={m} />,
  "inline-diff": (m) => <InlineDiffGallery m={m} />,
  "computer-use": (m) => <ComputerUseGallery m={m} />,
  "agent-steering": (m) => <AgentSteeringGallery m={m} />,
  "agent-plan": (m) => <AgentPlanGallery m={m} />,
  "agent-island": (m) => <AgentIslandGallery m={m} />,
  "agent-group": (m) => <AgentGroupGallery m={m} />,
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
  "ai-answer": (m) => <AIAnswerGallery m={m} />,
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

function ClaudeGroupLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <path
        fill="#D97757"
        d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"
      />
    </svg>
  );
}

function GrokGroupLogo() {
  return (
    <svg viewBox="0 0 33.4 32" fill="currentColor">
      <path d="M12.8734 20.5407L23.9549 12.3506C24.4982 11.9491 25.2747 12.1057 25.5336 12.7294C26.896 16.0185 26.2873 19.9712 23.5766 22.6851C20.866 25.3989 17.0944 25.9941 13.6471 24.6386L9.88123 26.3843C15.2826 30.0806 21.8416 29.1665 25.9403 25.0601C29.1914 21.8051 30.1983 17.3683 29.2568 13.3673L29.2653 13.3758C27.9 7.49809 29.601 5.14871 33.0853 0.344576C33.1677 0.230667 33.2502 0.116757 33.3327 0L28.7476 4.59055V4.57631L12.8706 20.5436" />
      <path d="M10.5867 22.5312C6.70979 18.8234 7.37821 13.0852 10.6862 9.77618C13.1323 7.3271 17.14 6.32755 20.6385 7.79698L24.3959 6.05986C23.719 5.57005 22.8514 5.04322 21.8559 4.67301C17.3562 2.81914 11.969 3.7418 8.31115 7.40114C4.79271 10.9238 3.68626 16.3402 5.58628 20.9621C7.0056 24.4164 4.67893 26.8597 2.3352 29.3259C1.50465 30.2001 0.67126 31.0744 0 31.9999L10.5838 22.534" />
    </svg>
  );
}

function ChatGptGroupLogo() {
  return (
    <svg viewBox="0 0 68.614 68.002" fill="currentColor">
      <path d="M26.3166 24.7525V18.2923C26.3166 17.7482 26.5208 17.3401 26.9966 17.0684L39.9853 9.5882C41.7533 8.56821 43.8615 8.09244 46.0372 8.09244C54.1973 8.09244 59.3658 14.4167 59.3658 21.1486C59.3658 21.6245 59.3658 22.1686 59.2976 22.7127L45.8331 14.8243C45.0172 14.3486 44.2009 14.3486 43.385 14.8243L26.3166 24.7525ZM56.6454 49.9134V34.4766C56.6454 33.5244 56.2371 32.8444 55.4213 32.3685L38.3529 22.4403L43.9291 19.244C44.405 18.9723 44.8131 18.9723 45.289 19.244L58.2776 26.7242C62.018 28.9005 64.5338 33.5244 64.5338 38.0122C64.5338 43.1802 61.4739 47.9406 56.6454 49.9128V49.9134ZM22.3045 36.3131L16.7284 33.0492C16.2526 32.7775 16.0484 32.3692 16.0484 31.8251V16.8649C16.0484 9.58891 21.6245 4.08038 29.1729 4.08038C32.0293 4.08038 34.6809 5.03262 36.9255 6.7326L23.5292 14.485C22.7134 14.9608 22.3052 15.6408 22.3052 16.5932V36.3137L22.3045 36.3131ZM34.307 43.2491L26.3166 38.7611V29.2412L34.307 24.7532L42.2968 29.2412V38.7611L34.307 43.2491ZM39.4411 63.9219C36.5848 63.9219 33.9333 62.9697 31.6886 61.2699L45.0848 53.5173C45.9007 53.0415 46.3089 52.3615 46.3089 51.4091V31.6886L51.9533 34.9525C52.4291 35.2242 52.6333 35.6324 52.6333 36.1766V51.1369C52.6333 58.4128 46.9889 63.9214 39.4411 63.9214V63.9219ZM23.3245 48.7576L10.3358 41.2775C6.59541 39.1011 4.07967 34.4773 4.07967 29.9894C4.07967 24.7532 7.2078 20.0612 12.0356 18.0889V33.5933C12.0356 34.5455 12.4439 35.2255 13.2597 35.7014L30.2605 45.5613L24.6844 48.7576C24.2086 49.0293 23.8003 49.0293 23.3245 48.7576ZM22.5769 59.9099C14.8926 59.9099 9.24834 54.1297 9.24834 46.9895C9.24834 46.4454 9.31651 45.9013 9.38411 45.3572L22.7804 53.1097C23.5962 53.5856 24.4127 53.5856 25.2284 53.1097L42.2968 43.2498V49.71C42.2968 50.2541 42.0927 50.6622 41.6168 50.9339L28.6283 58.4141C26.8601 59.4341 24.752 59.9099 22.5762 59.9099H22.5769ZM39.4411 68.0017C47.6694 68.0017 54.5372 62.1538 56.1019 54.4013C63.718 52.4291 68.6141 45.2889 68.6141 38.0129C68.6141 33.2526 66.5743 28.6288 62.9021 25.2966C63.2421 23.8685 63.4462 22.4403 63.4462 21.0129C63.4462 11.2887 55.5578 4.01207 46.4454 4.01207C44.6098 4.01207 42.8416 4.28375 41.0735 4.89614C38.0129 1.90392 33.7968 0 29.1729 0C20.9447 0 14.0769 5.84782 12.5122 13.6003C4.89614 15.5725 0 22.7127 0 29.9887C0 34.749 2.03983 39.3728 5.71204 42.705C5.37205 44.1331 5.16797 45.5613 5.16797 46.9889C5.16797 56.713 13.0563 63.9895 22.1686 63.9895C24.0044 63.9895 25.7725 63.7179 27.5407 63.1055C30.6005 66.0977 34.8166 68.0017 39.4411 68.0017Z" />
    </svg>
  );
}

function CursorGroupLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12 1.5L21 6.75V17.25L12 22.5L3 17.25V6.75L12 1.5Z" fill="currentColor" />
      <path d="M12 12L21 6.75V17.25L12 22.5V12Z" fill="#ffffff" fillOpacity="0.28" />
      <path d="M12 12L21 6.75L12 1.5L3 6.75L12 12Z" fill="#ffffff" fillOpacity="0.55" />
    </svg>
  );
}

function GeminiGroupLogo() {
  const id = "gem" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id={id} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1C7DFF" />
          <stop offset="0.5" stopColor="#1C69FF" />
          <stop offset="1" stopColor="#B04DFF" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"
      />
    </svg>
  );
}

function PerplexityGroupLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="#1FB8CD">
      <path d="M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z" />
    </svg>
  );
}

function MistralGroupLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="#FA520F">
      <path d="M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z" />
    </svg>
  );
}

const GROUP_LEAD: GroupAgent = {
  id: "claude",
  name: "Claude",
  logo: <ClaudeGroupLogo />,
};

function createGroupAgents(states: Record<string, "queued" | "working" | "done"> = {}): GroupAgent[] {
  return [
    { id: "grok", name: "Grok", logo: <GrokGroupLogo />, task: "Pull competitor prices", state: states.grok ?? "queued" },
    { id: "chatgpt", name: "ChatGPT", logo: <ChatGptGroupLogo />, task: "Check the plan names", state: states.chatgpt ?? "queued" },
    { id: "cursor", name: "Cursor", logo: <CursorGroupLogo />, task: "Wire the yearly toggle", state: states.cursor ?? "queued" },
    { id: "gemini", name: "Gemini", logo: <GeminiGroupLogo />, task: "Draw the comparison chart", state: states.gemini ?? "queued" },
    { id: "perplexity", name: "Perplexity", logo: <PerplexityGroupLogo />, task: "Cite the sources", state: states.perplexity ?? "queued" },
    { id: "mistral", name: "Mistral", logo: <MistralGroupLogo />, task: "Translate to German", state: states.mistral ?? "queued" },
  ];
}

/* ---------- Context Compaction Demo ---------- */
const CPX_GITHUB_PATH =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
const CPX_LINEAR_PATH =
  "M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z";
const CPX_VERCEL_PATH = "m12 1.608 12 20.784H0Z";
const CPX_NOTION_PATH =
  "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z";
const CPX_STRIPE_PATH =
  "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z";

const CPX_APPS: ContextApp[] = [
  { name: "GitHub", path: CPX_GITHUB_PATH },
  { name: "Linear", path: CPX_LINEAR_PATH, color: "#5E6AD2" },
  { name: "Vercel", path: CPX_VERCEL_PATH, color: "#000000", tile: "#ffffff" },
  {
    name: "Terminal",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 7l5 5-5 5M12 17h7" />
      </svg>
    ),
  },
  {
    name: "File system",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </svg>
    ),
  },
  {
    name: "Code search",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={11} cy={11} r={7} />
        <path d="m20 20-3.5-3.5" />
      </svg>
    ),
  },
  {
    name: "Test runner",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
      </svg>
    ),
  },
  {
    name: "Browser",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <circle cx={12} cy={12} r={9} />
        <path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18M3.5 9h17M3.5 15h17" />
      </svg>
    ),
  },
  {
    name: "Postgres",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx={12} cy={5} rx={8} ry={3} />
        <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
      </svg>
    ),
  },
  { name: "Stripe", path: CPX_STRIPE_PATH, color: "#635BFF" },
  {
    name: "Slack",
    icon: (
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z" fill="#E01E5A" />
        <path d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z" fill="#36C5F0" />
        <path d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zm-1.268 0a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z" fill="#2EB67D" />
        <path d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zm0-1.268a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" fill="#ECB22E" />
      </svg>
    ),
  },
  { name: "Notion", path: CPX_NOTION_PATH },
  {
    name: "Figma",
    icon: (
      <svg viewBox="0 0 38 57" fill="none">
        <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0Z" fill="#1ABCFE" />
        <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0Z" fill="#0ACF83" />
        <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19Z" fill="#FF7262" />
        <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5Z" fill="#F24E1E" />
        <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5Z" fill="#A259FF" />
      </svg>
    ),
  },
  {
    name: "Docs search",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13ZM22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13Z" />
      </svg>
    ),
  },
];

const CPX_BASE_ENTRIES: ContextEntry[] = [
  { id: "sys", kind: "system", label: "System prompt", tokens: 3200 },
  { id: "tools", kind: "tools", label: "14 tools", tokens: 9800, apps: CPX_APPS, total: 14 },
];

const CPX_SCRIPT_ENTRIES: ContextEntry[] = [
  { id: "u1", kind: "user", label: "The cart total is off by a cent – can you fix it?", tokens: 400 },
  { id: "a1", kind: "assistant", label: "Looking at how the cart adds up", tokens: 600 },
  { id: "t1", kind: "tool", label: "search_code · cart total", tokens: 6200 },
  { id: "f1", kind: "file", label: "src/cart/cart.ts", tokens: 18400 },
  { id: "t2", kind: "tool", label: "read_file · pricing.ts", tokens: 14100 },
  { id: "a2", kind: "assistant", label: "Rounding happens per line, not on the total", tokens: 1200 },
  { id: "f2", kind: "file", label: "src/cart/cart.test.ts", tokens: 22600 },
  { id: "t3", kind: "tool", label: "run_tests · 48 tests, 2 failed", tokens: 26300 },
  { id: "a3", kind: "assistant", label: "Both failures are on the discount path", tokens: 900 },
  { id: "f3", kind: "file", label: "src/cart/discounts.ts", tokens: 19800 },
  { id: "t4", kind: "tool", label: "edit_file · cart.ts", tokens: 8700 },
  { id: "t5", kind: "tool", label: "run_tests · 48 tests passed", tokens: 27400 },
  { id: "a4", kind: "assistant", label: "All 48 pass – rounding moved to the total", tokens: 1100 },
];

const CPX_POST_ENTRIES: ContextEntry[] = [
  { id: "u2", kind: "user", label: "Nice. Round the tax line the same way?", tokens: 300 },
  { id: "a5", kind: "assistant", label: "On it – the tax sits in its own file", tokens: 700 },
  { id: "f4", kind: "file", label: "src/cart/tax.ts", tokens: 12200 },
];

const CPX_COMPACT_IDS = ["u1", "a1", "t1", "f1", "t2", "a2", "f2", "t3", "a3", "f3", "t4"];

function ContextCompactionGallery({ m }: { m: DemoModule }) {
  const sample = useMemo<ContextEntry[]>(
    () => [
      ...CPX_BASE_ENTRIES,
      ...CPX_SCRIPT_ENTRIES.slice(0, 9),
    ],
    [],
  );
  return (
    <div style={{ width: 440 }}>
      <m.ContextCompaction
        entries={sample}
        limit={200000}
        threshold={0.8}
        title="Fix the cart total"
        model="Claude Sonnet"
        onCompact={() => {}}
      />
    </div>
  );
}

function ContextCompactionDetail({ m }: { m: DemoModule }) {
  const [entries, setEntries] = useState<ContextEntry[]>(() => [...CPX_BASE_ENTRIES]);
  const [compacting, setCompacting] = useState<string[]>([]);
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);
  const manualSeqRef = useRef(0);
  const manualTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (manualTimerRef.current !== null) window.clearTimeout(manualTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setEntries([
        ...CPX_BASE_ENTRIES,
        {
          id: "sum-static",
          kind: "summary",
          label: "Summary – bug found and fixed, all tests pass",
          tokens: 3576,
          before: 119200,
          count: 11,
        },
        CPX_SCRIPT_ENTRIES[11],
        CPX_SCRIPT_ENTRIES[12],
        ...CPX_POST_ENTRIES,
      ]);
      setCompacting([]);
      return;
    }

    setEntries([...CPX_BASE_ENTRIES]);
    setCompacting([]);

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const times = [590, 1180, 2090, 2680, 3280, 3890, 4490, 5090, 5680, 6290, 6900, 7500, 8100];
    CPX_SCRIPT_ENTRIES.forEach((entry, idx) => {
      at(times[idx], () => {
        setEntries((prev) => (prev.some((e) => e.id === entry.id) ? prev : [...prev, entry]));
      });
    });

    at(8710, () => {
      setCompacting(CPX_COMPACT_IDS);
    });

    at(10530, () => {
      setCompacting([]);
      setEntries((prev) => {
        const replaced = prev.filter((e) => CPX_COMPACT_IDS.includes(e.id));
        const before = replaced.reduce((s, e) => s + e.tokens, 0);
        const summary: ContextEntry = {
          id: `sum-auto-${cycle}`,
          kind: "summary",
          label: "Summary – bug found and fixed, all tests pass",
          tokens: 3576,
          replaces: CPX_COMPACT_IDS,
          before,
          count: replaced.length,
        };
        const rest = prev.filter((e) => !CPX_COMPACT_IDS.includes(e.id));
        return [...rest.slice(0, 2), summary, ...rest.slice(2)];
      });
    });

    at(11450, () => setEntries((prev) => [...prev, CPX_POST_ENTRIES[0]]));
    at(11950, () => setEntries((prev) => [...prev, CPX_POST_ENTRIES[1]]));
    at(12450, () => setEntries((prev) => [...prev, CPX_POST_ENTRIES[2]]));
    at(16800, () => setCycle((c) => c + 1));

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay, cycle]);

  const handleManualCompact = useCallback(() => {
    setAutoPlay(false);
    setEntries((curr) => {
      const compactable = curr.filter(
        (e) => e.kind !== "system" && e.kind !== "tools" && e.kind !== "summary",
      );
      if (compactable.length === 0) return curr;
      const toCompact = compactable.length > 2 ? compactable.slice(0, -1) : compactable;
      const ids = toCompact.map((e) => e.id);
      setCompacting(ids);

      if (manualTimerRef.current !== null) window.clearTimeout(manualTimerRef.current);
      manualTimerRef.current = window.setTimeout(() => {
        setCompacting([]);
        setEntries((latest) => {
          const hit = latest.filter((e) => ids.includes(e.id));
          if (hit.length === 0) return latest;
          const before = hit.reduce((s, e) => s + e.tokens, 0);
          const firstIdx = latest.findIndex((e) => ids.includes(e.id));
          const summary: ContextEntry = {
            id: `sum-man-${++manualSeqRef.current}`,
            kind: "summary",
            label: "Summary – compacted earlier context",
            tokens: Math.max(800, Math.round(before * 0.12)),
            replaces: ids,
            before,
            count: hit.length,
          };
          const kept = latest.filter((e) => !ids.includes(e.id));
          return [...kept.slice(0, firstIdx), summary, ...kept.slice(firstIdx)];
        });
      }, 950);

      return curr;
    });
  }, []);

  return (
    <div
      style={{ width: "100%", maxWidth: 460, margin: "0 auto" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <m.ContextCompaction
        entries={entries}
        limit={200000}
        threshold={0.8}
        compacting={compacting}
        title="Fix the cart total"
        model="Claude Sonnet"
        onCompact={handleManualCompact}
      />
    </div>
  );
}

/* ---------- Approval Gates Demo ---------- */
function makeApprovalGatesSeed(): ApprovalGate[] {
  return [
    {
      id: "migration",
      agent: "Coder",
      avatar: <ClaudeGroupLogo />,
      kind: "tool",
      action: "Run the database migration",
      reason: "Writes to the production database",
      status: "approved",
      at: "6m ago",
      input: {
        migration: "2026_11_05_add_seat_prices",
        database: "prod-eu-1",
        dry_run: false,
      },
    },
    {
      id: "pricing",
      agent: "Coder",
      avatar: <ClaudeGroupLogo />,
      kind: "file",
      action: "Change prices in pricing.ts",
      reason: "Changes what customers pay from Monday",
      status: "open",
      at: "1m ago",
      files: ["src/billing/pricing.ts"],
      diff: [
        {
          file: "src/billing/pricing.ts",
          lines: [
            { type: "ctx", text: "export const plans = {" },
            { type: "del", text: '  pro: { seat: 8, currency: "usd" },' },
            { type: "add", text: '  pro: { seat: 10, currency: "usd" },' },
            { type: "del", text: '  team: { seat: 12, currency: "usd" },' },
            { type: "add", text: '  team: { seat: 15, currency: "usd", minSeats: 3 },' },
            { type: "ctx", text: "};" },
          ],
        },
      ],
      context: [
        "Migration approved",
        "Created the Stripe prices in test mode",
        "Checkout tests passed",
      ],
      holds: ["Deploy to production", "Post to #launch"],
    },
    {
      id: "email",
      agent: "Growth agent",
      kind: "message",
      action: "Email 1,284 trial users",
      reason: "Sends to customers outside the team",
      status: "open",
      at: "just now",
      input:
        "Subject: New plans, same price for you\n\nHi {first_name}, we're changing our plans on Monday. As a trial user you keep today's price for a year.",
      context: [
        "Exported 1,284 trial users from HubSpot",
        "Drafted the announcement",
      ],
      holds: ["Schedule the send"],
    },
  ];
}

function makeBrowserAgentGate(): ApprovalGate {
  return {
    id: "browser-agent",
    agent: "Researcher",
    avatar: <GeminiGroupLogo />,
    kind: "agent",
    action: "Start a browser agent",
    reason: "Signs up for competitor trials on its own",
    status: "open",
    at: "just now",
    input:
      "Sign up for free trials at Linear, Notion and Figma with a fresh email and note what each checkout asks for.",
    context: [
      "Searched competitor pricing",
      "Read 3 pricing pages",
    ],
    holds: ["Compare checkout flows"],
  };
}

function ApprovalGatesGallery({ m }: { m: DemoModule }) {
  const seed = useMemo(() => makeApprovalGatesSeed(), []);
  return (
    <div style={{ width: 560 }}>
      <m.ApprovalGates
        gates={seed}
        task="Launch the new pricing page"
        live
      />
    </div>
  );
}

function ApprovalGatesDetail({ m }: { m: DemoModule }) {
  const [gates, setGates] = useState<ApprovalGate[]>(() => makeApprovalGatesSeed());
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);

  const handleDecide = useCallback((id: string, decision: GateDecision, value?: string) => {
    setAutoPlay(false);
    setGates((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const note =
          decision === "edited" && value
            ? `Changed to: ${value.split("\n")[0]}`
            : decision === "rejected" && value
              ? value
              : g.note;
        return {
          ...g,
          status: decision,
          at: "just now",
          input: decision === "edited" && value && g.kind !== "file" ? value : g.input,
          note,
        };
      }),
    );
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    setGates(makeApprovalGatesSeed());
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    at(3550, () => {
      setGates((prev) =>
        prev.map((g) => (g.id === "pricing" ? { ...g, status: "approved", at: "just now" } : g)),
      );
    });

    at(5150, () => {
      setGates((prev) =>
        prev.some((g) => g.id === "browser-agent") ? prev : [...prev, makeBrowserAgentGate()],
      );
    });

    at(7450, () => {
      setGates((prev) =>
        prev.map((g) =>
          g.id === "email"
            ? {
                ...g,
                status: "edited",
                at: "just now",
                note: "Changed to: Subject: Our new plans – your price stays",
              }
            : g,
        ),
      );
    });

    at(10650, () => {
      setGates((prev) =>
        prev.map((g) =>
          g.id === "browser-agent"
            ? {
                ...g,
                status: "rejected",
                at: "just now",
                note: "Rejected – read public pages only, no sign-ups",
              }
            : g,
        ),
      );
    });

    at(14600, () => {
      setCycle((c) => c + 1);
    });

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay, cycle]);

  return (
    <div
      style={{ width: "100%", maxWidth: 720, margin: "0 auto" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <m.ApprovalGates
        gates={gates}
        task="Launch the new pricing page"
        live
        onDecide={handleDecide}
      />
    </div>
  );
}

/* ---------- Approval Card Demo ---------- */
function ApprovalMailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6.5h16v11H4z" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </svg>
  );
}

function ApprovalBotStarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7-5.6-1.9L10.1 9 12 3.5Z" />
    </svg>
  );
}

const APPROVAL_RECIPIENTS = [
  { letter: "M", bg: "#ece5f8", color: "#6b4fa3" },
  { letter: "J", bg: "#e4eefb", color: "#3b6cb0" },
  { letter: "S", bg: "#faeae0", color: "#a85d38" },
  { letter: "A", bg: "#e4f3e8", color: "#3d7d52" },
];

const APPROVAL_DETAILS = [
  { label: "Subject", value: "What's new in October" },
  { label: "Send", value: "Today, 9:00 AM" },
];

function ApprovalRecipientsPreview() {
  return (
    <div className="ap-demo__people">
      <span className="ap-demo__avatars" aria-hidden="true">
        {APPROVAL_RECIPIENTS.map((r) => (
          <span key={r.letter} className="ap-demo__av" style={{ background: r.bg, color: r.color }}>
            {r.letter}
          </span>
        ))}
      </span>
      <span className="ap-demo__names">
        Mia, Jonas, Sara, Alex
        <span className="ap-demo__more">+38 more</span>
      </span>
    </div>
  );
}

function ApprovalCardGallery({ m }: { m: DemoModule }) {
  return (
    <div style={{ width: 420 }}>
      <m.ApprovalCard
        title="Send campaign email"
        description="October product update · Newsletter"
        risk="medium"
        icon={<ApprovalMailIcon />}
        preview={<ApprovalRecipientsPreview />}
        details={APPROVAL_DETAILS}
      />
    </div>
  );
}

function ApprovalCardDetail({ m }: { m: DemoModule }) {
  const cardRef = useRef<ApprovalCardHandle>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    at(2850, () => cardRef.current?.approve());
    at(7000, () => {
      cardRef.current?.reset();
      setCycle((c) => c + 1);
    });

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay, cycle]);

  return (
    <div
      className="ap-demo__chat"
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <div className="ap-demo__msg">
        <span className="ap-demo__bot" aria-hidden="true">
          <ApprovalBotStarIcon />
        </span>
        <span className="ap-demo__bubble">I drafted the October newsletter. Ready to send?</span>
      </div>

      <m.ApprovalCard
        ref={cardRef}
        title="Send campaign email"
        description="October product update · Newsletter"
        risk="medium"
        icon={<ApprovalMailIcon />}
        preview={<ApprovalRecipientsPreview />}
        details={APPROVAL_DETAILS}
        onApprove={() => new Promise<void>((resolve) => window.setTimeout(resolve, 640))}
      />
    </div>
  );
}

/* ---------- Agent Crew Demo ---------- */
function CrewLinearLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="#5E6AD2" aria-hidden="true">
      <path d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z" />
    </svg>
  );
}

function CrewGitHubLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ color: "var(--ui-acrc-strong, var(--ui-acr-strong, #000))" }} aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function CrewVercelLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ color: "var(--ui-acrc-strong, var(--ui-acr-strong, #000))" }} aria-hidden="true">
      <path d="M24 22.525H0l12-21.05 12 21.05z" />
    </svg>
  );
}

function CrewNotionLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={{ color: "var(--ui-acrc-strong, var(--ui-acr-strong, #000))" }} aria-hidden="true">
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
    </svg>
  );
}

const CREW_TOOLS = {
  linear: { name: "Linear", logo: <CrewLinearLogo /> },
  github: { name: "GitHub", logo: <CrewGitHubLogo /> },
  vercel: { name: "Vercel", logo: <CrewVercelLogo /> },
  notion: { name: "Notion", logo: <CrewNotionLogo /> },
};

function updateCrewAgent(root: CrewAgent, id: string, patch: Partial<CrewAgent>): CrewAgent {
  if (root.id === id) return { ...root, ...patch };
  if (!root.children) return root;
  return {
    ...root,
    children: root.children.map((ch) => updateCrewAgent(ch, id, patch)),
  };
}

function countCrewStatus(root: CrewAgent): { working: number; needsYou: number } {
  let working = root.status === "active" ? 1 : 0;
  let needsYou = root.status === "waiting" ? 1 : 0;
  for (const ch of root.children ?? []) {
    const sub = countCrewStatus(ch);
    working += sub.working;
    needsYou += sub.needsYou;
  }
  return { working, needsYou };
}

function makeCheckoutCrew(now: number): CrewAgent {
  return {
    id: "lead",
    name: "Lead",
    model: "Claude Opus",
    modelLogo: <ClaudeGroupLogo />,
    status: "active",
    activity: "Planning the fix",
    context: 0.18,
    contextLimit: 200000,
    tools: [CREW_TOOLS.linear, CREW_TOOLS.github],
    task: "Fix the checkout crash on empty carts, get it reviewed and merged",
    started: now,
    cost: 0.36,
    children: [
      {
        id: "researcher",
        name: "Researcher",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 0.04,
        contextLimit: 200000,
        tools: [CREW_TOOLS.linear, CREW_TOOLS.notion],
        task: "Find where and why empty carts crash the checkout",
        cost: 0.04,
        children: [
          {
            id: "web-search",
            name: "Web search",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 1 / 64,
            contextLimit: 64000,
            task: "Look for known issues with empty payment sessions",
            cost: 0.004,
          },
        ],
      },
      {
        id: "coder",
        name: "Coder",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 0.06,
        contextLimit: 200000,
        tools: [CREW_TOOLS.github, CREW_TOOLS.vercel],
        task: "Guard empty carts in cart.ts, add tests and open a pull request",
        cost: 0.06,
        children: [
          {
            id: "linter",
            name: "Linter",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 960 / 32000,
            contextLimit: 32000,
            tools: [CREW_TOOLS.github],
            task: "Lint the changed files",
            cost: 0.002,
          },
          {
            id: "test-runner",
            name: "Test runner",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 3 / 64,
            contextLimit: 64000,
            tools: [CREW_TOOLS.github],
            task: "Run the checkout test suite",
            cost: 0.005,
          },
        ],
      },
      {
        id: "reviewer",
        name: "Reviewer",
        model: "Claude Opus",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 0.03,
        contextLimit: 200000,
        tools: [CREW_TOOLS.github],
        task: "Review PR #482 before it merges",
        cost: 0.08,
        children: [
          {
            id: "docs-writer",
            name: "Docs writer",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 6 / 128,
            contextLimit: 128000,
            tools: [CREW_TOOLS.notion],
            task: "Write the release note for 2.4.1",
            cost: 0.008,
          },
        ],
      },
    ],
  };
}

function makeLaunchPostCrew(now: number): CrewAgent {
  return {
    id: "editor",
    name: "Editor",
    model: "Claude Opus",
    modelLogo: <ClaudeGroupLogo />,
    status: "active",
    activity: "Outlining the post",
    context: 24 / 200,
    contextLimit: 200000,
    tools: [CREW_TOOLS.notion, CREW_TOOLS.linear],
    task: "Get the 2.4 launch post written, checked and ready to publish",
    started: now - 7000,
    cost: 0.36,
    children: [
      {
        id: "post-researcher",
        name: "Researcher",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 8 / 200,
        contextLimit: 200000,
        tools: [CREW_TOOLS.linear, CREW_TOOLS.github],
        task: "Collect what changed in 2.4 from the changelog and tickets",
        cost: 0.05,
      },
      {
        id: "writer",
        name: "Writer",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 8 / 200,
        contextLimit: 200000,
        tools: [CREW_TOOLS.notion],
        task: "Draft the post – 800 words, friendly, with three examples",
        cost: 0.04,
        children: [
          {
            id: "fact-checker",
            name: "Fact checker",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 1 / 64,
            contextLimit: 64000,
            tools: [CREW_TOOLS.github],
            task: "Check every claim and number against the changelog",
            cost: 0.003,
          },
          {
            id: "seo",
            name: "SEO",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 640 / 32000,
            contextLimit: 32000,
            tools: [CREW_TOOLS.notion],
            task: "Title, description and links for search",
            cost: 0.002,
          },
        ],
      },
    ],
  };
}

function makePostgresCrew(now: number): CrewAgent {
  return {
    id: "pg-lead",
    name: "Lead",
    model: "Claude Opus",
    modelLogo: <ClaudeGroupLogo />,
    status: "active",
    activity: "Reading the runbook",
    context: 32 / 200,
    contextLimit: 200000,
    tools: [CREW_TOOLS.github, CREW_TOOLS.vercel],
    task: "Move the production database to Postgres 17 without downtime",
    started: now - 7000,
    cost: 0.48,
    children: [
      {
        id: "planner",
        name: "Planner",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "done",
        activity: "Plan with 7 steps",
        context: 76 / 200,
        contextLimit: 200000,
        tools: [CREW_TOOLS.linear],
        task: "Plan the migration steps and the rollback",
        started: now - 46000,
        ended: now - 7000,
        cost: 0.23,
      },
      {
        id: "migrator",
        name: "Migrator",
        model: "Claude Sonnet",
        modelLogo: <ClaudeGroupLogo />,
        status: "idle",
        activity: "Waiting for work",
        context: 8 / 200,
        contextLimit: 200000,
        tools: [CREW_TOOLS.github, CREW_TOOLS.vercel],
        task: "Run the migration on a copy, then on production",
        cost: 0.06,
        children: [
          {
            id: "backup",
            name: "Backup",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 640 / 32000,
            contextLimit: 32000,
            tools: [CREW_TOOLS.vercel],
            task: "Take and verify a snapshot before every step",
            cost: 0.004,
          },
          {
            id: "verifier",
            name: "Verifier",
            model: "Claude Haiku",
            modelLogo: <ClaudeGroupLogo />,
            status: "idle",
            activity: "Idle",
            context: 1 / 64,
            contextLimit: 64000,
            tools: [CREW_TOOLS.github],
            task: "Compare row counts and checksums after each step",
            cost: 0.005,
          },
        ],
      },
      {
        id: "monitor",
        name: "Monitor",
        model: "Claude Haiku",
        modelLogo: <ClaudeGroupLogo />,
        status: "active",
        activity: "p95 at 84ms",
        context: 8 / 64,
        contextLimit: 64000,
        tools: [CREW_TOOLS.vercel],
        task: "Watch errors and latency during the switch",
        started: now - 14000,
        cost: 0.01,
      },
    ],
  };
}

function AgentCrewGallery({ m }: { m: DemoModule }) {
  const root = useMemo(() => {
    const base = makeCheckoutCrew(Date.now());
    let tree = updateCrewAgent(base, "lead", { activity: "Delegating", context: 44 / 200 });
    tree = updateCrewAgent(tree, "researcher", {
      status: "active",
      activity: "Reading the bug report",
      context: 32 / 200,
      last: { from: "Lead", text: "Find where empty carts crash" },
    });
    return tree;
  }, []);

  return (
    <div style={{ width: 760 }}>
      <m.AgentCrew
        root={root}
        title="Fix the checkout crash"
      />
    </div>
  );
}

function AgentCrewDetail({ m }: { m: DemoModule }) {
  const [projectId, setProjectId] = useState<"checkout" | "launch" | "postgres">("checkout");
  const [trees, setTrees] = useState<Record<"checkout" | "launch" | "postgres", CrewAgent>>(() => {
    const t = Date.now();
    return {
      checkout: makeCheckoutCrew(t),
      launch: makeLaunchPostCrew(t),
      postgres: makePostgresCrew(t),
    };
  });
  const [handoffsMap, setHandoffsMap] = useState<Record<string, CrewHandoff[]>>({
    checkout: [],
    launch: [],
    postgres: [],
  });
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);
  const seqRef = useRef(0);

  const patchProject = useCallback(
    (pid: "checkout" | "launch" | "postgres", agentId: string, patch: Partial<CrewAgent>) => {
      setTrees((prev) => ({
        ...prev,
        [pid]: updateCrewAgent(prev[pid], agentId, patch),
      }));
    },
    [],
  );

  const pushHandoff = useCallback(
    (pid: "checkout" | "launch" | "postgres", from: string, to: string, label?: string) => {
      const id = `${pid}-h-${++seqRef.current}`;
      setHandoffsMap((prev) => ({
        ...prev,
        [pid]: [...(prev[pid] ?? []).slice(-12), { id, from, to, label }],
      }));
    },
    [],
  );

  // Live auto-play choreography for the active project
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    if (projectId === "checkout") {
      const t0 = Date.now();
      setTrees((prev) => ({ ...prev, checkout: makeCheckoutCrew(t0) }));
      setHandoffsMap((prev) => ({ ...prev, checkout: [] }));

      at(1400, () => {
        pushHandoff("checkout", "lead", "researcher", "Find where empty carts crash");
        patchProject("checkout", "lead", { activity: "Delegating", context: 44 / 200, cost: 0.42 });
        patchProject("checkout", "researcher", {
          status: "active",
          activity: "Reading the bug report",
          context: 32 / 200,
          started: Date.now(),
          ended: undefined,
          cost: 0.1,
          last: { from: "Lead", text: "Find where empty carts crash" },
        });
      });

      at(4400, () => {
        pushHandoff("checkout", "researcher", "web-search", "Known empty-session issues?");
        patchProject("checkout", "researcher", { activity: "Tracing cart.ts", context: 62 / 200, cost: 0.19 });
        patchProject("checkout", "web-search", {
          status: "active",
          activity: "Searching docs",
          context: 14 / 64,
          started: Date.now(),
          ended: undefined,
          cost: 0.02,
          last: { from: "Researcher", text: "Known empty-session issues?" },
        });
      });

      at(6200, () => {
        pushHandoff("checkout", "web-search", "researcher", "3 matching reports");
        patchProject("checkout", "web-search", {
          status: "done",
          activity: "Found 3 matches",
          context: 26 / 64,
          ended: Date.now(),
          cost: 0.03,
        });
        patchProject("checkout", "researcher", {
          activity: "Comparing reports",
          context: 88 / 200,
          cost: 0.26,
          last: { from: "Web search", text: "3 matching reports" },
        });
      });

      at(7400, () => {
        pushHandoff("checkout", "researcher", "lead", "Null cart in stripe.ts");
        patchProject("checkout", "researcher", {
          status: "done",
          activity: "Found the cause",
          context: 104 / 200,
          ended: Date.now(),
          cost: 0.31,
        });
        patchProject("checkout", "lead", {
          activity: "Assigning the patch",
          context: 58 / 200,
          cost: 0.56,
          last: { from: "Researcher", text: "Null cart in stripe.ts" },
        });
      });

      at(8900, () => {
        pushHandoff("checkout", "lead", "coder", "Guard empty carts, add tests");
        patchProject("checkout", "lead", { activity: "Watching the patch" });
        patchProject("checkout", "coder", {
          status: "active",
          activity: "Editing cart.ts",
          context: 76 / 200,
          started: Date.now(),
          ended: undefined,
          cost: 0.24,
          last: { from: "Lead", text: "Guard empty carts, add tests" },
        });
      });

      at(10500, () => {
        pushHandoff("checkout", "coder", "linter", "Lint 3 files");
        patchProject("checkout", "coder", { activity: "Writing 2 tests", context: 112 / 200, cost: 0.34 });
        patchProject("checkout", "linter", {
          status: "active",
          activity: "Linting 3 files",
          context: 13 / 32,
          started: Date.now(),
          ended: undefined,
          cost: 0.01,
          last: { from: "Coder", text: "Lint 3 files" },
        });
      });

      at(11500, () => {
        pushHandoff("checkout", "linter", "coder", "0 lint errors");
        patchProject("checkout", "linter", {
          status: "done",
          activity: "All clean",
          context: 15 / 32,
          ended: Date.now(),
          cost: 0.01,
        });
      });

      at(12900, () => {
        pushHandoff("checkout", "coder", "test-runner", "Run the checkout suite");
        patchProject("checkout", "coder", { activity: "Waiting on tests", context: 136 / 200, cost: 0.41 });
        patchProject("checkout", "test-runner", {
          status: "active",
          activity: "182/214 passing",
          context: 37 / 64,
          started: Date.now(),
          ended: undefined,
          cost: 0.04,
          last: { from: "Coder", text: "Run the checkout suite" },
        });
      });

      at(14200, () => {
        pushHandoff("checkout", "test-runner", "coder", "214/214 pass");
        patchProject("checkout", "test-runner", {
          status: "done",
          activity: "All 214 pass",
          context: 47 / 64,
          ended: Date.now(),
          cost: 0.05,
        });
        patchProject("checkout", "coder", {
          activity: "Opening PR #482",
          context: 166 / 200,
          cost: 0.49,
          last: { from: "Test runner", text: "214/214 pass" },
        });
      });

      at(15600, () => {
        pushHandoff("checkout", "coder", "reviewer", "Review PR #482");
        patchProject("checkout", "coder", {
          status: "done",
          activity: "Opened PR #482",
          context: 172 / 200,
          ended: Date.now(),
          cost: 0.52,
        });
        patchProject("checkout", "reviewer", {
          status: "active",
          activity: "Reading the diff",
          context: 68 / 200,
          started: Date.now(),
          ended: undefined,
          cost: 0.92,
          last: { from: "Coder", text: "Review PR #482" },
        });
      });

      at(18400, () => {
        pushHandoff("checkout", "reviewer", "docs-writer", "Note the fix for 2.4.1");
        patchProject("checkout", "reviewer", { activity: "Checking the tests", context: 94 / 200, cost: 1.38 });
        patchProject("checkout", "docs-writer", {
          status: "active",
          activity: "Writing the release note",
          context: 36 / 128,
          started: Date.now(),
          ended: undefined,
          cost: 0.03,
          last: { from: "Reviewer", text: "Note the fix for 2.4.1" },
        });
      });

      at(19800, () => {
        pushHandoff("checkout", "docs-writer", "reviewer", "Release note ready");
        patchProject("checkout", "docs-writer", {
          status: "done",
          activity: "Note written",
          context: 45 / 128,
          ended: Date.now(),
          cost: 0.04,
        });
        patchProject("checkout", "reviewer", {
          last: { from: "Docs writer", text: "Release note ready" },
        });
      });

      at(20700, () => {
        pushHandoff("checkout", "reviewer", "lead", "Approved – ready to merge");
        patchProject("checkout", "reviewer", {
          status: "done",
          activity: "Approved PR #482",
          context: 104 / 200,
          ended: Date.now(),
          cost: 1.56,
        });
        patchProject("checkout", "lead", {
          status: "waiting",
          activity: "Merge PR #482?",
          context: 66 / 200,
          ended: Date.now(),
          cost: 0.99,
          last: { from: "Reviewer", text: "Approved – ready to merge" },
        });
      });

      at(24600, () => {
        setCycle((c) => c + 1);
      });
    } else if (projectId === "launch") {
      const t0 = Date.now();
      setTrees((prev) => ({ ...prev, launch: makeLaunchPostCrew(t0) }));
      setHandoffsMap((prev) => ({ ...prev, launch: [] }));

      at(1200, () => {
        pushHandoff("launch", "editor", "post-researcher", "What shipped in 2.4?");
        patchProject("launch", "post-researcher", {
          status: "active",
          activity: "Scanning 2.4 changelog",
          context: 54 / 200,
          started: Date.now(),
          cost: 0.16,
          last: { from: "Editor", text: "What shipped in 2.4?" },
        });
      });

      at(4200, () => {
        pushHandoff("launch", "post-researcher", "editor", "6 features, 14 fixes");
        patchProject("launch", "post-researcher", {
          status: "done",
          activity: "Found 20 changes",
          context: 96 / 200,
          ended: Date.now(),
          cost: 0.29,
        });
        patchProject("launch", "editor", {
          activity: "Assigning draft",
          context: 42 / 200,
          last: { from: "Researcher", text: "6 features, 14 fixes" },
        });
      });

      at(5800, () => {
        pushHandoff("launch", "editor", "writer", "Draft from the outline");
        patchProject("launch", "writer", {
          status: "active",
          activity: "Drafting intro & examples",
          context: 44 / 200,
          started: Date.now(),
          cost: 0.13,
          last: { from: "Editor", text: "Draft from the outline" },
        });
      });

      at(8800, () => {
        pushHandoff("launch", "writer", "fact-checker", "Verify latency figures");
        patchProject("launch", "fact-checker", {
          status: "active",
          activity: "Checking benchmarks",
          context: 18 / 64,
          started: Date.now(),
          cost: 0.02,
          last: { from: "Writer", text: "Verify latency figures" },
        });
      });

      at(10800, () => {
        pushHandoff("launch", "writer", "seo", "Title and description");
        patchProject("launch", "fact-checker", {
          status: "done",
          activity: "All claims verified",
          context: 24 / 64,
          ended: Date.now(),
          cost: 0.03,
        });
        patchProject("launch", "seo", {
          status: "active",
          activity: "Writing meta tags",
          context: 12 / 32,
          started: Date.now(),
          cost: 0.01,
          last: { from: "Writer", text: "Title and description" },
        });
      });

      at(13000, () => {
        pushHandoff("launch", "seo", "writer", "Meta ready");
        patchProject("launch", "seo", {
          status: "done",
          activity: "Meta & slug ready",
          context: 16 / 32,
          ended: Date.now(),
          cost: 0.01,
        });
        patchProject("launch", "writer", {
          status: "done",
          activity: "Draft ready (820 words)",
          context: 92 / 200,
          ended: Date.now(),
          cost: 0.28,
        });
        patchProject("launch", "editor", {
          status: "waiting",
          activity: "Publish 2.4 launch post?",
          context: 58 / 200,
          ended: Date.now(),
        });
      });

      at(17500, () => setCycle((c) => c + 1));
    } else {
      const t0 = Date.now();
      setTrees((prev) => ({ ...prev, postgres: makePostgresCrew(t0) }));
      setHandoffsMap((prev) => ({ ...prev, postgres: [] }));

      at(1200, () => {
        pushHandoff("postgres", "pg-lead", "migrator", "Start with the copy");
        patchProject("postgres", "migrator", {
          status: "active",
          activity: "Preparing staging copy",
          context: 48 / 200,
          started: Date.now(),
          cost: 0.14,
          last: { from: "Lead", text: "Start with the copy" },
        });
      });

      at(3800, () => {
        pushHandoff("postgres", "migrator", "backup", "Snapshot first");
        patchProject("postgres", "backup", {
          status: "active",
          activity: "Taking snapshot #17",
          context: 10 / 32,
          started: Date.now(),
          cost: 0.01,
          last: { from: "Migrator", text: "Snapshot first" },
        });
      });

      at(6200, () => {
        pushHandoff("postgres", "backup", "migrator", "Snapshot verified");
        patchProject("postgres", "backup", {
          status: "done",
          activity: "Snapshot verified",
          context: 12 / 32,
          ended: Date.now(),
          cost: 0.01,
        });
        patchProject("postgres", "migrator", {
          activity: "Replaying WAL stream",
          context: 124 / 200,
          cost: 0.37,
          last: { from: "Backup", text: "Snapshot verified" },
        });
      });

      at(8600, () => {
        pushHandoff("postgres", "migrator", "verifier", "Compare the tables");
        patchProject("postgres", "verifier", {
          status: "active",
          activity: "Checking 42 tables",
          context: 22 / 64,
          started: Date.now(),
          cost: 0.02,
          last: { from: "Migrator", text: "Compare the tables" },
        });
      });

      at(11500, () => {
        pushHandoff("postgres", "verifier", "pg-lead", "0 row mismatches");
        patchProject("postgres", "verifier", {
          status: "done",
          activity: "42/42 tables match",
          context: 28 / 64,
          ended: Date.now(),
          cost: 0.03,
        });
        patchProject("postgres", "migrator", {
          status: "done",
          activity: "Replica synced",
          context: 142 / 200,
          ended: Date.now(),
          cost: 0.43,
        });
        patchProject("postgres", "pg-lead", {
          status: "waiting",
          activity: "Switch production traffic?",
          context: 54 / 200,
          ended: Date.now(),
          last: { from: "Verifier", text: "0 row mismatches" },
        });
      });

      at(16000, () => setCycle((c) => c + 1));
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay, projectId, cycle, patchProject, pushHandoff]);

  const projects: CrewProject[] = useMemo(() => {
    const c1 = countCrewStatus(trees.checkout);
    const c2 = countCrewStatus(trees.launch);
    const c3 = countCrewStatus(trees.postgres);
    return [
      { id: "checkout", name: "Fix the checkout crash", working: c1.working, needsYou: c1.needsYou },
      { id: "launch", name: "Write the launch post", working: c2.working, needsYou: c2.needsYou },
      { id: "postgres", name: "Migrate to Postgres 17", working: c3.working, needsYou: c3.needsYou },
    ];
  }, [trees]);

  const handleSteer = useCallback(
    (agent: CrewAgent, action: CrewAction, message?: string) => {
      setAutoPlay(false);
      if (action === "pause") {
        patchProject(projectId, agent.id, { status: "paused", activity: "Paused by you" });
      } else if (action === "resume") {
        patchProject(projectId, agent.id, {
          status: "active",
          activity: "Resuming task",
          started: Date.now(),
          ended: undefined,
        });
      } else if (action === "stop") {
        patchProject(projectId, agent.id, {
          status: "idle",
          activity: "Stopped by you",
          ended: Date.now(),
        });
      } else if (action === "approve") {
        const nextAct =
          projectId === "checkout"
            ? "Merging PR #482"
            : projectId === "launch"
              ? "Publishing 2.4 launch post"
              : "Cutting over to Postgres 17";
        patchProject(projectId, agent.id, {
          status: "active",
          activity: nextAct,
          started: Date.now(),
          ended: undefined,
        });
      } else if (action === "decline") {
        patchProject(projectId, agent.id, {
          status: "paused",
          activity: "Held for review",
          ended: Date.now(),
        });
      } else if (action === "retry") {
        patchProject(projectId, agent.id, {
          status: "active",
          activity: "Retrying step",
          started: Date.now(),
          ended: undefined,
        });
      } else if (action === "message" && message) {
        patchProject(projectId, agent.id, {
          status: (agent.status === "idle" ? "active" : agent.status) as CrewStatus,
          activity: message,
          last: { from: "You", text: message },
        });
      }
    },
    [projectId, patchProject],
  );

  return (
    <div style={{ width: "100%", maxWidth: 760, margin: "0 auto" }}>
      <m.AgentCrew
        root={trees[projectId]}
        handoffs={handoffsMap[projectId]}
        projects={projects}
        project={projectId}
        onProjectChange={(id: string) => {
          setAutoPlay(true);
          setProjectId(id as "checkout" | "launch" | "postgres");
        }}
        onSteer={handleSteer}
      />
    </div>
  );
}

const INLINE_DIFF_ORIGINAL =
  "Hi everyone, we are very excited to announce that the new dashboard is now available for all users. It loads a lot faster than before, and you can now export any report to CSV with just a single click. Let us know what you think!";

const INLINE_DIFF_SUGGESTED =
  "Hi everyone, the new dashboard is now live for all users. It loads twice as fast, and you can now export any report to CSV in one click. Let us know what you think!";

function InlineDiffGallery({ m }: { m: DemoModule }) {
  return (
    <m.InlineDiff
      label="Suggested by AI · Make it shorter"
      original={INLINE_DIFF_ORIGINAL}
      suggested={INLINE_DIFF_SUGGESTED}
    />
  );
}

function InlineDiffDetail({ m }: { m: DemoModule }) {
  const diffRef = useRef<InlineDiffHandle>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    at(820, () => diffRef.current?.highlight(0));
    at(2050, () => diffRef.current?.accept(0));
    at(2520, () => diffRef.current?.highlight(1));
    at(3770, () => diffRef.current?.reject(1));
    at(4220, () => diffRef.current?.highlight(2));
    at(5370, () => diffRef.current?.accept(2));
    at(5835, () => diffRef.current?.highlight(3));
    at(6990, () => diffRef.current?.accept(3));
    at(10300, () => {
      diffRef.current?.reset();
      setCycle((c) => c + 1);
    });

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [autoPlay, cycle]);

  return (
    <div
      style={{ width: "100%", maxWidth: 520, margin: "0 auto" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <m.InlineDiff
        ref={diffRef}
        label="Suggested by AI · Make it shorter"
        original={INLINE_DIFF_ORIGINAL}
        suggested={INLINE_DIFF_SUGGESTED}
      />
    </div>
  );
}

const COMPUTER_USE_STEPS: UseStep[] = [
  { id: "open", label: "Open the setup", detail: "app.lumen.ai/setup", kind: "open" },
  { id: "company", label: "Type the company name", detail: "Lumen Labs", kind: "type" },
  { id: "short", label: "Add a short form", detail: "Lumen", kind: "type" },
  { id: "next", label: "Continue", kind: "click" },
  { id: "tone", label: "Choose the tone", detail: "Friendly", kind: "select" },
  { id: "finish", label: "Finish the setup", kind: "click" },
];

function LumenSetupPage({
  screen,
  companyInput,
  chips,
  tone,
  replyLen,
  liveBadge = false,
  interactive,
  stageRef,
  onCompanyInput,
  onAddChip,
  onRemoveChip,
  onToneChange,
  onReplyLenChange,
  onNextScreen,
  onReplay,
}: {
  screen: 0 | 1 | 2 | 3;
  companyInput: string;
  chips: string[];
  tone: "Friendly" | "Neutral" | "Formal";
  replyLen: "Short" | "Balanced" | "Detailed";
  liveBadge?: boolean;
  interactive: boolean;
  stageRef?: React.RefObject<HTMLDivElement | null>;
  onCompanyInput?: (val: string) => void;
  onAddChip?: () => void;
  onRemoveChip?: (chip: string) => void;
  onToneChange?: (tone: "Friendly" | "Neutral" | "Formal") => void;
  onReplyLenChange?: (len: "Short" | "Balanced" | "Detailed") => void;
  onNextScreen?: () => void;
  onReplay?: () => void;
}) {
  const localRef = useRef<HTMLDivElement>(null);
  const hostRef = stageRef ?? localRef;
  const [scale, setScale] = useState(0.56);

  useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    const sync = () => {
      const w = node.clientWidth;
      if (w > 0) setScale(w / 960);
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(sync);
    ro.observe(node);
    return () => ro.disconnect();
  }, [hostRef]);

  const displayName = (chips[0] || companyInput || "Lumen Labs").trim();
  const hasBrand = Boolean(chips[0] || companyInput.trim());
  const toneIdx = tone === "Friendly" ? 0 : tone === "Neutral" ? 1 : 2;
  const lenIdx = replyLen === "Short" ? 0 : replyLen === "Balanced" ? 1 : 2;

  return (
    <div ref={hostRef} className="lumen-stage">
      {screen === 0 ? (
        <div className="lumen-blank" />
      ) : (
        <div
          className="lumen-canvas"
          style={{ transform: `scale(${scale})` }}
        >
          <div className="lumen-main">
            <div className="lumen-step">
              <div className="lumen-dots-bar" aria-hidden="true">
                <span className={screen >= 1 ? "active" : ""} />
                <span className={screen >= 2 ? "active" : ""} />
                <span className={screen >= 3 ? "active" : ""} />
              </div>

              {screen === 1 && (
                <>
                  <h4>What&apos;s your company called?</h4>
                  <p className="lumen-sub">Your assistant introduces itself with it. Add short forms, too.</p>
                  <div className="lumen-box">
                    <input
                      data-target="company-input"
                      type="text"
                      readOnly={!interactive}
                      tabIndex={interactive ? 0 : -1}
                      value={companyInput}
                      placeholder="Company name"
                      onChange={(e) => onCompanyInput?.(e.target.value)}
                      onKeyDown={(e) => {
                        if (interactive && e.key === "Enter") {
                          e.preventDefault();
                          onAddChip?.();
                        }
                      }}
                    />
                    <button
                      data-target="add-btn"
                      type="button"
                      className="lumen-btn lumen-btn--plus"
                      tabIndex={interactive ? 0 : -1}
                      aria-label="Add short form"
                      onClick={onAddChip}
                    >
                      +
                    </button>
                    <button
                      data-target="next-btn"
                      type="button"
                      className="lumen-btn lumen-btn--go"
                      tabIndex={interactive ? 0 : -1}
                      aria-label="Continue"
                      onClick={onNextScreen}
                    >
                      →
                    </button>
                  </div>
                  {chips.length > 0 && (
                    <>
                      <div className="lumen-chips">
                        {chips.map((c) => (
                          <span key={c} className="lumen-chip">
                            <span>{c}</span>
                            <button
                              type="button"
                              tabIndex={interactive ? 0 : -1}
                              aria-label={`Remove ${c}`}
                              onClick={() => onRemoveChip?.(c)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <p className="lumen-hint">The first name is the one your assistant uses</p>
                    </>
                  )}
                </>
              )}

              {screen === 2 && (
                <>
                  <h4>How should your assistant sound?</h4>
                  <p className="lumen-sub">Give it a name, a voice and someone to ask.</p>
                  <div className="lumen-form">
                    <div className="lumen-field">
                      <label>Name</label>
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        value={`${displayName} Assistant`}
                      />
                    </div>
                    <div className="lumen-field">
                      <label>Tone</label>
                      <div className="lumen-seg" role="radiogroup" aria-label="Tone">
                        <span
                          className="lumen-seg-fill"
                          style={{ transform: `translateX(calc(${toneIdx * 100}% + ${toneIdx * 2}px))` }}
                          aria-hidden="true"
                        />
                        {(["Friendly", "Neutral", "Formal"] as const).map((t) => (
                          <button
                            key={t}
                            data-target={t === "Friendly" ? "tone-friendly" : undefined}
                            type="button"
                            role="radio"
                            aria-checked={tone === t}
                            tabIndex={interactive ? 0 : -1}
                            className={tone === t ? "active" : ""}
                            onClick={() => interactive && onToneChange?.(t)}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="lumen-field">
                      <label>Reply length</label>
                      <div className="lumen-seg" role="radiogroup" aria-label="Reply length">
                        <span
                          className="lumen-seg-fill"
                          style={{ transform: `translateX(calc(${lenIdx * 100}% + ${lenIdx * 2}px))` }}
                          aria-hidden="true"
                        />
                        {(["Short", "Balanced", "Detailed"] as const).map((l) => (
                          <button
                            key={l}
                            type="button"
                            role="radio"
                            aria-checked={replyLen === l}
                            tabIndex={interactive ? 0 : -1}
                            className={replyLen === l ? "active" : ""}
                            onClick={() => interactive && onReplyLenChange?.(l)}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      data-target="tone-continue"
                      type="button"
                      className="lumen-go-full"
                      tabIndex={interactive ? 0 : -1}
                      onClick={onNextScreen}
                    >
                      Continue →
                    </button>
                  </div>
                </>
              )}

              {screen === 3 && (
                <>
                  <h4>Your assistant is ready</h4>
                  <p className="lumen-sub">Here&apos;s what it knows. You can change all of it later.</p>
                  <dl className="lumen-summary">
                    <div>
                      <dt>Learns from</dt>
                      <dd>lumen-labs.io</dd>
                    </div>
                    <div>
                      <dt>Name</dt>
                      <dd className="lumen-summary-agent">
                        <span className="lumen-mini-mark" aria-hidden="true" />
                        <span>{displayName} Assistant</span>
                      </dd>
                    </div>
                    <div>
                      <dt>Voice</dt>
                      <dd>{tone}, {replyLen.toLowerCase()} replies</dd>
                    </div>
                    <div>
                      <dt>Hands over to</dt>
                      <dd>Nobody – it answers itself</dd>
                    </div>
                  </dl>
                  <button
                    data-target="open-dashboard"
                    type="button"
                    className="lumen-go-full"
                    onClick={onReplay}
                  >
                    Open dashboard →
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="lumen-preview" aria-hidden="true">
            <div className="lumen-side">
              <span className="lumen-side-logo">{hasBrand ? displayName[0].toUpperCase() : "L"}</span>
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className="lumen-side-dot" />
              ))}
            </div>
            <div className="lumen-win">
              <div className="lumen-skel-top">
                <i style={{ width: 120 }} />
                <i style={{ width: 76 }} />
              </div>
              <div className="lumen-preview-card">
                <div className="lumen-preview-head">
                  <span className="lumen-mini-mark" />
                  <span className="lumen-preview-name">
                    {hasBrand ? `${displayName} Assistant` : ""}
                  </span>
                  <span className={liveBadge ? "lumen-tag lumen-tag--live" : "lumen-tag"}>
                    {liveBadge ? "Live" : "Draft"}
                  </span>
                </div>
                <div className="lumen-preview-body">
                  <span className="lumen-preview-avatar" />
                  <div className="lumen-preview-lines">
                    <i style={{ width: "82%" }} />
                    <i style={{ width: "56%" }} />
                  </div>
                </div>
              </div>
              <div className="lumen-skel-foot">
                <i style={{ width: 180 }} />
                <i style={{ width: 124 }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ComputerUseGallery({ m }: { m: DemoModule }) {
  return (
    <m.ComputerUse
      agent={{ id: "browser-agent", name: "Browser agent" }}
      model={{ name: "Opus 5.5", logo: <ClaudeGroupLogo /> }}
      url="app.lumen.ai/setup"
      steps={COMPUTER_USE_STEPS}
      current={1}
      status="running"
      cursor={{ x: 11.5, y: 58 }}
      control="agent"
      onTakeOver={() => {}}
    >
      <LumenSetupPage
        screen={1}
        companyInput="Lu"
        chips={[]}
        tone="Friendly"
        replyLen="Balanced"
        interactive={false}
      />
    </m.ComputerUse>
  );
}

function ComputerUseDetail({ m }: { m: DemoModule }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<UseStatus>("running");
  const [control, setControl] = useState<UseControl>("agent");
  const [cursor, setCursor] = useState<UseCursor>({ x: 82, y: 18, click: 0 });
  const [screen, setScreen] = useState<0 | 1 | 2 | 3>(0);
  const [companyInput, setCompanyInput] = useState("");
  const [chips, setChips] = useState<string[]>([]);
  const [tone, setTone] = useState<"Friendly" | "Neutral" | "Formal">("Neutral");
  const [replyLen, setReplyLen] = useState<"Short" | "Balanced" | "Detailed">("Balanced");
  const [runKey, setRunKey] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(stepIdx);
  stepRef.current = stepIdx;

  // Measure the exact % center of any target inside the 960x480 scaled Lumen page
  const aimAt = useCallback((target: string, xFrac = 0.5, doClick = false) => {
    requestAnimationFrame(() => {
      const stage = stageRef.current;
      if (!stage) return;
      const el = stage.querySelector<HTMLElement>(`[data-target="${target}"]`);
      if (!el) return;
      const sr = stage.getBoundingClientRect();
      const tr = el.getBoundingClientRect();
      if (sr.width <= 0 || sr.height <= 0) return;
      const x = ((tr.left + tr.width * xFrac - sr.left) / sr.width) * 100;
      const y = ((tr.top + tr.height * 0.5 - sr.top) / sr.height) * 100;
      setCursor((c) => ({ x, y, click: doClick ? (c.click ?? 0) + 1 : c.click }));
    });
  }, []);

  const resetToStart = useCallback(() => {
    setScreen(0);
    setCompanyInput("");
    setChips([]);
    setTone("Neutral");
    setReplyLen("Balanced");
    setStepIdx(0);
    setControl("agent");
    setCursor({ x: 82, y: 18, click: 0 });
    setStatus("running");
    setRunKey((k) => k + 1);
  }, []);

  // Auto-loop after settling at Done for 4.1s (matching AffectUI's 12.6s full loop)
  useEffect(() => {
    if (status !== "done" || control !== "agent") return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setTimeout(resetToStart, 4100);
    return () => window.clearTimeout(timer);
  }, [status, control, resetToStart]);

  useEffect(() => {
    if (status !== "running" || control !== "agent") return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScreen(3);
      setChips(["Lumen Labs", "Lumen"]);
      setTone("Friendly");
      setStepIdx(COMPUTER_USE_STEPS.length);
      setStatus("done");
      return;
    }

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const startFrom = stepRef.current;
    let t = 0;

    if (startFrom <= 0) {
      t += 900;
      at(t, () => {
        setScreen(1);
        setStepIdx(1);
      });
      t += 60;
      at(t, () => aimAt("company-input", 0.14, true));
    }

    if (startFrom <= 1) {
      const word = "Lumen Labs";
      t += 520;
      for (let i = 1; i <= word.length; i++) {
        const sub = word.slice(0, i);
        at(t + i * 70, () => setCompanyInput(sub));
      }
      t += word.length * 70 + 260;
      at(t, () => aimAt("add-btn", 0.5, false));
      t += 420;
      at(t, () => {
        aimAt("add-btn", 0.5, true);
        setChips((prev) => (prev.includes("Lumen Labs") ? prev : [...prev, "Lumen Labs"]));
        setCompanyInput("");
        setStepIdx(2);
      });
    }

    if (startFrom <= 2) {
      const shortWord = "Lumen";
      t += 260;
      for (let i = 1; i <= shortWord.length; i++) {
        const sub = shortWord.slice(0, i);
        at(t + i * 72, () => setCompanyInput(sub));
      }
      t += shortWord.length * 72 + 240;
      at(t, () => {
        aimAt("add-btn", 0.5, true);
        setChips((prev) => (prev.includes("Lumen") ? prev : [...prev, "Lumen"]));
        setCompanyInput("");
        setStepIdx(3);
      });
    }

    if (startFrom <= 3) {
      t += 320;
      at(t, () => aimAt("next-btn", 0.5, false));
      t += 520;
      at(t, () => aimAt("next-btn", 0.5, true));
      t += 340;
      at(t, () => {
        setScreen(2);
        setStepIdx(4);
      });
    }

    if (startFrom <= 4) {
      t += 120;
      at(t, () => aimAt("tone-friendly", 0.5, false));
      t += 720;
      at(t, () => {
        aimAt("tone-friendly", 0.5, true);
        setTone("Friendly");
      });
      t += 540;
      at(t, () => {
        setScreen(3);
        setStepIdx(5);
      });
    }

    if (startFrom <= 5) {
      t += 120;
      at(t, () => aimAt("open-dashboard", 0.5, false));
      t += 740;
      at(t, () => aimAt("open-dashboard", 0.5, true));
      t += 360;
      at(t, () => {
        setStepIdx(COMPUTER_USE_STEPS.length);
        setStatus("done");
      });
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [status, control, runKey, aimAt]);

  return (
    <div style={{ width: "100%", maxWidth: 565, margin: "0 auto" }}>
      <m.ComputerUse
        agent={{ id: "browser-agent", name: "Browser agent" }}
        model={{ name: "Opus 5.5", logo: <ClaudeGroupLogo /> }}
        url={screen === 0 ? "about:blank" : "app.lumen.ai/setup"}
        steps={COMPUTER_USE_STEPS}
        current={stepIdx}
        status={status}
        cursor={cursor}
        control={control}
        onTakeOver={() => setControl("you")}
        onHandBack={() => setControl("agent")}
      >
        <LumenSetupPage
          stageRef={stageRef}
          screen={screen}
          companyInput={companyInput}
          chips={chips}
          tone={tone}
          replyLen={replyLen}
          liveBadge={status === "done"}
          interactive={control === "you"}
          onCompanyInput={setCompanyInput}
          onAddChip={() => {
            const trimmed = companyInput.trim();
            if (!trimmed) return;
            setChips((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
            setCompanyInput("");
          }}
          onRemoveChip={(chip) => setChips((prev) => prev.filter((c) => c !== chip))}
          onToneChange={setTone}
          onReplyLenChange={setReplyLen}
          onNextScreen={() => {
            if (screen === 1) {
              setScreen(2);
              setStepIdx(4);
            } else if (screen === 2) {
              setScreen(3);
              setStepIdx(5);
            }
          }}
          onReplay={resetToStart}
        />
      </m.ComputerUse>
    </div>
  );
}

function NotionFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#ffffff" />
      <g transform="translate(3 3) scale(0.75)">
        <path
          fill="#111111"
          d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"
        />
      </g>
    </svg>
  );
}

function SlackFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#ffffff" />
      <svg x="3.5" y="3.5" width="17" height="17" viewBox="0 0 2447.6 2452.5">
        <g clipRule="evenodd" fillRule="evenodd">
          <path d="m897.4 0c-135.3.1-244.8 109.9-244.7 245.2-.1 135.3 109.5 245.1 244.8 245.2h244.8v-245.1c.1-135.3-109.5-245.1-244.9-245.3.1 0 .1 0 0 0m0 654h-652.6c-135.3.1-244.9 109.9-244.8 245.2-.2 135.3 109.4 245.1 244.7 245.3h652.7c135.3-.1 244.9-109.9 244.8-245.2.1-135.4-109.5-245.2-244.8-245.3z" fill="#36C5F0" />
          <path d="m2447.6 899.2c.1-135.3-109.5-245.1-244.8-245.2-135.3.1-244.9 109.9-244.8 245.2v245.3h244.8c135.3-.1 244.9-109.9 244.8-245.3zm-652.7 0v-654c.1-135.2-109.4-245-244.7-245.2-135.3.1-244.9 109.9-244.8 245.2v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.3z" fill="#2EB67D" />
          <path d="m1550.1 2452.5c135.3-.1 244.9-109.9 244.8-245.2.1-135.3-109.5-245.1-244.8-245.2h-244.8v245.2c-.1 135.2 109.5 245 244.8 245.2zm0-654.1h652.7c135.3-.1 244.9-109.9 244.8-245.2.2-135.3-109.4-245.1-244.7-245.3h-652.7c-135.3.1-244.9 109.9-244.8 245.2-.1 135.4 109.4 245.2 244.7 245.3z" fill="#ECB22E" />
          <path d="m0 1553.2c-.1 135.3 109.5 245.1 244.8 245.2 135.3-.1 244.9-109.9 244.8-245.2v-245.2h-244.8c-135.3.1-244.9 109.9-244.8 245.2zm652.7 0v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.2v-653.9c.2-135.3-109.4-245.1-244.7-245.3-135.4 0-244.9 109.8-244.8 245.1 0 0 0 .1 0 0" fill="#E01E5A" />
        </g>
      </svg>
    </svg>
  );
}

function WikipediaFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#ffffff" />
      <text
        x="12"
        y="17"
        textAnchor="middle"
        fontSize="14"
        fontWeight="600"
        fill="#111111"
        fontFamily="Georgia, 'Times New Roman', serif"
      >
        W
      </text>
    </svg>
  );
}

function GoogleFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#ffffff" />
      <g transform="translate(3.5 3.5) scale(0.71)">
        <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
        <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
        <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
        <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
      </g>
    </svg>
  );
}

function AirbnbFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#ffffff" />
      <path
        fill="#FF5A5F"
        d="M12 4.4c-1.4 0-2.5 1.1-3.3 2.8L5.3 14c-.9 1.8-.4 3.9 1.2 4.9 1.4.9 3.3.6 4.7-.6l.8-.7.8.7c1.4 1.2 3.3 1.5 4.7.6 1.6-1 2.1-3.1 1.2-4.9l-3.4-6.8C14.5 5.5 13.4 4.4 12 4.4Zm0 1.8c.7 0 1.3.7 1.8 1.8l3.4 6.8c.5 1 .2 2.1-.6 2.6-.7.5-1.7.3-2.6-.5l-.7-.6c.5-.8.8-1.7.8-2.4 0-1.3-.9-2.3-2.1-2.3s-2.1 1-2.1 2.3c0 .7.3 1.6.8 2.4l-.7.6c-.9.8-1.9 1-2.6.5-.8-.5-1.1-1.6-.6-2.6L10.2 8c.5-1.1 1.1-1.8 1.8-1.8Zm0 6.8c.4 0 .7.4.7.9 0 .4-.2 1-.7 1.6-.5-.6-.7-1.2-.7-1.6 0-.5.3-.9.7-.9Z"
      />
    </svg>
  );
}

function BookingFavicon() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" fill="#003A9A" />
      <text
        x="12"
        y="17"
        textAnchor="middle"
        fontSize="13.5"
        fontWeight="700"
        fill="#ffffff"
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
      >
        B.
      </text>
    </svg>
  );
}

const AI_ANSWER_SOURCES: AnswerSource[] = [
  {
    name: "Notion",
    title: "Offsite plan – shortlist and budget",
    href: "https://www.notion.so",
    icon: <NotionFavicon />,
  },
  {
    name: "Slack",
    title: "#team-offsite – who can make which dates",
    href: "https://slack.com",
    icon: <SlackFavicon />,
  },
  {
    name: "Wikipedia",
    title: "Alfama – the oldest district of Lisbon",
    href: "https://en.wikipedia.org/wiki/Alfama",
    icon: <WikipediaFavicon />,
  },
  {
    name: "Google Flights",
    title: "BER and MUC → LIS, Thursday 14 May",
    href: "https://www.google.com/travel/flights",
    icon: <GoogleFavicon />,
    snippet: "Direct flights from Berlin (07:05 → 09:50) and Munich (07:40 → 10:15). Round trip from €184.",
  },
  {
    name: "Airbnb",
    title: "Two linked houses in Alfama, sleeps 14",
    href: "https://www.airbnb.com",
    icon: <AirbnbFavicon />,
  },
  {
    name: "Booking.com",
    title: "Hotels in Baixa for 12 guests",
    href: "https://www.booking.com",
    icon: <BookingFavicon />,
  },
];

const AI_ANSWER_MAIN = `**Alfama** is the best fit for the 12-person offsite: walkable, quiet in the mornings and inside the budget you set [1,3].

- **Dates:** 14–16 May works for everyone, Jonas joins on day two [2].
- **Stay:** two linked houses in Alfama come to €2,880 for three nights, about 20% less than the hotel [5,6].
- **Flights:** direct flights from Berlin and Munich land before 10:30, so day one can start after lunch [4].

Book the houses this week – only one May weekend is still free [5].`;

const AI_ANSWER_FOLLOWUPS: Record<string, { answer: string; followUps: string[] }> = {
  "Compare the houses with the hotel": {
    answer: `The **linked Alfama houses** win on cost and shared working space, while the **Baixa hotel** trades higher spend for zero logistics [5,6].

- **Budget:** €2,880 total for the houses versus €3,620 for 12 hotel rooms over three nights [1,6].
- **Working together:** the houses include a 16-seat dining room and courtyard for morning workshops [5].
- **Flexibility:** late arrival for Jonas on Friday is simple with keypad check-in at either option [2,5].`,
    followUps: ["Draft a three-day agenda", "Where should we hold the team offsite in Lisbon?"],
  },
  "Draft a three-day agenda": {
    answer: `Here is a calm **three-day schedule** aligned with the morning landings and Jonas arriving on day two [2,4].

- **Thursday:** arrivals by 10:30, lunch in Alfama, Q3 roadmap kickoff and welcome dinner [3,4].
- **Friday:** Jonas joins for breakfast, deep-dive product sessions, afternoon walk through Alfama [2,3].
- **Saturday:** demo wrap-up, action owners in Notion and evening flights home [1,4].`,
    followUps: ["Compare the houses with the hotel", "Where should we hold the team offsite in Lisbon?"],
  },
};

function AIAnswerGallery({ m }: { m: DemoModule }) {
  return (
    <m.AIAnswer
      framed
      animate={false}
      question="Where should we hold the team offsite in Lisbon?"
      sources={AI_ANSWER_SOURCES}
      answer={AI_ANSWER_MAIN}
      followUps={["Compare the houses with the hotel", "Draft a three-day agenda"]}
    />
  );
}

function AIAnswerDetail({ m }: { m: DemoModule }) {
  const sequence = [
    "Where should we hold the team offsite in Lisbon?",
    "Compare the houses with the hotel",
    "Draft a three-day agenda",
  ];
  const [seqIdx, setSeqIdx] = useState(0);
  const [question, setQuestion] = useState(sequence[0]);
  const [answer, setAnswer] = useState(AI_ANSWER_MAIN);
  const [followUps, setFollowUps] = useState([
    "Compare the houses with the hotel",
    "Draft a three-day agenda",
  ]);
  const [autoPlay, setAutoPlay] = useState(true);

  const applyQuestion = (nextQ: string) => {
    setQuestion(nextQ);
    const preset = AI_ANSWER_FOLLOWUPS[nextQ];
    if (preset) {
      setAnswer(preset.answer);
      setFollowUps(preset.followUps);
    } else {
      setAnswer(AI_ANSWER_MAIN);
      setFollowUps(["Compare the houses with the hotel", "Draft a three-day agenda"]);
    }
  };

  // Auto-cycle across the 3 Lisbon offsite answers when idle; stops permanently on any user interaction
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setTimeout(() => {
      const nextIdx = (seqIdx + 1) % sequence.length;
      setSeqIdx(nextIdx);
      applyQuestion(sequence[nextIdx]);
    }, 8500);
    return () => window.clearTimeout(timer);
  }, [autoPlay, seqIdx]);

  return (
    <div
      style={{ width: "100%", display: "flex", justifyContent: "center" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) setAutoPlay(false);
      }}
    >
      <m.AIAnswer
        framed
        question={question}
        sources={AI_ANSWER_SOURCES}
        answer={answer}
        followUps={followUps}
        onFollowUp={(nextQ: string) => {
          setAutoPlay(false);
          applyQuestion(nextQ);
        }}
      />
    </div>
  );
}

function createSteeringSeed(now: number): SteerStep[] {
  return [
    { id: "schema", title: "Read schema and 14 migrations", status: "done", duration: 1400 },
    { id: "plan", title: "Plan the split into accounts and profiles", status: "active", startedAt: now - 2100 },
    { id: "migrate", title: "Write migration 0042_split_users", status: "pending" },
    { id: "dryrun", title: "Dry run on staging", status: "pending" },
    { id: "pr", title: "Open a pull request for review", status: "pending" },
  ];
}

function AgentSteeringGallery({ m }: { m: DemoModule }) {
  const [mountTime] = useState(() => Date.now());
  const [steerSteps, setSteerSteps] = useState<SteerStep[]>(() => createSteeringSeed(mountTime));
  const [steerQueue, setSteerQueue] = useState<SteerNote[]>([
    { id: "g1", text: "Use Postgres 16 syntax – prod isn't on 17 yet" },
  ]);
  const [steerStatus, setSteerStatus] = useState<SteerRunStatus>("running");

  return (
    <m.AgentSteering
      title="Migrate users table"
      agent="Opus 5.5"
      steps={steerSteps}
      queue={steerQueue}
      status={steerStatus}
      startedAt={mountTime - 129_000}
      onQueue={(text: string) =>
        setSteerQueue((q) => [...q, { id: `gq-${Date.now()}`, text }])
      }
      onInterrupt={(text: string, queuedId?: string) => {
        const noteId = queuedId ?? `gi-${Date.now()}`;
        if (queuedId) setSteerQueue((q) => q.filter((n) => n.id !== queuedId));
        setSteerSteps((prev) =>
          prev.map((s) =>
            s.status === "active"
              ? { ...s, startedAt: Date.now(), notes: [...(s.notes ?? []), { id: noteId, text, picked: "now" }] }
              : s,
          ),
        );
      }}
      onRemove={(id: string) => setSteerQueue((q) => q.filter((n) => n.id !== id))}
      onPause={() => setSteerStatus("paused")}
      onResume={() => setSteerStatus("running")}
    />
  );
}

function AgentSteeringDetail({ m }: { m: DemoModule }) {
  const [mountTime, setMountTime] = useState(() => Date.now());
  const [steerSteps, setSteerSteps] = useState<SteerStep[]>(() => createSteeringSeed(mountTime));
  const [steerQueue, setSteerQueue] = useState<SteerNote[]>([]);
  const [steerStatus, setSteerStatus] = useState<SteerRunStatus>("running");
  const [draft, setDraft] = useState("");
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const stopAutoPlay = () => {
    if (autoPlay) {
      setAutoPlay(false);
      clearTimers();
    }
  };

  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const note1 = "Use Postgres 16 syntax – prod isn't on 17 yet";
    const note2 = "Keep the old users view for a week";

    const typeText = (text: string, startMs: number, stepMs: number, onDone: () => void) => {
      for (let i = 1; i <= text.length; i++) {
        schedule(() => setDraft(text.slice(0, i)), startMs + i * stepMs);
      }
      schedule(() => {
        setDraft("");
        onDone();
      }, startMs + text.length * stepMs + 220);
    };

    // 1. Auto-type & queue note 1 around 1.4s -> queued at ~3.0s
    typeText(note1, 1400, 32, () => {
      setSteerQueue([{ id: "n1", text: note1 }]);
    });

    // 2. Step 2 completes, Step 3 activates & picks up note 1 (glides into Step 3!)
    schedule(() => {
      const now = Date.now();
      setSteerQueue((q) => q.filter((n) => n.id !== "n1"));
      setSteerSteps((prev) =>
        prev.map((s) => {
          if (s.id === "plan") return { ...s, status: "done", duration: 4600 };
          if (s.id === "migrate") {
            return {
              ...s,
              title: "Write migration 0042 for Postgres 16",
              status: "active",
              startedAt: now,
              notes: [{ id: "n1", text: note1, picked: "next" }],
            };
          }
          return s;
        }),
      );
    }, 4800);

    // 3. Auto-type & queue note 2 around 6.0s -> queued at ~7.4s
    typeText(note2, 6000, 34, () => {
      setSteerQueue((q) => [...q, { id: "n2", text: note2 }]);
    });

    // 4. Auto-interrupt Step 3 with note 2 at ~8.6s
    schedule(() => {
      const now = Date.now();
      setSteerQueue((q) => q.filter((n) => n.id !== "n2"));
      setSteerSteps((prev) =>
        prev.map((s) =>
          s.id === "migrate"
            ? {
                ...s,
                startedAt: now,
                notes: [...(s.notes ?? []), { id: "n2", text: note2, picked: "now" }],
              }
            : s,
        ),
      );
    }, 8600);

    // 5. Step 3 completes -> Step 4 active
    schedule(() => {
      const now = Date.now();
      setSteerSteps((prev) =>
        prev.map((s) => {
          if (s.id === "migrate") return { ...s, status: "done", duration: 5200 };
          if (s.id === "dryrun") return { ...s, status: "active", startedAt: now };
          return s;
        }),
      );
    }, 10800);

    // 6. Step 4 completes -> Step 5 active
    schedule(() => {
      const now = Date.now();
      setSteerSteps((prev) =>
        prev.map((s) => {
          if (s.id === "dryrun") return { ...s, status: "done", duration: 2600 };
          if (s.id === "pr") return { ...s, status: "active", startedAt: now };
          return s;
        }),
      );
    }, 12600);

    // 7. Step 5 completes -> run settles at done, then loops after 4.2s
    schedule(() => {
      setSteerSteps((prev) =>
        prev.map((s) => (s.id === "pr" ? { ...s, status: "done", duration: 1800 } : s)),
      );
      setSteerStatus("done");
    }, 14200);

    schedule(() => {
      const now = Date.now();
      setMountTime(now);
      setSteerSteps(createSteeringSeed(now));
      setSteerQueue([]);
      setDraft("");
      setSteerStatus("running");
      setCycle((c) => c + 1);
    }, 18400);

    return () => clearTimers();
  }, [autoPlay, cycle]);

  return (
    <div
      style={{ width: "100%", display: "flex", justifyContent: "center" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
      onInputCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
    >
      <m.AgentSteering
        title="Migrate users table"
        agent="Opus 5.5"
        steps={steerSteps}
        queue={steerQueue}
        status={steerStatus}
        startedAt={mountTime - 126_000}
        draft={draft}
        onDraftChange={(text: string) => {
          setDraft(text);
        }}
        onQueue={(text: string) => {
          stopAutoPlay();
          setSteerQueue((q) => [...q, { id: `q-${Date.now()}`, text }]);
        }}
        onInterrupt={(text: string, queuedId?: string) => {
          stopAutoPlay();
          const noteId = queuedId ?? `i-${Date.now()}`;
          if (queuedId) {
            setSteerQueue((q) => q.filter((n) => n.id !== queuedId));
          }
          const now = Date.now();
          setSteerSteps((prev) =>
            prev.map((s) =>
              s.status === "active"
                ? {
                    ...s,
                    startedAt: now,
                    notes: [...(s.notes ?? []), { id: noteId, text, picked: "now" }],
                  }
                : s,
            ),
          );
        }}
        onRemove={(id: string) => {
          stopAutoPlay();
          setSteerQueue((q) => q.filter((n) => n.id !== id));
        }}
        onPause={() => {
          stopAutoPlay();
          setSteerStatus("paused");
        }}
        onResume={() => {
          stopAutoPlay();
          setSteerStatus("running");
        }}
      />
    </div>
  );
}

const AGENT_PLAN_SEED: PlanStep[] = [
  { id: "revenue", title: "Pull Q3 revenue and ARR", detail: "Monthly revenue, ARR and net retention", tool: "stripe.query" },
  { id: "launches", title: "Summarize product launches", detail: "Shipped projects and adoption", tool: "linear.search" },
  { id: "slides", title: "Build the KPI slides", detail: "Six charts in the board template", tool: "slides.create" },
  { id: "memo", title: "Draft the board memo", detail: "One page, wins, risks and asks", tool: "docs.write" },
  { id: "email", title: "Send the draft to Maya for review", tool: "gmail.draft" },
];

function AgentPlanGallery({ m }: { m: DemoModule }) {
  const [planSteps, setPlanSteps] = useState<PlanStep[]>(AGENT_PLAN_SEED);
  return (
    <m.AgentPlan
      title="Prepare the Q3 board update"
      estimate="~2 min"
      steps={planSteps}
      onChange={setPlanSteps}
      onRun={() => {}}
      onCancel={() => {}}
    />
  );
}

function AgentPlanDetail({ m }: { m: DemoModule }) {
  const [planSteps, setPlanSteps] = useState<PlanStep[]>(AGENT_PLAN_SEED);
  const [planStatus, setPlanStatus] = useState<PlanStatus>("draft");
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycle, setCycle] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const runSequence = (sourceSteps: PlanStep[], startIndex: number, failOnceOnId: string | null) => {
    clearTimers();
    const durations = [1300, 1100, 1300, 1400, 900];
    setPlanStatus("running");
    setPlanSteps(
      sourceSteps.map((s, i) =>
        i < startIndex
          ? s
          : {
              ...s,
              status: i === startIndex ? "active" : "pending",
              duration: undefined,
              error: undefined,
            },
      ),
    );

    let cursor = 0;
    for (let i = startIndex; i < sourceSteps.length; i++) {
      const step = sourceSteps[i];
      const stepDur = durations[i % durations.length] ?? 1200;

      if (i > startIndex) {
        const startAt = cursor;
        schedule(() => {
          setPlanSteps((prev) =>
            prev.map((s, idx) => (idx === i ? { ...s, status: "active", error: undefined } : s)),
          );
        }, startAt);
      }

      if (failOnceOnId && step.id === failOnceOnId) {
        const failAt = cursor + 1100;
        schedule(() => {
          setPlanSteps((prev) =>
            prev.map((s) =>
              s.id === step.id
                ? { ...s, status: "failed", duration: 1100, error: "Slides API timed out after 30s" }
                : s,
            ),
          );
        }, failAt);
        return failAt;
      }

      cursor += stepDur;
      const doneAt = cursor;
      const isFinal = i === sourceSteps.length - 1;
      schedule(() => {
        setPlanSteps((prev) =>
          prev.map((s, idx) => (idx === i ? { ...s, status: "done", duration: stepDur } : s)),
        );
        if (isFinal) {
          setPlanStatus("done");
        }
      }, doneAt);
    }
    return cursor;
  };

  // Initial showcase choreography: draft -> auto-reorder memo before slides -> run -> fail on slides -> auto-retry -> settle done
  useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const reordered: PlanStep[] = [
      AGENT_PLAN_SEED[0],
      AGENT_PLAN_SEED[1],
      AGENT_PLAN_SEED[3],
      AGENT_PLAN_SEED[2],
      AGENT_PLAN_SEED[4],
    ];

    schedule(() => {
      setPlanSteps(reordered);
    }, 2000);

    schedule(() => {
      const failOffset = runSequence(reordered, 0, "slides");
      schedule(() => {
        const slidesIdx = reordered.findIndex((s) => s.id === "slides");
        if (slidesIdx !== -1) {
          const updated: PlanStep[] = reordered.map((s, idx) =>
            idx < slidesIdx
              ? { ...s, status: "done", duration: [1300, 1100, 1300][idx] ?? 1200 }
              : { ...s, status: "pending", duration: undefined, error: undefined },
          );
          const tailMs = runSequence(updated, slidesIdx, null);
          schedule(() => {
            setPlanStatus("draft");
            setPlanSteps(AGENT_PLAN_SEED);
            setCycle((c) => c + 1);
          }, tailMs + 4200);
        }
      }, failOffset + 1300);
    }, 3100);

    return () => clearTimers();
  }, [autoPlay, cycle]);

  const stopAutoPlay = () => {
    if (autoPlay) {
      setAutoPlay(false);
      clearTimers();
    }
  };

  return (
    <div
      style={{ width: "100%", display: "flex", justifyContent: "center" }}
      onPointerDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
      onKeyDownCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
      onInputCapture={(e) => {
        if (e.nativeEvent.isTrusted) stopAutoPlay();
      }}
    >
      <m.AgentPlan
        title="Prepare the Q3 board update"
        estimate="~2 min"
        steps={planSteps}
        status={planStatus}
        onChange={(next: PlanStep[]) => {
          stopAutoPlay();
          setPlanSteps(next);
        }}
        onRun={(finalSteps: PlanStep[]) => {
          stopAutoPlay();
          const cleaned = finalSteps.map((s) => ({
            ...s,
            status: "pending" as const,
            duration: undefined,
            error: undefined,
          }));
          runSequence(cleaned, 0, null);
        }}
        onCancel={() => {
          stopAutoPlay();
          clearTimers();
          setPlanStatus("draft");
          setPlanSteps(AGENT_PLAN_SEED);
        }}
        onRetry={(stepId: string) => {
          stopAutoPlay();
          const idx = planSteps.findIndex((s) => s.id === stepId);
          if (idx === -1) return;
          runSequence(planSteps, idx, null);
        }}
      />
    </div>
  );
}

const ISLAND_AGENT = { id: "lumen", name: "Lumen" };

const ISLAND_TIMELINE: Array<{ at: number; step: IslandStep; progress: number }> = [
  { at: 0, step: { id: "s1", kind: "think", label: "Thinking about the logout bug" }, progress: 0.14 },
  { at: 3, step: { id: "s2", kind: "search", label: "Searching for “session expired”", detail: "7 hits" }, progress: 0.32 },
  { at: 5, step: { id: "s3", kind: "read", label: "Reading session.ts", detail: "212 lines" }, progress: 0.5 },
  { at: 7, step: { id: "s4", kind: "read", label: "Reading middleware.ts", detail: "88 lines" }, progress: 0.67 },
  { at: 9, step: { id: "s5", kind: "edit", label: "Editing session.ts", detail: "+12 −4" }, progress: 0.84 },
  { at: 11, step: { id: "s6", kind: "run", label: "Running the tests", detail: "48 passed" }, progress: 0.96 },
];

function AgentIslandGallery({ m }: { m: DemoModule }) {
  return (
    <div style={{ height: 194, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
      <m.AgentIsland
        agent={ISLAND_AGENT}
        status="working"
        progress={0.35}
        elapsed={4}
        defaultOpen
        steps={[
          ISLAND_TIMELINE[0].step,
          ISLAND_TIMELINE[1].step,
        ]}
        onPauseChange={() => {}}
        onStop={() => {}}
      />
    </div>
  );
}

function AgentIslandDetail({ m }: { m: DemoModule }) {
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState<IslandStatus>("working");
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    if (status !== "working") return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (next >= 13) {
          setStatus("done");
          return 13;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status !== "done" || stopped) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setTimeout(() => {
      setElapsed(0);
      setStatus("working");
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [status, stopped]);

  const activeItems = stopped
    ? []
    : ISLAND_TIMELINE.filter((item) => item.at <= elapsed);
  const steps = activeItems.map((item) => item.step);
  const progress =
    status === "done"
      ? 1
      : activeItems.length > 0
        ? activeItems[activeItems.length - 1].progress
        : 0.14;

  return (
    <div style={{ minHeight: 204, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 10 }}>
      <m.AgentIsland
        agent={ISLAND_AGENT}
        status={status}
        progress={progress}
        elapsed={elapsed}
        summary="Fixed the logout bug"
        steps={steps}
        onPauseChange={(paused: boolean) => {
          setStatus(paused ? "paused" : "working");
        }}
        onStop={() => {
          setStopped(true);
          setStatus("idle");
          setElapsed(0);
        }}
      />
    </div>
  );
}

function AgentGroupGallery({ m }: { m: DemoModule }) {
  const agents = createGroupAgents({ grok: "done", chatgpt: "working", cursor: "working" });
  return (
    <m.AgentGroup
      title="Pricing launch"
      lead={GROUP_LEAD}
      agents={agents}
      defaultOpen
      message={{ from: "grok", to: "claude", text: "Done – 14 prices, 3 changed this week" }}
    />
  );
}

function AgentGroupDetail({ m }: { m: DemoModule }) {
  const [open, setOpen] = useState(false);
  const [states, setStates] = useState<Record<string, "queued" | "working" | "done">>({});
  const [message, setMessage] = useState<GroupMessage>({
    from: "claude",
    to: "grok",
    text: "Splitting the pricing launch into six tasks",
  });
  const userToggledRef = useRef(false);

  // Exact 24s live orchestrator timeline matching affectUI
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setOpen(true);
      setStates({ grok: "done", chatgpt: "done", cursor: "working", gemini: "working" });
      setMessage({ from: "chatgpt", to: "claude", text: "One clash: “Pro” is taken by our API plan" });
      return;
    }

    const schedule: Array<[number, () => void]> = [
      [1000, () => { if (!userToggledRef.current) setOpen(true); }],
      [2000, () => {
        setStates((s) => ({ ...s, grok: "working" }));
        setMessage({ from: "claude", to: "grok", text: "Pull the prices of our five closest competitors" });
      }],
      [5200, () => {
        setStates((s) => ({ ...s, chatgpt: "working" }));
        setMessage({ from: "claude", to: "chatgpt", text: "Check the plan names against the brand guide" });
      }],
      [7500, () => {
        setStates((s) => ({ ...s, grok: "done" }));
        setMessage({ from: "grok", to: "claude", text: "Done – 14 prices, 3 changed this week" });
      }],
      [9500, () => {
        setStates((s) => ({ ...s, cursor: "working" }));
        setMessage({ from: "claude", to: "cursor", text: "Wire the monthly / yearly toggle on the page" });
      }],
      [11200, () => {
        setStates((s) => ({ ...s, chatgpt: "done" }));
        setMessage({ from: "chatgpt", to: "claude", text: "One clash: “Pro” is taken by our API plan" });
      }],
      [13000, () => {
        setStates((s) => ({ ...s, gemini: "working" }));
        setMessage({ from: "claude", to: "gemini", text: "Draw a chart of us against the competitors" });
      }],
      [14500, () => {
        setStates((s) => ({ ...s, cursor: "done" }));
        setMessage({ from: "cursor", to: "claude", text: "Toggle is in, all 42 tests pass" });
      }],
      [16200, () => {
        setStates((s) => ({ ...s, perplexity: "working" }));
        setMessage({ from: "claude", to: "perplexity", text: "Find a source for every price Grok pulled" });
      }],
      [18000, () => {
        setStates((s) => ({ ...s, gemini: "done" }));
        setMessage({ from: "gemini", to: "claude", text: "Chart is on the page, light and dark" });
      }],
      [20000, () => {
        setStates((s) => ({ ...s, mistral: "working" }));
        setMessage({ from: "claude", to: "mistral", text: "Translate the finished page to German" });
      }],
      [22000, () => {
        setStates((s) => ({ ...s, perplexity: "done" }));
        setMessage({ from: "perplexity", to: "claude", text: "All 14 prices have a source" });
      }],
      [24000, () => {
        setStates((s) => ({ ...s, mistral: "done" }));
        setMessage({ from: "mistral", to: "claude", text: "German page is ready for review" });
      }],
    ];

    const timers = schedule.map(([ms, fn]) => window.setTimeout(fn, ms));
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, []);

  return (
    <m.AgentGroup
      title="Pricing launch"
      lead={GROUP_LEAD}
      agents={createGroupAgents(states)}
      message={message}
      open={open}
      onOpenChange={(next: boolean) => {
        userToggledRef.current = true;
        setOpen(next);
      }}
    />
  );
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

const SETUP_GUIDE_GROUPS: SetupGroup[] = [
  {
    id: "workspace",
    title: "Set up your workspace",
    tasks: [
      { id: "workspace-name", label: "Choose a workspace name" },
      { id: "workspace-invite", label: "Invite your teammates to collaborate" },
      { id: "workspace-calendar", label: "Connect your calendar" },
    ],
  },
  {
    id: "billing",
    title: "Set up billing",
    tasks: [
      { id: "billing-payment", label: "Add a payment method" },
      { id: "billing-plan", label: "Choose a plan" },
    ],
  },
  {
    id: "verify",
    title: "Verify your account",
    tasks: [
      { id: "verify-email", label: "Confirm your email address", done: true },
    ],
  },
];

function SetupGuideGallery({ m }: { m: DemoModule }) {
  return (
    <m.SetupGuide
      groups={SETUP_GUIDE_GROUPS}
      onEdit={() => {}}
      onClose={() => {}}
    />
  );
}

function SetupGuideDetail({ m }: { m: DemoModule }) {
  return (
    <m.SetupGuide
      groups={SETUP_GUIDE_GROUPS}
      onEdit={() => {}}
      onClose={() => {}}
    />
  );
}

function ScreenStageFrame({ children }: { children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.62);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / 1440);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={stageRef} className="screen-stage" style={{ aspectRatio: "1440 / 900" }}>
      <div
        className="screen-stage__canvas"
        style={{ width: 1440, height: 900, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}

function AssistantHomeStage({ m }: { m: DemoModule }) {
  const [search] = useSearchParams();
  const loading = search.get("data") === "loading";
  const layout = search.get("layout") === "flat" ? "flat" : "inset";
  return (
    <div style={{ width: "100%", height: "100%" }}>
      <m.AssistantHome workspace="yoho" loading={loading} layout={layout} />
    </div>
  );
}

function AssistantHomeGallery({ m }: { m: DemoModule }) {
  return (
    <div style={{ width: 1440, height: 900, pointerEvents: "none" }}>
      <m.AssistantHome workspace="yoho" />
    </div>
  );
}

function AssistantHomeDetail({ m }: { m: DemoModule }) {
  const [search] = useSearchParams();
  const loading = search.get("data") === "loading";
  const layout = search.get("layout") === "flat" ? "flat" : "inset";
  return (
    <ScreenStageFrame>
      <m.AssistantHome workspace="yoho" loading={loading} layout={layout} />
    </ScreenStageFrame>
  );
}

/** The full-size detail view demonstrates additional source-supported states when useful.
 * Compact catalog and homepage previews keep their smaller, representative examples. */
export const detailedDemos: Partial<Record<string, Demo>> = {
  "assistant-home": (m) => <AssistantHomeDetail m={m} />,
  "setup-guide": (m) => <SetupGuideDetail m={m} />,
  "context-compaction": (m) => <ContextCompactionDetail m={m} />,
  "approval-gates": (m) => <ApprovalGatesDetail m={m} />,
  "approval-card": (m) => <ApprovalCardDetail m={m} />,
  "agent-crew": (m) => <AgentCrewDetail m={m} />,
  "inline-diff": (m) => <InlineDiffDetail m={m} />,
  "computer-use": (m) => <ComputerUseDetail m={m} />,
  "ai-answer": (m) => <AIAnswerDetail m={m} />,
  "agent-steering": (m) => <AgentSteeringDetail m={m} />,
  "agent-plan": (m) => <AgentPlanDetail m={m} />,
  "agent-island": (m) => <AgentIslandDetail m={m} />,
  "agent-group": (m) => <AgentGroupDetail m={m} />,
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
  "assistant-home": (m) => <AssistantHomeGallery m={m} />,
  "color-picker": (m) => <m.ColorPickerPanel defaultValue="#1d93d2" presets={["#1d93d2", "#4376d0", "#e2a043", "#ca6a66", "#292929"]} />,
  "thinking-loader": (m) => <m.ThinkingLoader phases={["Thinking…", "Reviewing sources…", "Preparing response…"]} loop />,
  "badge": (m) => <div className="demo-badge-board"><div className="demo-badge-title">Agent runs <m.Badge count={5} /></div>{[{ name: "Research project", tone: "info", label: "Running" }, { name: "Review draft", tone: "warning", label: "Review" }, { name: "Summarize notes", tone: "success", label: "Complete" }, { name: "Import documents", tone: "danger", label: "Failed" }, { name: "Schedule report", tone: "neutral", label: "Idle" }].map(run => <div className="demo-badge-row" key={run.name}><span>{run.name}</span><m.Badge tone={run.tone} live={run.tone === "info"}>{run.label}</m.Badge></div>)}</div>,
};
