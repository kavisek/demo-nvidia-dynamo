// Server-only: the Dynamo frontend. The default is the NodePort in dynamo/mocker/service.yaml.
export function dynamoUrl(): string {
  return (process.env.DYNAMO_URL ?? "http://127.0.0.1:9002").replace(/\/+$/, "");
}

export function unreachable(): Response {
  return Response.json({ message: `Dynamo is unreachable at ${dynamoUrl()}.` }, { status: 502 });
}
