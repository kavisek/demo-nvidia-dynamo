"use client";

import { useEffect, useState } from "react";

import { type AppStatus, CLUSTER_APPS } from "@/lib/apps";

const POLL_MS = 10_000;
const LABELS = { loading: "Checking...", ok: "Running", down: "Unreachable" };

export function AppsView() {
  const [statuses, setStatuses] = useState<Record<string, AppStatus> | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      let next: Record<string, AppStatus> = {};
      try {
        const response = await fetch("/api/apps");
        if (response.ok) next = await response.json();
      } catch {
        // The app server is unreachable, so every application shows as unreachable.
      }
      if (active) setStatuses(next);
    }
    void load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <main className="apps">
      <h1>Applications</h1>
      <p className="muted">Applications that run in the cluster and are available on this computer.</p>
      <div className="tiles">
        {CLUSTER_APPS.map((app) => {
          const status = statuses ? (statuses[app.id] ?? "down") : "loading";
          return (
            <a key={app.id} className="tile" href={app.url + app.openPath} target="_blank" rel="noreferrer">
              <span className="tile-head">
                <strong>{app.name}</strong>
                <span className="chip">
                  <span className={`dot ${status}`} aria-hidden />
                  {LABELS[status]}
                </span>
              </span>
              <span className="tile-description">{app.description}</span>
              <span className="tile-meta">{app.url.replace("http://", "")}</span>
              <span className="tile-meta">Namespace: {app.namespace}</span>
              {app.login && <span className="tile-meta">Login: {app.login}</span>}
            </a>
          );
        })}
      </div>
    </main>
  );
}
