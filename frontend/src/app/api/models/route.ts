import { dynamoUrl, unreachable } from "@/lib/dynamo";

export const dynamic = "force-dynamic";

// GET /api/models: the models that Dynamo currently serves.
export async function GET() {
  try {
    const upstream = await fetch(`${dynamoUrl()}/v1/models`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return unreachable();
  }
}
