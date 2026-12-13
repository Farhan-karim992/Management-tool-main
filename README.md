# Farhan EAM Suite — Enterprise CAFM & Asset Management Platform

Production-ready Node.js 24 + PostgreSQL/SQLite Enterprise Asset Management (EAM) and Computer-Aided Facility Management (CAFM) platform with a unified operations UI and offline-capable mobile PWA.

## Enterprise Capabilities (`v1.1.0`)
- **Dual Database Engine (PostgreSQL + SQLite):** Runs zero-config on SQLite locally or switches automatically to pooled **PostgreSQL** (`pg`) when `DATABASE_URL` is configured.
- **S3 / Cloud Photo Attachments:** Pure AWS SigV4 upload/retrieval for AWS S3, Cloudflare R2, and MinIO (`S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`), with local disk fallback (`data/uploads`) and inline before/after galleries inside Work Orders and Assets.
- **Background Cron, Email & WhatsApp SLA/PM Scheduler:** Automatically generates Work Orders for overdue Preventive Maintenance schedules, escalates SLA Warning / Breach Service Requests, and dispatches alerts via SMTP / Resend Email, Meta WhatsApp Cloud API, or Webhooks with a live Outbox audit table.
- **Enterprise SSO (Microsoft Entra ID / OIDC PKCE):** OpenID Connect Authorization Code + PKCE (`S256`) + JWKS RSA ID-token verification with Just-In-Time (JIT) user provisioning and live Admin SSO configuration.
- **Offline Mobile PWA:** Installable web manifest (`manifest.webmanifest`), Service Worker shell caching (`sw.js`), and IndexedDB offline mutation queue (`offline.js`) that queues field technician updates when signal drops and auto-syncs upon reconnect.
- **Full CAFM & EAM Core:** Multi-site Start Center, interactive SVG Spatial floor plans, Room Reservations (with conflict detection), Real Estate Leases, QR public service requests, Asset Hierarchy, CBM Meters, Job Plans, Routes, Graphical Scheduler, LOTO safety gate, Purchasing/Inventory, and CSV exports.

## Mid-Size Maintenance Company Test Accounts (26 Employees · Default password: `Farhan@2026` or `ADMIN_PASSWORD`)

### Maintenance Leadership & Admins (`MAXADMIN`)
| Username | Name | Role / Trade Title | Site Scope |
|---|---|---|---|
| `admin` | Farhan Karim | EAM & CAFM System Administrator | All Sites |
| `ops.dir` | Khalid Al-Mansoor | Director of Maintenance Operations | All Sites |
| `hse.mgr` | Tariq Al-Zahrani | HSE & LOTO Compliance Manager | All Sites |
| `contract.dir` | Reem Al-Saud | O&M Contracts & SLA Director | All Sites |

### Maintenance Planners, Site Supervisors & Reliability Engineers (`PLANNER`)
| Username | Name | Role / Trade Title | Site Scope |
|---|---|---|---|
| `planner` | Nadia Al-Harbi | Senior Maintenance & Space Planner | All Sites |
| `supv.mech` | Faisal Al-Ghamdi | Mechanical Maintenance Supervisor | `JUBAIL-01` |
| `supv.mep` | Layla Al-Otaibi | HVAC & MEP Site Supervisor | `RIYADH-HQ` |
| `rel.eng` | Omar Hassan | Reliability & Vibration Engineer | All Sites |
| `turnaround` | Youssef Nasser | Shutdown & Preventive Maint. Lead | `JUBAIL-01` |
| `qa.insp` | Majid Al-Enazi | QA/QC Maintenance Inspector | All Sites |

### Field Maintenance Technicians & Trade Specialists (`TECHNICIAN`)
| Username | Name | Role / Trade Title | Site Scope |
|---|---|---|---|
| `tech` | Bilal Raza | Lead Mechanical & Reliability Tech | `JUBAIL-01` |
| `tech.hvac` | Sami Al-Harbi | Senior Chiller & HVAC Technician | `JUBAIL-01` |
| `tech.elec` | Ahmed Al-Qahtani | MV/LV Electrical & Switchgear Tech | `JUBAIL-01` |
| `tech.boiler` | Mansoor Ali | Boiler, Steam & Pipefitting Tech | `JUBAIL-01` |
| `tech.weld` | Adel Al-Sharif | Fabrication & Mechanical Fitter | `JUBAIL-01` |
| `tech.crac` | Hassan Al-Mutairi | Precision CRAC & Chilled Water Tech | `RIYADH-HQ` |
| `tech.bms` | Kareem Darwish | BMS, Controls & Instrumentation Tech | `RIYADH-HQ` |
| `tech.gen` | Waleed Al-Harthy | Standby Generator & UPS Technician | `RIYADH-HQ` |

### MRO Storeroom, Tool Crib & Procurement (`STOREROOM`)
| Username | Name | Role / Trade Title | Site Scope |
|---|---|---|---|
| `storeroom` | Tariq Mahmood | Materials & Procurement Lead | All Sites |
| `buyer.parts` | Huda Al-Dosari | MRO Spare Parts Buyer | All Sites |
| `clerk.tool` | Ziad Al-Shammari | Jubail Tool Crib & Material Clerk | `JUBAIL-01` |

### Control Room Operators, Watch Leads & PTW Coordinators (`REQUESTER`)
| Username | Name | Role / Trade Title | Site Scope |
|---|---|---|---|
| `occupant` | Sarah Jenkins | Client Site Liaison | `RIYADH-HQ` |
| `ops.control` | Fahad Al-Dossary | Plant Control Room Operator | `JUBAIL-01` |
| `shift.lead` | Nasser Al-Ajmi | Night Shift Maintenance Watch Lead | `JUBAIL-01` |
| `client.ryd` | Rania Khoury | Client Facility Representative | `RIYADH-HQ` |
| `safety.off` | Amal Al-Farsi | Site Permit-to-Work (PTW) Coordinator | `RIYADH-HQ` |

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
