import { checkApps } from "@/lib/apps";

export const dynamic = "force-dynamic";

// GET /api/apps: whether each application in src/lib/apps.ts is up, by its ID.
export async function GET() {
  return Response.json(await checkApps());
}
