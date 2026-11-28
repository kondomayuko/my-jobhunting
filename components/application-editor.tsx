"use client";

import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { postingUrl, statuses, type Application, type Contact, type Letter, type Status } from "../lib/applications";
import { removeApplication, updateApplication } from "../lib/storage";
import { CoverLetter } from "./cover-letter";
import { Dialog, Field } from "./dialog";

const sections = ["Details", "Contacts", "Cover letter"] as const;

export function ApplicationEditor({ application, cv, onEditCv, onClose }: {
  application: Application;
  cv: string;
  onEditCv: () => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<(typeof sections)[number]>("Details");
  const [error, setError] = useState("");
  const { id, company, role, url, status, dateApplied, nextAction, due, notes, contacts, letter } = application;
  const link = postingUrl(url);

  function save(changes: Partial<Application>, letterChanges?: Partial<Letter>) {
    try {
      updateApplication(id, changes, letterChanges);
      setError("");
    } catch {
      setError("Could not save. Check your browser’s storage settings or free up space.");
      throw new Error("Could not save in this browser.");
    }
  }

  function edit(changes: Partial<Application>) {
    try { save(changes); } catch { /* The editor displays the storage error. */ }
  }

  function addContact() {
    edit({ contacts: [...contacts, { id: crypto.randomUUID(), name: "", role: "", channel: "", lastContact: "" }] });
  }

  function editContact(contactId: string, changes: Partial<Contact>) {
    edit({ contacts: contacts.map((contact) => contact.id === contactId ? { ...contact, ...changes } : contact) });
  }

  function deleteApplication() {
    if (!window.confirm(`Delete the application for ${company || "this company"}?`)) return;
    try {
      removeApplication(id);
      onClose();
    } catch {
      setError("Could not delete the application from this browser.");
    }
  }

  return (
    <Dialog title={company.trim() || "Application"} onClose={onClose} wide>
      <div className="editor-nav" role="group" aria-label="Application sections">
        {sections.map((name) => (
          <button key={name} type="button" aria-pressed={name === section} onClick={() => setSection(name)}>{name}</button>
        ))}
      </div>
      <div className="dialog-body">
        {error && <p className="error" role="alert">{error}</p>}
        {section === "Details" && (
          <div className="form-stack">
            <div className="field-grid">
              <Field label="Company"><input value={company} maxLength={160} onChange={(e) => edit({ company: e.target.value })} /></Field>
              <Field label="Role"><input value={role} maxLength={160} onChange={(e) => edit({ role: e.target.value })} /></Field>
            </div>
            <Field label="Posting URL"><input value={url} type="url" inputMode="url" maxLength={2048} onChange={(e) => edit({ url: e.target.value })} placeholder="https://" /></Field>
            {link && <a className="text-link" href={link} target="_blank" rel="noreferrer">Open posting <ArrowUpRight size={15} /></a>}
            {url.trim() && !link && <p className="muted">Use an http:// or https:// posting URL.</p>}
            <div className="field-grid">
              <Field label="Status">
                <select value={status} onChange={(e) => edit({ status: e.target.value as Status })}>
                  {statuses.map((option) => <option key={option}>{option}</option>)}
                </select>
              </Field>
              <Field label="Date applied"><input type="date" value={dateApplied} onChange={(e) => edit({ dateApplied: e.target.value })} /></Field>
            </div>
            <div className="field-grid">
              <Field label="Next action"><input value={nextAction} maxLength={300} onChange={(e) => edit({ nextAction: e.target.value })} /></Field>
              <Field label="Due date"><input type="date" value={due} onChange={(e) => edit({ due: e.target.value })} /></Field>
            </div>
            <Field label="Notes"><textarea rows={4} value={notes} onChange={(e) => edit({ notes: e.target.value })} /></Field>
            <div className="form-footer">
              <small className="muted">Saved in this browser</small>
              <button type="button" className="button button-danger" onClick={deleteApplication}><Trash2 size={16} /> Delete application</button>
            </div>
          </div>
        )}
        {section === "Contacts" && (
          <div className="form-stack">
            {contacts.map((contact, index) => (
              <fieldset className="contact" key={contact.id}>
                <legend>{`Contact ${index + 1}`}</legend>
                <div className="field-grid">
                  <Field label="Name"><input value={contact.name} maxLength={160} onChange={(e) => editContact(contact.id, { name: e.target.value })} /></Field>
                  <Field label="Role"><input value={contact.role} maxLength={160} onChange={(e) => editContact(contact.id, { role: e.target.value })} /></Field>
                  <Field label="Channel"><input value={contact.channel} maxLength={160} onChange={(e) => editContact(contact.id, { channel: e.target.value })} placeholder="e.g. LinkedIn" /></Field>
                  <Field label="Last contact date"><input type="date" value={contact.lastContact} onChange={(e) => editContact(contact.id, { lastContact: e.target.value })} /></Field>
                </div>
                <button type="button" className="button button-danger" aria-label={`Remove contact ${index + 1}`} onClick={() => edit({ contacts: contacts.filter((entry) => entry.id !== contact.id) })}><Trash2 size={16} /> Remove</button>
              </fieldset>
            ))}
            {contacts.length === 0 && <p className="muted">Add the people you want to keep in touch with about this role.</p>}
            <button type="button" className="button button-outline fit" onClick={addContact}><Plus size={17} /> Add contact</button>
          </div>
        )}
        <div hidden={section !== "Cover letter"}>
          <CoverLetter letter={letter} cv={cv} onEditCv={onEditCv} onChange={(changes) => save({}, changes)} />
        </div>
      </div>
    </Dialog>
  );
}
