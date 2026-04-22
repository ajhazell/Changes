import { useEffect, useState } from "react";
import { useStore, newBlankTrack, currentTrack } from "../state/store";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Chart } from "./Chart";
import { GeneratePanel } from "./GeneratePanel";
import { decodeShareLink } from "../state/persist";

export function App() {
  const library = useStore((s) => s.library);
  const upsert = useStore((s) => s.upsertTrack);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (library.length === 0) {
      upsert(newBlankTrack());
    }
  }, [library.length, upsert]);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#t=")) {
      const payload = hash.slice(3);
      try {
        const t = decodeShareLink(payload);
        if (confirm(`Import shared track "${t.title}" into your library?`)) {
          upsert(t);
          setImportNotice(`Imported "${t.title}".`);
        }
        window.history.replaceState(null, "", window.location.pathname);
      } catch (e) {
        setImportNotice(`Failed to import shared link: ${(e as Error).message}`);
      }
    }
  }, [upsert]);

  // keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        const status = useStore.getState().status;
        if (status === "playing") {
          window.dispatchEvent(new CustomEvent("transport:stop"));
        } else {
          window.dispatchEvent(new CustomEvent("transport:play"));
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const track = currentTrack();
  return (
    <div className="app">
      <Header />
      <Sidebar />
      <main className="chart-area">
        {importNotice && <div className="warn-banner">{importNotice}</div>}
        {track ? <Chart track={track} /> : <p>No track loaded.</p>}
      </main>
      <footer className="footer">
        <GeneratePanel />
      </footer>
    </div>
  );
}
