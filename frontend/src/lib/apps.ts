// The applications that the kind cluster exposes on localhost. When you expose another
// one, add its NodePort Service and its port in kind-config.yaml, and then add it here.

export type AppStatus = "ok" | "down";

export type ClusterApp = {
  id: string;
  name: string;
  description: string;
  namespace: string;
  // The address that the tile shows, and the page that it opens.
  url: string;
  openPath: string;
  healthPath: string;
  login?: string;
};

export const CLUSTER_APPS: ClusterApp[] = [
  {
    id: "dynamo",
    name: "Dynamo Frontend",
    description: "The OpenAI-compatible inference API. Opens its interactive API reference.",
    namespace: "dynamo",
    url: "http://localhost:9002",
    openPath: "/docs",
    healthPath: "/health",
  },
  {
    id: "grafana",
    name: "Grafana",
    description: "Cluster metrics from Prometheus and the Kubernetes event log.",
    namespace: "monitoring",
    url: "http://localhost:9009",
    openPath: "/d/cluster-overview",
    healthPath: "/api/health",
    login: "admin / admin",
  },
  {
    id: "argocd",
    name: "Argo CD",
    description: "Deploys every application in this cluster from the Git repository.",
    namespace: "argocd",
    url: "http://localhost:9001",
    openPath: "/applications",
    healthPath: "/healthz",
    login: "argo / argo",
  },
];

/** Checks each application's health endpoint. Runs on the server, so CORS doesn't apply. */
export async function checkApps(
  apps: ClusterApp[] = CLUSTER_APPS,
  fetcher: typeof fetch = fetch,
): Promise<Record<string, AppStatus>> {
  const entries = await Promise.all(
    apps.map(async (app): Promise<[string, AppStatus]> => {
      try {
        const response = await fetcher(app.url + app.healthPath, {
          cache: "no-store",
          signal: AbortSignal.timeout(3000),
        });
        await response.body?.cancel();
        return [app.id, response.ok ? "ok" : "down"];
      } catch {
        return [app.id, "down"];
      }
    }),
  );
  return Object.fromEntries(entries);
}
