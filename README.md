# Farhan EAM Suite — Enterprise CAFM & Asset Management Platform

Production-ready Node.js 24 + PostgreSQL/SQLite Enterprise Asset Management (EAM) and Computer-Aided Facility Management (CAFM) platform with a unified operations UI and offline-capable mobile PWA.

## Enterprise Capabilities (`v1.1.0`)
- **Dual Database Engine (PostgreSQL + SQLite):** Runs zero-config on SQLite locally or switches automatically to pooled **PostgreSQL** (`pg`) when `DATABASE_URL` is configured.
- **S3 / Cloud Photo Attachments:** Pure AWS SigV4 upload/retrieval for AWS S3, Cloudflare R2, and MinIO (`S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`), with local disk fallback (`data/uploads`) and inline before/after galleries inside Work Orders and Assets.
- **Background Cron, Email & WhatsApp SLA/PM Scheduler:** Automatically generates Work Orders for overdue Preventive Maintenance schedules, escalates SLA Warning / Breach Service Requests, and dispatches alerts via SMTP / Resend Email, Meta WhatsApp Cloud API, or Webhooks with a live Outbox audit table.
- **Enterprise SSO (Microsoft Entra ID / OIDC PKCE):** OpenID Connect Authorization Code + PKCE (`S256`) + JWKS RSA ID-token verification with Just-In-Time (JIT) user provisioning and live Admin SSO configuration.
- **Offline Mobile PWA:** Installable web manifest (`manifest.webmanifest`), Service Worker shell caching (`sw.js`), and IndexedDB offline mutation queue (`offline.js`) that queues field technician updates when signal drops and auto-syncs upon reconnect.
- **Full CAFM & EAM Core:** Multi-site Start Center, interactive SVG Spatial floor plans, Room Reservations (with conflict detection), Real Estate Leases, QR public service requests, Asset Hierarchy, CBM Meters, Job Plans, Routes, Graphical Scheduler, LOTO safety gate, Purchasing/Inventory, and CSV exports.

## Seeded Company Accounts (Default password: `Farhan@2026` or `ADMIN_PASSWORD`)
| Username | Security Group | Role |
|---|---|---|
| `admin` | `MAXADMIN` | Enterprise System Administrator |
| `planner` | `PLANNER` | Reliability & Space Planner |
| `tech` | `TECHNICIAN` | Field Craft Execution (`JUBAIL-01`) |
| `storeroom` | `STOREROOM` | Materials & Purchasing |
| `occupant` | `REQUESTER` | Occupant & Workplace Self-Service (`RIYADH-HQ`) |

## Quick Start (Local SQLite)
```bash
npm install
npm start
# Runs at http://localhost:3095

# Run automated test suite
npm test
```

## Company Production Deployment (Docker Compose + PostgreSQL 16)
```bash
cp .env.example .env
# Edit SESSION_SECRET, ADMIN_PASSWORD, and optional S3/SMTP/WhatsApp/Entra SSO variables
docker compose up -d --build
```
