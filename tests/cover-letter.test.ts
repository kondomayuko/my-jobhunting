import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { POST } from "../app/api/cover-letter/route.ts";
import { wordCount } from "../lib/cover-letter.ts";

const inputs = {
  why: "I want to help users get set up.",
  experience: "I ran three onboarding sessions.",
  contribution: "I would write onboarding guides.",
  cv: "Ran three onboarding sessions.",
  posting: "Studio Example is hiring an onboarding lead.",
};

function request(data: object) {
  return new Request("http://localhost/api/cover-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

test("counts English words and segments Japanese text", () => {
  assert.equal(wordCount("Hello, I can help.", "en"), 4);
  assert.ok((wordCount("研修を担当しました。", "ja") ?? 0) > 1);
});

test("word count can be omitted on browsers without Intl.Segmenter", (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl, "Segmenter");
  assert.ok(descriptor);
  t.after(() => Object.defineProperty(Intl, "Segmenter", descriptor));
  Reflect.deleteProperty(Intl, "Segmenter");
  assert.equal(wordCount("研修を担当しました。", "ja"), null);
});

test("drafting uses only approved sources and rejects failed checks", async (t) => {
  const priorKey = process.env.ANTHROPIC_API_KEY;
  const priorBase = process.env.ANTHROPIC_BASE_URL;
  const calls: { system: string; messages: { content: string }[] }[] = [];
  let draft = "I ran three onboarding sessions and would write onboarding guides.";
  let verdict = "PASS";
  const provider = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    calls.push(payload);
    const answer = payload.max_tokens === 16 ? verdict : draft;
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({
      id: "mock-message", type: "message", role: "assistant",
      content: [{ type: "text", text: answer }],
      stop_reason: "end_turn", stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
  t.after(() => {
    provider.close();
    if (priorKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = priorKey;
    if (priorBase === undefined) delete process.env.ANTHROPIC_BASE_URL;
    else process.env.ANTHROPIC_BASE_URL = priorBase;
  });
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  const address = provider.address();
  assert.ok(address && typeof address === "object");
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${address.port}`;
  delete process.env.ANTHROPIC_API_KEY;

  assert.equal((await POST(request(inputs))).status, 503);
  assert.equal((await POST(request({ ...inputs, why: "  " }))).status, 400);
  assert.equal(calls.length, 0);

  process.env.ANTHROPIC_API_KEY = "test-key";
  const english = await POST(request({ ...inputs, contacts: ["private"] }));
  assert.equal(english.status, 200);
  assert.equal(english.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await english.json(), { draft });
  assert.match(calls[0].system, /in English/);
  assert.deepEqual(JSON.parse(calls[0].messages[0].content), { ...inputs, language: "en" });

  draft = "研修を3回実施しました。";
  const japanese = await POST(request({ ...inputs, language: "ja" }));
  assert.equal(japanese.status, 200);
  assert.deepEqual(await japanese.json(), { draft });
  assert.match(calls[2].system, /in professional, natural Japanese/);
  assert.match(calls[3].system, /must be in Japanese/);

  verdict = "FAIL";
  assert.equal((await POST(request(inputs))).status, 422);
  draft = "word ".repeat(300);
  const callCount = calls.length;
  assert.equal((await POST(request(inputs))).status, 422);
  assert.equal(calls.length, callCount + 1);
});
