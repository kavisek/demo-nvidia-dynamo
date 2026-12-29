"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

import { AppsView } from "@/components/AppsView";

// Chats live in localStorage, so the chat renders only in the browser.
const ChatApp = dynamic(() => import("@/components/ChatApp"), {
  ssr: false,
  loading: () => <div className="loading">Loading chats...</div>,
});

const VIEWS = [
  { id: "app", label: "App" },
  { id: "chat", label: "Chat" },
] as const;

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function Shell() {
  // The URL hash keeps the tab across reloads and makes it linkable.
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const view = hash === "#chat" ? "chat" : "app";

  return (
    <div className="shell">
      <nav className="navbar" aria-label="Main">
        <span className="brand">
          <span className="brand-mark" aria-hidden />
          Dynamo Demo
        </span>
        <div className="nav-tabs">
          {VIEWS.map((v) => (
            <a
              key={v.id}
              href={`#${v.id}`}
              aria-current={view === v.id ? "page" : undefined}
              className={view === v.id ? "nav-tab active" : "nav-tab"}
            >
              {v.label}
            </a>
          ))}
        </div>
      </nav>
      <div className="view" hidden={view !== "app"}>
        <AppsView />
      </div>
      {/* The chat stays mounted while the other tab is open, so running replies continue. */}
      <div className="view" hidden={view !== "chat"}>
        <ChatApp visible={view === "chat"} />
      </div>
    </div>
  );
}
