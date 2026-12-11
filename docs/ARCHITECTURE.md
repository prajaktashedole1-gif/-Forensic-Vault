# Forensic Vault – System Architecture & Design Diagrams

All diagrams below accurately reflect the implemented codebase (`server/`, `client/`) and the SQLite schema in `server/database.js`.

---

## 1. System Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (React 18 + Vite 6 + Tailwind CSS v4)"]
    UI["Pages: Dashboard, Cases, CaseMap, Evidence, AI Assistant, Audit Logs, Reports, Backup, Users"]
    CTX["Contexts: AuthContext (JWT), NotificationContext (SSE), ThemeContext (Dark/Light)"]
    WEBCRYPTO["Browser Web Crypto API (Pre-Upload SHA-256)"]
    UI --> CTX
    UI --> WEBCRYPTO
  end

  subgraph API["Backend REST + SSE Server (Node.js + Express.js)"]
    MW["Security Middleware: Helmet, CORS, JWT Auth, RBAC requireRole(), Multer Signature Filter"]
    ROUTES["Routes: /auth, /cases, /evidence, /custody, /timeline, /relationships, /analysis, /audit, /reports, /notifications, /search, /dashboard, /users, /backup"]
    BUS["notificationBus.js (SSE Stream)"]
    AI["analysis.js (Phishing/URL/Header NLP Engine)"]
    EMAIL["emailService.js (SMTP / Alert Outbox)"]
    BKS["backupService.js (AES-256-GCM + Gzip + Scheduler)"]
    MW --> ROUTES
    ROUTES --> BUS
    ROUTES --> AI
    ROUTES --> EMAIL
    ROUTES --> BKS
  end

  subgraph Storage["Persistence Layer"]
    DB[("SQLite via sql.js\n(forensic_vault.db)\nHash-Chained Audit & Custody")]
    UPLOADS["uploads/ (Evidence Binaries)"]
    BACKUPS["backups/ (.fvbackup Encrypted Archives)"]
  end

  Client -->|"HTTPS / REST JSON + Bearer JWT"| MW
  BUS -->|"Server-Sent Events (/api/notifications/stream)"| CTX
  ROUTES --> DB
  ROUTES --> UPLOADS
  BKS --> DB
  BKS --> UPLOADS
  BKS --> BACKUPS
```

---

## 2. Data Flow Diagrams (DFD)

### DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
  ADMIN["Admin"]
  INV["Investigator"]
  VIEW["Viewer / Auditor"]
  SMTP["External SMTP (Optional)"]

  SYSTEM(("Forensic Vault\nSystem"))

  ADMIN -->|"User/System Admin, Backup & Restore, Case/Evidence CRUD"| SYSTEM
  SYSTEM -->|"Audit Ledger, Alerts, Backups, Reports"| ADMIN

  INV -->|"Cases, Evidence Upload, Verify, AI Scan, Custody Logs"| SYSTEM
  SYSTEM -->|"Hashes, Certificates, PDF Reports, Real-Time Alerts"| INV

  VIEW -->|"Read Requests, Search, View Reports"| SYSTEM
  SYSTEM -->|"Permitted Cases, Evidence, Audit Trail (Read-Only)"| VIEW

  SYSTEM -->|"Critical Security & Case Email Alerts"| SMTP
```

### DFD Level 1

