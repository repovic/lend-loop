# LendLoop

> **Borrow what you need. Lend what you don't.**

A neighborhood tool-lending board built with **Next.js (App Router)**, **Clerk**, **Convex**, **TypeScript**, and **self-hosted n8n** for signed, idempotent workflow automation.

---

## Architecture

```
┌──────────────────────┐       Clerk JWT        ┌──────────────────────────┐
│  Next.js App Router  │ ─────────────────────► │         Convex           │
│  (Browse + Routes)   │ ◄───────────────────── │  Queries / Mutations /   │
└──────────────────────┘    Real-time Queries   │  Server-side RBAC        │
                                                └───────┬──────────▲───────┘
                                                        │          │
                                  Signed POST           │          │ Signed GET /
                                  (HMAC-SHA256)         │          │ Idempotent POST
                                                        ▼          │
                                                ┌──────────────────┴───────┐
                                                │      n8n (Docker)        │
                                                │  - Request Notification  │
                                                │  - Overdue Reminders     │
                                                │  - Error Handler         │
                                                └──────────────────────────┘
```

### Key Components

- **Frontend (`src/app`, `src/components`)**:
    - **Unified Browse View (`src/app/components/browse/`)**: Server-hydrated auth state via Clerk `currentUser()` (`src/app/layout.tsx`) so the navigation shell, greeting, and filters render immediately. Unauthenticated visitors see a read-only list of available tools (no owner details, descriptions, or conditions) with a Clerk `"Sign In to Lend or Borrow"` CTA. Signed-in users get search, category/status filters, `"My Listings"` filtering, a create/edit `ListingSheet`, and a `BorrowDialog` date picker.
    - **Dedicated Routes**: `/requests` (**My Requests** + **Mark Returned**), `/incoming` (**Incoming Requests** + **Approve / Decline / Mark Returned**), and `/admin` (**Admin** moderation, all loans, and **Trusted Lender** toggles), with recent automation activity banners (e.g., _"Overdue reminder sent · 2 days ago"_).
- **Backend (`convex/`)**:
    - `schema.ts`: Tables for `users`, `tools`, `loans`, and `automationEvents`.
    - `lib/auth.ts`: `requireUser` & `requireAdmin` helpers reading verified Clerk JWT identities.
    - `tools.ts` & `loans.ts`: Server-side RBAC enforcement (ownership checks for edits/deletes/approvals, admin-only moderation and `Trusted Lender` badge management).
    - `notifications.ts` & `http.ts`: Bidirectional HMAC-SHA256 signed webhooks and HTTP endpoints.
- **Automation (`n8n/workflows/`, `docker-compose.yml`)**:
    - `request-notification.json`: Receives signed Convex webhook on borrow request creation/status change and notifies the relevant user with minimized fields.
    - `overdue-reminders.json`: Daily schedule fetching overdue loans from Convex, notifying borrowers, and posting idempotent write-backs.
    - `error-handler.json`: Global error trigger logging visible failure alerts so runs never fail silently.

---

## Security & Data-Minimization Decisions

1. **Unauthenticated Data Minimization**: `tools:getAll` projects only `{ _id, name, category, isTrustedLender, isAvailable, isOwn }` when unauthenticated. Owner names, email addresses, descriptions, conditions, and user IDs are never returned to unauthenticated callers.
2. **Server-Side RBAC (Never UI-Only)**: Every Convex query/mutation validates `ctx.auth.getUserIdentity()`. Users can only edit/delete their own listings and approve/decline/return loans they are party to. Admin actions (`tools:remove` on any listing, `loans:getAll` without `borrowerId`/`lenderId` filters, `users:update` for `isTrustedLender`) enforce `UserRole.ADMIN` in Convex.
3. **Bidirectional HMAC-SHA256 Signing + Replay Protection**:
    - Every request between Convex and n8n includes `X-LendLoop-Timestamp` and `X-LendLoop-Signature` (`sha256=HMAC(secret, "${timestamp}.${payload}")`).
    - Both sides verify signatures using constant-time comparison and reject timestamps older than 5 minutes.
4. **Payload Minimization in Webhooks**: Convex sends n8n only the fields required to compose the notification (`toolName`, `status`, `recipientName`, `recipientEmail`, `actorName`, `startDate`, `endDate`), never `clerkId` or internal user records.
5. **Idempotent Write-Backs & Visible Error Handling**:
    - Overdue reminder write-backs include an `idempotencyKey` (`overdue_reminder:{loanId}:{YYYY-MM-DD}`) indexed in `automationEvents`, so retries never create duplicate records or double-increment `reminderCount`.
    - HTTP nodes use `retryOnFail` (3 tries) and route failures to `LendLoop - Error Handler`.
6. **No Secrets in Code or Workflow JSON**: All secrets live in `.env.local` / Convex environment variables / Docker environment variables.

---

## Local Setup

### 1. Prerequisites

- Node.js 20+, `pnpm`
- Docker & Docker Compose
- Free [Clerk](https://clerk.com) and [Convex](https://convex.dev) accounts

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Generate a 32-byte HMAC secret:

```bash
openssl rand -hex 32
```

In **Clerk Dashboard**:

1. Create an application and copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` into `.env.local`.
2. Create a JWT Template named **`convex`** and copy its Issuer URL into `CLERK_JWT_ISSUER_DOMAIN`.

### 4. Start Convex & Sync Env Vars

```bash
npx convex dev
```

Set the backend environment variables in Convex (Dashboard → Settings → Environment Variables, or via CLI):

- `CLERK_JWT_ISSUER_DOMAIN`
- `ADMIN_EMAILS` (comma-separated admin emails)
- `N8N_WEBHOOK_URL` (`http://localhost:5678/webhook/lendloop-request-event`)
- `N8N_WEBHOOK_SECRET` (same 32-byte hex secret from `.env.local`)

_(Optional)_ Promote an existing user to admin via CLI:

```bash
npx convex run users:promoteAdmin '{"emailAddress":"you@example.com"}'
```

### 5. Start n8n (Docker) & Import Workflows

```bash
docker compose --env-file .env.local up -d
```

1. Open `http://localhost:5678` and finish the local n8n owner setup.
2. Import the three workflows from `n8n/workflows/`:
    - `error-handler.json` (activate first)
    - `request-notification.json` (activate)
    - `overdue-reminders.json` (activate)

### 6. Start Next.js

```bash
pnpm dev
```

Open `http://localhost:3000`.

---

## What I Would Change for Production

1. **Managed Secrets & Key Rotation**: Store `N8N_WEBHOOK_SECRET` in a secrets manager (AWS Secrets Manager / Doppler) and support dual-secret verification windows for zero-downtime key rotation.
2. **Real Notification Delivery**: Wire the n8n notification nodes to an authenticated email/SMS/Slack provider (e.g., Resend / Postmark / SES) via n8n Credentials, with bounce/complaint webhooks.
3. **Clerk Webhook Sync**: Add a verified Clerk webhook (`svix`) to sync user profile updates and handle account deletions cleanly.
4. **Rate Limiting & Abuse Prevention**: Add per-user rate limiting on borrow requests and listing creation, plus input sanitization and image upload scanning if tool photos are added.
5. **Observability & Alerting**: Forward n8n `Error Handler` events to Slack/PagerDuty and ship Next.js/Convex logs to Datadog/Sentry.
6. **Production Hosting**: Deploy Next.js to Vercel, Convex to a production deployment, and run n8n behind TLS (e.g., reverse proxy with HTTPS) with a dedicated Postgres database instead of SQLite.
