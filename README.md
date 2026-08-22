# InWisible

Hide a secret message inside ordinary-looking text using invisible (zero-width)
Unicode characters — then reveal it again. Built with Next.js (App Router),
React, and TypeScript.

## How it works

The secret is UTF-8 encoded and expanded to bits. Each bit is written as an
invisible character (`U+200B` / `U+200C`) preceded by a sentinel (`U+2060`), and
the payload is appended to your visible cover text. The output looks identical to
the cover text but carries the hidden message, which the reveal step extracts and
decodes. Encoding and decoding live in `app/lib/steganography.ts` and are served
through the `POST /api/message` route.

## Getting started

```bash
npm ci        # install dependencies (uses package-lock.json)
npm run dev   # start the dev server on http://localhost:3000
```

Then open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command            | Description                          |
| ------------------ | ------------------------------------ |
| `npm run dev`      | Start the development server         |
| `npm run build`    | Production build                     |
| `npm start`        | Serve the production build           |
| `npm run lint`     | Run ESLint                           |
| `npm run typecheck`| Type-check with `tsc --noEmit`       |

## API

`POST /api/message`

Hide a message:

```json
{ "action": "hide", "cover": "See you soon!", "secret": "meet at noon" }
```

Reveal a message:

```json
{ "action": "reveal", "text": "See you soon!<invisible payload>" }
```

## Cloud Agent environment

`.cursor/environment.json` installs dependencies with `npm ci` and runs the dev
server in a `dev` terminal on port 3000.
