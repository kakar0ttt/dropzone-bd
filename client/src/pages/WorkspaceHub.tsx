import { useAuth } from "@/_core/hooks/useAuth";
import "./WorkspaceHub.css";
import { Button } from "@/components/ui/button";
import { startLogin } from "@/const";
import { ArrowRight, Building2, ClipboardCheck, RadioTower, ScanLine, Swords, Trophy, UserRoundPlus } from "lucide-react";
import { Link } from "wouter";
import { WORKSPACE_DESTINATIONS, type WorkspaceKey } from "../../../shared/workspaceNavigation";
import { NavShell } from "./Platform";

const workspaceIcons = {
  player: UserRoundPlus,
  captain: Swords,
  organizer: Building2,
  tournament: Trophy,
  scrim: RadioTower,
  results: ClipboardCheck,
  operations: ScanLine,
} as const;

const workspaceEntries = Object.entries(WORKSPACE_DESTINATIONS) as Array<[WorkspaceKey, (typeof WORKSPACE_DESTINATIONS)[WorkspaceKey]]>;

export default function WorkspaceHub() {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <NavShell><section className="container workspace-hub"><div className="workspace-empty"><span className="eyebrow">AUTHENTICATING</span><h2>Opening your workspace.</h2></div></section></NavShell>;
  if (!isAuthenticated) return <NavShell><section className="container workspace-hub"><div className="workspace-empty public-empty"><span className="eyebrow">DROPZONE BD WORKSPACES</span><h2>Sign in, then choose exactly what you want to create.</h2><p>Player profiles, squads, tournaments, scrims, and result operations now have their own clear entry points.</p><Button className="gold-button" onClick={() => startLogin()}>SIGN IN TO CHOOSE A WORKSPACE <ArrowRight size={16}/></Button></div></section></NavShell>;

  return <NavShell><section className="workspace-hub"><div className="container"><header className="workspace-hub-hero"><div><span className="eyebrow">COMMAND CENTER · TASK LAUNCHER</span><h1>What do you<br/><span>need to create?</span></h1><p>Choose one purpose. Each workspace opens its own focused panel, so player setup never looks like tournament setup and scrim publishing never starts in the squad area.</p></div><aside><span>YOUR PATH</span><b>01</b><small>Choose task<br/>Complete form<br/>Continue workflow</small></aside></header><div className="workspace-group"><div className="workspace-group-heading"><span className="eyebrow">COMPETE</span><h2>Build your player and squad record</h2></div><div className="workspace-card-grid">{workspaceEntries.filter(([, item]) => item.group === "COMPETE").map(([key, item]) => { const Icon = workspaceIcons[key]; return <Link href={item.href} className={`workspace-task-card ${key}`} key={key}><div className="workspace-icon"><Icon size={22}/></div><span className="eyebrow">{item.eyebrow}</span><h3>{item.label}</h3><p>{item.description}</p><b>{item.action} <ArrowRight size={15}/></b></Link>; })}</div></div><div className="workspace-group"><div className="workspace-group-heading"><span className="eyebrow">ORGANIZE</span><h2>Run a tournament, scrim, or results desk</h2></div><div className="workspace-card-grid">{workspaceEntries.filter(([, item]) => item.group === "ORGANIZE").map(([key, item]) => { const Icon = workspaceIcons[key]; return <Link href={item.href} className={`workspace-task-card ${key}`} key={key}><div className="workspace-icon"><Icon size={22}/></div><span className="eyebrow">{item.eyebrow}</span><h3>{item.label}</h3><p>{item.description}</p><b>{item.action} <ArrowRight size={15}/></b></Link>; })}</div></div></div></section></NavShell>;
}
