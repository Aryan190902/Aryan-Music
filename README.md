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

## Deploy

`npm run build` in `frontend/` writes to `frontend/build/`, as before. The API address is read from `VITE_API_URL` or the older `REACT_APP_API_URL`.

## Music studio (admin only)

`/admin/music` makes songs from lyrics, or makes a backing track for your own vocal, with ACE-Step and lets you split them into instrument tracks, then cut, arrange, record over and mix them on a timeline. The model runs on Modal, not in this repo. Setup: `music-service/README.md`.
