import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const spendSchema = z.object({
  id: z.string().max(40),
  name: z.string().max(200),
  amount: z.number().nonnegative().max(1e10),
  paidBy: z.string().max(80),
  sharedWith: z.array(z.string().max(80)).max(100),
  date: z.string().max(20),
  comment: z.string().max(500),
});
const tripSchema = z.object({
  id: z.string().min(6).max(40).regex(/^[a-zA-Z0-9-]+$/),
  name: z.string().max(200),
  currency: z.string().max(5),
  creator: z.string().max(80),
  members: z.array(z.string().max(80)).max(100),
  spends: z.array(spendSchema).max(2000),
  settled: z.record(z.string(), z.boolean()),
});

export const getTripRemote = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("trips").select("data").eq("id", data.id).maybeSingle();
    if (error) throw new Error("Could not load trip");
    return row ? (tripSchema.parse(row.data)) : null;
  });

export const saveTripRemote = createServerFn({ method: "POST" })
  .inputValidator((d) => tripSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("trips").upsert({ id: data.id, data, updated_at: new Date().toISOString() });
    if (error) throw new Error("Could not save trip");
    return { ok: true };
  });
