import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Journal from "./pages/Journal";
import { getRouteHistory } from "./lib/journal";
import type { Session } from "./lib/journal";
import {
  loadCatalogue, loadJournal, saveJournalSession, deleteJournalSession, errorMessage,
} from "./lib/journalApi";
import type { Catalogue } from "./lib/journalApi";

type AppProps = {
  userId: string;
  email: string;
  onSignOut: () => Promise<void>;
  signingOut: boolean;
};

export default function App({ userId, email, onSignOut, signingOut }: AppProps) {
  const [currentPage, setCurrentPage] = useState("journal");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([loadCatalogue(), loadJournal(userId)])
      .then(([loadedCatalogue, loadedSessions]) => {
        if (!active) return;
        setCatalogue(loadedCatalogue);
        setSessions(loadedSessions);
      })
      .catch(err => { if (active) setError(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, retryCount]);

  async function save(session: Session) {
    if (!catalogue) throw new Error("Catalogue not loaded yet.");
    await saveJournalSession(userId, session, catalogue);
    try {
      setSessions(await loadJournal(userId));
    } catch {
      throw new Error("Session saved, but refreshing failed. Retry the save or reload.");
    }
  }

  async function remove(id: string) {
    await deleteJournalSession(userId, id);
    try {
      setSessions(await loadJournal(userId));
    } catch {
      throw new Error("Session deleted, but refreshing failed. Reload the page.");
    }
  }

  const sends = getRouteHistory(sessions)
    .filter(log => log.derivedResult === "send" || log.derivedResult === "flash").length;

  return (
    <div className="flex w-screen min-h-screen bg-brand-paper text-brand-dark">
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage}
        sends={sends} sessionCount={sessions.length} email={email}
        onSignOut={onSignOut} signingOut={signingOut} />
      <main className="flex-1 w-full min-w-0 overflow-y-auto">
        {loading ? <p className="p-8 font-mono">Loading your journal...</p> :
          error ? (
            <div className="p-8 space-y-3">
              <p role="alert" className="text-red-700">{error}</p>
              <button className="border-2 border-brand-dark px-4 py-2 font-bold"
                onClick={() => setRetryCount(n => n + 1)}>Retry</button>
            </div>
          ) : currentPage === "journal" && catalogue ? (
            <Journal sessions={sessions} catalogue={catalogue} onSave={save} onDelete={remove} />
          ) : (
            <div className="p-8 space-y-4">
              <h1 className="font-heading text-3xl uppercase">
                {currentPage === "dashboard" ? "Dashboard" : "Sends Log"}
              </h1>
              <p>Database integration for this page is next.</p>
              <button className="border-2 border-brand-dark px-4 py-2 font-bold bg-brand-orange text-white"
                onClick={() => setCurrentPage("journal")}>Open Journal</button>
            </div>
          )}
      </main>
    </div>
  );
}
