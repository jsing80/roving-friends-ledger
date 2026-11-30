import { describe, expect, it } from "vitest";
import { computeNet, computeTransfers } from "@/lib/trip";

const spend = (paidBy: string, amount: number, sharedWith: string[]) => ({
  id: "x", name: "s", amount, paidBy, sharedWith, date: "", comment: "",
});

describe("splitting", () => {
  it("splits equally among those it is shared with", () => {
    const net = computeNet({ members: ["A", "B", "C"], spends: [spend("A", 300, ["A", "B", "C"])] });
    expect(net).toEqual({ A: 200, B: -100, C: -100 });
  });
  it("excludes members not in shared-with", () => {
    const net = computeNet({ members: ["A", "B", "C"], spends: [spend("A", 100, ["B"])] });
    expect(net).toEqual({ A: 100, B: -100, C: 0 });
  });
  it("settles debts to creditors", () => {
    const t = computeTransfers({ A: 200, B: -100, C: -100 });
    expect(t).toEqual([{ from: "B", to: "A", amount: 100 }, { from: "C", to: "A", amount: 100 }]);
  });
});

import { removeMember } from "@/lib/trip";
describe("removeMember", () => {
  it("deletes spends they paid and drops them from shared spends", () => {
    const t = removeMember({ id: "t", name: "", currency: "INR", creator: "A", settled: {}, members: ["A", "B", "C"],
      spends: [spend("B", 100, ["A", "B"]), spend("A", 300, ["A", "B", "C"])] }, "B");
    expect(t.members).toEqual(["A", "C"]);
    expect(t.spends).toHaveLength(1);
    expect(t.spends[0]?.sharedWith).toEqual(["A", "C"]);
  });
});
