import { createFileRoute, Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Plane, Plus, Share2, Trash2, UserPlus, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getTripRemote, saveTripRemote } from "@/lib/trips.functions";
import { computeNet, computeTransfers, formatMoney, listMyTrips, loadTrip, makeTrip, newId, rememberTrip, removeMember, saveTrip, type MyTrip, type Spend, type Trip } from "@/lib/trip";

export const Route = createFileRoute("/trip/$tripId")({
  head: () => ({
    meta: [
      { title: "Trip spends — SplitKaro" },
      { name: "description", content: "Add spends and see who owes whom for this trip." },
      { property: "og:title", content: "Join our trip on SplitKaro" },
      { property: "og:description", content: "Add your spends and see balances. No login needed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TripPage,
});

function TripPage() {
  const { tripId } = Route.useParams();
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [syncError, setSyncError] = useState(false);
  const getRemote = useServerFn(getTripRemote);
  const saveRemote = useServerFn(saveTripRemote);
  const edited = useRef(false);

  useEffect(() => {
    let live = true;
    edited.current = false;
    const local = loadTrip(tripId);
    setTrip(local ?? undefined);
    getRemote({ data: { id: tripId } })
      .then(async (remote) => {
        if (!live || edited.current) return;
        if (remote) { saveTrip(remote); rememberTrip(remote); setTrip(remote); }
        else if (local) { await saveRemote({ data: local }); rememberTrip(local); }
        else setTrip(null);
      })
      .catch(() => { if (live) { setSyncError(true); if (!local) setTrip(null); } });
    return () => { live = false; };
  }, [tripId, getRemote, saveRemote]);

  const update = (t: Trip) => {
    edited.current = true;
    saveTrip(t); rememberTrip(t); setTrip(t);
    saveRemote({ data: t }).then(() => setSyncError(false)).catch(() => setSyncError(true));
  };

  if (trip === undefined) return <div className="min-h-screen" />;
  if (trip === null)
    return (
      <main className="mx-auto max-w-md px-5 pt-20 text-center">
        <h1 className="text-2xl font-extrabold">Trip not found</h1>
        <p className="mt-2 text-muted-foreground">This link doesn't match a saved trip. Check the link, or start a demo trip.</p>
        <button
          onClick={() => update(makeTrip({ id: tripId, name: "Coorg Roadtrip", currency: "INR", creator: "Rahul", members: ["Sneha", "Karthik", "Ananya"] }))}
          className="mt-6 w-full rounded-2xl bg-primary py-4 font-bold text-primary-foreground"
        >Open a demo trip here</button>
        <Link to="/" className="mt-3 block py-2 font-semibold text-muted-foreground">Create a new group</Link>
      </main>
    );
  return <TripView trip={trip} update={update} syncError={syncError} />;
}

function TripView({ trip, update, syncError }: { trip: Trip; update: (t: Trip) => void; syncError: boolean }) {
  const [switching, setSwitching] = useState(false);
  const [managing, setManaging] = useState(false);
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Spend | "new" | null>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; lock?: "h" | "v" } | null>(null);
  const [toast, setToast] = useState("");
  const total = trip.spends.reduce((a, s) => a + s.amount, 0);
  const fmt = (n: number) => formatMoney(n, trip.currency);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: trip.name, url }); } catch { /* cancelled */ } return; }
    await navigator.clipboard?.writeText(url);
    setToast("Link copied"); setTimeout(() => setToast(""), 1500);
  };

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col overflow-hidden">
      <header className="shrink-0 bg-primary px-5 pb-4 pt-5 text-primary-foreground">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <button onClick={() => (canGoBack ? router.history.back() : router.navigate({ to: "/" }))} aria-label="Back" className="grid size-9 place-items-center rounded-full bg-primary-foreground/15"><ArrowLeft className="size-5" /></button>
          <button onClick={() => setSwitching(true)} aria-label="Switch trip" className="min-w-0 text-left">
            <span className="flex items-center gap-1"><span className="truncate text-lg font-extrabold">{trip.name}</span><ChevronDown className="size-4 shrink-0 opacity-80" /></span>
            <span className="block text-xs opacity-80">{trip.members.length} members · Total {fmt(total)}{syncError ? " · Not synced" : " · Saved"}</span>
          </button>
          <div className="flex gap-2">
          <button onClick={() => setManaging(true)} aria-label="Members" className="grid size-9 place-items-center rounded-full bg-primary-foreground/15"><UserPlus className="size-4.5" /></button>
          <button onClick={share} aria-label="Share trip" className="grid size-9 place-items-center rounded-full bg-primary-foreground/15"><Share2 className="size-4.5" /></button>
          </div>
        </div>
        <div role="tablist" className="relative mt-4 grid grid-cols-2 rounded-full bg-primary-foreground/15 p-1">
          <span className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-card transition-transform duration-300" style={{ transform: `translateX(${page * 100}%)` }} />
          {["Spends", "Balances"].map((t, i) => (
            <button key={t} role="tab" aria-selected={page === i} onClick={() => setPage(i)} className={`relative z-10 py-2 text-sm font-bold transition-colors ${page === i ? "text-primary" : "text-primary-foreground"}`}>{t}</button>
          ))}
        </div>
      </header>

      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        onTouchStart={(e) => { const t = e.touches[0]; if (t) start.current = { x: t.clientX, y: t.clientY }; }}
        onTouchMove={(e) => {
          const s = start.current; const t = e.touches[0]; if (!s || !t) return;
          const dx = t.clientX - s.x; const dy = t.clientY - s.y;
          if (!s.lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) s.lock = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
          if (s.lock === "h") setDrag(dx);
        }}
        onTouchEnd={() => {
          if (drag < -60 && page === 0) setPage(1);
          if (drag > 60 && page === 1) setPage(0);
          setDrag(0); start.current = null;
        }}
      >
        <div className={`flex h-full w-[200%] ${drag ? "" : "transition-transform duration-300 ease-out"}`} style={{ transform: `translateX(calc(${-page * 50}% + ${drag / 2}px))` }}>
          <section className="h-full w-1/2 overflow-y-auto px-4 pb-28 pt-4" aria-label="Spends page">
            <SpendsList trip={trip} fmt={fmt} onOpen={setEditing} />
            <button onClick={() => setPage(1)} className="mx-auto mt-4 flex items-center gap-1 text-sm font-semibold text-primary">Swipe to balances <ArrowRight className="size-4" /></button>
          </section>
          <section className="h-full w-1/2 overflow-y-auto px-4 pb-10 pt-4" aria-label="Balances page">
            <Balances trip={trip} fmt={fmt} update={update} />
          </section>
        </div>
        {page === 0 && (
          <button onClick={() => setEditing("new")} className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-6 py-4 font-bold text-primary-foreground shadow-xl shadow-primary/30 active:scale-95">
            <Plus className="size-5" /> Add Spend
          </button>
        )}
      </div>

      {editing && (
        <SpendSheet
          trip={trip}
          spend={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            const exists = trip.spends.some((x) => x.id === s.id);
            update({ ...trip, spends: exists ? trip.spends.map((x) => (x.id === s.id ? s : x)) : [s, ...trip.spends] });
            setEditing(null);
          }}
          onDelete={(id) => { update({ ...trip, spends: trip.spends.filter((x) => x.id !== id) }); setEditing(null); }}
        />
      )}
      {managing && <MembersSheet trip={trip} update={update} onClose={() => setManaging(false)} />}
      {switching && <TripSwitcher currentId={trip.id} onClose={() => setSwitching(false)} />}
      {toast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm text-background">{toast}</div>}
    </div>
  );
}

