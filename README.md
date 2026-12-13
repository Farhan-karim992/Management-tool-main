# Farhan Maximo Suite — Enterprise CAFM & EAM Platform

Zero-dependency Node.js 24 + SQLite Enterprise Asset Management (EAM) and Computer-Aided Facility Management (CAFM) platform built with the IBM Maximo domain model and a modern unified operations UI.

## Core Capabilities
- **Authentication & Company RBAC (`MAXGROUP`):** `scrypt` password hashing, HMAC-SHA256 `HttpOnly` session cookies (`fm_session`), and role-scoped enforcement (`MAXADMIN`, `PLANNER`, `TECHNICIAN`, `STOREROOM`, `REQUESTER`).
- **Multi-Site Start Center & Reporting:** Live KPIs, SLA alerts, work queue, and one-click CSV exports (`/api/export/work-orders.csv`, `/api/export/assets.csv`).
- **CAFM Workplace & Real Estate:**
  - Interactive 2D SVG Spatial & Floor Plan viewer with live occupancy updates
  - Room & Desk Reservations with automatic time-overlap conflict detection (`409`)
  - Real Estate Leases & contract notice-window tracking
  - No-login Public QR Service Request intake (`POST /api/public/qr-sr`) & SLA-driven SR -> WO conversion
- **EAM Maintenance & Storeroom:**
  - Asset Hierarchy & Condition-Based Maintenance (CBM) meter triggers
  - Work Order Tracking with LOTO verification gate, tasks, labor (`LABTRANS`), material usage (`MATUSETRANS`), and Failure Class/Problem/Cause/Remedy reporting
  - Preventive Maintenance (PM), Routes, Job Plans, Graphical Scheduler, and Inventory/PO Receiving

## Seeded Company Accounts (Default password: `Maximo@2026` or `ADMIN_PASSWORD`)
| Username | Security Group | Role |
|---|---|---|
| `admin` | `MAXADMIN` | Enterprise System Administrator |
| `planner` | `PLANNER` | Reliability & Space Planner |
| `tech` | `TECHNICIAN` | Field Craft Execution (`JUBAIL-01`) |
| `storeroom` | `STOREROOM` | Materials & Purchasing |
| `occupant` | `REQUESTER` | Occupant & Workplace Self-Service (`RIYADH-HQ`) |

## Quick Start (Local)
```bash
# Requires Node.js 24+
npm start
# Runs at http://localhost:3095

# Run automated test suite
npm test
```

## Company Deployment (Docker Compose)
1. Copy environment template and set strong secrets:
   ```bash
   cp .env.example .env
   ```
2. Launch with persistent SQLite storage in `./data`:
   ```bash
   docker compose up -d --build
   ```

## Vercel Deployment
`vercel.json` is preconfigured to serve `server.js` and `public/**`. Note that serverless environments use ephemeral `/tmp` storage unless backed by persistent volume/external DB.
