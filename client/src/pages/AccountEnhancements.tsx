import { BellRing, Bookmark, CalendarClock, Check, Circle, ClipboardCheck, Loader2, Settings2, ShieldCheck, Trophy, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import "./AccountEnhancements.css";

const emptyProfile: { displayName: string; primaryRole: "IGL" | "Slayer" | "Support" | "Scout" | "Flex"; availability: "Free Agent" | "Signed" | "Inactive"; district: string; university: string; bio: string } = { displayName: "", primaryRole: "IGL", availability: "Free Agent", district: "", university: "", bio: "" };

export function AccountEnhancements() {
  const utils = trpc.useUtils();
  const overview = trpc.account.overview.useQuery();
  const preferences = trpc.accountExtras.preferences.useQuery();
  const follows = trpc.accountExtras.follows.useQuery();
  const captainWorkspace = trpc.tournamentOps.captainWorkspace.useQuery();
  const [showSettings, setShowSettings] = useState(false);
  const [profile, setProfile] = useState(emptyProfile);

  useEffect(() => {
    const player = overview.data?.player;
    if (!player) return;
    setProfile({ displayName: player.displayName, primaryRole: player.primaryRole, availability: player.availability, district: player.district ?? "", university: player.university ?? "", bio: player.bio ?? "" });
  }, [overview.data?.player?.id]);

  const preferencePayload = useMemo(() => ({
    notifySquadUpdates: preferences.data?.notifySquadUpdates ?? true,
    notifyTournamentUpdates: preferences.data?.notifyTournamentUpdates ?? true,
    notifyTryoutUpdates: preferences.data?.notifyTryoutUpdates ?? true,
    notifyOrganizationUpdates: preferences.data?.notifyOrganizationUpdates ?? true,
    onboardingDismissed: preferences.data?.onboardingDismissed ?? false,
  }), [preferences.data]);

  const refreshAccount = async () => {
    await Promise.all([utils.account.overview.invalidate(), utils.accountExtras.preferences.invalidate(), utils.accountExtras.follows.invalidate(), utils.tournamentOps.captainWorkspace.invalidate()]);
  };
  const updatePreferences = trpc.accountExtras.updatePreferences.useMutation({ onSuccess: async () => { await refreshAccount(); toast.success("Account preferences saved."); }, onError: error => toast.error(error.message) });
  const updateProfile = trpc.accountExtras.updatePlayerProfile.useMutation({ onSuccess: async () => { await refreshAccount(); toast.success("Player profile updated."); }, onError: error => toast.error(error.message) });
  const toggleFollow = trpc.accountExtras.toggleFollow.useMutation({ onSuccess: async (result) => { await utils.accountExtras.follows.invalidate(); toast.success(result.following ? "Added to your watchlist." : "Removed from your watchlist."); }, onError: error => toast.error(error.message) });

  if (!overview.data) return null;
  const data = overview.data;
  const player = data.player;
  const readiness = captainWorkspace.data?.checkInOpportunities ?? [];
  const steps = [
    { label: "Player profile", detail: "Create your public player identity.", done: Boolean(player), href: "/dashboard/player", icon: UserRound },
    { label: "UID verification", detail: "Connect and verify your PUBG player identity.", done: Boolean(player?.isUidVerified), href: "/legacy", icon: ShieldCheck },
    { label: "Squad position", detail: "Join a team or create your captain-led squad.", done: data.summary.activeSquads > 0, href: "/discover", icon: Trophy },
    { label: "Competition entry", detail: "Register an eligible squad for an event.", done: data.summary.registrationCount > 0, href: "/tournaments", icon: ClipboardCheck },
  ];
  const completeSteps = steps.filter(step => step.done).length;
  const savePreferences = (partial: Partial<typeof preferencePayload>) => updatePreferences.mutate({ ...preferencePayload, ...partial });

  return <>
    {!preferencePayload.onboardingDismissed ? <section className="account-panel onboarding-panel"><header><div><span className="eyebrow">GET COMPETITION READY</span><h2>Personal launch checklist</h2><p>{completeSteps} of {steps.length} core steps complete. Each task opens the correct focused workflow.</p></div><button type="button" className="text-link button-link" onClick={() => savePreferences({ onboardingDismissed: true })}>HIDE CHECKLIST</button></header><div className="onboarding-steps">{steps.map(step => <Link href={step.href} key={step.label} className={step.done ? "complete" : ""}><span className="onboarding-icon">{step.done ? <Check size={17}/> : <step.icon size={17}/>}</span><span><b>{step.label}</b><small>{step.detail}</small></span>{step.done ? <span className="onboarding-state">COMPLETE</span> : <Circle size={15}/>}</Link>)}</div></section> : null}

    <section className="account-interactive-grid"><section className="account-panel account-readiness-panel"><header><div><span className="eyebrow">EVENT READINESS</span><h2>Your next competition move</h2></div><div className="account-panel-links"><Link className="text-link" href="/availability">MY AVAILABILITY</Link><Link className="text-link" href="/captain">CAPTAIN SPACE</Link></div></header>{readiness.length ? <div className="readiness-list">{readiness.map(item => <article key={`${item.tournamentId}-${item.squadId}`}><span className="readiness-icon"><CalendarClock size={18}/></span><span><b>{item.tournamentTitle}</b><small>{item.squadName} · Match {item.matchNumber} · {item.assignedLobby ? `Lobby ${item.assignedLobby}` : "Lobby pending"}</small></span><Link className="gold-button" href="/captain">CHECK IN</Link></article>)}</div> : data.registrations.length ? <div className="readiness-empty"><CalendarClock size={22}/><div><b>Registration is recorded.</b><p>Your next check-in action appears here only when the organizer opens the check-in window.</p></div><Link href="/captain" className="ghost-button">OPEN CAPTAIN SPACE</Link></div> : <div className="readiness-empty"><Trophy size={22}/><div><b>No event action is pending.</b><p>Explore published events and register only through an eligible captain-led squad.</p></div><Link href="/tournaments" className="gold-button">EXPLORE EVENTS</Link></div>}</section>

      <section className="account-panel watchlist-panel"><header><div><span className="eyebrow">SAVED FOLLOWS</span><h2>Your watchlist</h2></div><Bookmark size={20}/></header>{follows.data?.length ? <div className="watchlist-list">{follows.data.map(follow => <article key={follow.id}><span><small>{follow.entityType}</small><b>{follow.target.title}</b><em>{follow.target.subtitle}</em></span><div><Link href={follow.target.href} className="text-link">OPEN</Link><button type="button" aria-label={`Unfollow ${follow.target.title}`} onClick={() => toggleFollow.mutate({ entityType: follow.entityType, entityId: follow.entityId })} disabled={toggleFollow.isPending}>REMOVE</button></div></article>)}</div> : <div className="watchlist-empty"><Bookmark size={22}/><p>Save any public player, squad, event, or open tryout to build a focused watchlist here.</p><Link href="/discover" className="ghost-button">DISCOVER RECORDS</Link></div>}</section>
    </section><section className="account-panel integrity-shortcut-panel"><div className="integrity-shortcut-copy"><ShieldCheck size={24}/><div><span className="eyebrow">PRIVATE SUPPORT & INTEGRITY</span><b>Need a record reviewed?</b><span>Submit a private, record-specific concern or check the status of a report. Nothing appears as a public accusation or rating.</span></div></div><Link href="/integrity" className="gold-button">OPEN INTEGRITY CENTER</Link></section>

    <section className="account-panel settings-panel"><header><div><span className="eyebrow">ACCOUNT SETTINGS</span><h2>Profile & notification controls</h2><p>These private preferences tailor your activity feed. Player profile details remain subject to the existing verification policy.</p></div><button type="button" className="ghost-button" onClick={() => setShowSettings(open => !open)}>{showSettings ? "CLOSE SETTINGS" : "EDIT SETTINGS"}<Settings2 size={15}/></button></header>{showSettings ? <div className="account-settings-grid"><form onSubmit={event => { event.preventDefault(); updateProfile.mutate(profile); }}><div className="settings-section-title"><UserRound size={17}/><span>PLAYER PROFILE</span></div>{player ? <><label>DISPLAY NAME<input value={profile.displayName} maxLength={80} onChange={event => setProfile(current => ({ ...current, displayName: event.target.value }))}/></label><div className="settings-two-col"><label>PRIMARY ROLE<select value={profile.primaryRole} onChange={event => setProfile(current => ({ ...current, primaryRole: event.target.value as typeof current.primaryRole }))}>{["IGL", "Slayer", "Support", "Scout", "Flex"].map(role => <option key={role}>{role}</option>)}</select></label><label>AVAILABILITY<select value={profile.availability} onChange={event => setProfile(current => ({ ...current, availability: event.target.value as typeof current.availability }))}>{["Free Agent", "Signed", "Inactive"].map(status => <option key={status}>{status}</option>)}</select></label></div><div className="settings-two-col"><label>DISTRICT<input value={profile.district} maxLength={80} onChange={event => setProfile(current => ({ ...current, district: event.target.value }))}/></label><label>UNIVERSITY<input value={profile.university} maxLength={160} onChange={event => setProfile(current => ({ ...current, university: event.target.value }))}/></label></div><label>BIO<textarea value={profile.bio} maxLength={2000} placeholder="Add a short competitive bio." onChange={event => setProfile(current => ({ ...current, bio: event.target.value }))}/></label><button className="gold-button" type="submit" disabled={updateProfile.isPending}>{updateProfile.isPending ? <Loader2 size={15} className="spin"/> : null} SAVE PROFILE</button></> : <div className="settings-prerequisite"><p>Create a player profile before editing player fields.</p><Link href="/dashboard/player" className="gold-button">CREATE PLAYER PROFILE</Link></div>}</form><section><div className="settings-section-title"><BellRing size={17}/><span>ACTIVITY PREFERENCES</span></div><p className="settings-copy">Choose which operational updates remain enabled in your private activity center. Critical account-security notices are always retained.</p><div className="preference-switches">{[
      ["notifySquadUpdates", "Squad invitations & roster updates"],
      ["notifyTournamentUpdates", "Registrations, check-ins & results"],
      ["notifyTryoutUpdates", "Tryout applications & decisions"],
      ["notifyOrganizationUpdates", "Organization staff invitations"],
    ].map(([key, label]) => <label key={key}><span>{label}</span><input type="checkbox" checked={preferencePayload[key as keyof typeof preferencePayload] as boolean} onChange={event => savePreferences({ [key]: event.target.checked } as Partial<typeof preferencePayload>)} disabled={updatePreferences.isPending}/><i/></label>)}</div><button type="button" className="text-link button-link restore-checklist" onClick={() => savePreferences({ onboardingDismissed: false })}>SHOW ONBOARDING CHECKLIST</button></section></div> : null}</section>
  </>;
}
