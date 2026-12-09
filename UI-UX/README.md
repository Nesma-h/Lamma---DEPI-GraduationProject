# UI/UX Design · لمّة Lamma

**Figma file:** https://www.figma.com/design/9OHnZgWvX3RKKvTZtZPwpA/%D9%84%D9%85%D9%91%D8%A9?node-id=0-1&m=dev&t=OAdANwaOuvyhsMuw-1

The Figma design was the starting point for the React client. The design tokens (colors, spacing, fonts) are implemented in `client/src/styles/base.css`, and the palette files are in the [`design/`](../design) folder.

<p align="center"><img src="assets/logo.png" width="120" alt="Lamma logo"><br><img src="assets/hero.jpg" width="640" alt="Lamma hero"></p>

## Identity

- **Name:** لمّة (Lamma), the Egyptian word for a friendly get-together.
- **Logo:** three smiling figures in butter yellow, sage green and coral, standing close together (`docs/assets/logo.svg`).
- **Feeling:** calm, warm and earthy rather than cold and technical. Soft beige backgrounds, olive green as the main color, with coral and warm yellow as friendly accents.
- **Language:** Arabic first. The layout flips between **RTL (Arabic)** and **LTR (English)** with one toggle, and the choice is remembered.
- **Themes:** light and dark, using the same tokens.

## Color palette

Defined as CSS variables in `base.css`. Full set in [`design/palette.json`](../design/palette.json).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f4efeb` | `#0e110f` | Page background |
| `--bg2` | `#ebe4de` | `#161b17` | Sections |
| `--card` | `#fffbf8` | `#1b211c` | Cards |
| `--ink` | `#1f3329` | `#fbf8f2` | Main text |
| `--mute` | `#69706a` | `#c9cfc4` | Secondary text |
| `--line` | `#e2d9d2` | `#2f3a32` | Borders |
| `--mat` | `#56735f` | `#8fe0a8` | Primary green |
| `--straw` | `#d4807e` | `#ff8f87` | Coral accent |
| `--butter` | `#dfb779` | `#ffc861` | Warm yellow accent |
| `--sage` | `#c2cbc1` | `#365a40` | Soft green-gray |

Event types have their own color pairs: **hackathon** in green, **workshop** in coral, **talk** in yellow. Avatars use five pastel tones.

## Typography

- Headings and numbers: **Readex Pro**
- Fallback and Arabic body: **IBM Plex Sans Arabic**

## Screens (13 routes)

| Route | Screen |
|---|---|
| `/` | Home: hero, discovery, search |
| `/events` | Event list with filters |
| `/events/:id` | Event details, booking, waitlist, Go Together, rating |
| `/teams` | Hackathon team finder |
| `/tickets` | My tickets |
| `/profile` | Profile and notifications |
| `/organizer` | Organizer dashboard |
| `/admin` | Admin dashboard |
| `/for-organizers` | Landing page for organizers |
| `/about` | About |
| `/login`, `/signup` | Authentication |
| `*` | Not found |

## Main components

| Component | File |
|---|---|
| Header with language and theme switch | `components/Header.jsx` |
| Orbit (animated hero element) | `components/Orbit.jsx` |
| Event list and cards | `components/EventList.jsx` |
| Ticket | `components/Ticket.jsx` |
| Event form (organizer) | `components/EventForm.jsx` |
| Shared UI pieces | `components/ui.jsx` |

## Accessibility and details

- The document `lang` and `dir` change with the selected language.
- Animations respect the user's **reduced motion** setting.
- Error codes from the server are shown as friendly messages in both languages.
- Text and background colors were chosen with high contrast in both themes.
