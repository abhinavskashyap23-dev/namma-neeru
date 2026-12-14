# Namma Neeru (ನಮ್ಮ ನೀರು)

Book a private water tanker in Bengaluru at or below the official price cap, and report overcharging with proof. Built with MongoDB, Express, React and Node.js.

- **Citizens** check prices, book tankers, confirm delivery with a code and report what they paid.
- **Operators** take nearby jobs at a price that cannot exceed the cap.
- **Officials** verify operators, decide complaints and set price caps.
- **Admins** manage accounts and read the audit log.

Paying more than the agreed price opens a case for officials automatically.

## Run it

You need Node.js 22 or newer.

```
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. With no `MONGODB_URI`, the app uses a temporary in-memory database filled with demo data. Demo accounts are `citizen@`, `operator@`, `official@` and `admin@demo.neeru.in`. Their password is `SEED_PASSWORD` in `.env`.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | 46 API tests |
| `npm run test:e2e` | 13 browser tests, which also refresh the screenshots (needs Chrome or Edge) |
| `npm run demo` | Records the demo video |
| `npm run docs` | Rebuilds the documentation and form answers from `docs/team.json`. Names and USNs go in `docs/team.private.json`, which git ignores |

## Deploy

1. Create a free MongoDB Atlas cluster, a database user, and network access from `0.0.0.0/0`.
2. Push this repository to GitHub.
3. In Render, choose **New > Blueprint** and select the repository. `render.yaml` holds the settings.
4. Enter `MONGODB_URI` and a new `SEED_PASSWORD` when asked.

## Folders

| Folder | Contents |
| --- | --- |
| `server/src` | API: routes, models, middleware, services |
| `server/tests` | API tests |
| `client/src` | React app |
| `e2e` | Browser tests and demo recorder |
| `docs` | Source of the documentation, screenshots and test results |
| `submission` | Files to hand in |

A student project. Not run by BWSSB or the district administration.
