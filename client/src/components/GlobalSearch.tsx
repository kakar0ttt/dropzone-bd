import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { trpc } from "@/lib/trpc";
import { ArrowRight, FileText, Search, ShieldCheck, Swords, Trophy, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import "./GlobalSearch.css";

const resultIcon = { Player: UserRound, Squad: Users, Tournament: Trophy, Scrim: Swords, Tryout: ShieldCheck, Update: FileText } as const;

export function GlobalSearch() {
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const enabled = open && debouncedQuery.length >= 2;
  const results = trpc.publicData.search.useQuery({ query: debouncedQuery || "__", limit: 30 }, { enabled, staleTime: 15_000 });
  const visibleResults = expanded ? (results.data ?? []) : (results.data ?? []).slice(0, 6);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setOpen(true); }
      if (event.key === "/" && !typing) { event.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const closeAndNavigate = (href: string) => { setOpen(false); setQuery(""); setExpanded(false); setLocation(href); };

  return <>
    <button className="global-search-trigger" type="button" onClick={() => setOpen(true)} aria-label="Search players, squads, tournaments, and scrims"><Search size={15}/><span>SEARCH</span><kbd>⌘K</kbd></button>
    <CommandDialog open={open} onOpenChange={setOpen} title="Search DropZone BD" description="Search players, squads, tournaments, scrims, tryouts, and community updates." className="global-search-dialog">
      <div className="global-search-header"><span className="eyebrow">DROPZONE BD RECORD SEARCH</span><p>Search a player, squad, tournament, scrim, tryout, or update.</p></div>
      <CommandInput autoFocus value={query} onValueChange={value => { setQuery(value); setExpanded(false); }} placeholder="Search player, squad, tournament, scrim…" />
      <CommandList className="global-search-list">
        {!query.trim() && <div className="global-search-hint"><Search size={18}/><span>Start typing to search verified public records.<small>Use <b>/</b> or <b>Ctrl / ⌘ K</b> from anywhere.</small></span></div>}
        {query.trim().length === 1 && <div className="global-search-hint"><span>Type one more character to search the public record.</span></div>}
        {results.isFetching && query.trim().length >= 2 && <div className="global-search-hint"><span>Searching competition records…</span></div>}
        {enabled && !results.isFetching && <CommandEmpty>No public records match “{query.trim()}”.</CommandEmpty>}
        {visibleResults.length > 0 && <CommandGroup heading={`${expanded ? "ALL MATCHES" : "QUICK RESULTS"} · ${visibleResults.length}${expanded ? "" : " shown"}`}>
          {visibleResults.map(result => { const Icon = resultIcon[result.type]; return <CommandItem key={`${result.type}-${result.id}`} value={`${result.type} ${result.title} ${result.context} ${result.details}`} onSelect={() => closeAndNavigate(result.href)} className="global-search-result"><span className={`global-search-icon type-${result.type.toLowerCase()}`}><Icon size={16}/></span><span className="global-search-copy"><b>{result.title}</b><small><em>{result.type}</em>{result.context}</small><small className="global-search-details">{result.details}</small></span><ArrowRight className="global-search-arrow" size={17}/></CommandItem>; })}
        </CommandGroup>}
      </CommandList>
      {!expanded && (results.data?.length ?? 0) > 6 && <button className="global-search-expand" type="button" onClick={() => setExpanded(true)}>VIEW {results.data!.length - 6} MORE RESULTS <ArrowRight size={15}/></button>}
    </CommandDialog>
  </>;
}
