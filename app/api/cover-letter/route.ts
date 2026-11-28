import Anthropic from "@anthropic-ai/sdk";
import {
  draftingInstructions, maxDraftWords, readLetterRequest, reviewInstructions, wordCount,
  type LetterRequest,
} from "../../../lib/cover-letter.ts";

export const maxDuration = 60;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("Open the tracker to generate a draft.", 403);
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return fail("Send the cover letter inputs as JSON.", 415);
  if (Number(request.headers.get("content-length")) > 400_000) return fail("Shorten the cover letter inputs.", 413);

  let sources: LetterRequest;
  try {
    sources = readLetterRequest(await request.json());
  } catch (cause) {
    return fail(cause instanceof SyntaxError || !(cause instanceof Error) ? "Check the cover letter inputs and try again." : cause.message, 400);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return fail("Claude is not configured. Set ANTHROPIC_API_KEY on the server and restart the app.", 503);

  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 25_000 });
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-4-5";

  async function ask(system: string, content: string, maxTokens: number) {
    const result = await client.messages.create({
      model,
      system,
      messages: [{ role: "user", content }],
      max_tokens: maxTokens,
    }, { signal: request.signal });
    const text = result.content.flatMap((part) => part.type === "text" ? [part.text] : []);
    return result.stop_reason === "end_turn" ? text.join("\n").trim() : "";
  }

  try {
    const draft = await ask(draftingInstructions(sources.language), JSON.stringify(sources), 1600);
    const words = wordCount(draft, sources.language);
    if (!draft || words === null || words > maxDraftWords) {
      return fail("Claude did not return a complete draft under 300 words. Try again.", 422);
    }
    const review = await ask(reviewInstructions(sources.language), JSON.stringify({ sources, draft }), 16);
    if (review !== "PASS") {
      return fail("The draft did not pass the source and style check. Try again or make your notes more specific.", 422);
    }
    return Response.json({ draft }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not reach Claude or complete the draft. Check the server’s Claude configuration and try again.", 502);
  }
}
