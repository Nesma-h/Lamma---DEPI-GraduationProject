# لمّة · Lamma

A platform for tech events in Egypt: hackathons, workshops and meetups. You can find events that match your interests, book a seat or join the waiting list, go with people from your area ("Go Together"), build a hackathon team, and rate an event once it is over. Organizers publish and manage their own events, and only an admin can approve organizer requests or change roles.

- **Front end:** React (Vite) in `client/`
- **Server:** Node.js + Express in `server/`
- **Database:** SQLite, built into Node itself, nothing to install
- **AI:** Gemini (optional; without it the site runs on simple rules)

## Files

- `docs/`: everything written about the project.
  - `docs/Lamma-Project-Documentation.pdf`: the full project documentation in eleven sections: the idea, the problem it solves, goals, users and permissions, core features, technologies, project structure, external integrations, running and testing, scope and limitations, and links.
  - `docs/API-Integration.md`: every external API, what it is used for, where the call lives, how the key is set, and what happens without it.
  - `docs/UI-UX/`: the Figma link, the design notes and the logo.
  - `docs/Infogram/`: the project infographic.

---

## Running it (first time)

You need **Node.js 22.13 or newer** (24 is best), because the database runs on `node:sqlite`, which is built into Node itself. Get it from nodejs.org if you do not have it.

Clone the project, then in a terminal inside the project folder:

```
git clone https://github.com/Nesma-h/Lamma---DEPI-GraduationProject.git
cd Lamma---DEPI-GraduationProject
npm run setup
```

> The first `npm run setup` needs internet, because it downloads the packages.

That command installs everything and creates `server/.env` with fresh passwords for the admin and the demo organizer, and prints them for you.

Then start the site:

```
npm run dev
```

and open **http://localhost:5173**.

The first time the server starts it creates the database and seeds demo data (events, people, teams), so the site is not empty.

### Accounts

| Account | Email | Password |
|---|---|---|
| Admin | `admin@lamma.local` | in `server/.env`, on the line `ADMIN_PASSWORD` |
| Demo organizer | `organizer@lamma.local` | in `server/.env`, on the line `DEMO_ORGANIZER_PASSWORD` |
| Attendee | create a new account from "Log in, then Sign up" | |

> `.env` holds passwords and secrets. Do not commit it and do not send it to anyone. It is already listed in `.gitignore`.

---

## Dependencies

`npm run setup` runs `npm install` in `server/` and in `client/`, so you do not install anything by hand. These are the packages in the two `package.json` files; the lockfiles pin the exact builds.

| Where | Package | Version | Used for |
|---|---|---|---|
| client | `react` | ^18.3.1 | the interface |
| client | `react-dom` | ^18.3.1 | rendering |
| client | `react-router-dom` | ^6.28.0 | the routes and pages |
| client (dev) | `vite` | ^6.0.3 | dev server and build |
| client (dev) | `@vitejs/plugin-react` | ^4.3.4 | JSX and fast refresh |
| server | `express` | ^4.21.2 | the HTTP API |
| server | `bcryptjs` | ^2.4.3 | password hashing |
| server | `jsonwebtoken` | ^9.0.2 | the session cookie |
| server | `cookie-parser` | ^1.4.7 | reading the session cookie |

Runtime: Node.js 22.13 or newer, as `engines` says in the root and in `server/package.json`. Nothing else is needed. The database is `node:sqlite`, so there is no database server to install, and no external service is required to run the site.

---

## Turning on Gemini (free)

1. Go to https://aistudio.google.com/apikey and create an API key.
2. Open `server/.env` and add the key:
   ```
   GEMINI_API_KEY=your-key-here
   ```
3. Stop the server and start it again (`Ctrl+C`, then `npm run dev`).

Once it is on you get:

- **Search in plain language:** "a design workshop in Alexandria this week" becomes filters.
- **Filling the event form:** the organizer pastes an announcement post and the form fills itself.
- **Rating summary:** three takeaways for the organizer from the attendees' comments.
- **"Why does this fit me?":** one sentence explaining why this person completes your team.

Without a key all of these fall back to simple rules, except filling the form from a post.

---

## Event sources from outside

From **the admin dashboard, Overview, event sources**:

| Source | What it needs | What it brings |
|---|---|---|
| **Devpost** | nothing, it works out of the box | online and open hackathons |
| **Kaggle** | `KAGGLE_USERNAME` and `KAGGLE_KEY` from kaggle.com, Settings, API, Create New Token | data competitions |

