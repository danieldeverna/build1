# Recruiting workspace

The accepted November 18, 2026 scope uses no paid AI service. Firm and LinkedIn research are manual. Practice uses answer reveal and self-assessment, with no typed-answer grading.

## Product surfaces

`/recruiting` opens the yellow-accented overview. Its sections are Networking, Applications, Outreach, Calls, Firm information, Technical prep, and Preferences. Desktop navigation includes Recruiting and Daily Brief. The mobile More menu reaches both pages and the existing spaces.

Networking groups contacts by industry, firm, group, and role. Applications are independent records and support several programs and internship years at one firm. Contact edits and application edits do not advance one another.

New contacts receive a timeline-derived outreach draft. Drafts stay inside Jarvis. Copying records a copy action. A sent email requires Gmail evidence or the user's explicit Confirm sent action. Regeneration requires an explicit action and does not run over user edits. Inferred addresses cannot enter the ready-to-copy queue.

Calls persist independently of browser storage. A call can link to an imported calendar event or appear on the private Jarvis calendar. The original Google event remains read-only. Generic preparation questions are editable. A thank-you draft is prepared only after the call is explicitly marked completed.

The morning brief adds recruiting counts, calls, and the next application deadline. Recruiting tasks use the existing Work table. Stable action links prevent duplicate tasks when an action is retried.

## Private imports

The workbook importer accepts XLSX and CSV files. It previews every populated row, retains unmapped information, and requires review before committing. Row types and important mapped values are editable in the preview. Unknown information is retained rather than discarded. Original workbook bytes, including formatting, comments, and hidden content, are retained privately for download from import history. Cell formulas are never executed. Archived ZIP entries have expansion limits.

Reimporting an identical workbook returns its existing batch. Repeated contact/application records do not overwrite later edits. A different workbook can add new records. Ambiguous firm identity, unsupported status labels, merged/grouped layouts, or unusual columns need review in the preview.

Private contact lists, source workbooks, M&I content, mailbox evidence, and credentials must remain outside git. Test fixtures use synthetic people and firms.

The question-bank importer accepts a JSON array with `key`, `category`, `number`, `prompt`, `answer`, and `page`. Optional fields are `sourceUrl`, `resourceUrl`, `document`, and `verified`. IDs are scoped to the source key, including the category and source page when original numbering repeats. Reimport preserves existing questions and reviews. Correct source text can update a question and record that its text was checked against the original guide.

The supplied M&I PDF contains 400 indexed questions across technical and qualitative categories. Its custom-font extraction needs checking in some passages. The private extracted bank flags unclear passages instead of publishing garbled text. It is not a public seed file. Source questions are reviewed against the original edition before treating a passage as verified.

Local preview can import a private bank while Jarvis is stopped:

```bash
node --env-file-if-exists=.env.local scripts/import-question-bank.mjs /absolute/path/to/question-bank.json
```

The command uses the local preview user and on-device database. Outside local preview, use the authenticated importer in the app.

## Gmail and scheduling

Connect Gmail from existing Jarvis Settings, then enable recruiting checks in Recruiting Preferences. This deliberately copies the valid session into an encrypted, user-scoped server record so a scheduler can run without a browser cookie. No Gmail compose, send, archive, trash, or delete operation is introduced.

Initial backfill is bounded to the configured number of days, defaulting to 365. Each run processes one bounded page and stores its continuation. Use Check now / continue backfill to process additional pages. The history baseline is retained across the backfill, then history-based incremental sync applies later changes. Expired history restarts a bounded backfill. Evidence keys prevent duplicate activity. Recent message timestamps determine relationship updates, and explicit status corrections are protected. Uncertain application signals are retained for manual review.

Daily preparation defaults to 8 AM America/New_York. The page catches up a missed run when it opens. To check while the browser is closed, start Jarvis and the separate scheduler:

```bash
npm run dev
```

In a second terminal:

```bash
npm run recruiting:scheduler
```

The scheduler uses a private local token and a protected loopback endpoint. It does not open the on-disk PGlite database from another process. Keep the app and computer running. A sleeping or disconnected computer cannot execute checks. Hosted scheduling requires production PostgreSQL and `RECRUITING_CRON_SECRET`; a managed scheduler can POST to `/api/recruiting/run` with that bearer token. No deployment or external schedule is activated by installing this feature.

Per-user job claims use a database transaction and row lock. Daily runs are deduplicated by Eastern date. Partial and failed runs can resume; expired running leases can be recovered. Edited drafts and manual status corrections survive reruns.

## Verification and operational limits

Run `npm run check`. Domain, repository, and component coverage verifies import reconciliation, duplicate prevention, user isolation, draft preservation, copy versus send, call completion, shared Work tasks, daily-job idempotency, and explicit study assessments.

Live Gmail tests require a connected account. Desktop/mobile browser checks require permission to launch Chromium and bind a local web server. Those checks cannot be claimed when the execution environment blocks them. A build or Git commit is not a deployment.
