import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { ArrowRight, ClipboardCheck, Handshake, ShieldCheck, Trophy, Users } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { ACCESS_ROLE_LABELS, RESULT_STATUS_LABELS, ROLE_BADGE_LABELS, TOURNAMENT_FORMAT_LABELS as ALL_TOURNAMENT_FORMAT_LABELS } from "../../../shared/competition";
import { NavShell } from "./Platform";

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function numeric(value: string) {
  return Number(value || 0);
}

const TOURNAMENT_FORMAT_LABELS = ALL_TOURNAMENT_FORMAT_LABELS.filter(format => format !== "Scrim");
type WorkspaceTab = "Events" | "Profile" | "Squads" | "Results" | "Access";

export default function OrganizerDashboard() {
  const { user, loading, isAuthenticated } = useAuth();
  const [location] = useLocation();
  const initialTab: WorkspaceTab = location === "/dashboard/player" ? "Profile" : location === "/dashboard/results" ? "Results" : "Events";
  const [tab, setTab] = useState<WorkspaceTab>(() => initialTab);
  const [organization, setOrganization] = useState({ name: "", district: "", description: "" });
  const [profile, setProfile] = useState({ displayName: "", uid: "", role: "IGL", district: "", university: "" });
  const [event, setEvent] = useState({ title: "", format: "Community Cup", rosterLock: "", maps: "Erangel, Miramar, Sanhok", killPoints: "1", compensation: "0", evidence: "", eligibility: "" });
  const [squad, setSquad] = useState({ name: "", tag: "", district: "" });
  const [match, setMatch] = useState({ tournamentId: "", matchNumber: "1", mapName: "Erangel", scheduledAt: "" });
  const [result, setResult] = useState({ matchId: "", squadId: "", placement: "1", eliminations: "0", compensation: "0", penalty: "0" });
  const [review, setReview] = useState({ resultId: "", status: "Under Review", note: "" });
  const [dispute, setDispute] = useState({ resultId: "", reason: "", evidenceUrl: "" });
  const utils = trpc.useUtils();
  const organizationQuery = trpc.organizer.myOrganizations.useQuery(undefined, { enabled: isAuthenticated });
  const operationsQuery = trpc.organizer.operationsContext.useQuery(undefined, { enabled: isAuthenticated });
  const mutationOptions = { onError: (error: any) => toast.error(error.message) };
  const createOrganization = trpc.organizer.createOrganization.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await Promise.all([utils.organizer.myOrganizations.invalidate(), utils.organizer.operationsContext.invalidate()]);
      toast.success("Organization workspace created.");
    },
  });
  const createTournament = trpc.organizer.createTournament.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await utils.organizer.operationsContext.invalidate();
      toast.success("Tournament draft saved.");
      setEvent({ title: "", format: "Community Cup", rosterLock: "", maps: "Erangel, Miramar, Sanhok", killPoints: "1", compensation: "0", evidence: "", eligibility: "" });
    },
  });
  const createProfile = trpc.workflow.createPlayerProfile.useMutation({ ...mutationOptions, onSuccess: () => toast.success("Player profile saved.") });
  const createSquad = trpc.organizer.createSquad.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await utils.organizer.operationsContext.invalidate();
      toast.success("Squad record saved.");
    },
  });
  const createMatch = trpc.workflow.createMatch.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await utils.organizer.operationsContext.invalidate();
      toast.success("Lobby saved.");
    },
  });
  const submitResult = trpc.workflow.submitResult.useMutation({
    ...mutationOptions,
    onSuccess: async response => {
      await utils.organizer.operationsContext.invalidate();
      toast.success(`Result submitted: ${response.totalPoints} points.`);
    },
  });
  const reviewResult = trpc.workflow.reviewResult.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await utils.organizer.operationsContext.invalidate();
      toast.success("Review decision saved.");
    },
  });
  const contestResult = trpc.workflow.contestResult.useMutation({
    ...mutationOptions,
    onSuccess: async () => {
      await utils.organizer.operationsContext.invalidate();
      toast.success("Dispute opened and result marked Contested.");
    },
  });

  useEffect(() => setTab(initialTab), [initialTab]);

  const organizationId = organizationQuery.data?.[0]?.id;
  const operations = operationsQuery.data;
  const selectedMatch = useMemo(() => operations?.matches.find(item => item.id === numeric(result.matchId)), [operations?.matches, result.matchId]);
  const selectedMatchTournament = useMemo(() => operations?.tournaments.find(item => item.id === selectedMatch?.tournamentId), [operations?.tournaments, selectedMatch?.tournamentId]);
  const availableSquads = useMemo(
    () => (operations?.squads ?? []).filter(item => !selectedMatchTournament || item.organizationId === selectedMatchTournament.organizationId),
    [operations?.squads, selectedMatchTournament],
  );

  if (loading) return <NavShell><section className="container dashboard-wrap"><div className="workspace-empty"><span className="eyebrow">AUTHENTICATING</span><h2>Loading workspace</h2></div></section></NavShell>;
  if (!isAuthenticated) return <NavShell><section className="container dashboard-wrap"><div className="workspace-empty"><span className="eyebrow">{initialTab === "Profile" ? "PLAYER SETUP" : initialTab === "Results" ? "RESULTS DESK" : "ORGANIZER SETUP"}</span><h2>{initialTab === "Profile" ? "Sign in to create your player profile." : initialTab === "Results" ? "Sign in to operate event results." : "Sign in to create an organizer or tournament record."}</h2><p>Each DropZone BD task has its own focused workspace. After signing in, return here or use the Command Center task launcher to choose another workflow.</p><Button className="gold-button" onClick={() => startLogin()}>SIGN IN TO CONTINUE <ArrowRight size={16} /></Button></div></section></NavShell>;

  const submitOrganization = (submission: FormEvent) => {
    submission.preventDefault();
    createOrganization.mutate({ name: organization.name, slug: slugify(organization.name), district: organization.district || undefined, description: organization.description || undefined });
  };
  const submitEvent = (submission: FormEvent) => {
    submission.preventDefault();
    if (!organizationId) return;
    createTournament.mutate({ organizationId, title: event.title, slug: `${slugify(event.title)}-${Date.now().toString().slice(-5)}`, format: event.format as (typeof TOURNAMENT_FORMAT_LABELS)[number], rosterLockAt: event.rosterLock ? new Date(event.rosterLock) : undefined, mapRotation: event.maps.split(",").map(map => map.trim()).filter(Boolean), killPointValue: numeric(event.killPoints), compensationPointValue: numeric(event.compensation), evidencePolicy: event.evidence, eligibilityRules: event.eligibility });
  };
  const submitProfile = (submission: FormEvent) => {
    submission.preventDefault();
    createProfile.mutate({ displayName: profile.displayName, pubgUid: profile.uid, primaryRole: profile.role as (typeof ROLE_BADGE_LABELS)[number], district: profile.district || undefined, university: profile.university || undefined });
  };
  const submitSquad = (submission: FormEvent) => {
    submission.preventDefault();
    if (!organizationId) return;
    createSquad.mutate({ organizationId, name: squad.name, slug: `${slugify(squad.name)}-${Date.now().toString().slice(-5)}`, tag: squad.tag, district: squad.district || undefined });
  };
  const submitMatch = (submission: FormEvent) => {
    submission.preventDefault();
    createMatch.mutate({ tournamentId: numeric(match.tournamentId), matchNumber: numeric(match.matchNumber), mapName: match.mapName, scheduledAt: match.scheduledAt ? new Date(match.scheduledAt) : undefined });
  };
  const submitScore = (submission: FormEvent) => {
    submission.preventDefault();
    submitResult.mutate({ matchId: numeric(result.matchId), squadId: numeric(result.squadId), placement: numeric(result.placement), eliminations: numeric(result.eliminations), compensationPoints: numeric(result.compensation), penaltyPoints: numeric(result.penalty) });
  };
  const submitReview = (submission: FormEvent) => {
    submission.preventDefault();
    reviewResult.mutate({ resultId: numeric(review.resultId), nextStatus: review.status as "Under Review" | "Verified" | "Contested", reviewNote: review.note });
  };
  const submitDispute = (submission: FormEvent) => {
    submission.preventDefault();
    contestResult.mutate({ resultId: numeric(dispute.resultId), reason: dispute.reason, evidenceUrl: dispute.evidenceUrl || undefined });
  };

  const workspaceTabs: WorkspaceTab[] = ["Events", "Profile", "Squads", "Results", "Access"];
  return <NavShell><section className="dashboard-wrap container"><aside className="dashboard-side"><span className="eyebrow">COMMAND CENTER</span><h1>{organizationQuery.data?.[0]?.name ?? "Competition workspace"}</h1><p>Signed in as {user?.name ?? "platform member"}. Establish the source record first; then manage its roster, lobbies, evidence, and result decisions.</p>{workspaceTabs.map(item => <button className={tab === item ? "active" : ""} onClick={() => setTab(item)} key={item}>{item === "Events" ? <Trophy /> : item === "Profile" ? <Users /> : item === "Squads" ? <Handshake /> : item === "Results" ? <ClipboardCheck /> : <ShieldCheck />}{item}</button>)}<div className="access-card"><span className="eyebrow">ACCESS ROLES</span>{ACCESS_ROLE_LABELS.map(role => <span key={role}>{role}</span>)}</div></aside><div className="dashboard-main">
    {tab === "Profile" && <form className="event-form" onSubmit={submitProfile}><div className="wide workspace-heading"><div><span className="eyebrow">PLAYER RECORD</span><h2>Create your player profile</h2><p>This profile anchors a verified PUBG Mobile UID, role, district, university, and later tournament statistics. UID verification remains an administrator review step.</p></div></div><label>DISPLAY NAME<input required value={profile.displayName} onChange={input => setProfile({ ...profile, displayName: input.target.value })} /></label><label>PUBG MOBILE UID<input required value={profile.uid} onChange={input => setProfile({ ...profile, uid: input.target.value })} /></label><label>PRIMARY ROLE<select value={profile.role} onChange={input => setProfile({ ...profile, role: input.target.value })}>{ROLE_BADGE_LABELS.map(role => <option key={role}>{role}</option>)}</select></label><label>DISTRICT<input value={profile.district} onChange={input => setProfile({ ...profile, district: input.target.value })} placeholder="e.g. Chattogram" /></label><label className="wide">UNIVERSITY<input value={profile.university} onChange={input => setProfile({ ...profile, university: input.target.value })} placeholder="Optional" /></label><button className="gold-button" type="submit" disabled={createProfile.isPending}>SAVE PLAYER PROFILE <ArrowRight size={16} /></button></form>}
    {tab === "Events" && !organizationId && <form className="event-form" onSubmit={submitOrganization}><div className="wide workspace-heading"><div><span className="eyebrow">STEP 01 · ORGANIZATION SETUP</span><h2>Create your organizer profile</h2><p>Every competition belongs to an organization. This preserves a clear source for event rules, staff roles, evidence policy, and historic rulings.</p></div></div><label>ORGANIZATION NAME<input required value={organization.name} onChange={input => setOrganization({ ...organization, name: input.target.value })} placeholder="e.g. Vertex Collective" /></label><label>DISTRICT<input value={organization.district} onChange={input => setOrganization({ ...organization, district: input.target.value })} placeholder="e.g. Dhaka" /></label><label className="wide">ORGANIZATION DESCRIPTION<textarea value={organization.description} onChange={input => setOrganization({ ...organization, description: input.target.value })} placeholder="Describe the community and the events you host." /></label><button className="gold-button" type="submit" disabled={createOrganization.isPending}>CREATE ORGANIZATION <ArrowRight size={16} /></button></form>}
    {tab === "Events" && organizationId && <form className="event-form" onSubmit={submitEvent}><div className="wide workspace-heading"><div><span className="eyebrow">EVENT BUILDER</span><h2>Create a competition</h2><p>Publish format, scoring controls, roster lock, maps, eligibility, and evidence requirements before registering squads.</p></div><Link href="/tournaments" className="ghost-button">VIEW DIRECTORY</Link></div><label>EVENT TITLE<input required value={event.title} onChange={input => setEvent({ ...event, title: input.target.value })} placeholder="e.g. Last Circle Scrim #15" /></label><label>FORMAT<select value={event.format} onChange={input => setEvent({ ...event, format: input.target.value })}>{TOURNAMENT_FORMAT_LABELS.map(item => <option key={item}>{item}</option>)}</select></label><label>ROSTER LOCK<input type="datetime-local" value={event.rosterLock} onChange={input => setEvent({ ...event, rosterLock: input.target.value })} /></label><label>MAP ROTATION<input value={event.maps} onChange={input => setEvent({ ...event, maps: input.target.value })} /></label><label>KILL POINT VALUE<input required type="number" min="0" step="0.25" value={event.killPoints} onChange={input => setEvent({ ...event, killPoints: input.target.value })} /></label><label>COMPENSATION POINTS<input required type="number" min="0" step="0.25" value={event.compensation} onChange={input => setEvent({ ...event, compensation: input.target.value })} /></label><label className="wide">EVIDENCE POLICY<textarea required value={event.evidence} onChange={input => setEvent({ ...event, evidence: input.target.value })} placeholder="State the required proof and deadline." /></label><label className="wide">ELIGIBILITY RULES<textarea required value={event.eligibility} onChange={input => setEvent({ ...event, eligibility: input.target.value })} placeholder="State district, university, invitation, roster, or device requirements." /></label><button className="gold-button" type="submit" disabled={createTournament.isPending}>SAVE TOURNAMENT DRAFT <ArrowRight size={16} /></button></form>}
    {tab === "Squads" && <div className="workflow-columns"><form className="event-form" onSubmit={submitSquad}><div className="wide"><span className="eyebrow">SQUAD SETUP</span><h2>Create a team record</h2></div><label>SQUAD NAME<input required value={squad.name} onChange={input => setSquad({ ...squad, name: input.target.value })} /></label><label>TAG<input required value={squad.tag} onChange={input => setSquad({ ...squad, tag: input.target.value })} placeholder="e.g. VTX" /></label><label className="wide">DISTRICT<input value={squad.district} onChange={input => setSquad({ ...squad, district: input.target.value })} /></label><button className="gold-button" type="submit" disabled={!organizationId || createSquad.isPending}>SAVE SQUAD <ArrowRight size={16} /></button></form><div className="workspace-empty"><span className="eyebrow">ROSTER MANAGEMENT</span><h2>Assign members after profile verification.</h2><p>Use the Captain workspace for roster invitations and the Operations desk for organizer collaboration. These focused workflows retain the appropriate authority boundaries.</p><Link href="/captain" className="ghost-button">OPEN CAPTAIN WORKSPACE</Link></div></div>}
    {tab === "Access" && <div className="workspace-empty"><span className="eyebrow">ACCEPTANCE-BASED COLLABORATION</span><h2>Invite staff from the Operations desk.</h2><p>Organizer and Referee access is granted only after an owner issues a registered-email invitation and the recipient accepts it. This prevents accidental or unilateral role assignment.</p><Link href="/operations" className="gold-button">OPEN OPERATIONS DESK <ArrowRight size={16} /></Link></div>}
    {tab === "Results" && <div className="workflow-columns"><div className="wide workspace-heading"><div><span className="eyebrow">SCOPED RESULTS DESK</span><h2>Operate only records you can access</h2><p>Choose published records by name. The server independently checks organization authority and approved registrations before saving any lobby, result, review, or dispute.</p></div><Link href="/operations" className="ghost-button">OPEN OPERATIONS DESK</Link></div>{operationsQuery.isLoading ? <div className="workspace-empty wide"><span className="eyebrow">LOADING AUTHORIZED RECORDS</span><h2>Preparing secure selectors.</h2></div> : !operations?.tournaments.length ? <div className="workspace-empty wide"><span className="eyebrow">NO EVENT ACCESS</span><h2>Create an event or accept an organizer invitation.</h2><p>Only tournaments linked to your owned or accepted organizer/referee access appear in this desk.</p></div> : <><form className="event-form" onSubmit={submitMatch}><div className="wide"><span className="eyebrow">LOBBY CREATION</span><h2>Create a match record</h2></div><label>TOURNAMENT<select required value={match.tournamentId} onChange={input => setMatch({ ...match, tournamentId: input.target.value })}><option value="" disabled>Choose an authorized tournament</option>{operations.tournaments.map(item => <option key={item.id} value={item.id}>{item.title} · {item.status}</option>)}</select></label><label>MATCH NUMBER<input required type="number" min="1" value={match.matchNumber} onChange={input => setMatch({ ...match, matchNumber: input.target.value })} /></label><label>MAP<input required value={match.mapName} onChange={input => setMatch({ ...match, mapName: input.target.value })} /></label><label>SCHEDULED AT<input type="datetime-local" value={match.scheduledAt} onChange={input => setMatch({ ...match, scheduledAt: input.target.value })} /></label><button className="gold-button" type="submit" disabled={createMatch.isPending}>SAVE LOBBY <ArrowRight size={16} /></button></form><form className="event-form" onSubmit={submitScore}><div className="wide"><span className="eyebrow">RESULT SUBMISSION</span><h2>Submit a team score</h2></div><label>MATCH<select required value={result.matchId} onChange={input => setResult({ ...result, matchId: input.target.value, squadId: "" })}><option value="" disabled>Choose an authorized match</option>{operations.matches.map(item => <option key={item.id} value={item.id}>Match {item.matchNumber} · {item.mapName} · {item.status}</option>)}</select></label><label>SQUAD<select required value={result.squadId} onChange={input => setResult({ ...result, squadId: input.target.value })} disabled={!result.matchId}><option value="" disabled>{result.matchId ? "Choose an organization squad" : "Choose a match first"}</option>{availableSquads.map(item => <option key={item.id} value={item.id}>{item.tag} · {item.name}</option>)}</select></label><label>PLACEMENT<input required type="number" min="1" value={result.placement} onChange={input => setResult({ ...result, placement: input.target.value })} /></label><label>ELIMINATIONS<input required type="number" min="0" value={result.eliminations} onChange={input => setResult({ ...result, eliminations: input.target.value })} /></label><label>COMPENSATION<input type="number" min="0" value={result.compensation} onChange={input => setResult({ ...result, compensation: input.target.value })} /></label><label>PENALTY<input type="number" min="0" value={result.penalty} onChange={input => setResult({ ...result, penalty: input.target.value })} /></label><button className="gold-button" type="submit" disabled={submitResult.isPending}>SUBMIT RESULT <ArrowRight size={16} /></button></form><form className="event-form" onSubmit={submitReview}><div className="wide"><span className="eyebrow">REFEREE REVIEW</span><h2>Save the decision</h2></div><label>RESULT<select required value={review.resultId} onChange={input => setReview({ ...review, resultId: input.target.value })}><option value="" disabled>Choose a submitted result</option>{operations.results.map(item => <option key={item.id} value={item.id}>{item.squadTag} · {item.squadName} · {item.resultStatus}</option>)}</select></label><label>NEXT STATUS<select value={review.status} onChange={input => setReview({ ...review, status: input.target.value })}>{RESULT_STATUS_LABELS.filter(status => status !== "Submitted").map(status => <option key={status}>{status}</option>)}</select></label><label className="wide">DECISION NOTE<textarea required value={review.note} onChange={input => setReview({ ...review, note: input.target.value })} /></label><button className="gold-button" type="submit" disabled={reviewResult.isPending}>SAVE REVIEW <ArrowRight size={16} /></button></form><form className="event-form" onSubmit={submitDispute}><div className="wide"><span className="eyebrow">DISPUTE</span><h2>Open a contested result</h2></div><label>RESULT<select required value={dispute.resultId} onChange={input => setDispute({ ...dispute, resultId: input.target.value })}><option value="" disabled>Choose a result record</option>{operations.results.map(item => <option key={item.id} value={item.id}>{item.squadTag} · {item.squadName} · {item.resultStatus}</option>)}</select></label><label>EVIDENCE URL<input type="url" value={dispute.evidenceUrl} onChange={input => setDispute({ ...dispute, evidenceUrl: input.target.value })} /></label><label className="wide">REASON<textarea required value={dispute.reason} onChange={input => setDispute({ ...dispute, reason: input.target.value })} /></label><button className="gold-button" type="submit" disabled={contestResult.isPending}>OPEN DISPUTE <ArrowRight size={16} /></button></form></>}</div>}
  </div></section></NavShell>;
}