Imported events open on their own site for registration. To refresh Devpost automatically every few hours, set something like `IMPORT_EVERY_HOURS=12` in `server/.env`.

> The Eventbrite importer also exists on the server (`server/src/importers.js`) and its variables are in `server/.env`, but it is not offered as a source in the admin dashboard, so there is no import button for it.

---

## API integration

Every outside call runs on the server, and the keys stay in `server/.env`, so they never reach the browser.

| API | Used for | Where the call lives | Key |
|---|---|---|---|
| Devpost | importing open and upcoming hackathons | `importDevpost()` in `server/src/importers.js` | none |
| Kaggle | importing data competitions | `importKaggle()` in `server/src/importers.js` | `KAGGLE_USERNAME`, `KAGGLE_KEY`, sent as Basic auth |
| Eventbrite | importing one organization's events (server side only, no button in the dashboard) | `importEventbrite()` in `server/src/importers.js` | `EVENTBRITE_TOKEN`, sent as Bearer, plus `EVENTBRITE_ORG_IDS` |
| Gemini | plain-language search, filling the event form from a post, rating summaries, team fit | `gemini()` in `server/src/ai.js` | `GEMINI_API_KEY`, and `GEMINI_MODEL` if you want a different model |

How it is wired, in short:

- The three importers share `getJSON()`, which sends a 20 second timeout and throws with the real status when a call fails, and `upsert()`, which matches on source and external id, so importing the same source twice never duplicates events.
- Every import run is written to the `import_runs` table and shown on the admin dashboard, with the number of events added and updated, or the error message.
- Each Gemini feature has a fallback except filling the form from a post: search falls back to a keyword dictionary, the rating summary to three built-in points, and the team sentence to a template. The form fill answers 503 when no key is set, and the form says AI is not set up.
- There is no payment provider, no email or SMS service, no outside sign-in provider and no map service. Imported events cannot be booked inside Lamma: the server asks people to register on the event's own site.

The full explanation, with the endpoints, the request shapes, the rate limits and the failure behaviour of each one, is in `docs/API-Integration.md`.

---

## Permissions

| | Attendee | Organizer | Admin |
|---|:-:|:-:|:-:|
| Discover, book, join the waiting list and rate | ✓ | ✓ | ✓ |
| Build a team and go with people from your area | ✓ | ✓ | ✓ |
| Send a request to become an organizer | ✓ | | |
| Publish, edit and manage an event (their own events only) | | ✓ | ✓ (all events) |
| Approve organizer requests, add an organizer by email, change roles | | | ✓ |
| Import from Devpost and Kaggle, hide or delete events | | | ✓ |

---

## Other commands

| Command | What it does |
|---|---|
| `npm start` | builds the interface and runs everything on one port: http://localhost:4000, the way it would run on a real server |
| `npm run reset-db` | deletes the database (stop the server first). Starting it again brings back clean demo data |
| `npm run smoke` | a full test of the API (the server has to be running). It adds test data, so run `reset-db` afterwards if you want it clean again |

---

## Folder structure

```
Lamma---DEPI-GraduationProject/
├─ docs/                   everything written about the project
│  ├─ Lamma-Project-Documentation.pdf   the project documentation
│  ├─ API-Integration.md   the external APIs and how they are wired
│  ├─ UI-UX/               the Figma link, design notes and the logo
│  └─ Infogram/            the project infographic
├─ client/                 the interface (React)
│  ├─ public/img/          hero and event images
│  └─ src/
│     ├─ pages/            Home, EventPage, Tickets, Teams, Profile, Organizer, Admin…
│     ├─ components/       Header, Orbit, the cards, Ticket, EventForm…
│     ├─ lib/              the API wrapper, language and theme, dates
│     └─ styles/           base.css (from the original design) + app.css (additions)
└─ server/                 the server (Node.js)
   ├─ src/
   │  ├─ routes/           auth, events, teams, organizer, admin, ai
   │  ├─ db.js             the tables
   │  ├─ logic.js          waiting list, booking, team chemistry, reliability
   │  ├─ ai.js             Gemini plus the simple fallback
   │  ├─ importers.js      Devpost / Kaggle / Eventbrite
   │  └─ seed.js           the admin account and the demo data
   └─ scripts/             setup, reset-db, smoke
```
