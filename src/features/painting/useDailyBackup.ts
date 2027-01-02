import { useEffect } from "react";
import { backupMessage, dailyBackup } from "./backup";
import type { Library, DocumentData } from "./library";

export function useDailyBackup(
  db: Library | null,
  doc: DocumentData,
  warn: (msg: string) => void,
) {
  useEffect(() => {
    if (!db) return;
    let active = true;
    const backup = () => {
      if (!document.hidden)
        dailyBackup(db).catch((error) => {
          if (active)
            warn(
              backupMessage(
                error,
                "Daily backup failed. Export your gallery to keep a copy.",
              ),
            );
        });
    };
    // Allow time for the first marks before snapshotting a brand-new canvas.
    const timer = window.setTimeout(
      backup,
      doc.pixels instanceof ImageData ? 1200 : 30000,
    );
    const repeat = window.setInterval(backup, 60000);
    document.addEventListener("visibilitychange", backup);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(repeat);
      document.removeEventListener("visibilitychange", backup);
    };
  }, [db, doc, warn]);
}
