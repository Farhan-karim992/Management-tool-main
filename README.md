# Farhan EAM Suite — Enterprise CAFM & Asset Management Platform

Production-ready Node.js 24 + PostgreSQL/SQLite Enterprise Asset Management (EAM) and Computer-Aided Facility Management (CAFM) platform with a unified operations UI and offline-capable mobile PWA.

## Enterprise Capabilities (`v1.1.0`)
- **Dual Database Engine (PostgreSQL + SQLite):** Runs zero-config on SQLite locally or switches automatically to pooled **PostgreSQL** (`pg`) when `DATABASE_URL` is configured.
- **S3 / Cloud Photo Attachments:** Pure AWS SigV4 upload/retrieval for AWS S3, Cloudflare R2, and MinIO (`S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`), with local disk fallback (`data/uploads`) and inline before/after galleries inside Work Orders and Assets.
- **Background Cron, Email & WhatsApp SLA/PM Scheduler:** Automatically generates Work Orders for overdue Preventive Maintenance schedules, escalates SLA Warning / Breach Service Requests, and dispatches alerts via SMTP / Resend Email, Meta WhatsApp Cloud API, or Webhooks with a live Outbox audit table.
- **Enterprise SSO (Microsoft Entra ID / OIDC PKCE):** OpenID Connect Authorization Code + PKCE (`S256`) + JWKS RSA ID-token verification with Just-In-Time (JIT) user provisioning and live Admin SSO configuration.
- **Offline Mobile PWA:** Installable web manifest (`manifest.webmanifest`), Service Worker shell caching (`sw.js`), and IndexedDB offline mutation queue (`offline.js`) that queues field technician updates when signal drops and auto-syncs upon reconnect.
- **Full CAFM & EAM Core:** Multi-site Start Center, interactive SVG Spatial floor plans, Room Reservations (with conflict detection), Real Estate Leases, QR public service requests, Asset Hierarchy, CBM Meters, Job Plans, Routes, Graphical Scheduler, LOTO safety gate, Purchasing/Inventory, and CSV exports.

## Seeded Mid-Size Company Test Accounts (24 Employees · Default password: `Farhan@2026` or `ADMIN_PASSWORD`)

### Executive & System Admin (`MAXADMIN`)
| Username | Name | Role / Job Title | Site Scope |
|---|---|---|---|
| `admin` | Farhan Karim | EAM & CAFM System Administrator | All Sites |
| `vp.ops` | Khalid Al-Mansoor | VP of Operations & Facilities | All Sites |
| `it.admin` | Reem Al-Saud | Enterprise IT & SSO Administrator | All Sites |
| `hse.director` | Tariq Al-Zahrani | QHSE & Compliance Director | All Sites |

### Facility Managers & Reliability Planners (`PLANNER`)
| Username | Name | Role / Job Title | Site Scope |
|---|---|---|---|
| `planner` | Nadia Al-Harbi | Senior Maintenance & Space Planner | All Sites |
| `fm.jubail` | Faisal Al-Ghamdi | Plant Facility Manager | `JUBAIL-01` |
| `fm.riyadh` | Layla Al-Otaibi | Workplace & Space Manager | `RIYADH-HQ` |
| `rel.eng` | Omar Hassan | Reliability & CBM Engineer | All Sites |
| `proj.lead` | Youssef Nasser | Capital Projects & Turnaround Lead | `JUBAIL-01` |

### Field Technicians & MEP Specialists (`TECHNICIAN`)
| Username | Name | Role / Job Title | Site Scope |
|---|---|---|---|
| `tech` | Bilal Raza | Lead Mechanical & Reliability Tech | `JUBAIL-01` |
| `tech.hvac` | Sami Al-Harbi | Senior HVAC & Chiller Specialist | `JUBAIL-01` |
| `tech.elec` | Ahmed Al-Qahtani | High-Voltage Electrical Tech | `JUBAIL-01` |
| `tech.riyadh` | Hassan Al-Mutairi | Corporate MEP & CRAC Technician | `RIYADH-HQ` |
| `tech.bms` | Kareem Darwish | BMS & Controls Instrument Tech | `RIYADH-HQ` |
| `tech.plumb` | Mansoor Ali | Utilities & Piping Technician | `JUBAIL-01` |

### Procurement, Materials & Warehouse (`STOREROOM`)
| Username | Name | Role / Job Title | Site Scope |
|---|---|---|---|
| `storeroom` | Tariq Mahmood | Materials & Procurement Lead | All Sites |
| `buyer.corp` | Huda Al-Dosari | Spare Parts Procurement Officer | All Sites |
| `clerk.jubail` | Ziad Al-Shammari | Jubail Warehouse Receiving Clerk | `JUBAIL-01` |

### Employees, Occupants & Office Coordinators (`REQUESTER`)
| Username | Name | Role / Job Title | Site Scope |
|---|---|---|---|
| `occupant` | Sarah Jenkins | Building Occupant | `RIYADH-HQ` |
| `hr.coord` | Amal Al-Farsi | HR & Workplace Coordinator | `RIYADH-HQ` |
| `fin.lead` | Rania Khoury | Finance & Lease Operations Analyst | `RIYADH-HQ` |
| `it.support` | Majid Al-Enazi | IT Helpdesk & Server Room Liaison | `RIYADH-HQ` |
| `ops.shift` | Saad Al-Subaie | Plant Control Room Shift Operator | `JUBAIL-01` |
| `reception` | Nora Al-Harthy | Front Desk & Visitor Concierge | `RIYADH-HQ` |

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
