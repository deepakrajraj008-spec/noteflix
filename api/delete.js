import { Bucket } from "@upstash/blob";
import { isAdmin } from "./_auth.js";

export async function POST(request) {
  if (!(await isAdmin(request))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { path } = await request.json();
  if (typeof path !== "string" || !path.startsWith("notes/")) return Response.json({ error: "bad path" }, { status: 400 });
  await Bucket.fromEnv().del(path);
  return Response.json({ ok: true });
}
