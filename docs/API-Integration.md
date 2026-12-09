# API integration · لمّة Lamma

This document explains every outside service the project talks to, where that call lives in the code, how the key is set, and what happens when the key is missing or the call fails. It is written from the source code, not from memory: the file and function names below are the real ones.

Two groups of integrations:

- **Event sources** (`server/src/importers.js`): Devpost and Kaggle. The server pulls events from them into the `events` table, and people register for those events on the source's own site.
- **Gemini** (`server/src/ai.js`): natural-language search, filling the event form from a pasted announcement, rating summaries, and the "why this person fits" sentence.

All of it runs on the server. The browser never calls a third party directly, so no key ever reaches the client. Keys are read from `server/.env`, which is in `.gitignore`, and `server/.env.example` lists every variable with a comment.

| Integration | Code | Called from | Authentication | Environment variables |
|---|---|---|---|---|
| Devpost | `importDevpost` in `server/src/importers.js` | `POST /api/admin/import/devpost` and the optional timer in `server/src/index.js` | none | none |
| Kaggle | `importKaggle` in `server/src/importers.js` | `POST /api/admin/import/kaggle` | HTTP Basic, base64 of `username:key` | `KAGGLE_USERNAME`, `KAGGLE_KEY` |
| Gemini | `gemini()` in `server/src/ai.js` | four features, listed below | `x-goog-api-key` header | `GEMINI_API_KEY`, `GEMINI_MODEL` |

## How a call is made

The two event sources share one helper, `getJSON(url, headers, timeoutMs)` in `server/src/importers.js`:

- it sets a `User-Agent` of `Mozilla/5.0 (compatible; LammaEventsBot/1.0)` and `Accept: application/json`;
- it aborts the request after 20 seconds using an `AbortController`;
- it throws when the response is not OK, with the status and status text, so the error message shown to the admin is the real one.

Every importer writes its result with `upsert()`, which looks for a row with the same `source` and `external_id`: an existing row is updated, a new one is inserted. Importing the same source twice therefore never duplicates events.

Each run is recorded in the `import_runs` table by `runImport()`, with the source, whether it succeeded, how many events were added and updated, and the error message cut to 300 characters. The admin dashboard shows the last result per source.

## Devpost

- **Endpoint:** `GET https://devpost.com/api/hackathons?status[]=upcoming&status[]=open&page=N`, up to three pages; the loop stops early when a page comes back with no hackathons.
- **Key:** none. This is the only source that works on a fresh install.
- **What is read:** `id`, `title`, `url`, `submission_period_dates`, `displayed_location.location`, `themes[].name`, `registrations_count`, `organization_name`, `thumbnail_url`.
- **What is stored:** type `hack`; the dates are parsed from strings such as `Dec 19, 2026 - Jan 18, 2027` by `parseDevpostDates()`; the city becomes `onl` when the location says online, `cai` when it mentions Egypt, Cairo, Alexandria or Giza, and `intl` otherwise; the first four themes become the hackathon tracks; `external_url` is the Devpost page, so the button on the event page sends people there.
- **Automatic refresh:** when `IMPORT_EVERY_HOURS` is set above zero, `server/src/index.js` runs a Devpost import five seconds after the server starts and then every N hours. With `0` or unset, imports only happen from the admin page.
- **If it fails:** the error is stored in `import_runs` and returned to the admin page; the rest of the site is not affected.

## Kaggle

- **Endpoint:** `GET https://www.kaggle.com/api/v1/competitions/list?sortBy=latestDeadline&page=1`.
- **Key:** `KAGGLE_USERNAME` and `KAGGLE_KEY`, from kaggle.com → Settings → API → Create New Token. The importer builds `Basic base64(username:key)` and sends it in the `Authorization` header.
- **What is stored:** type `hack`, city `onl`, venue `Kaggle`, the deadline as the end date, the reward and description in the text, the tags through the keyword map, and the competition URL as `external_url`. Competitions whose deadline is missing or already past are skipped.
- **If the key is missing:** the importer throws before making any request, with the message that says which two variables to set. `IMPORTERS.kaggle.ready()` in `server/src/importers.js` returns false in that case, so the admin overview marks the source as not ready.

