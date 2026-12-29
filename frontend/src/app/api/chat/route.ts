import { dynamoUrl, unreachable } from "@/lib/dynamo";

// POST /api/chat  {"model": "...", "messages": [...], "temperature": 0.7, "max_tokens": 128}
// Streams Dynamo's chat completion to the browser as it arrives.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "The request body isn't valid JSON." }, { status: 400 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${dynamoUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, stream: true, stream_options: { include_usage: true } }),
      // Stopping the reply in the UI aborts this request, which also ends Dynamo's stream.
      signal: request.signal,
    });
  } catch {
    return unreachable();
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "application/json",
      // no-transform keeps the response uncompressed, so tokens aren't buffered.
      "cache-control": "no-cache, no-transform",
    },
  });
}
