import { db } from "@/server/db";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    db().prepare("select 1").get();
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Health check failed", e);
    return Response.json({ ok: false }, { status: 503 });
  }
}
