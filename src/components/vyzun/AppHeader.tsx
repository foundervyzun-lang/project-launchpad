import { lazy, Suspense, useState } from "react";
import { Bell, Search } from "lucide-react";
import { Logo, Wordmark } from "./Logo";
import { useVyzunSession } from "@/hooks/use-vyzun-session";
import { useVyzun } from "@/lib/vyzun-store";
import { useNotifications } from "./NotificationsSheet";

const SearchDialog = lazy(() => import("./SearchDialog").then(m => ({ default: m.SearchDialog })));
const NotificationsSheet = lazy(() => import("./NotificationsSheet").then(m => ({ default: m.NotificationsSheet })));

export function AppHeader() {
  const { session } = useVyzunSession();
  const { update } = useVyzun();
  const uid = session?.user.id;
  const notes = useNotifications(uid);
  const unread = notes.data?.filter(n => !n.is_read).length ?? 0;
  const [searching, setSearching] = useState(false);
  const [bell, setBell] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-background/70 px-5 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <Logo className="h-9 w-9" />
        <Wordmark className="text-xl" />
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => setSearching(true)} aria-label="Search VYZUN" className="grid h-10 w-10 place-items-center rounded-xl border border-glass-border tap active:tap-active">
          <Search className="h-4.5 w-4.5" />
        </button>
        <button onClick={() => setBell(true)} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} className="relative grid h-10 w-10 place-items-center rounded-xl border border-glass-border tap active:tap-active">
          <Bell className="h-4.5 w-4.5" />
          {unread > 0 && <span className="bg-gradient-brand absolute -right-1 -top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-[10px] font-bold text-primary-foreground">{unread > 9 ? "9+" : unread}</span>}
        </button>
      </div>
      <Suspense fallback={null}>
        {searching && <SearchDialog open={searching} onClose={() => setSearching(false)} />}
        {bell && <NotificationsSheet open={bell} uid={uid} onClose={() => setBell(false)} onSignIn={() => { setBell(false); update({ onboarded: false }); }} />}
      </Suspense>
    </header>
  );
}
