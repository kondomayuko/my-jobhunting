import { useSyncExternalStore } from "react";
import type { Application, Letter } from "./applications";

type TrackerData = { applications: Application[]; cv: string };

const key = "job-search-tracker-v1";
const eventName = "job-search-tracker-changed";
const empty: TrackerData = { applications: [], cv: "" };
let snapshot = empty;
let serialized: string | null | undefined;

function getSnapshot() {
  const current = localStorage.getItem(key);
  if (current === serialized) return snapshot;
  snapshot = current ? JSON.parse(current) as TrackerData : empty;
  serialized = current;
  return snapshot;
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}

const unavailable = { applications: [], cv: "" };

function readSnapshot() {
  try {
    return getSnapshot();
  } catch {
    return unavailable;
  }
}

const serverSnapshot = () => empty;

export function useTrackerData() {
  const data = useSyncExternalStore(subscribe, readSnapshot, serverSnapshot);
  return { ...data, storageUnavailable: data === unavailable };
}

function save(update: (current: TrackerData) => TrackerData) {
  const current = getSnapshot();
  const next = update(current);
  if (next === current) return;
  localStorage.setItem(key, JSON.stringify(next));
  window.dispatchEvent(new Event(eventName));
}

export function addApplication(application: Application) {
  save((state) => ({ ...state, applications: [...state.applications, application] }));
}

export function updateApplication(id: string, changes: Partial<Application>, letter?: Partial<Letter>) {
  save((state) => ({
    ...state,
    applications: state.applications.map((item) => {
      if (item.id !== id) return item;
      return { ...item, ...changes, letter: letter ? { ...item.letter, ...letter } : item.letter };
    }),
  }));
}

export function removeApplication(id: string) {
  save((state) => ({ ...state, applications: state.applications.filter((item) => item.id !== id) }));
}

export function saveMasterCv(cv: string) {
  save((state) => ({ ...state, cv }));
}
