import { Job } from './types';
import { sampleJobs } from './data';

const sessionKey = 'my-jobhunting-session';
const dataPrefix = 'my-jobhunting-data:';

export function loadSession(): string | null {
  return localStorage.getItem(sessionKey);
}

export function saveSession(email: string) {
  localStorage.setItem(sessionKey, email);
}

export function clearSession() {
  localStorage.removeItem(sessionKey);
}

export function loadJobs(email: string): Job[] {
  const raw = localStorage.getItem(`${dataPrefix}${email}`);
  if (!raw) return sampleJobs;

  try {
    const parsed = JSON.parse(raw) as Job[];
    return Array.isArray(parsed) ? parsed : sampleJobs;
  } catch {
    return sampleJobs;
  }
}

export function saveJobs(email: string, jobs: Job[]) {
  localStorage.setItem(`${dataPrefix}${email}`, JSON.stringify(jobs));
}
