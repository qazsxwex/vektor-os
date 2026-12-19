# Vektor OS — Operations, Client, Project & Order Workspace

> **Live Deployed Link:** [https://vektor-os-nu.vercel.app](https://vektor-os-nu.vercel.app) *(Publicly accessible in incognito & on mobile — zero sign-in required)*
>
> **GitHub Repository:** [https://github.com/qazsxwex/vektor-os](https://github.com/qazsxwex/vektor-os)

**Vektor OS** is a dark-mode universal SaaS operations workspace built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **Recharts**, **Framer Motion**, **Zod**, and **Supabase PostgreSQL**. Designed in an Obsidian dark minimalist aesthetic inspired by Linear, Vercel, and Nothing OS Bento dashboards, it gives small businesses, agencies, service teams, and freelancers a single command center to manage clients, projects, orders, line-item checklists, budgets, and executive analytics.

---

## 1. Problem & Target Users

### What problem does Vektor OS solve?
Small operational teams, creative agencies, equipment service crews, logistics coordinators, and independent freelancers frequently scatter client contacts, project deadlines, order statuses, and line-item budgets across disconnected spreadsheets and chat threads. As workload scales, teams lose track of overdue deliverables, miscalculate line-item costs, and lack a real-time executive summary to decide where to intervene first.

**Vektor OS** consolidates client relationship records, workflow execution (Table + Kanban), task-level cost & progress checklists, and live decision analytics in one persistent PostgreSQL-backed web application.

### Who will use it?
- **Small Businesses & Operations Managers** tracking delivery batches, preventive maintenance schedules, and event setups.
- **Agencies & Service Studios** managing client engagements, website redesigns, product launches, and consulting sprints.
- **Freelancers & Independent Contractors** keeping client directories, billable task checklists, and revenue pipelines organized across desktop and mobile (`375px+`).

---

## 2. Core Features

1. **Executive Overview & Decision Analytics (`/`)**
   - **4 Bento KPI Cards:** Total Pipeline Value (Active vs. Realized share), Active Work Items (status breakdown), Overdue & At-Risk Count (live alert badge), and Average Completion Rate (`%` with a 16-segment dot-matrix progress meter).
   - **2 Interactive Recharts Visualizations** with custom dark Obsidian tooltips:
     - *Chart A:* **Value by Workflow Status** (vertical bar chart across Backlog, In Progress, In Review, Completed, Cancelled).
     - *Chart B:* **Value & Volume Concentration** (horizontal bar chart with an instant **By Category / By Client** dimension switcher).
   - **"Needs Attention" Live Triage Panel:** Automatically surfaces overdue and high-priority active deliverables with deadline countdowns, checklist completion bars, and an **instant inline status switcher** so managers can act directly from the dashboard.

2. **Operations Workspace — Dual Data Table & Kanban Board (`/workspace`)**
   - **Table / Kanban Toggle:** Switch seamlessly between a high-density Data Table (responsive stacked Bento cards on mobile `<768px`) and a 5-column Kanban Board grouped by workflow status with per-column value totals.
   - **Live Search, Multi-Filter & Sort:** Real-time search across item code (`VK-104`), title, category, and client organization; combinable filters by status, priority, category, and client; sorting by due date or financial value.
   - **Instant Inline Status Persistence:** Change any item's status directly on a table row or Kanban card (`PATCH /api/work-items/[id]`) with immediate Supabase persistence and toast feedback.
   - **Validated Slide-Over CRUD Drawers & Safe Delete:** Create and edit work items with client- and server-side **Zod** validation (inline field errors for empty titles, negative amounts, invalid dates, or duplicate `VK-###` codes) plus a confirmation modal before deletion.

3. **Item Inspector & Auto-Summed Checklist (`/workspace/[id]` & Slide-Over Drawer)**
   - **Execution Progress & Cost Reconciliation:** Displays linked client & segment, category badge, live due-date countdown, calculated task completion (`%`), and side-by-side comparison of Work Item Budget vs. **Auto-Summed Checklist Cost** (`sum(qty * unit_price)`).
   - **Inline Checklist CRUD & Budget Sync:** Add, toggle (`is_done`), and remove checklist tasks inline with Zod validation—with an automatic or one-click budget sync that updates `work_items.amount` from priced line items.

4. **Clients Directory (`/clients`)**
   - **Bento Grid & Directory Table Views:** Displays every client's organization, primary contact, account segment (`Starter`, `Growth`, `Enterprise`), rolled-up linked item counts (`total` & `active`), and total portfolio value.
   - **Instant Relationship Status Toggle & CRUD:** One-click `Active / Paused` toggle persisted to Supabase, cross-page deep-linking (`View Work Items → /workspace?client=<id>`), and validated slide-over create/edit drawers + safe deletion (`ON DELETE SET NULL` preserves historical work items).

---

## 3. Database Architecture (Supabase PostgreSQL)

Vektor OS uses **3 connected relational tables** in PostgreSQL with foreign-key constraints, check constraints, performance indexes, and Row-Level Security (RLS) policies configured for frictionless public demo testing in incognito or on mobile devices.

```mermaid
erDiagram
    clients ||--o{ work_items : "client_id (ON DELETE SET NULL)"
    work_items ||--o{ checklist_items : "work_item_id (ON DELETE CASCADE)"

    clients {
        uuid id PK
        text name
        text organization
        text contact_label
        text segment "starter | growth | enterprise"
        text status "active | paused"
        timestamptz created_at
    }

    work_items {
        uuid id PK
        text code UK "e.g. VK-101"
        text title
        text category
        text status "backlog | in_progress | review | completed | cancelled"
        text priority "low | medium | high"
        integer amount ">= 0"
        timestamptz due_at
        uuid client_id FK
        timestamptz created_at
    }

    checklist_items {
        uuid id PK
        uuid work_item_id FK
        text title
        integer qty "> 0"
        integer unit_price ">= 0"
        boolean is_done
        timestamptz created_at
    }
```

- **Why `ON DELETE SET NULL` on `work_items.client_id`?** Removing a client from the directory preserves historical financial pipeline records and marks those work items as *Internal / Unassigned*.
- **Why `ON DELETE CASCADE` on `checklist_items.work_item_id`?** Checklist line items belong exclusively to their parent work item and are cleaned up automatically when a work item is deleted.
- **Seed Data (`supabase/seed.sql`):** Populates **5 fictional organizations**, **10 work items** (`VK-101`–`VK-110`) across 6 operational categories and all 5 statuses (using relative `now() +/- interval` timestamps so the 2 overdue high-priority items always trigger realistic risk alerts), and **30 linked checklist line items**. No real personal information is used.

---

## 4. Tech Stack & Code Organization

- **Framework:** Next.js 16 (App Router, TypeScript, React 19)
- **Styling & Motion:** Tailwind CSS v4, Framer Motion, Lucide Icons, `Geist` + `JetBrains Mono` typography
- **Charts:** Recharts (custom dark Obsidian tooltips & responsive containers)
- **Database & Validation:** `@supabase/supabase-js` (PostgreSQL + RLS) & `zod` (dual frontend + REST API validation)

```text
vektor-os/
├── app/
│   ├── api/
│   │   ├── analytics/route.ts          # GET aggregated KPIs, chart series & risk queue
│   │   ├── checklist-items/            # GET, POST, PATCH [id], DELETE [id] + budget sync
│   │   ├── clients/                    # GET (with rolled-up stats), POST, GET/PATCH/DELETE [id]
│   │   └── work-items/                 # GET (search/filter/sort), POST, GET/PATCH/DELETE [id]
│   ├── clients/page.tsx                # Clients Directory (/clients)
│   ├── workspace/
│   │   ├── [id]/page.tsx               # Standalone Item Inspector (/workspace/[id])
│   │   └── page.tsx                    # Workspace Table & Kanban (/workspace)
│   ├── error.tsx                       # Global runtime error boundary
│   ├── globals.css                     # Obsidian palette, hairline borders & spotlight glows
│   ├── layout.tsx                      # Geist + JetBrains Mono fonts, ToastProvider & AppShell
│   ├── not-found.tsx                   # Custom 404 screen
│   └── page.tsx                        # Executive Overview & Analytics (/)
├── components/
│   ├── clients/                        # ClientsDirectory & ClientFormDrawer
│   ├── overview/                       # OverviewDashboard & Recharts AnalyticsCharts
│   ├── shell/                          # Responsive AppShell (desktop sidebar + mobile tab bar)
│   ├── ui/                             # BentoCard, SlideOverDrawer, ConfirmDialog, Toast, Badges
│   └── workspace/                      # WorkspaceView, WorkItemFormDrawer & WorkItemInspector
├── lib/
│   ├── api-utils.ts                    # Structured 400/404/409/500/503 JSON error helpers
│   ├── format.ts                       # Currency, compact axis, date & countdown formatters
│   ├── preview-snapshot.ts             # Read-only seed preview fallback before .env.local setup
│   ├── supabase.ts                     # Safe Supabase client initialization
│   ├── validators.ts                   # Shared Zod schemas & field error extraction
│   └── work-item-utils.ts              # Checklist progress %, overdue check & budget sync
├── supabase/
│   ├── schema.sql                      # Tables, constraints, indexes, grants & public RLS policies
│   └── seed.sql                        # Invented demo data (5 clients, 10 items, 30 checklist tasks)
├── types/index.ts                      # Strict TypeScript domain & API interfaces
└── .env.example                        # Safe environment variable template (no real keys)
```

---

## 5. Local Setup & Supabase Configuration

### Prerequisites
- **Node.js** `20.19+` or `22+` and `npm`
- A free **[Supabase](https://supabase.com)** project

### Step 1 — Clone & Install Dependencies
```bash
git clone https://github.com/qazsxwex/vektor-os.git
cd vektor-os
npm install
```

### Step 2 — Initialize Supabase Database & Seed Data
1. Open your project in the **Supabase Dashboard** and navigate to **SQL Editor → New Query**.
2. Copy and run the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) to create the `clients`, `work_items`, and `checklist_items` tables, indexes, and public demo RLS policies.
3. Open a second query, paste [`supabase/seed.sql`](./supabase/seed.sql), and click **Run** to insert the 5 fictional clients, 10 work items, and 30 checklist tasks.

### Step 3 — Configure Environment Variables
Copy `.env.example` to `.env.local` (note: `.env.local` is gitignored so your keys are never committed):
```bash
cp .env.example .env.local
```
In Supabase Dashboard → **Project Settings → API / Data API**, copy your Project URL and `anon` / `publishable` public key into `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

### Step 4 — Start the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) on desktop or resize to `375px` mobile width in DevTools.

---

## 6. Deploying to Vercel

1. Push your repository to a **public GitHub repository** on your account (verify `git status` never includes `.env.local`).
2. Import the repository at **[vercel.com/new](https://vercel.com/new)**.
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**.
5. Once deployed, test the live Vercel URL in an **incognito / private browser window** and on **your mobile phone**—thanks to the public demo RLS policies in `supabase/schema.sql`, anyone can view, create, edit, filter, and switch statuses immediately without an account wall.
6. Replace the placeholder URL at the top of this `README.md` with your live Vercel link and push the final commit.

---

## 7. AI Tools Used

- **Google Antigravity (Gemini AI Assistant):** Used for full-stack architecture planning, Next.js App Router + TypeScript scaffolding, Obsidian Bento UI refinement, Zod schema authoring, and Supabase SQL schema/seed drafting.
- All database relationships (`clients` → `work_items` → `checklist_items`), REST API error handling (`400`/`404`/`409`/`500`/`503`), Zod validation rules, and UI workflows were reviewed and verified with production Next.js builds and mobile `375px` layout checks.
