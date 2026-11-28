# Farmlytics

A smart agriculture ecosystem built with **Vite**, **React**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Express**, **Supabase**, and **Google Gemini AI**.

## Folder Structure

```text
farmlytics/
├── public/
│   ├── favicon.ico
│   ├── placeholder.svg
│   └── robots.txt
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ai/            # SaathiAI & VoiceSaathiAI
│   │   ├── auth/          # ProtectedRoute
│   │   ├── marketplace/   # AddProductDialog
│   │   └── ui/            # shadcn/ui primitives
│   ├── hooks/
│   ├── integrations/
│   │   └── supabase/      # Supabase client & database types
│   ├── lib/
│   ├── pages/
│   ├── services/          # Centralized API services (AI, etc.)
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── supabase/
│   ├── functions/
│   │   ├── diagnose-plant/
│   │   └── saathi-ai/
│   ├── migrations/
│   ├── scripts/           # Archived diagnostic/reset SQL scripts
│   └── config.toml
├── server.ts              # Express API & Vite dev server (port 3000)
├── .env.example
├── index.html
├── package.json
└── vite.config.ts
```

## Required API Keys / Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your environment):

- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Your Supabase anon/publishable key
- `VITE_SUPABASE_PROJECT_ID` — Your Supabase project ID (optional)
- `GEMINI_API_KEY` — Server-side Google Gemini API key (powers Saathi AI & Plant Diagnosis via `/api/ai/*`)
