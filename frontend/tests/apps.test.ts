import assert from "node:assert/strict";
import { test } from "node:test";

import { checkApps, CLUSTER_APPS } from "../src/lib/apps.ts";

test("checkApps reports healthy, failing, and unreachable applications", async () => {
  const [up, failing, unreachable] = CLUSTER_APPS;
  const fetcher = (async (url: string) => {
    if (url === up.url + up.healthPath) return new Response("ok");
    if (url === failing.url + failing.healthPath) return new Response("", { status: 503 });
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  assert.deepEqual(await checkApps([up, failing, unreachable], fetcher), {
    [up.id]: "ok",
    [failing.id]: "down",
    [unreachable.id]: "down",
  });
});
