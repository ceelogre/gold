"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./page.module.css";

type PasswordEntry = {
  key: string;
  username: string;
  value: string;
};

const SESSION_TIMEOUT_MS = 3 * 60 * 1000;
const STORAGE_KEY = "password-store-entries";
const SESSION_KEY = "password-store-authenticated";

export default function Home() {
  const [passphrase, setPassphrase] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return window.localStorage.getItem(SESSION_KEY) === "true";
  });
  const [unlockError, setUnlockError] = useState("");
  const [entries, setEntries] = useState<PasswordEntry[]>(() => {
    if (typeof window === "undefined") {
      return [];
    }
    const storedEntries = window.localStorage.getItem(STORAGE_KEY);
    if (!storedEntries) {
      return [];
    }
    try {
      return JSON.parse(storedEntries) as PasswordEntry[];
    } catch {
      return [];
    }
  });
  const [newKey, setNewKey] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newValue, setNewValue] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");
  const timeoutRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const lockSession = useCallback(
    (message = "Session timed out. Please unlock again.") => {
      clearTimer();
      setIsUnlocked(false);
      setPassphrase("");
      setSearchTerm("");
      setUnlockError("");
      setSessionMessage(message);
      window.localStorage.removeItem(SESSION_KEY);
    },
    [clearTimer],
  );

  const resetSessionTimer = useCallback(() => {
    if (!isUnlocked) {
      return;
    }
    clearTimer();
    timeoutRef.current = window.setTimeout(() => {
      lockSession();
    }, SESSION_TIMEOUT_MS);
  }, [clearTimer, isUnlocked, lockSession]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    if (!isUnlocked) {
      clearTimer();
      return;
    }
    resetSessionTimer();

    const handleActivity = () => {
      resetSessionTimer();
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "keydown",
      "click",
      "touchstart",
      "scroll",
    ];
    events.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity);
    });

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
    };
  }, [isUnlocked, resetSessionTimer, clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const filteredEntries = useMemo(() => {
    const normalizedTerm = searchTerm.trim().toLowerCase();
    if (!normalizedTerm) {
      return entries;
    }

    return entries.filter((entry) =>
      entry.key.toLowerCase().includes(normalizedTerm),
    );
  }, [entries, searchTerm]);

  const handleUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (passphrase === process.env.NEXT_PUBLIC_PHASE) {
      setIsUnlocked(true);
      setUnlockError("");
      setSessionMessage("");
      window.localStorage.setItem(SESSION_KEY, "true");
      return;
    }

    setUnlockError("Incorrect passphrase.");
  };

  const handleAddEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedKey = newKey.trim();
    const normalizedUsername = newUsername.trim();
    const normalizedValue = newValue.trim();

    if (!normalizedKey || !normalizedUsername || !normalizedValue) {
      return;
    }

    setEntries((currentEntries) => {
      const dedupedEntries = currentEntries.filter(
        (entry) => entry.key.toLowerCase() !== normalizedKey.toLowerCase(),
      );
      return [
        { key: normalizedKey, username: normalizedUsername, value: normalizedValue },
        ...dedupedEntries,
      ];
    });
    setNewKey("");
    setNewUsername("");
    setNewValue("");
    resetSessionTimer();
  };

  const handleLogout = () => {
    lockSession("Logged out.");
  };

  return (
    <div className={styles.page}>
      {!isUnlocked ? (
        <main className={styles.main}>
          <h1 className={styles.title}>Sport</h1>
          <form className={styles.unlockForm} onSubmit={handleUnlock}>
            <input
              className={styles.input}
              type="password"
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              placeholder="Secret passphrase"
              autoComplete="off"
            />
            <button className={styles.button} type="submit">
              Go!
            </button>
          </form>
          {unlockError || sessionMessage ? (
            <p className={styles.error}>{unlockError || sessionMessage}</p>
          ) : null}
        </main>
      ) : (
        <main className={styles.main}>
          <div className={styles.header}>
            <h1 className={styles.title}>Sport</h1>
            <button className={styles.ghostButton} type="button" onClick={handleLogout}>
              Exit
            </button>
          </div>

          <form className={styles.addForm} onSubmit={handleAddEntry}>
            <input
              className={styles.input}
              type="text"
              value={newKey}
              onChange={(event) => setNewKey(event.target.value)}
              placeholder="Website key (e.g. github.com)"
            />
            <input
              className={styles.input}
              type="text"
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              placeholder="Username"
            />
            <input
              className={styles.input}
              type="text"
              value={newValue}
              onChange={(event) => setNewValue(event.target.value)}
              placeholder="Password value"
            />
            <button className={styles.button} type="submit">
              Add
            </button>
          </form>

          <input
            className={styles.input}
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by website key"
          />

          <ul className={styles.list}>
            {filteredEntries.length ? (
              filteredEntries.map((entry) => (
                <li key={`${entry.key}-${entry.value}`} className={styles.listItem}>
                  <span className={styles.key}>{entry.key}</span>
                  <span className={styles.value}>{entry.username}</span>
                  <span className={styles.value}>{entry.value}</span>
                </li>
              ))
            ) : (
              <li className={styles.emptyState}>No entries found for this key search.</li>
            )}
          </ul>
        </main>
      )}
    </div>
  );
}
