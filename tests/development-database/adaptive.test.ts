import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { roadmapFixture } from "../fixtures/adaptive";
const prefix = "Adaptive development check " + randomUUID();
let a: SupabaseClient, b: SupabaseClient;
let ready = false;
function client() { return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }); }
beforeAll(async () => {
  // This suite is only included by the separately configured, guarded dev runner.
  if (!process.env.SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")) throw new Error("A development publishable key is required.");
  a = client(); b = client();
  for (const [target, user] of [[a, "A"], [b, "B"]] as const) {
    const result = await target.auth.signInWithPassword({ email: process.env[`SUPABASE_TEST_USER_${user}_EMAIL`]!, password: process.env[`SUPABASE_TEST_USER_${user}_PASSWORD`]! });
    if (result.error || !result.data.user) throw new Error("Cannot sign into the configured development test account.");
  }
  if ((await a.auth.getUser()).data.user?.id === (await b.auth.getUser()).data.user?.id) throw new Error("Two distinct development accounts are required.");
  ready = true;
});
afterAll(async () => { if (!ready) return; const removed = await a.from("goals").delete().like("title", prefix + "%"); if (removed.error) throw new Error("Disposable development cleanup failed."); await a.auth.signOut({ scope: "local" }); await b.auth.signOut({ scope: "local" }); });
describe("development-only adaptive migration integration", () => {
  it.each([3, 9, 24])("atomically persists %i actions plus all roadmap metadata and preserves it through editing", async count => {
    const r = roadmapFixture(count, new Date().toISOString().slice(0, 10));
    const metadata = { ...r.roadmap, context: r.input.context };
    const tasks = r.tasks.map(task => ({ title: task.title, description: task.description, estimated_minutes: task.minutes, due_date: task.suggestedDate }));
    const created = await a.rpc("create_goal_roadmap", { p_title: prefix + " " + count, p_description: "Disposable adaptive test", p_deadline: r.input.targetDate, p_tasks: tasks, p_roadmap: metadata });
    expect(created.error).toBeNull(); expect(typeof created.data).toBe("string");
    const id = created.data;
    const read = await a.from("goals").select("roadmap,tasks(*)").eq("id", id).single();
    expect(read.error).toBeNull(); expect(read.data?.roadmap).toEqual(metadata);
    expect(read.data?.tasks.sort((x: { position: number }, y: { position: number }) => x.position - y.position).map((task: { title: string; description: string; estimated_minutes: number; due_date: string }) => ({ title: task.title, description: task.description, estimated_minutes: task.estimated_minutes, due_date: task.due_date }))).toEqual(tasks);
    const taskId = read.data!.tasks[0].id;
    expect((await a.from("tasks").update({ completed: true }).eq("id", taskId)).error).toBeNull();
    expect((await a.from("goals").update({ description: "Edited description" }).eq("id", id)).error).toBeNull();
    const refreshed = await a.from("goals").select("roadmap,description,tasks(*)").eq("id", id).single();
    expect(refreshed.data?.roadmap).toEqual(metadata); expect(refreshed.data?.tasks.find((task: { id: string }) => task.id === taskId).completed).toBe(true);
    expect((await b.from("goals").select("id,roadmap").eq("id", id)).data).toEqual([]);
    expect((await a.from("goals").update({ roadmap: { version: 2 } }).eq("id", id)).error).not.toBeNull();
    expect((await a.from("goals").delete().eq("id", id)).error).toBeNull();
    expect((await a.from("tasks").select("id").eq("goal_id", id)).data).toEqual([]);
  });
  it("rejects invalid counts and metadata without leaving partial goals", async () => {
    const r = roadmapFixture(3, new Date().toISOString().slice(0, 10));
    const args = { p_title: prefix + " invalid", p_description: "", p_deadline: r.input.targetDate, p_tasks: r.tasks.map(t => ({ title: t.title, description: t.description, estimated_minutes: t.minutes, due_date: t.suggestedDate })), p_roadmap: { ...r.roadmap, context: r.input.context } };
    for (const patch of [{ p_tasks: args.p_tasks.slice(0, 2) }, { p_tasks: Array(25).fill(args.p_tasks[0]) }, { p_roadmap: { ...args.p_roadmap, version: 99 } }, { p_tasks: args.p_tasks.map((t, i) => i ? t : { ...t, title: "" }) }]) expect((await a.rpc("create_goal_roadmap", { ...args, ...patch })).error).not.toBeNull();
    expect((await a.from("goals").select("id").eq("title", args.p_title)).data).toEqual([]);
    const anonymous = client(); expect((await anonymous.rpc("create_goal_roadmap", args)).error).not.toBeNull();
  });
});
