import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { saveTripRemote } from "@/lib/trips.functions";
import { Check, Copy, MessageCircle, Plane, Plus, X, ArrowRight, ArrowLeft, ChevronRight } from "lucide-react";
import { listMyTrips, loadTrip, removeMember, makeTrip, rememberTrip, saveTrip, type MyTrip, type Trip } from "@/lib/trip";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SplitKaro — Create a trip group" },
      { name: "description", content: "Create a trip group, share the link on WhatsApp, and split spends in seconds." },
      { property: "og:title", content: "SplitKaro — Create a trip group" },
      { property: "og:description", content: "Split group trip expenses and share over WhatsApp. No login needed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const field = "w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-hidden focus:border-ring focus:ring-3 focus:ring-ring/20";

function Home() {
  const [name, setName] = useState("Coorg Roadtrip");
  const [you, setYou] = useState("");
  const [members, setMembers] = useState<string[]>(["Rahul", "Sneha", "Karthik", "Ananya"]);
  const [draft, setDraft] = useState("");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [myTrips, setMyTrips] = useState<MyTrip[]>([]);
  const saveRemote = useServerFn(saveTripRemote);
  useEffect(() => setMyTrips(listMyTrips()), [trip]);
  useEffect(() => {
    const id = sessionStorage.getItem("splitkaro:lastCreated");
    const t = id ? loadTrip(id) : null;
    if (t) setTrip(t);
  }, []);
  const closeShare = () => { sessionStorage.removeItem("splitkaro:lastCreated"); setTrip(null); };

  const addMember = () => {
    const parts = draft.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length) setMembers((m) => Array.from(new Set([...m, ...parts])));
    setDraft("");
  };

  const create = async () => {
    const t = makeTrip({ name, currency: "INR", creator: you || "You", members });
    setSaving(true); setError("");
    try {
      await saveRemote({ data: t });
      saveTrip(t);
      rememberTrip(t);
      setTrip(t);
      sessionStorage.setItem("splitkaro:lastCreated", t.id);
    } catch {
      setError("Couldn't save the trip. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const addToGroup = () => {
    if (!trip) return;
    const parts = draft.split(",").map((p) => p.trim()).filter(Boolean);
    setDraft("");
    if (!parts.length) return;
    const t = { ...trip, members: Array.from(new Set([...trip.members, ...parts])) };
    setTrip(t); saveTrip(t);
    saveRemote({ data: t }).catch(() => setError("Couldn't save the new member."));
  };

  const removeFromGroup = (m: string) => {
    if (!trip) return;
    const t = removeMember(trip, m);
    setTrip(t); saveTrip(t);
    saveRemote({ data: t }).catch(() => setError("Couldn't save the change."));
  };

  const link = trip ? `${window.location.origin}/trip/${trip.id}` : "";
  const waText = trip ? `Join our "${trip.name}" expense group on SplitKaro 💸\n${link}` : "";

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 pb-10 pt-8">
      <div className="mb-8 flex items-center gap-2">
        <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Plane className="size-5" /></div>
        <span className="text-lg font-extrabold tracking-tight">SplitKaro</span>
      </div>

      {!trip ? (
        <>
          {myTrips.length > 0 && (
            <section className="mb-8">
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">My trips</h2>
              <ul className="divide-y divide-border overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-border">
                {myTrips.map((t) => (
                  <li key={t.id}>
                    <Link to="/trip/$tripId" params={{ tripId: t.id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
                      <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Plane className="size-5" /></span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{t.name}</span>
                        <span className="block text-xs text-muted-foreground">Opened {new Date(t.visitedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                      </span>
                      <ChevronRight className="size-5 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Split the trip,<br /><span className="text-primary">not the friendship.</span></h1>
          <p className="mt-2 text-muted-foreground">Create a group, drop the link on WhatsApp. No logins.</p>

          <div className="mt-7 space-y-4 rounded-3xl bg-card p-5 shadow-sm ring-1 ring-border">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">Trip name</span>
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Coorg Roadtrip" />
            </label>
            <div>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Your name</span>
                <input className={field} value={you} onChange={(e) => setYou(e.target.value)} placeholder="e.g. Jyoti" />
              </label>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-semibold">Trip members</span>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <span key={m} className="inline-flex items-center gap-1 rounded-full bg-secondary py-1.5 pl-3 pr-1.5 text-sm font-medium text-secondary-foreground">
                    {m}
                    <button aria-label={`Remove ${m}`} onClick={() => setMembers(members.filter((x) => x !== m))} className="grid size-5 place-items-center rounded-full hover:bg-accent"><X className="size-3.5" /></button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input className={field} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addMember()} placeholder="Add name (comma for many)" aria-label="Add member" />
                <button onClick={addMember} aria-label="Add member button" className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Plus className="size-5" /></button>
              </div>
            </div>
          </div>

          <button onClick={create} disabled={members.length === 0 || saving} className="mt-6 w-full rounded-2xl bg-primary py-4 text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 transition active:scale-[0.98] disabled:opacity-50">
            {saving ? "Creating…" : "Create Group & Get Link"}
          </button>
          {error && <p className="mt-3 text-center text-sm text-destructive">{error}</p>}
        </>
      ) : (
        <div className="animate-in fade-in slide-in-from-bottom-4">
          <button onClick={closeShare} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground"><ArrowLeft className="size-4" /> Back</button>
          <div className="grid size-14 place-items-center rounded-2xl bg-success text-success-foreground"><Check className="size-7" /></div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{trip.name} is ready!</h1>
          <p className="mt-1 text-muted-foreground">{trip.members.length} members · Share this link with the gang.</p>

          <div className="mt-5 rounded-2xl bg-card p-4 ring-1 ring-border">
            <span className="mb-2 block text-sm font-semibold">Group members</span>
            <div className="flex flex-wrap gap-2">
              {trip.members.map((m) => (
                <span key={m} className="inline-flex items-center gap-1 rounded-full bg-secondary py-1.5 pl-3 pr-1.5 text-sm font-medium text-secondary-foreground">
                  {m}
                  <button aria-label={`Remove ${m} from group`} onClick={() => removeFromGroup(m)} className="grid size-5 place-items-center rounded-full hover:bg-accent"><X className="size-3.5" /></button>
                </span>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input className={field} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addToGroup()} placeholder="Add someone to the group" aria-label="Add to group" />
              <button onClick={addToGroup} aria-label="Add to group button" className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Plus className="size-5" /></button>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-card p-2 pl-4 ring-1 ring-border">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{link}</span>
            <button
              onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy Link"}
            </button>
          </div>

          <a href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer" className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-whatsapp py-4 font-bold text-success-foreground">
            <MessageCircle className="size-5" /> Share on WhatsApp
          </a>
          <Link to="/trip/$tripId" params={{ tripId: trip.id }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-bold text-primary-foreground">
            Go to Trip <ArrowRight className="size-5" />
          </Link>
          <button onClick={closeShare} className="mt-3 w-full py-2 text-sm font-semibold text-muted-foreground">Create another group</button>
        </div>
      )}
    </main>
  );
}
