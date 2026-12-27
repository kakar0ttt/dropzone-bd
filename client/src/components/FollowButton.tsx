import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

export function FollowButton({ entityType, entityId, className = "ghost-button" }: { entityType: "Player" | "Squad" | "Tournament" | "Tryout"; entityId: number; className?: string }) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const follows = trpc.accountExtras.follows.useQuery(undefined, { enabled: Boolean(user) });
  const following = Boolean(follows.data?.some(follow => follow.entityType === entityType && follow.entityId === entityId));
  const toggle = trpc.accountExtras.toggleFollow.useMutation({
    onSuccess: async result => {
      await utils.accountExtras.follows.invalidate();
      toast.success(result.following ? "Added to your watchlist." : "Removed from your watchlist.");
    },
    onError: error => toast.error(error.message),
  });
  return <button type="button" className={className} onClick={() => { if (!user) startLogin(); else toggle.mutate({ entityType, entityId }); }} disabled={toggle.isPending}>{following ? <BookmarkCheck size={15}/> : <Bookmark size={15}/>} {toggle.isPending ? "SAVING…" : following ? "SAVED" : "FOLLOW"}</button>;
}
