# Job Search

A mobile-friendly application tracker with a Claude cover letter helper.

## Setup

1. Install Node.js 22.18 or newer.
2. Run `npm ci`.
3. Copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY` to your Claude API key. The tracker itself works without a key. Set `ANTHROPIC_MODEL` only if you want to use a model other than Claude Haiku 4.5.
4. Run `npm run dev` and open `http://127.0.0.1:3000`.

The default commands bind to the machine running the app. For phone access, serve the app through an authenticated private HTTPS host or network and open that address on your phone. The Claude key remains on the server. Use the same address and browser to keep accessing that browser’s data.

## Use

- Choose **New application** to start an entry. The board groups applications by status. Updates save as you edit. Next actions with dates are sorted earliest first, followed by undated actions.
- If you received a private starter file, choose **New application → Import from file** to add it to the current browser. The JSON format uses `company`, optional `role` and `url`, and an optional `contacts` list with `name`, `role`, and `channel`.
- Under **Master CV**, paste and save your CV once. In an application’s **Cover letter** tab, enter your three notes, paste the relevant posting text, and choose English or Japanese. Generate, review, edit, and copy your draft.

## Data

Applications, contacts, the CV, and drafts are stored in browser-local storage. The app has no accounts or device sync. Clearing site data removes the saved records. Generation sends the three cover-letter notes, CV, and posting text to the server and Anthropic. The server checks the generated draft against those same sources before returning it. Application contacts, posting URLs, and general notes are excluded from generation.

Keep real CVs, application files, screenshots with private records, and `.env.local` out of Git. Starter files ending in `.private.json` are ignored.

## Checks

Run `npm test`, `npm run typecheck`, and `npm run build`.