```mermaid
flowchart TB
  USER(["Authenticated User"])

  P1(["1.0 Auth & RBAC\n(/api/auth, /api/users)"])
  P2(["2.0 Case & Relationship Mgmt\n(/api/cases, /relationships, /timeline)"])
  P3(["3.0 Evidence Vault & Integrity\n(/api/evidence, /custody)"])
  P4(["4.0 AI Threat Assistant\n(/api/analysis)"])
  P5(["5.0 Reports & Audit Ledger\n(/api/reports, /audit)"])
  P6(["6.0 Alerts & Encrypted Backup\n(/api/notifications, /backup)"])

  D1[("D1: users")]
  D2[("D2: cases & relationships")]
  D3[("D3: evidence & chain_of_custody + uploads/")]
  D4[("D4: evidence_analysis")]
  D5[("D5: audit_logs")]
  D6[("D6: notifications, email_alerts, backups/")]

  USER -->|"Credentials / Profile"| P1
  P1 <--> D1

  USER -->|"Case CRUD & Links"| P2
  P2 <--> D2
  P2 -->|"Hash-Linked Audit"| D5
  P2 -->|"Case Alerts"| P6

  USER -->|"Evidence File + Metadata"| P3
  P3 <--> D3
  P3 -->|"Hash-Linked Audit"| D5
  P3 -->|"Tamper / Dup Alerts"| P6

  USER -->|"Text / Email / Query"| P4
  P4 <--> D3
  P4 <--> D2
  P4 <--> D4
  P4 -->|"Threat Alerts"| P6

  USER -->|"Export / Verify Requests"| P5
  P5 <-- D2
  P5 <-- D3
  P5 <-- D4
  P5 <--> D5

  USER -->|"Backup / Restore / Alerts"| P6
  P6 <--> D6
  P6 <--> D3
```

---

## 3. Use Case Diagram

```mermaid
flowchart LR
  subgraph Actors
    A["Admin"]
    I["Investigator"]
    V["Viewer / Auditor"]
  end

  subgraph System["Forensic Vault Use Cases"]
    UC1(["Sign In & Manage Profile"])
    UC2(["View Analytics Dashboard & Search"])
    UC3(["View Cases, Evidence & Timeline"])
    UC4(["Create & Update Assigned Cases"])
    UC5(["Link Related Cases (Graph)"])
    UC6(["Upload Evidence & Duplicate Pre-Check"])
    UC7(["Verify SHA-256 & Custody Ledger"])
    UC8(["Run AI Phishing/URL Investigation"])
    UC9(["Export Case PDF, Certificate PDF & CSV"])
    UC10(["Verify Tamper-Evident Audit Hash Chain"])
    UC11(["Delete Cases & Manage Users"])
    UC12(["Encrypted Backup & Restore Vault"])
  end

  V --> UC1
  V --> UC2
  V --> UC3
  V --> UC9
  V --> UC10

  I --> UC1
  I --> UC2
  I --> UC3
  I --> UC4
  I --> UC5
  I --> UC6
  I --> UC7
  I --> UC8
  I --> UC9
  I --> UC10

  A --> UC1
  A --> UC2
  A --> UC3
  A --> UC4
  A --> UC5
  A --> UC6
  A --> UC7
  A --> UC8
  A --> UC9
  A --> UC10
  A --> UC11
  A --> UC12
```

---

## 4. Entity Relationship (ER) Diagram

