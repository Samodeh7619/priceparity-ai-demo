# PriceParity AI Demo

An isolated copy for practicing coding, debugging, tests, and CI workflows. The frontend and
backend are in `client/` and `server/`. The demo defaults to a local API at
`http://localhost:5000`; production domains, credentials, and Git history are not included.

## Run locally

Requires Node.js 24 or later and a local MongoDB instance (or Docker).

1. In `server/`, copy `.env.example` to `.env`. The included values are placeholders; set
   `MONGO_URI` to your local MongoDB URL if it differs from the default.
2. In `server/`, run `npm install`, then `npm run dev`.
3. In `client/`, copy `.env.example` to `.env`, then run `npm install` and `npm run dev`.

The sample API keys are deliberately invalid. External integrations such as Google sign-in,
OpenAI, Lemon Squeezy, and proxy detection require your own credentials and are not enabled
by the placeholders.

## Tests and build

Run these commands from each package directory:

```powershell
cd server
npm test
npm run typecheck

cd ..\client
npm test
npm run typecheck
npm run lint
npm run build
```

Server tests use an in-memory MongoDB. GitHub Actions runs `npm ci`, the Vitest suites,
type checks, lint, dependency audit, and the client build on pushes and pull requests.

## Configuration

`server/.env.example` and `client/.env.example` list the environment settings. The root
`.env.example` is a reference copy. Local `.env` files are ignored by Git; do not put real
credentials in this demo repository.

The customer-facing privacy page and widget guide are placeholders for local demo use, not
production legal or deployment guidance.
