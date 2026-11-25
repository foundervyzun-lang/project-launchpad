import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Hash, Search, UserRound, Video } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ChatAvatar } from "./ChatAvatar";
import { supabase } from "@/integrations/supabase/client";
import { useDebounced } from "@/hooks/use-debounced";

/** Strip characters that would act as wildcards or filter syntax. */
const clean = (q: string) => q.trim().replace(/^[@#]/, "").replace(/[%_,()*\\]/g, "").slice(0, 40);

/** Live search across people, approved public Reels and hashtags. Visibility rules still apply. */
export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const term = clean(useDebounced(q, 180));
  const results = useQuery({
    queryKey: ["global-search", term],
    enabled: open && term.length >= 1,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const like = `%${term}%`;
      const [people, reels, tags] = await Promise.all([
        supabase.from("profiles").select("id,username,display_name,avatar_url").or(`username.ilike.${like},display_name.ilike.${like}`).limit(8),
        supabase.from("reels").select("id,caption").eq("is_published", true).eq("moderation_state", "approved").ilike("caption", like).order("created_at", { ascending: false }).limit(6),
        supabase.from("reels").select("hashtags").eq("is_published", true).eq("moderation_state", "approved").contains("hashtags", [term.toLowerCase()]).limit(20),
      ]);
      if (people.error || reels.error || tags.error) throw people.error ?? reels.error ?? tags.error;
      const tagSet = new Set<string>();
      for (const r of tags.data ?? []) for (const t of r.hashtags) if (t.toLowerCase().includes(term.toLowerCase())) tagSet.add(t.replace(/^#/, ""));
      return { people: people.data ?? [], reels: reels.data ?? [], tags: [...tagSet].slice(0, 6) };
    },
  });
  const close = () => { setQ(""); onClose(); };
  const d = results.data;
  const empty = term && results.isSuccess && !d?.people.length && !d?.reels.length && !d?.tags.length;

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) close(); }}>
      <DialogContent className="top-4 max-w-md translate-y-0 gap-3 p-4">
        <DialogTitle className="sr-only">Search VYZUN</DialogTitle>
        <DialogDescription className="sr-only">Find people, Reels and tags</DialogDescription>
        <label className="flex items-center gap-2 rounded-full border border-glass-border px-4 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search people, Reels, #tags" aria-label="Search" maxLength={40} className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        </label>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto" aria-live="polite">
          {!term && <p className="py-6 text-center text-sm text-muted-foreground">Start typing to search.</p>}
          {results.isFetching && !d && <div className="h-12 animate-pulse rounded-xl bg-muted" />}
          {results.isError && <p className="text-sm text-destructive">Search couldn't connect. Try again.</p>}
          {empty && <p className="py-6 text-center text-sm text-muted-foreground">No results for “{term}”.</p>}
          {!!term && d?.people.map(p => (
            <Link key={p.id} to="/profile" search={{ u: p.username }} onClick={close} className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted">
              <ChatAvatar username={p.username} avatarUrl={p.avatar_url} className="h-10 w-10" />
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">@{p.username}</span><span className="block truncate text-xs text-muted-foreground">{p.display_name}</span></span>
              <UserRound className="ml-auto h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
          {!!term && d?.tags.map(t => (
            <button key={t} onClick={() => setQ(`#${t}`)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-muted">
              <span className="bg-gradient-brand grid h-10 w-10 place-items-center rounded-full text-primary-foreground"><Hash className="h-4 w-4" /></span><span className="text-sm font-semibold">#{t}</span>
            </button>
          ))}
          {!!term && d?.reels.map(r => (
            <Link key={r.id} to="/reels" search={{ reel: r.id }} onClick={close} className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-glass-border"><Video className="h-4 w-4" /></span>
              <span className="line-clamp-2 text-sm">{r.caption || "Reel"}</span>
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
