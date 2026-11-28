import assert from "node:assert/strict";
import test from "node:test";
import { newApplication, nextActions, postingUrl, readApplicationImport } from "../lib/applications.ts";

test("new applications start Interested and next actions sort by due date", () => {
  const application = newApplication("Example", "Analyst", "");
  assert.equal(application.status, "Interested");
  assert.equal(application.letter.language, "en");
  const dated = [
    { ...application, nextAction: "Later", due: "2027-03-15" },
    { ...application, nextAction: "Undated" },
    { ...application, nextAction: "Soon", due: "2027-03-03" },
    { ...application, nextAction: " ", due: "2027-03-01" },
  ];
  assert.deepEqual(nextActions(dated).map(({ nextAction }) => nextAction), ["Soon", "Later", "Undated"]);
});

test("private imports keep supplied contacts and leave unsupplied fields blank", () => {
  const item = readApplicationImport({ company: "Example", contacts: [{ name: "Example contact", channel: "Email" }] });
  assert.equal(item.company, "Example");
  assert.equal(item.role, "");
  assert.equal(item.contacts[0].channel, "Email");
  assert.equal(item.contacts[0].lastContact, "");
  assert.throws(() => readApplicationImport({ company: "" }), /company/);
  assert.throws(() => readApplicationImport({ company: "Example", url: "javascript:alert()" }), /posting URL/);
  assert.equal(postingUrl("https://example.com/jobs"), "https://example.com/jobs");
});