```mermaid
erDiagram
  users {
    INTEGER id PK
    TEXT username UK
    TEXT email UK
    TEXT password_hash
    TEXT full_name
    TEXT role "admin | investigator | auditor | viewer"
    INTEGER is_active
    DATETIME created_at
    DATETIME last_login
  }

  cases {
    INTEGER id PK
    TEXT case_number UK
    TEXT title
    TEXT description
    TEXT status "open | in_progress | closed | archived"
    TEXT priority "low | medium | high | critical"
    INTEGER assigned_to FK
    INTEGER created_by FK
    DATETIME created_at
    DATETIME updated_at
    DATETIME closed_at
  }

  evidence {
    INTEGER id PK
    INTEGER case_id FK
    TEXT file_name
    TEXT original_name
    INTEGER file_size
    TEXT file_type
    TEXT sha256_hash
    TEXT description
    TEXT tags
    INTEGER uploaded_by FK
    TEXT storage_path
    INTEGER is_verified
    TEXT metadata
    DATETIME created_at
  }

  chain_of_custody {
    INTEGER id PK
    INTEGER evidence_id FK
    TEXT action
    INTEGER performed_by FK
    TEXT details
    TEXT ip_address
    TEXT prev_hash
    TEXT entry_hash
    DATETIME created_at
  }

  audit_logs {
    INTEGER id PK
    INTEGER user_id FK
    TEXT action
    TEXT entity_type
    INTEGER entity_id
    TEXT details
    TEXT ip_address
    TEXT user_agent
    TEXT prev_hash
    TEXT entry_hash
    DATETIME created_at
  }

  case_relationships {
    INTEGER id PK
    INTEGER case_id_1 FK
    INTEGER case_id_2 FK
    TEXT relationship_type
    INTEGER created_by FK
    DATETIME created_at
  }

  evidence_analysis {
    INTEGER id PK
    INTEGER evidence_id FK
    TEXT risk_level "low | medium | high | critical"
    TEXT findings
    TEXT summary
    INTEGER analyzed_by FK
    DATETIME created_at
  }

  notifications {
    INTEGER id PK
    INTEGER user_id FK
    TEXT target_role
    TEXT type
    TEXT severity "info | success | warning | critical"
    TEXT title
    TEXT message
    TEXT link
    INTEGER is_read
    DATETIME created_at
  }

  backups {
    INTEGER id PK
    TEXT filename
    INTEGER size_bytes
    TEXT sha256_hash
    INTEGER evidence_count
    TEXT trigger_type "manual | automated"
    TEXT notes
    INTEGER created_by FK
    DATETIME created_at
  }

  users ||--o{ cases : "creates / assigned"
  users ||--o{ evidence : "uploads"
  users ||--o{ chain_of_custody : "performs"
  users ||--o{ audit_logs : "triggers"
  users ||--o{ case_relationships : "links"
  users ||--o{ evidence_analysis : "runs"
  users ||--o{ notifications : "receives"
  users ||--o{ backups : "creates"
  cases ||--o{ evidence : "contains"
  cases ||--o{ case_relationships : "links"
  evidence ||--o{ chain_of_custody : "tracks"
  evidence ||--o{ evidence_analysis : "analyzed_by"
```

*(Supporting operational tables in SQLite: `user_sessions`, `notification_preferences`, `issued_reports`, `email_alerts`, and `system_settings`.)*

---

## 5. Complete Application Workflow Flowchart

```mermaid
flowchart TD
  START(["User Opens Forensic Vault"]) --> LOGIN["Authenticate via JWT + bcrypt"]
  LOGIN --> ROLE{"Check User Role\n(RBAC)"}
  ROLE -->|"Admin / Investigator / Viewer"| DASH["Dashboard Analytics & Global Search"]

  DASH --> CASE["Select or Create Case"]
  CASE --> UPLOAD["Upload Digital Evidence"]
  UPLOAD --> PRECHECK["Browser SHA-256 Pre-Check\n(/api/evidence/check-duplicate)"]
  PRECHECK --> VALIDATE["Backend Magic-Byte & Extension Policy"]
  VALIDATE -->|"Blocked / Spoofed"| REJ["Reject Upload (400)"]
  VALIDATE -->|"Safe File"| HASH["Compute SHA-256 + Extract Metadata\n+ Store on Disk"]
  HASH --> COC["Append Hash-Linked Custody Entry\n(prev_hash -> entry_hash)"]
  COC --> AUDIT["Append Hash-Linked Audit Entry"]
  AUDIT --> NOTIFY["Push SSE Notification & Email Alert\n(on Critical/Dup/Mismatch)"]

  HASH --> ACTIONS{"Investigation Actions"}
  ACTIONS --> VERIFY["Verify Integrity\n(Stored vs Live SHA-256)"]
  ACTIONS --> AI["Run AI Threat & Phishing Analysis"]
  ACTIONS --> LINK["Map Case Relationships (SVG Graph)"]
  ACTIONS --> CERT["Export PDF Case Report /\nVerification Certificate PDF"]
  ACTIONS --> BACKUP["Admin: AES-256-GCM Encrypted\nBackup & Restore"]
```
