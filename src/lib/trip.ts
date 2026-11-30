export type Spend = {
  id: string;
  name: string;
  amount: number;
  paidBy: string;
  sharedWith: string[];
  date: string;
  comment: string;
};

export type Trip = {
  id: string;
  name: string;
  currency: string;
  creator: string;
  members: string[];
  spends: Spend[];
  settled: Record<string, boolean>;
};

export type Transfer = { from: string; to: string; amount: number };

const round = (n: number) => Math.round(n * 100) / 100;

/** Net per member: positive = should receive, negative = should pay. */
export function computeNet(trip: Pick<Trip, "members" | "spends">): Record<string, number> {
  const net: Record<string, number> = {};
  for (const m of trip.members) net[m] = 0;
  for (const s of trip.spends) {
    if (s.sharedWith.length === 0) continue;
    net[s.paidBy] = (net[s.paidBy] ?? 0) + s.amount;
    const share = s.amount / s.sharedWith.length;
    for (const m of s.sharedWith) net[m] = (net[m] ?? 0) - share;
  }
  for (const k of Object.keys(net)) net[k] = round(net[k] ?? 0);
  return net;
}

/** Minimal "who owes whom" transfers via greedy matching. */
export function computeTransfers(net: Record<string, number>): Transfer[] {
  const debtors = Object.entries(net).filter(([, v]) => v < -0.009).map(([m, v]) => ({ m, v: -v }));
  const creditors = Object.entries(net).filter(([, v]) => v > 0.009).map(([m, v]) => ({ m, v }));
  debtors.sort((a, b) => b.v - a.v);
  creditors.sort((a, b) => b.v - a.v);
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i]!;
    const c = creditors[j]!;
    const amt = round(Math.min(d.v, c.v));
    if (amt > 0) out.push({ from: d.m, to: c.m, amount: amt });
    d.v = round(d.v - amt);
    c.v = round(c.v - amt);
    if (d.v <= 0.009) i++;
    if (c.v <= 0.009) j++;
  }
  return out;
}

export function formatMoney(n: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);
}

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "THB", "SGD"];

const KEY = (id: string) => `splitkaro:trip:${id}`;

export function loadTrip(id: string): Trip | null {
  try {
    const raw = localStorage.getItem(KEY(id));
    return raw ? (JSON.parse(raw) as Trip) : null;
  } catch {
    return null;
  }
}

export function saveTrip(trip: Trip) {
  localStorage.setItem(KEY(trip.id), JSON.stringify(trip));
}

export function newId() {
  return crypto.randomUUID().slice(0, 8);
}

export function newTripId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

export type MyTrip = { id: string; name: string; visitedAt: number };
const MY = "splitkaro:mytrips";

export function listMyTrips(): MyTrip[] {
  try {
    return (JSON.parse(localStorage.getItem(MY) ?? "[]") as MyTrip[]).sort((a, b) => b.visitedAt - a.visitedAt);
  } catch {
    return [];
  }
}

export function rememberTrip(t: { id: string; name: string }) {
  const rest = listMyTrips().filter((x) => x.id !== t.id);
  localStorage.setItem(MY, JSON.stringify([{ id: t.id, name: t.name, visitedAt: Date.now() }, ...rest]));
}

export function forgetTrip(id: string) {
  localStorage.setItem(MY, JSON.stringify(listMyTrips().filter((x) => x.id !== id)));
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export function sampleSpends(members: string[]): Spend[] {
  const at = (i: number) => members[i % members.length] ?? "";
  return [
    { id: newId(), name: "Fuel & tolls", amount: 4200, paidBy: at(0), sharedWith: [...members], date: daysAgo(3), comment: "Bangalore → Madikeri, full tank" },
    { id: newId(), name: "Homestay (2 nights)", amount: 9600, paidBy: at(1), sharedWith: [...members], date: daysAgo(3), comment: "Coffee estate stay, breakfast included" },
    { id: newId(), name: "Dinner at Raintree", amount: 2850, paidBy: at(2), sharedWith: [...members], date: daysAgo(2), comment: "Pandi curry was 🔥" },
    { id: newId(), name: "Abbey Falls tickets", amount: 600, paidBy: at(3), sharedWith: members.slice(0, Math.max(1, members.length - 1)), date: daysAgo(1), comment: `${at(members.length - 1)} skipped this one` },
  ];
}

export function makeTrip(input: { name: string; currency: string; creator: string; members: string[]; id?: string }): Trip {
  const members = Array.from(new Set([input.creator, ...input.members].map((m) => m.trim()).filter(Boolean)));
  return {
    id: input.id ?? newTripId(),
    name: input.name.trim() || "My Trip",
    currency: input.currency,
    creator: input.creator.trim(),
    members,
    spends: sampleSpends(members),
    settled: {},
  };
}

/** Remove a member: spends they paid are deleted; they are dropped from shared spends (spends left with nobody are deleted). */
export function removeMember(trip: Trip, m: string): Trip {
  const spends = trip.spends
    .filter((s) => s.paidBy !== m)
    .map((s) => ({ ...s, sharedWith: s.sharedWith.filter((x) => x !== m) }))
    .filter((s) => s.sharedWith.length > 0);
  const settled = { ...trip.settled };
  delete settled[m];
  return { ...trip, members: trip.members.filter((x) => x !== m), spends, settled };
}
