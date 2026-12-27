import { GitBranch, Megaphone, ShieldCheck } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { NavShell } from "./Platform";
import "./AdvancedOperations.css";

function GuidedEmpty({ title, detail, action, href }: { title: string; detail: string; action: string; href: string }) {
  return <div className="advanced-empty"><strong>{title}</strong><p>{detail}</p><Link className="ghost-button" href={href}>{action}</Link></div>;
}

export default function AdvancedOperations() {
  const { isAuthenticated, loading } = useAuth();
  const context = trpc.organizer.operationsContext.useQuery(undefined, { enabled: isAuthenticated });
  const [tournamentId, setTournamentId] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [lastStage, setLastStage] = useState<{ id: number; name: string; tournamentId: number } | null>(null);
  const [stage, setStage] = useState({ name: "", sequence: "1", description: "" });
  const [pairing, setPairing] = useState({ leftSquadId: "", rightSquadId: "", sequence: "1", status: "Scheduled" as "Scheduled" | "Completed", note: "" });
  const [announcement, setAnnouncement] = useState({ audience: "Public" as "Public" | "Registered Squads", title: "", body: "" });
  const [verificationReason, setVerificationReason] = useState("");
  const approvedSquads = trpc.tournamentOps.checkInBoard.useQuery({ tournamentId: Number(tournamentId) }, { enabled: Number(tournamentId) > 0 });
  const utils = trpc.useUtils();

  useEffect(() => {
    if (!tournamentId && context.data?.tournaments[0]) setTournamentId(String(context.data.tournaments[0].id));
    if (!organizationId && context.data?.organizations[0]) setOrganizationId(String(context.data.organizations[0].id));
  }, [context.data?.organizations, context.data?.tournaments, organizationId, tournamentId]);

  const createStage = trpc.expansion.progression.createStage.useMutation({
    onSuccess: data => {
      setLastStage({ id: data.stageId, name: stage.name, tournamentId: Number(tournamentId) });
      setStage({ name: "", sequence: "1", description: "" });
      toast.success("Tournament stage created. Add a real pairing only when teams are confirmed.");
    },
    onError: error => toast.error(error.message),
  });
  const savePairing = trpc.expansion.progression.saveEntry.useMutation({
    onSuccess: () => {
      setPairing({ leftSquadId: "", rightSquadId: "", sequence: "1", status: "Scheduled", note: "" });
      void utils.tournamentOps.checkInBoard.invalidate({ tournamentId: Number(tournamentId) });
      toast.success("Pairing saved to the stage. No winner was inferred.");
    },
    onError: error => toast.error(error.message),
  });
  const publish = trpc.expansion.announcements.publish.useMutation({
    onSuccess: () => { toast.success("Match-day announcement published."); setAnnouncement({ audience: "Public", title: "", body: "" }); },
    onError: error => toast.error(error.message),
  });
  const requestVerification = trpc.expansion.verification.request.useMutation({
    onSuccess: () => { toast.success("Verification request sent for administrator review."); setVerificationReason(""); },
    onError: error => toast.error(error.message),
  });
  const changeTournament = (id: string) => {
    setTournamentId(id);
    setLastStage(null);
    setPairing({ leftSquadId: "", rightSquadId: "", sequence: "1", status: "Scheduled", note: "" });
  };

  if (loading || context.isLoading) return <NavShell><section className="container advanced-operations"><div className="workspace-empty"><span className="eyebrow">ADVANCED OPERATIONS</span><h2>Loading your authorized event controls.</h2></div></section></NavShell>;
  if (!isAuthenticated) return <NavShell><section className="container advanced-operations"><div className="workspace-empty"><ShieldCheck size={28}/><span className="eyebrow">AUTHORIZED STAFF</span><h2>Sign in to manage event operations.</h2><button className="gold-button" onClick={startLogin}>SIGN IN</button></div></section></NavShell>;
  if (!context.data?.organizations.length) return <NavShell><section className="container advanced-operations"><div className="workspace-empty"><span className="eyebrow">ORGANIZATION REQUIRED</span><h2>No authorized organization was found.</h2><p>Create or join an organization before managing its verified competition records.</p><Link className="gold-button" href="/dashboard/organizer">OPEN ORGANIZER PROFILE</Link></div></section></NavShell>;

  const events = context.data.tournaments;
  return <NavShell><section className="container advanced-operations">
    <header className="advanced-hero"><div><span className="eyebrow">ADVANCED EVENT CONTROLS</span><h1>Real progression. Clear updates.</h1><p>Create stages only for actual tournament rounds. Pairings use approved squads only. Organization verification remains an independent administrator decision.</p></div><div><Link href="/operations" className="ghost-button">OPERATIONS DESK</Link><Link href="/operations/control" className="ghost-button">CONTROL CENTER</Link></div></header>
    <div className="advanced-grid">
      <section className="advanced-panel"><header><GitBranch size={20}/><div><span className="eyebrow">TOURNAMENT PROGRESSION</span><h2>Create a real stage</h2></div></header><p>Stages are blank until staff enter approved-squad pairings. A blank stage never claims an outcome.</p>
        {events.length ? <form onSubmit={(event: FormEvent) => { event.preventDefault(); createStage.mutate({ tournamentId: Number(tournamentId), name: stage.name, sequence: Number(stage.sequence), description: stage.description || undefined }); }}><label>EVENT<select value={tournamentId} onChange={event => changeTournament(event.target.value)}>{events.map(event => <option key={event.id} value={event.id}>{event.title} · {event.status}</option>)}</select></label><label>STAGE NAME<input required minLength={2} maxLength={120} value={stage.name} onChange={event => setStage({ ...stage, name: event.target.value })} placeholder="e.g. Grand Final"/></label><label>STAGE ORDER<input required type="number" min="1" max="50" value={stage.sequence} onChange={event => setStage({ ...stage, sequence: event.target.value })}/></label><label>STAFF NOTE<textarea value={stage.description} onChange={event => setStage({ ...stage, description: event.target.value })} placeholder="Optional format or advancement explanation."/></label><button className="gold-button" disabled={createStage.isPending} type="submit">CREATE STAGE</button></form> : <GuidedEmpty title="Start with a Draft event." detail="Stages and announcements must belong to an authorized event. Create one as a Draft first; it will stay out of public records until you deliberately publish it." action="CREATE DRAFT EVENT" href="/dashboard/tournament"/>}
      </section>
      <section className="advanced-panel"><header><Megaphone size={20}/><div><span className="eyebrow">MATCH-DAY UPDATES</span><h2>Publish an announcement</h2></div></header><p>Use this for confirmed check-in, delay, schedule, or result-review updates. Do not include room IDs or passwords.</p>
        {events.length ? <form onSubmit={(event: FormEvent) => { event.preventDefault(); publish.mutate({ tournamentId: Number(tournamentId), audience: announcement.audience, title: announcement.title, body: announcement.body }); }}><label>EVENT<select value={tournamentId} onChange={event => changeTournament(event.target.value)}>{events.map(event => <option key={event.id} value={event.id}>{event.title} · {event.status}</option>)}</select></label><label>AUDIENCE<select value={announcement.audience} onChange={event => setAnnouncement({ ...announcement, audience: event.target.value as typeof announcement.audience })}><option value="Public">Public</option><option value="Registered Squads">Approved squad captains</option></select></label><label>TITLE<input required minLength={3} maxLength={180} value={announcement.title} onChange={event => setAnnouncement({ ...announcement, title: event.target.value })} placeholder="e.g. Check-in opens at 18:30"/></label><label>UPDATE<textarea required minLength={10} maxLength={4000} value={announcement.body} onChange={event => setAnnouncement({ ...announcement, body: event.target.value })} placeholder="Share a factual match-day update."/></label><button className="gold-button" disabled={publish.isPending} type="submit">PUBLISH UPDATE</button></form> : <GuidedEmpty title="Announcements unlock with your first event." detail="Create a Draft event first, then use this panel for factual public or registered-squad updates. Room credentials must stay in the protected room workflow." action="OPEN TOURNAMENT BUILDER" href="/dashboard/tournament"/>}
      </section>
    </div>
    {lastStage && lastStage.tournamentId === Number(tournamentId) && <section className="advanced-panel pairing-panel"><header><GitBranch size={20}/><div><span className="eyebrow">PAIRING ENTRY</span><h2>{lastStage.name}</h2></div></header><p>Select from approved squads for this event. Saving a pairing does not declare a winner; mark it completed only when the result has been reviewed.</p>
      {approvedSquads.data?.length ? <form onSubmit={(event: FormEvent) => { event.preventDefault(); savePairing.mutate({ tournamentId: Number(tournamentId), stageId: lastStage.id, sequence: Number(pairing.sequence), leftSquadId: Number(pairing.leftSquadId), rightSquadId: Number(pairing.rightSquadId), status: pairing.status, note: pairing.note || undefined }); }}><div className="control-two-col"><label>LEFT SQUAD<select required value={pairing.leftSquadId} onChange={event => setPairing({ ...pairing, leftSquadId: event.target.value })}><option value="">Choose approved squad</option>{approvedSquads.data.map(squad => <option value={squad.squadId} key={squad.squadId}>{squad.squadTag} · {squad.squadName}</option>)}</select></label><label>RIGHT SQUAD<select required value={pairing.rightSquadId} onChange={event => setPairing({ ...pairing, rightSquadId: event.target.value })}><option value="">Choose approved squad</option>{approvedSquads.data.map(squad => <option value={squad.squadId} key={squad.squadId} disabled={squad.squadId === Number(pairing.leftSquadId)}>{squad.squadTag} · {squad.squadName}</option>)}</select></label><label>PAIRING ORDER<input type="number" min="1" max="256" value={pairing.sequence} onChange={event => setPairing({ ...pairing, sequence: event.target.value })}/></label><label>STATUS<select value={pairing.status} onChange={event => setPairing({ ...pairing, status: event.target.value as typeof pairing.status })}><option value="Scheduled">Scheduled</option><option value="Completed">Completed</option></select></label></div><label>STAFF NOTE<textarea value={pairing.note} onChange={event => setPairing({ ...pairing, note: event.target.value })} placeholder="Optional factual pairing note. Leave advancement blank unless recorded."/></label><button className="gold-button" disabled={savePairing.isPending} type="submit">SAVE PAIRING</button></form> : <GuidedEmpty title="Approve teams before creating a pairing." detail="Use registration review first. This selector intentionally excludes unapproved squads and does not infer results or advancement." action="REVIEW REGISTRATIONS" href="/operations"/>}
    </section>}
    <section className="advanced-panel verification-panel"><header><ShieldCheck size={20}/><div><span className="eyebrow">ORGANIZER VERIFICATION</span><h2>Request an independent review</h2></div></header><p>A request is not a badge. A platform administrator must review and explicitly approve it before the organization becomes verified.</p><form onSubmit={(event: FormEvent) => { event.preventDefault(); requestVerification.mutate({ organizationId: Number(organizationId), reason: verificationReason }); }}><label>ORGANIZATION<select value={organizationId} onChange={event => setOrganizationId(event.target.value)}>{context.data.organizations.map(org => <option key={org.id} value={org.id}>{org.name} · {org.role}</option>)}</select></label><label>WHY THIS ORGANIZATION SHOULD BE VERIFIED<textarea required minLength={20} maxLength={3000} value={verificationReason} onChange={event => setVerificationReason(event.target.value)} placeholder="Describe legitimate organization identity and competition operations. Never include passwords or government ID numbers."/></label><button className="gold-button" disabled={requestVerification.isPending} type="submit">REQUEST REVIEW</button></form></section>
  </section></NavShell>;
}