## Gemini

- **Endpoint:** `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, where the model comes from `GEMINI_MODEL` and defaults to `gemini-2.5-flash`.
- **Key:** `GEMINI_API_KEY`, sent in the `x-goog-api-key` header. A free key comes from aistudio.google.com/apikey.
- **Request shape:** one user message, `generationConfig` with a temperature per feature and `responseMimeType: "application/json"`, a 15 second timeout, and code fences stripped before `JSON.parse`. A non-OK response throws with the status and the first 200 characters of the body.
- **Safety of the output:** the model never writes to the database directly. Every field it returns is checked against the project's own lists (`KINDS`, `CITIES`, `TAGS`, `TEAM_ROLES` in `server/src/constants.js`) and against length limits before it is used, so an unexpected value falls back to a default instead of being stored. User text is cut before it is sent (300 characters for a search, 6000 for an announcement, up to 80 comments of 300 characters for a rating summary).

The four features and what each does without AI:

| Feature | Function | Route | Without a key, or if the call fails |
|---|---|---|---|
| Search in plain language ("a design workshop in Alexandria this week") | `parseSearch()` | `POST /api/ai/search` (public, 20 requests a minute per IP) | `parseSearchRules()` turns the same sentence into filters with an Arabic and English keyword dictionary, and the response says `engine: "rules"` |
| Fill the event form from a pasted announcement | `extractEvent()` | `POST /api/organizer/ai/extract` (organizer only, 8 requests a minute) | No rule-based fallback. The route answers 503 `ai_off` and the form shows that AI is not set up on the server |
| Three takeaways from the attendee ratings | `summarizeRatings()` | `GET /api/organizer/events/:id/stats` | Three built-in points: the average, how many rated 4 or 5 against 2 or less, and how many written comments there are. The AI path also needs at least two written comments |
| Why this person fits my team | `teamWhy()` | `POST /api/ai/team-why` (signed in, 20 requests a minute) | A template sentence built from the person's role, the skills you share and whether you are on the same track |

`GET /api/ai/status` and the `ai` flag in `GET /api/meta` tell the client whether AI is on, so the interface can hide or disable those parts instead of failing at the last step.

## What is not integrated

So a reviewer does not go looking for it:

- **No payment provider.** Booking is free and no card data is collected or stored anywhere.
- **No email or SMS service.** Notifications are rows in the database, shown inside the app only.
- **No outside authentication provider.** Sessions are the project's own JWT in an httpOnly cookie, and passwords are hashed with bcryptjs.
- **No maps or geocoding.** "Go Together" uses the residential areas defined in `server/src/constants.js`.
- **Imported events cannot be booked inside Lamma.** `server/src/logic.js` refuses the registration with the code `external` and the message that asks the person to register on the event's own website.
- **The demo data is local.** `server/src/seed.js` creates it, nothing is downloaded.

## Adding another source

1. Write an `importX()` function in `server/src/importers.js` that returns `{ added, updated }` and reuses `getJSON()` and `upsert()`.
2. Add it to the `IMPORTERS` object with a `ready()` check and the list of variables it needs.
3. Add its variables to `server/.env.example` with a comment on where to get them.
4. Nothing else: `POST /api/admin/import/:source` validates the source against `Object.keys(IMPORTERS)`, so the route accepts the new one immediately.

## Variables at a glance

| Variable | Used by | Required |
|---|---|---|
| `GEMINI_API_KEY` | Gemini features | No. Without it the site works with the fallbacks above |
| `GEMINI_MODEL` | Gemini | No, defaults to `gemini-2.5-flash` |
| `KAGGLE_USERNAME`, `KAGGLE_KEY` | Kaggle importer | No, but the Kaggle import does not run without them |
| `IMPORT_EVERY_HOURS` | Devpost timer | No, `0` means imports only from the admin page |