function Avatar({ name, small }: { name: string; small?: boolean }) {
  return <span className={`grid shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-foreground ${small ? "size-7 text-xs" : "size-10 text-sm"}`}>{name.slice(0, 1).toUpperCase()}</span>;
}

function SpendsList({ trip, fmt, onOpen }: { trip: Trip; fmt: (n: number) => string; onOpen: (s: Spend) => void }) {
  const sorted = [...trip.spends].sort((a, b) => b.date.localeCompare(a.date));
  if (!sorted.length) return <p className="py-16 text-center text-muted-foreground">No spends yet. Add the first one!</p>;
  return (
    <ul className="space-y-3">
      {sorted.map((s) => (
        <li key={s.id}>
          <button onClick={() => onOpen(s)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4 text-left shadow-xs ring-1 ring-border transition active:scale-[0.99]">
            <Avatar name={s.paidBy} />
            <div className="min-w-0">
              <p className="truncate font-bold">{s.name}</p>
              <p className="truncate text-xs text-muted-foreground">{s.paidBy} paid · split {s.sharedWith.length === trip.members.length ? "with all" : `with ${s.sharedWith.length}`} · {new Date(s.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
              {s.comment && <p className="mt-1 truncate text-xs italic text-muted-foreground">“{s.comment}”</p>}
            </div>
            <span className="font-extrabold tabular-nums">{fmt(s.amount)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const field = "w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-hidden focus:border-ring focus:ring-3 focus:ring-ring/20";

function SpendSheet({ trip, spend, onClose, onSave, onDelete }: { trip: Trip; spend: Spend | null; onClose: () => void; onSave: (s: Spend) => void; onDelete: (id: string) => void }) {
  const [name, setName] = useState(spend?.name ?? "");
  const [amount, setAmount] = useState(spend ? String(spend.amount) : "");
  const [paidBy, setPaidBy] = useState(spend?.paidBy ?? trip.creator ?? trip.members[0] ?? "");
  const [shared, setShared] = useState<string[]>(spend?.sharedWith ?? [...trip.members]);
  const [date, setDate] = useState(spend?.date ?? new Date().toISOString().slice(0, 10));
  const [comment, setComment] = useState(spend?.comment ?? "");
  const amt = Number(amount);
  const valid = name.trim() && amt > 0 && shared.length > 0 && trip.members.includes(paidBy);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-foreground/40 animate-in fade-in" />
      <div role="dialog" aria-label={spend ? "Edit spend" : "Add spend"} className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background p-5 pb-8 animate-in slide-in-from-bottom duration-300">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{spend ? "Edit spend" : "Add spend"}</h2>
          <button onClick={onClose} aria-label="Close sheet" className="grid size-9 place-items-center rounded-full bg-muted"><X className="size-4" /></button>
        </div>
        <div className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Spend name</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lunch at Coorg Cuisine" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Total amount paid ({trip.currency})</span>
            <input className={`${field} text-2xl font-extrabold`} inputMode="decimal" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></label>
          <div><span className="mb-1.5 block text-sm font-semibold">Paid by</span>
            <div className="flex flex-wrap gap-2">
              {trip.members.map((m) => (
                <button key={m} onClick={() => setPaidBy(m)} aria-pressed={paidBy === m} className={`rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition ${paidBy === m ? "bg-primary text-primary-foreground ring-primary" : "bg-card ring-border"}`}>{m}</button>
              ))}
            </div></div>
          <div><div className="mb-1.5 flex items-center justify-between"><span className="text-sm font-semibold">Shared with</span>
              <button className="text-xs font-semibold text-primary" onClick={() => setShared(shared.length === trip.members.length ? [] : [...trip.members])}>{shared.length === trip.members.length ? "Clear" : "Select all"}</button></div>
            <div className="flex flex-wrap gap-2">
              {trip.members.map((m) => {
                const on = shared.includes(m);
                return <button key={m} aria-pressed={on} onClick={() => setShared(on ? shared.filter((x) => x !== m) : [...shared, m])} className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 transition ${on ? "bg-secondary text-secondary-foreground ring-primary/40" : "bg-card text-muted-foreground ring-border"}`}>{on && <Check className="size-3.5" />}{m}</button>;
              })}
            </div>
            {amt > 0 && shared.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{formatMoney(Math.round((amt / shared.length) * 100) / 100, trip.currency)} each</p>}
          </div>
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Date</span>
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">Comment</span>
            <input className={field} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional note" /></label>
        </div>
        <button disabled={!valid} onClick={() => onSave({ id: spend?.id ?? newId(), name: name.trim(), amount: amt, paidBy, sharedWith: shared, date, comment: comment.trim() })} className="mt-6 w-full rounded-2xl bg-primary py-4 font-bold text-primary-foreground disabled:opacity-40">
          {spend ? "Save changes" : "Add Spend"}
        </button>
        {spend && <button onClick={() => onDelete(spend.id)} className="mt-2 flex w-full items-center justify-center gap-2 py-3 font-semibold text-destructive"><Trash2 className="size-4" /> Delete spend</button>}
      </div>
    </div>
  );
}

function Balances({ trip, fmt, update }: { trip: Trip; fmt: (n: number) => string; update: (t: Trip) => void }) {
  const net = useMemo(() => computeNet(trip), [trip]);
  const transfers = useMemo(() => computeTransfers(net), [net]);
  const [sel, setSel] = useState(trip.creator && trip.members.includes(trip.creator) ? trip.creator : trip.members[0] ?? "");
  const n = net[sel] ?? 0;
  const mine = transfers.filter((t) => t.from === sel || t.to === sel);
  const paid = trip.spends.filter((s) => s.paidBy === sel).reduce((a, s) => a + s.amount, 0);
  const share = trip.spends.reduce((a, s) => a + (s.sharedWith.includes(sel) ? s.amount / s.sharedWith.length : 0), 0);
  const notes = trip.spends.filter((s) => s.comment && (s.paidBy === sel || s.sharedWith.includes(sel)));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Member summary</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {trip.members.map((m) => (
            <button key={m} onClick={() => setSel(m)} aria-pressed={sel === m} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${sel === m ? "bg-foreground text-background ring-foreground" : "bg-card ring-border"}`}>{m}</button>
          ))}
        </div>
        <div className="mt-3 rounded-3xl bg-card p-5 shadow-sm ring-1 ring-border">
          <p className="text-sm text-muted-foreground">{n > 0.009 ? `${sel} gets back` : n < -0.009 ? `${sel} needs to pay` : `${sel} is all square`}</p>
          <p className={`text-4xl font-extrabold tabular-nums ${n > 0.009 ? "text-success" : n < -0.009 ? "text-destructive" : ""}`}>{fmt(Math.abs(n))}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Paid</p><p className="font-bold tabular-nums">{fmt(paid)}</p></div>
            <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Share of spends</p><p className="font-bold tabular-nums">{fmt(Math.round(share * 100) / 100)}</p></div>
          </div>
          <h3 className="mt-4 text-sm font-bold">Who owes whom</h3>
          {mine.length ? (
            <ul className="mt-2 space-y-2">
              {mine.map((t) => (
                <li key={t.from + t.to} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-muted p-3 text-sm">
                  <Avatar name={t.from} small />
                  <span className="min-w-0 truncate"><b>{t.from}</b> → <b>{t.to}</b></span>
                  <span className={`font-extrabold tabular-nums ${t.from === sel ? "text-destructive" : "text-success"}`}>{fmt(t.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1 text-sm text-muted-foreground">Nothing to settle.</p>}
          {notes.length > 0 && (<>
            <h3 className="mt-4 text-sm font-bold">Comments</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {notes.map((s) => <li key={s.id} className="text-muted-foreground"><span className="font-semibold text-foreground">{s.name}:</span> {s.comment}</li>)}
            </ul>
          </>)}
        </div>
      </div>

      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">All members status</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-border">
          {trip.members.map((m) => {
            const v = net[m] ?? 0;
            const settled = !!trip.settled[m];
            return (
              <li key={m} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
                <Avatar name={m} />
                <div className="min-w-0">
                  <p className="truncate font-bold">{m}</p>
                  <p className={`text-sm font-semibold tabular-nums ${v > 0.009 ? "text-success" : v < -0.009 ? "text-destructive" : "text-muted-foreground"}`}>{v > 0.009 ? "+" : v < -0.009 ? "−" : ""}{fmt(Math.abs(v))}</p>
                </div>
                <button
                  onClick={() => update({ ...trip, settled: { ...trip.settled, [m]: !settled } })}
                  aria-label={`${m} status: ${settled ? "Settled" : "Pending"}`}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${settled ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}`}
                >{settled ? "✓ Settled" : "Pending"}</button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 px-1 text-xs text-muted-foreground">Tap a badge to mark settled.</p>
      </div>
    </div>
  );
}

function TripSwitcher({ currentId, onClose }: { currentId: string; onClose: () => void }) {
  const [list, setList] = useState<MyTrip[]>([]);
  useEffect(() => setList(listMyTrips()), []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-foreground/40 animate-in fade-in" />
      <div role="dialog" aria-label="My trips" className="relative max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background p-5 pb-8 animate-in slide-in-from-bottom duration-300">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
        <h2 className="mb-3 text-xl font-extrabold">My trips</h2>
        <ul className="space-y-2">
          {list.map((t) => (
            <li key={t.id}>
              <Link to="/trip/$tripId" params={{ tripId: t.id }} onClick={onClose} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-3 ring-1 ${t.id === currentId ? "bg-secondary ring-primary/40" : "bg-card ring-border"}`}>
                <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground"><Plane className="size-4" /></span>
                <span className="min-w-0 truncate font-bold">{t.name}</span>
                {t.id === currentId && <Check className="size-4 text-primary" />}
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/" onClick={onClose} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 font-bold text-primary-foreground"><Plus className="size-5" /> New trip</Link>
      </div>
    </div>
  );
}

function MembersSheet({ trip, update, onClose }: { trip: Trip; update: (t: Trip) => void; onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const used = (m: string) => trip.spends.some((s) => s.paidBy === m || s.sharedWith.includes(m));
  const [confirm, setConfirm] = useState<string | null>(null);
  const paidCount = (m: string) => trip.spends.filter((s) => s.paidBy === m).length;
  const add = () => {
    const parts = draft.split(",").map((p) => p.trim()).filter(Boolean);
    setDraft("");
    if (parts.length) update({ ...trip, members: Array.from(new Set([...trip.members, ...parts])) });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-foreground/40 animate-in fade-in" />
      <div role="dialog" aria-label="Group members" className="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background p-5 pb-8 animate-in slide-in-from-bottom duration-300">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
        <h2 className="mb-3 text-xl font-extrabold">Group members</h2>
        <ul className="space-y-2">
          {trip.members.map((m) => (
            <li key={m} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-border">
              <Avatar name={m} small />
              <span className="min-w-0 truncate font-semibold">{m}</span>
              <button aria-label={`Remove ${m}`} onClick={() => setConfirm(m)} className="grid size-8 place-items-center rounded-full bg-muted"><X className="size-4" /></button>
            </li>
          ))}
        </ul>
        {confirm && (
          <div role="alertdialog" aria-label={`Remove ${confirm}?`} className="mt-4 rounded-2xl bg-card p-4 ring-1 ring-destructive/40">
            <p className="font-bold">Remove {confirm} from the group?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {used(confirm)
                ? `${paidCount(confirm) ? `${paidCount(confirm)} spend(s) ${confirm} paid will be deleted, and ` : ""}${confirm} will be taken out of shared spends. Balances will update.`
                : "They have no spends yet."}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirm(null)} className="rounded-xl bg-muted py-2.5 font-semibold">Cancel</button>
              <button onClick={() => { update(removeMember(trip, confirm)); setConfirm(null); }} className="rounded-xl bg-destructive py-2.5 font-semibold text-destructive-foreground">Remove</button>
            </div>
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <input className={field} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add member (comma for many)" aria-label="New member name" />
          <button onClick={add} aria-label="Add member" className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Plus className="size-5" /></button>
        </div>
        <button onClick={onClose} className="mt-4 w-full rounded-2xl bg-secondary py-3.5 font-bold text-secondary-foreground">Done</button>
      </div>
    </div>
  );
}
