"use client";

import { ArrowUpRight, BriefcaseBusiness, CalendarDays, FileText, Plus, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  dateLabel, limits, localToday, newApplication, nextActions, postingUrl, readApplicationImport, statuses,
  type Application, type Status,
} from "../lib/applications";
import { addApplication, saveMasterCv, useTrackerData } from "../lib/storage";
import { ApplicationEditor } from "./application-editor";
import { Dialog, Field } from "./dialog";

export function Tracker() {
  const { applications, cv, storageUnavailable } = useTrackerData();
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingCv, setEditingCv] = useState(false);
  const application = applications.find((entry) => entry.id === selected);
  const actions = nextActions(applications);
  const today = localToday();

  function open(item: Application) {
    addApplication(item);
    setAdding(false);
    setSelected(item.id);
  }

  return (
    <>
      <header className="site-header">
        <div className="site-inner">
          <div className="brand"><span className="brand-icon"><BriefcaseBusiness size={19} /></span>Job Search</div>
          <button type="button" className="button button-outline" onClick={() => setEditingCv(true)}>
            <FileText size={17} /> Master CV
          </button>
        </div>
      </header>
      <main className="workspace">
        {storageUnavailable && <p className="error" role="alert">This browser’s saved data is unavailable. Check whether browser storage is enabled.</p>}
        <div className="page-heading">
          <div>
            <h1>Application tracker</h1>
            <p>{applications.length} {applications.length === 1 ? "application" : "applications"}</p>
          </div>
          <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
            <Plus size={19} /> New application
          </button>
        </div>

        <section aria-labelledby="board-heading">
          <h2 id="board-heading" className="section-heading">Board</h2>
          <div className="board">
            {statuses.map((status) => (
              <StatusColumn key={status} status={status} applications={applications.filter((item) => item.status === status)} onSelect={setSelected} />
            ))}
          </div>
        </section>

        <section className="actions" aria-labelledby="actions-heading">
          <h2 id="actions-heading" className="section-heading"><CalendarDays size={21} /> Next actions</h2>
          {actions.length ? (
            <ul className="action-list">
              {actions.map((item) => (
                <li key={item.id}>
                  <button type="button" className="action-row" onClick={() => setSelected(item.id)}>
                    <span className="action-title"><strong>{item.nextAction}</strong><span>{item.company}</span></span>
                    <span className={item.due && item.due < today ? "action-date overdue" : "action-date"}>
                      {item.due ? <time dateTime={item.due}>{dateLabel(item.due)}</time> : "No due date"}
                      {item.due && item.due < today && <span>Overdue</span>}
                    </span>
                    <ArrowUpRight className="row-arrow" size={17} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="actions-empty">Add a next action to an application to see it here.</p>}
        </section>
      </main>

      {adding && <NewApplication onClose={() => setAdding(false)} onAdd={open} />}
      {application && (
        <ApplicationEditor
          key={application.id}
          application={application}
          cv={cv}
          onEditCv={() => setEditingCv(true)}
          onClose={() => setSelected(null)}
        />
      )}
      {editingCv && <MasterCv cv={cv} onClose={() => setEditingCv(false)} />}
    </>
  );
}

function StatusColumn({ status, applications, onSelect }: {
  status: Status;
  applications: Application[];
  onSelect: (id: string) => void;
}) {
  return (
    <section className="column" aria-label={status}>
      <h3 className="column-heading">
        <span className="status-dot" data-status={status} />
        {status}
        <span className="column-count">{applications.length}</span>
      </h3>
      {applications.length ? (
        <ul className="card-list">
          {applications.map((item) => {
            const url = postingUrl(item.url);
            return (
              <li className="card" key={item.id}>
                <button type="button" className="card-button" onClick={() => onSelect(item.id)}>
                  <strong>{item.company.trim() || "Untitled application"}</strong>
                  {item.role && <span>{item.role}</span>}
                </button>
                {url && <a className="card-link" href={url} target="_blank" rel="noreferrer" aria-label={`Open posting for ${item.company} (new tab)`}><ArrowUpRight size={17} /></a>}
              </li>
            );
          })}
        </ul>
      ) : <p className="column-empty">No applications</p>}
    </section>
  );
}

function NewApplication({ onAdd, onClose }: { onAdd: (application: Application) => void; onClose: () => void }) {
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const company = String(data.get("company")).trim();
    const role = String(data.get("role")).trim();
    const url = String(data.get("url")).trim();
    if (!company) return setError("Enter a company name.");
    if (url && !postingUrl(url)) return setError("Use an http:// or https:// posting URL.");
    try {
      onAdd(newApplication(company, role, url));
    } catch {
      setError("Could not save. Check your browser’s storage settings or free up space.");
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 64_000) return setError("Select an application file smaller than 64 KB.");
    let entry: Application;
    try {
      entry = readApplicationImport(JSON.parse(await file.text()));
    } catch (cause) {
      return setError(cause instanceof SyntaxError ? "Select a valid JSON application file." : (cause as Error).message);
    }
    try {
      onAdd(entry);
    } catch {
      setError("Could not save. Check your browser’s storage settings or free up space.");
    }
  }

  return (
    <Dialog title="New application" onClose={onClose}>
      <form className="dialog-body form-stack" onSubmit={submit}>
        <Field label="Company"><input name="company" required autoFocus maxLength={160} /></Field>
        <Field label="Role"><input name="role" maxLength={160} /></Field>
        <Field label="Posting URL"><input name="url" type="url" inputMode="url" maxLength={2048} placeholder="https://" /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-footer">
          <input className="visually-hidden" ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} tabIndex={-1} aria-label="Application file" />
          <button type="button" className="button button-quiet" onClick={() => fileInput.current?.click()}><Upload size={16} /> Import from file</button>
          <button type="submit" className="button button-primary">Add application</button>
        </div>
      </form>
    </Dialog>
  );
}

function MasterCv({ cv, onClose }: { cv: string; onClose: () => void }) {
  const [text, setText] = useState(cv);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      saveMasterCv(text.trim());
      onClose();
    } catch {
      setError("Could not save. Check your browser’s storage settings or free up space.");
    }
  }

  return (
    <Dialog title="Master CV" onClose={onClose}>
      <form className="dialog-body form-stack" onSubmit={submit}>
        <p className="muted">Paste your CV once. It stays in this browser and is shared with Claude when you generate a draft.</p>
        <Field label="CV text"><textarea rows={10} value={text} onChange={(event) => setText(event.target.value)} maxLength={limits.cv} autoFocus /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-footer align-end"><button type="submit" className="button button-primary">Save master CV</button></div>
      </form>
    </Dialog>
  );
}
