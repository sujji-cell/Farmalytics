# Farmlytics — Smart Agriculture Ecosystem

Farmlytics is a full-stack agricultural intelligence, commerce, and community platform built to connect **farmers, wholesale buyers, and consumers**. It brings together AI-powered crop disease inspection, a multilingual farming assistant, real-time Indian APMC mandi price analytics, a direct-from-grower marketplace, a topic-driven community forum, and instant peer-to-peer messaging in a low-glare, eye-friendly agricultural interface.

---

## Table of Contents

- [Introduction](#introduction)
- [Features](#features)
- [Tools & Technologies Used](#tools--technologies-used)
- [Folder Structure](#folder-structure)
- [Frontend Routes](#frontend-routes)
- [API Routes & WebSocket Protocol](#api-routes--websocket-protocol)
- [Database & Storage Architecture](#database--storage-architecture)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)

---

## Introduction

Smallholder farmers and regional buyers often rely on fragmented tools for crop diagnostics, mandi price tracking, agricultural advice, and direct trade. **Farmlytics** unifies these workflows into a single responsive web application:

- **Growers** can diagnose crop leaf infections with calibrated confidence & severity scoring, track historical mandi rates to time their sales, list harvest produce with photos, and discuss field practices with peers.
- **Wholesalers & Consumers** can browse local harvest listings, initiate live order inquiries with sellers, discover verified members across districts, and exchange real-time messages.
- **Built for Everyday Field Use**: Features a calm **Night Soil & Forest Canopy** dark theme by default (with a one-click Light/Dark toggle in the top navbar), multilingual support (**English, Hindi, and Hinglish**), and hands-free voice guidance.

---

## Features

### 1. AI Plant Disease Diagnosis (`/diagnosis`)
- Upload or capture a crop/leaf photo for structured vision analysis via Google Gemini (`@google/genai`).
- Returns scannable, farmer-friendly sections: **Overview**, **Key Symptoms**, **Immediate Actions**, **Organic vs. Chemical Treatments** (with dosages and waiting periods), **Prevention**, and **Recovery Timeline**.
- Computes a **calibrated confidence score and severity rating** (`Healthy`, `Mild`, `Moderate`, `Severe`) derived from observable visual sub-metrics (image clarity, symptom match, severity visibility, and ambiguity penalty).
- Persists diagnostic history and uploaded leaf images per user in Supabase.

### 2. Saathi AI — Structured Chat & Voice Assistant
- Accessible from any workspace page in the top navbar.
- Delivers clean, structured answers organized with headings, bulleted/numbered steps, bold labels, and highlighted **Quick Tip** callouts (zero raw markdown clutter), with one-click copy and conversation reset.
- Supports **English, Hindi, and Hinglish** covering crop care, seasonal planning (Kharif/Rabi/Zaid), pest management, mandi strategies, and Indian government schemes (`PM-KISAN`, `PMFBY`, `KCC`, Soil Health Card).
- Includes **VoiceSaathiAI** using the Web Speech API for hands-free voice questions and spoken responses.

### 3. Live Market Analysis & D3 Market Trend Chart (`/market-analysis`)
- Streams live Indian APMC mandi prices from the Government of India **AGMARKNET / OGD API** (`api.data.gov.in`) with an automatic live AGMARKNET mirror fallback and server-side caching.
- Interactive **D3.js Market Trend** line chart displaying historical modal prices, daily min–max price bands, a dashed period average reference line, peak price markers, crosshair tooltips, and an **Optimal Selling Window** signal (`Optimal Selling Window`, `Steady Market`, or `Below Average — Consider Holding`).
- Filterable by state, district, commodity, timeframe (`30D`, `60D`, `90D`, `All`), and unit (`₹/kg` or `₹/quintal`).

### 4. Direct Farmer Marketplace (`/marketplace`)
- Growers can list fresh seasonal produce with category, quantity, unit, price, description, and **product photo uploads** (both during listing creation and inline updates on existing cards).
- Live search and category filtering.
- One-click **Order Inquiry** button automatically creates a direct conversation with the seller, sends a prefilled product inquiry, triggers a real-time notification for the seller, and opens the live chat thread.

### 5. Real-Time Messaging & Navbar Notification Center (`/messages`)
- Hybrid real-time engine combining a dedicated **Express WebSocket hub (`/ws`)** with **Supabase PostgreSQL & Realtime** persistence.
- Features instant two-way message delivery, **online presence dots**, **live typing indicators**, **read receipts** (`✓` sent / `✓✓` read), unread badges, optimistic sending with rollback, search, and an in-page **New Chat** member picker.
- Global **Notification Bell** in the sticky top navbar tracks unread direct messages and replies to community posts with live toast alerts, All/Unread filtering, persistent "Mark all read", and one-click navigation to the relevant thread.

### 6. Agricultural Community Exchange (`/community`)
- Full-width 12-column forum with a grower header banner, expandable discussion composer (topics, optional crop tag, and **field photo uploads** with lightbox preview), live search, topic filters (`Crop Advice`, `Pest & Disease`, `Market & Mandi`, `Soil & Irrigation`, `Harvest Update`), and sorting (`Latest`, `Most Discussed`, `Saved`).
- Supports threaded peer replies (with real-time notifications to post authors), helpful votes, bookmarks, direct author messaging, and a sticky sidebar displaying live community metrics, online members, and quick field tool links.

### 7. User Directory, Profiles & Farmlytics ID (`/directory`, `/profile/:userId`, `/farmlytics-id`)
- Searchable member directory filterable by role (`Farmer`, `Consumer`, `Wholesaler`), crop types, business focus, and location.
- Editable member profiles with crop tags, bio, contact details, and direct messaging.
- Digital **Farmlytics ID** card for verified growers and buyers.

---

## Tools & Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | React 18, TypeScript 5, Vite 5 (SWC), React Router v6 |
| **Styling & UI System** | Tailwind CSS 3, shadcn/ui (Radix UI primitives), Framer Motion, Lucide Icons, Sonner Toasts |
| **Data Visualization** | D3.js v7 (interactive SVG Market Trend chart), Recharts |
| **State & Data Fetching** | TanStack React Query v5, React Context (`NotificationContext`, `ThemeContext`), React Hook Form, Zod |
| **Backend Server** | Node.js, Express 5, `tsx`, HTTP Server with Vite dev middleware |
| **Real-Time Communication** | Native WebSockets (`ws`) on `/ws` + Supabase Realtime (`postgres_changes`) |
| **Database, Auth & Storage** | Supabase (PostgreSQL, Row-Level Security, Auth, Storage `plant-images` bucket) |
| **AI & Vision** | Google Gemini API via `@google/genai` SDK (server-side proxy) |
| **Market Data Feeds** | Government of India OGD / AGMARKNET Mandi API (`api.data.gov.in`) + AGMARKNET historical mirror |
| **Code Quality** | ESLint 9, TypeScript ESLint, PostCSS, Autoprefixer |

---

## Folder Structure

```text
farmlytics/
├── public/                              # Static public assets (favicon, robots.txt)
├── src/
│   ├── assets/
│   │   └── images/                      # Optimized domain photography & banners
│   ├── components/
│   │   ├── ai/
│   │   │   ├── SaathiAI.tsx             # Structured AI assistant dialog & chat UI
│   │   │   ├── SaathiMessageContent.tsx # Safe structured markdown/section renderer
│   │   │   └── VoiceSaathiAI.tsx        # Web Speech API voice assistant
│   │   ├── auth/
│   │   │   └── ProtectedRoute.tsx       # Authenticated route guard
│   │   ├── community/
│   │   │   └── communityPostFormat.ts   # Topic metadata & structured post serializer
│   │   ├── layout/
│   │   │   ├── AppShell.tsx             # Evergreen sidebar, sticky navbar, theme toggle
│   │   │   ├── BrandMark.tsx            # Farmlytics brand lockup
│   │   │   ├── NotificationBell.tsx     # Live navbar notification popover
│   │   │   └── PublicHeader.tsx         # Public landing & auth header
│   │   ├── marketplace/
│   │   │   ├── AddProductDialog.tsx     # New product form with image upload
│   │   │   └── MarketTrendChart.tsx     # Interactive D3.js historical price chart
│   │   └── ui/                          # 49 shadcn/ui & Radix UI primitives
│   ├── contexts/
│   │   ├── NotificationContext.tsx      # Global WebSocket + Supabase Realtime hub
│   │   └── ThemeContext.tsx             # Dark/Light agricultural theme state
│   ├── hooks/
│   │   ├── use-mobile.tsx               # Responsive viewport hook
│   │   └── use-toast.ts                 # Toast notification state hook
│   ├── integrations/
│   │   └── supabase/
│   │       ├── client.ts                # Browser Supabase client
│   │       ├── server.ts                # Server-side Supabase SSR helper
│   │       └── types.ts                 # Generated PostgreSQL TypeScript types
│   ├── lib/
│   │   └── utils.ts                     # Tailwind class merging utility (cn)
│   ├── pages/
│   │   ├── Index.tsx                    # Public landing page
│   │   ├── Auth.tsx                     # Sign in & registration
│   │   ├── Dashboard.tsx                # Authenticated workspace overview
│   │   ├── PlantDiagnosis.tsx           # AI crop inspection & history
│   │   ├── Marketplace.tsx              # Grower produce listings & order inquiries
│   │   ├── MarketAnalysis.tsx           # Live mandi rates & D3 trend analytics
│   │   ├── Community.tsx                # 12-column agricultural community exchange
│   │   ├── Messages.tsx                 # Real-time 1:1 messaging workspace
│   │   ├── UserDirectory.tsx            # Searchable member directory
│   │   ├── Profile.tsx                  # Member profile view & editor
│   │   ├── FarmlyticsID.tsx             # Digital member identity card
│   │   ├── AboutUs.tsx                  # About Farmlytics
│   │   └── NotFound.tsx                 # 404 fallback page
│   ├── services/
│   │   ├── aiService.ts                 # Client wrappers for /api/ai/*
│   │   ├── marketService.ts             # Client wrappers for /api/market-*
│   │   ├── messagingService.ts          # Conversations, messages & notifications
│   │   ├── profileService.ts            # Profile bootstrap helper (ensureUserProfile)
│   │   ├── storageService.ts            # Supabase Storage uploads (products & community)
│   │   └── index.ts                     # Services barrel export
│   ├── App.tsx                          # Root providers & React Router routes
│   ├── index.css                        # Design tokens (Light & Night Soil Dark themes)
│   └── main.tsx                         # React DOM entry point
├── supabase/
│   ├── functions/                       # Edge Function templates (diagnose-plant, saathi-ai)
│   ├── migrations/                      # Database migration history
│   ├── scripts/
│   │   └── INITIAL_SETUP.sql            # Complete schema, RLS policies, grants & storage setup
│   └── config.toml                      # Supabase project config
├── server.ts                            # Express API, WebSocket (/ws) & Vite server (port 3000)
├── .env.example                         # Required environment variable template
├── index.html                           # HTML entry point & FOUC-free dark theme init
├── package.json                         # Dependencies & npm scripts
├── tailwind.config.ts                   # Tailwind CSS theme & typography config
└── vite.config.ts                       # Vite bundler & path alias (@) config
```

---

## Frontend Routes

| Route | Access | Description |
| :--- | :--- | :--- |
| `/` | Public | Landing page introducing the Farmlytics ecosystem |
| `/about` | Public | Project mission and platform overview |
| `/auth` | Public | Email/password authentication and role registration |
| `/dashboard` | Protected | Personal workspace overview and quick actions |
| `/diagnosis` | Protected | AI plant leaf inspection, structured treatment plan, and past scans |
| `/marketplace` | Protected | Produce listings, photo uploads, category filters, and seller inquiries |
| `/market-analysis` | Protected | Live Indian mandi price table and interactive D3 Market Trend chart |
| `/community` | Protected | Agricultural community forum with topics, field photos, and replies |
| `/directory` | Protected | Member directory filterable by role, crop, and location |
| `/messages` | Protected | Real-time direct messaging (`?conversation=<id>` supported) |
| `/profile/:userId` | Protected | User profile view and inline editing (for own profile) |
| `/farmlytics-id` | Protected | Digital Farmlytics member ID card |

---

## API Routes & WebSocket Protocol

All backend endpoints are served from `server.ts` on port `3000`. Private keys (`GEMINI_API_KEY`, `DATA_GOV_API_KEY`) stay strictly on the server.

### REST Endpoints

#### 1. `GET /api/health`
Checks server availability and backend integration configuration.

- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok",
    "geminiConfigured": true,
    "marketApiConfigured": true
  }
  ```

#### 2. `GET /api/market-prices`
Fetches live Indian APMC mandi prices with 5-minute in-memory caching. Queries `api.data.gov.in` first when `DATA_GOV_API_KEY` is configured and automatically falls back to a live AGMARKNET mirror if unreachable.

- **Query Parameters**:
  | Parameter | Type | Default | Description |
  | :--- | :--- | :--- | :--- |
  | `state` | `string` | `""` | Filter by Indian state (e.g., `Karnataka`, `Maharashtra`) |
  | `district` | `string` | `""` | Filter by district |
  | `commodity` | `string` | `""` | Filter by crop/commodity (e.g., `Tomato`, `Onion`, `Wheat`) |
  | `limit` | `number` | `60` | Max records returned (`1`–`100`) |
  | `offset` | `number` | `0` | Pagination offset |
- **Response (`200 OK`)**: Normalized records array containing `state`, `district`, `market`, `commodity`, `variety`, `grade`, `arrivalDate`, `minPrice`, `maxPrice`, `modalPrice` (per quintal), and `minPricePerKg`, `maxPricePerKg`, `modalPricePerKg`.

#### 3. `GET /api/market-history`
Returns historical daily APMC modal/min/max time-series data for the D3 Market Trend chart along with computed summary metrics and a selling-window signal.

- **Query Parameters**:
  | Parameter | Type | Default | Description |
  | :--- | :--- | :--- | :--- |
  | `state` | `string` | `Karnataka` | Supported state (`Karnataka`, `Maharashtra`, `Uttar Pradesh`, `Punjab`, `Madhya Pradesh`) |
  | `commodity` | `string` | `Tomato` | Crop name |
  | `days` | `number` | `90` | Lookback window (`7`–`365`) |
- **Response (`200 OK`)**: `{ state, commodity, days, totalDays, points, summary, source }` where `summary` includes `latestPrice`, `periodAvg`, `peakPrice`, `lowPrice`, `vsAvgPercent`, `periodChangePercent`, `signal` (`"sell" | "steady" | "hold"`), `signalLabel`, and `signalReason`.

#### 4. `POST /api/ai/saathi`
Proxies multilingual agricultural chat turns to Google Gemini with structured formatting instructions.

- **Request Body**:
  ```json
  {
    "message": "Best organic control for tomato leaf blight?",
    "conversationHistory": [
      { "role": "user", "content": "..." },
      { "role": "assistant", "content": "..." }
    ]
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "response": "### Immediate Action\n- **Remove Infected Leaves:** ..."
  }
  ```

#### 5. `POST /api/ai/diagnose-plant`
Analyzes a plant/leaf image (via base64 data URI or public URL) and returns a structured, calibrated diagnosis.

- **Request Body**:
  ```json
  {
    "imageBase64": "data:image/jpeg;base64,...",
    "mimeType": "image/jpeg"
  }
  ```
  *(Alternatively accepts `{ "imageUrl": "https://..." }`)*
- **Response (`200 OK`)**:
  ```json
  {
    "disease": "Tomato Early Blight",
    "severity": "Moderate",
    "severityScore": 54,
    "confidence": 83,
    "confidenceBreakdown": {
      "imageClarity": 86,
      "symptomMatch": 84,
      "severityScore": 54,
      "note": "Distinct concentric leaf spots clearly visible."
    },
    "summary": "...",
    "symptoms": ["..."],
    "immediateActions": ["..."],
    "organicTreatment": ["..."],
    "chemicalTreatment": ["..."],
    "prevention": ["..."],
    "recoveryTimeline": "7–14 days with consistent treatment",
    "diagnosis": "...",
    "recommendations": "..."
  }
  ```

---

### Real-Time WebSocket Hub (`WS /ws`)

Attached to the same HTTP server on port `3000` with a 30-second ping/pong heartbeat to prune stale connections.

| Event Type | Direction | Purpose |
| :--- | :--- | :--- |
| `auth` | Client → Server | Registers the authenticated `userId` socket and triggers presence broadcast |
| `auth:ok` | Server → Client | Confirms socket registration |
| `presence:sync` | Server → All | Broadcasts `{ onlineUserIds: string[] }` when users connect/disconnect |
| `message:new` | Bidirectional | Relays newly persisted direct messages to recipient sockets & sender's other tabs |
| `messages:read` | Bidirectional | Updates `✓✓` read receipts live and clears unread notification badges |
| `typing` | Bidirectional | Relays live typing status (`isTyping`) to the active conversation partner |
| `comment:new` | Bidirectional | Pushes real-time notification to post authors when someone replies in Community |

---

## Database & Storage Architecture

Powered by **Supabase PostgreSQL** with Row-Level Security (RLS) policies defined in `supabase/scripts/INITIAL_SETUP.sql`:

| Table | Purpose |
| :--- | :--- |
| `public.profiles` | User profiles (`full_name`, `role`, `location`, `phone`, `bio`, `crop_types`, `business_type`, `avatar_url`) |
| `public.products` | Marketplace produce listings with pricing, stock quantity, unit, status, and `image_url` |
| `public.plant_diagnoses` | Saved crop disease inspections (`image_url`, `disease_detected`, `confidence`, `diagnosis`, `recommendations`) |
| `public.community_posts` | Community discussions storing structured post payloads (title, topic, crop tag, body, field photo URL) |
| `public.post_comments` | Threaded peer replies on community discussions (enabled in `supabase_realtime`) |
| `public.conversations` | Unique 1:1 user chat pairs (`participant1_id`, `participant2_id`, `updated_at`) |
| `public.messages` | Persistent direct messages with `read` receipt status (enabled in `supabase_realtime`) |

- **Storage Bucket**: Public `plant-images` bucket organized by folder (`products/<userId>/...`, `community/<userId>/...`, and plant diagnosis scans).

---

## Environment Variables

Copy `.env.example` to `.env` (or `.env.local`) and configure the following keys:

| Variable | Scope | Required | Description |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client | Yes | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client | Yes | Your Supabase anon/publishable key |
| `VITE_SUPABASE_PROJECT_ID` | Client | Optional | Your Supabase project reference ID |
| `GEMINI_API_KEY` | Server | Yes | Google Gemini API key for Saathi AI and Plant Diagnosis |
| `DATA_GOV_API_KEY` | Server | Optional | Free API key from [data.gov.in](https://data.gov.in) for direct AGMARKNET mandi pricing (falls back to live mirror if omitted) |
| `PORT` | Server | Optional | Server port (defaults to `3000`) |

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**
- A **Supabase** project (Auth, PostgreSQL, Storage, and Realtime enabled)
- A **Google Gemini API key**

### Installation & Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/farmlytics.git
   cd farmlytics
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in your Supabase credentials and `GEMINI_API_KEY` (and optionally `DATA_GOV_API_KEY`) inside `.env`.

4. **Initialize Supabase Database & Storage**
   - Open your Supabase Dashboard → **SQL Editor**.
   - Paste and run `supabase/scripts/INITIAL_SETUP.sql` to create all 7 tables, RLS policies, role grants, Realtime publications, and the `plant-images` storage bucket.

5. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express API, WebSocket hub (`/ws`), and Vite dev middleware on port `3000` |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm run start` | Runs the production Node.js server (`server.ts`) serving `dist/` and all `/api/*` + `/ws` routes |
| `npm run lint` | Runs ESLint across the entire TypeScript/React codebase |
| `npm run preview` | Previews the built Vite client bundle locally |
