# Forensic Vault – Advanced Digital Forensics & Evidence Management System

An industry-level MCA major project full-stack platform for digital forensics investigations featuring **hash-linked tamper-evident Chain of Custody**, **SHA-256 Duplicate Evidence Detection**, an **AI Investigation Assistant**, **Server-Sent Events (SSE) Real-Time Notifications**, an **Interactive Analytics Dashboard**, **Advanced Search & Cross-Entity Filtering**, **AES-256-GCM Encrypted Backup & Recovery**, and a **Dark / Light Responsive UI**.

---

## Tech Stack

| Layer        | Technology                                              |
|--------------|---------------------------------------------------------|
| Frontend     | React 18, Vite 6, Tailwind CSS v4, Recharts, Lucide     |
| Backend      | Node.js, Express.js, Server-Sent Events (SSE)           |
| Database     | SQLite (via `sql.js` — pure JS, zero native build deps) |
| Auth & RBAC  | JWT (`jsonwebtoken`) + `bcryptjs` + Role Guards         |
| Cryptography | SHA-256 Hashing & Hash-Linked Custody, AES-256-GCM Backup |
| Exports      | PDFKit (Advanced Case Reports) + CSV Exports            |

---

## Key Features (v3.0)

1. **Hash-Linked Tamper-Evident Chain of Custody**
   - Every custody entry stores `prev_hash` (linking to the prior entry's `entry_hash` or `GENESIS`) and its own SHA-256 `entry_hash`.
   - `GET /api/custody/evidence/:id/verify-chain` walks the full custody ledger and verifies every cryptographic link (`CHAIN INTACT` vs. `TAMPER ALERT`).
2. **Duplicate Evidence Detection (SHA-256)**
   - Browser-side Web Crypto SHA-256 pre-check before upload warns immediately if an identical file hash exists anywhere in the vault.
   - Server-side detection on upload flags duplicates, emits real-time alerts, and supports filtering by `duplicates_only`.
3. **AI Investigation Assistant**
   - **Email & URL Inspector:** Detects shortened URLs, direct-IP links, credential `@` obfuscation, Punycode/IDN homographs, typosquatted lookalikes, SPF/DKIM/DMARC auth failures, `From`/`Reply-To`/`Return-Path` spoofing, phishing keywords, Base64 payloads, and malware indicators, with recommended actions.
   - **Case Intelligence Chat:** Answers investigation queries grounded in real database records (cases, integrity mismatches, duplicates, AI scans, linked cases).
4. **Real-Time Notifications (SSE)**
   - Live Server-Sent Events stream pushes alerts instantly for new cases, status updates, duplicate evidence, SHA-256 integrity mismatches, high/critical AI threats, custody transfers, and vault backups.
5. **Advanced Analytics Dashboard**
   - Live KPIs, Integrity Health %, Storage Used, Duplicate Groups, 14-day Audit Activity AreaChart, clickable Status PieChart & Priority cards, Monthly Evidence BarChart, File Category & AI Risk distribution, and Investigator Workload.
6. **Advanced Search & Filters**
   - Header Quick Search across cases & evidence (`GET /api/search?q=...`) plus multi-criteria filtering (status, priority, assignee, date range, evidence presence, file category, verification status, tags, duplicates only, sorting).
7. **Secure Backup & Recovery (Admin Only)**
   - Creates gzip-compressed, **AES-256-GCM encrypted**, SHA-256 checksummed `.fvbackup` snapshots containing both `forensic_vault.db` and `uploads/` files.
   - Supports integrity verification without restoring, authenticated `.fvbackup` download, and live in-place restore from saved snapshots or uploaded `.fvbackup` archives.
8. **Responsive UI with Dark & Light Modes**
   - Collapsible mobile drawer navigation, sticky global header, and persisted Dark / Light theme toggle.

---

## Quick Start

### 1. Backend Server (`server/`)
```bash
cd "d:\TEMP DATA\type me game\forensic-vault\server"
npm install
node server.js
```
Runs at **http://localhost:3000**. Existing SQLite data in `forensic_vault.db` is safely migrated on startup without data loss.

### 2. Frontend Server (`client/`)
```bash
cd "d:\TEMP DATA\type me game\forensic-vault\client"
npm install --legacy-peer-deps
npx vite --port 5173
```
Open **http://localhost:5173** in Chrome, Edge, or Firefox.

### 3. Demo Credentials

| Role         | Username       | Password    | Permissions                                                |
|--------------|----------------|-------------|------------------------------------------------------------|
| Admin        | `admin`        | `admin123`  | Full access including Users and Backup & Recovery          |
| Investigator | `investigator` | `invest123` | Create cases, manage assigned cases, upload, verify, AI, reports |
| Viewer       | `viewer`       | `viewer123` | Read-only across permitted views (blocked from writes)     |
| Auditor      | `auditor`      | `audit123`  | Read-only auditor access                                   |

---

## API Reference

### Authentication & Users
| Method | Endpoint                    | Access        | Description                     |
|--------|-----------------------------|---------------|---------------------------------|
| POST   | `/api/auth/login`           | Public        | Authenticate & obtain JWT       |
| GET    | `/api/auth/me`              | Authenticated | Current user profile            |
| POST   | `/api/auth/change-password` | Authenticated | Update password                 |
| POST   | `/api/auth/logout`          | Authenticated | Audit-logged sign out           |
| GET    | `/api/users`                | Admin         | List all users                  |
| GET    | `/api/users/list`           | Authenticated | Active assignees dropdown list  |
| POST   | `/api/users`                | Admin         | Create user                     |
| PUT    | `/api/users/:id`            | Admin         | Update user / toggle active     |
| DELETE | `/api/users/:id`            | Admin         | Deactivate user                 |

### Cases, Timeline & Relationships
| Method | Endpoint                          | Access             | Description                           |
|--------|-----------------------------------|--------------------|---------------------------------------|
| GET    | `/api/cases`                      | Authenticated      | List/filter/sort/paginate cases       |
| POST   | `/api/cases`                      | Admin, Investigator| Create case                           |
| GET    | `/api/cases/:id`                  | Authenticated      | Case details + attached evidence      |
| PUT    | `/api/cases/:id`                  | Admin, Assigned Inv| Update case                           |
| DELETE | `/api/cases/:id`                  | Admin              | Delete case                           |
| GET    | `/api/timeline/case/:caseId`      | Authenticated      | Chronological investigation timeline  |
| GET    | `/api/relationships/all`          | Authenticated      | Full case graph nodes & edges         |
| GET    | `/api/relationships/case/:caseId` | Authenticated      | Linked cases & subgraph               |
| POST   | `/api/relationships`              | Admin, Investigator| Link two cases                        |
| DELETE | `/api/relationships/:id`          | Admin, Investigator| Unlink two cases                      |

### Evidence, Duplicate Detection & Hash-Linked Custody
| Method | Endpoint                                   | Access             | Description                                |
|--------|--------------------------------------------|--------------------|--------------------------------------------|
| GET    | `/api/evidence`                            | Authenticated      | Search/filter/paginate evidence            |
| GET    | `/api/evidence/check-duplicate/:hash`      | Authenticated      | Check if SHA-256 already exists            |
| GET    | `/api/evidence/duplicates`                 | Authenticated      | List grouped duplicate evidence            |
| POST   | `/api/evidence/upload`                     | Admin, Investigator| Upload, hash, extract metadata, dup check  |
| GET    | `/api/evidence/:id`                        | Authenticated      | Detail + metadata + custody + duplicates   |
| GET    | `/api/evidence/:id/download`               | Authenticated      | Download file (logged to custody & audit)  |
| POST   | `/api/evidence/:id/verify`                 | Admin, Investigator| Recompute SHA-256 & detect tampering       |
| DELETE | `/api/evidence/:id`                        | Admin, Investigator| Delete evidence                            |
| GET    | `/api/custody/evidence/:evidenceId`        | Authenticated      | List hash-linked custody chain             |
| GET    | `/api/custody/evidence/:evidenceId/verify-chain` | Authenticated | Verify `prev_hash`/`entry_hash` ledger     |
| POST   | `/api/custody`                             | Admin, Investigator| Append hash-linked custody event           |

### AI Investigation Assistant, Notifications, Search, Analytics & Backup
| Method | Endpoint                        | Access             | Description                                  |
|--------|---------------------------------|--------------------|----------------------------------------------|
| POST   | `/api/analysis/inspect`         | Authenticated      | Inspect pasted email/URL/text indicators     |
| POST   | `/api/analysis/ask`             | Authenticated      | Query AI Case Intelligence Assistant         |
| POST   | `/api/analysis/:evidenceId`     | Admin, Investigator| Run & save AI threat scan on text evidence   |
| GET    | `/api/analysis/:evidenceId`     | Authenticated      | Get saved AI scans for evidence              |
| GET    | `/api/notifications/stream`     | Authenticated      | Real-time SSE notification stream            |
| GET    | `/api/notifications`            | Authenticated      | List notifications + unread count            |
| PUT    | `/api/notifications/:id/read`   | Authenticated      | Mark notification read                       |
| PUT    | `/api/notifications/read-all`   | Authenticated      | Mark all notifications read                  |
| GET    | `/api/search?q=...`             | Authenticated      | Global search across cases & evidence        |
| GET    | `/api/dashboard/stats`          | Authenticated      | Dashboard analytics (`?days=30|90|180|365`)  |
| GET    | `/api/audit`                    | Authenticated      | Filtered audit log viewer                    |
| GET    | `/api/reports/case/:id/pdf`     | Authenticated      | Download full PDF investigation report       |
| GET    | `/api/reports/cases/csv`        | Authenticated      | Export cases CSV                             |
| GET    | `/api/reports/evidence/csv`     | Authenticated      | Export evidence CSV                          |
| GET    | `/api/reports/audit/csv`        | Authenticated      | Export audit logs CSV                        |
| GET    | `/api/backup`                   | Admin              | List encrypted snapshots                     |
| POST   | `/api/backup/create`            | Admin              | Create AES-256-GCM snapshot (DB + uploads)   |
| GET    | `/api/backup/:id/download`      | Admin              | Download `.fvbackup` archive                 |
| POST   | `/api/backup/:id/verify`        | Admin              | Verify auth tag & internal SHA-256 checksums |
| POST   | `/api/backup/:id/restore`       | Admin              | Restore snapshot & reload live database      |
| POST   | `/api/backup/restore-upload`    | Admin              | Restore from uploaded `.fvbackup` archive    |
| DELETE | `/api/backup/:id`               | Admin              | Delete stored snapshot                       |

---

## Architecture & Design Diagrams

Full System Architecture, DFD Level 0 & Level 1, Use Case Diagram, 12-Table ER Diagram, and Application Workflow Flowchart are available in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Automated Testing

```bash
cd "d:\TEMP DATA\type me game\forensic-vault\server"
npm test
```

---

## Security Practices
- Passwords hashed with `bcryptjs`; JWT auth validated on every protected route.
- No secrets, private keys, or credentials are exposed in API responses or frontend code (`BACKUP_SECRET` and `JWT_SECRET` supported via environment variables).
- Role-based guards enforced server-side across all mutating, admin, and backup routes.
