# Bouldering Journal

A personal climbing tracker designed to help boulderers log sessions,
track their sends, and visualize their progress across different gyms.

## Preview

![Bouldering Journal Dashboard](docs/dashboard-preview.png)

## Features

- Session journaling with route-level attempts, notes and beta videos
- Automatic flash, first-send and repeat-send classification
- Gym-specific grades and estimated V-grade comparisons
- Monthly activity, grade distribution and climbing style analytics
- Difficulty-weighted top 100 routes, inspired by osu!'s ranking system
- Searchable sends log with filters for gym, grade, style, hold and result
- Secure authentication and cross-device data synchronization
- Responsive desktop and mobile layouts

## Tech Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Charts: Recharts
- Backend: Supabase (PostgreSQL, Auth and Data API)
- Hosting: Cloudflare Workers Static Assets

## Project Structure

```text
bouldering-journal/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── lib/
│   └── wrangler.jsonc
└── supabase/
    └── migrations/
```

## Getting Started

Clone the repository and install the frontend dependencies:

```bash
git clone https://github.com/verrgod/bouldering-journal.git
cd bouldering-journal/frontend
npm install
```

Create a Supabase project and apply the SQL migrations in
`supabase/migrations/`.

Create `frontend/.env.development.local` with your own project values:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Start the development server:

```bash
npm run dev
```

## Security

User data is isolated using PostgreSQL Row Level Security.
Multi-record journal saves are handled transactionally. The frontend
uses only Supabase's publishable key.

## Status

Currently in private beta. Feedback and improvements are welcome.
