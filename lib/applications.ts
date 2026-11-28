export const statuses = ["Interested", "Applied", "Interviewing", "Offer", "Rejected"] as const;
export type Status = (typeof statuses)[number];
export type Language = "en" | "ja";

export const limits = {
  cv: 30_000,
  posting: 25_000,
  note: 2_500,
};

export type Contact = {
  id: string;
  name: string;
  role: string;
  channel: string;
  lastContact: string;
};

export type Letter = {
  why: string;
  experience: string;
  contribution: string;
  posting: string;
  language: Language;
  draft: string;
  draftLanguage?: Language;
};

export type Application = {
  id: string;
  company: string;
  role: string;
  url: string;
  status: Status;
  dateApplied: string;
  nextAction: string;
  due: string;
  contacts: Contact[];
  notes: string;
  letter: Letter;
};

export function newApplication(company: string, role: string, url: string): Application {
  return {
    id: crypto.randomUUID(),
    company,
    role,
    url,
    status: "Interested",
    dateApplied: "",
    nextAction: "",
    due: "",
    contacts: [],
    notes: "",
    letter: { why: "", experience: "", contribution: "", posting: "", language: "en", draft: "" },
  };
}

export function nextActions(applications: Application[]) {
  return applications.filter(({ nextAction }) => nextAction.trim()).toSorted((first, second) => {
    return (first.due || "9999-12-31").localeCompare(second.due || "9999-12-31");
  });
}

export function postingUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function dateLabel(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function localToday() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

export function readApplicationImport(value: unknown): Application {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Select a valid application file.");
  }
  const input = value as Record<string, unknown>;
  if (typeof input.company !== "string" || !input.company.trim() || input.company.length > 160) {
    throw new Error("The application file needs a company name of up to 160 characters.");
  }
  const field = (data: Record<string, unknown>, key: string, max = 160) => {
    const entry = data[key];
    if (entry === undefined) return "";
    if (typeof entry !== "string" || entry.length > max) {
      throw new Error(`The application file has an invalid ${key} field.`);
    }
    return entry.trim();
  };

  const url = field(input, "url", 2_048);
  if (url && !postingUrl(url)) throw new Error("The posting URL must begin with http:// or https://.");
  const application = newApplication(input.company.trim(), field(input, "role"), url);
  if (input.contacts === undefined) return application;
  if (!Array.isArray(input.contacts) || input.contacts.length > 30) {
    throw new Error("The application file can contain up to 30 contacts.");
  }
  application.contacts = input.contacts.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error("The application file has an invalid contact.");
    }
    const contact = entry as Record<string, unknown>;
    const name = field(contact, "name");
    if (!name) throw new Error("Each imported contact needs a name.");
    return { id: crypto.randomUUID(), name, role: field(contact, "role"), channel: field(contact, "channel"), lastContact: "" };
  });
  return application;
}
