# Aryan-Music

Website for Aryan Music Academy. React (Vite, Tailwind, shadcn/ui) frontend, Express and MongoDB backend, files on Cloudinary.

## Run locally

Needs Node 20.19+ or 22.12+.

```sh
# backend
cd backend
cp .env.example .env   # fill in MongoDB, JWT and Cloudinary values
npm ci
node server.js

# frontend, in a second terminal
cd frontend
cp .env.example .env.local
npm ci
npm run dev            # http://localhost:3000
```

## Tests

Playwright tests in `e2e/` cover login and permissions, the admin pages and the main public pages. GitHub runs them on every pull request.

```sh
cd backend && npm ci && cd ../frontend && npm ci && cd ../e2e && npm ci
npx playwright install chromium   # first time only
npm test                          # npm run test:ui to watch them
```

They use their own throwaway database and fake Cloudinary and music services, so nothing live is touched and no `.env` values are needed.

## Deploy

`npm run build` in `frontend/` writes to `frontend/build/`, as before. The API address is read from `VITE_API_URL` or the older `REACT_APP_API_URL`.

## Music studio (admin only)

`/admin/music` makes songs from lyrics with ACE-Step and lets you split them into instrument tracks, then cut, arrange, record over and mix them on a timeline. The model runs on Modal, not in this repo. Setup: `music-service/README.md`.
