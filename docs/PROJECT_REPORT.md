<!-- Front Matter — Follows Dayananda Sagar University MCA Project Report Template -->

<div align="center">

**[INSERT ORIGINAL DAYANANDA SAGAR UNIVERSITY LOGO HERE — DO NOT MODIFY]**

### DAYANANDA SAGAR UNIVERSITY
**Kudlu gate, Hosur Road, Bengaluru – 560068**

### SCHOOL OF COMPUTER APPLICATIONS

A Project Report  
on  
**FORENSIC VAULT – ADVANCED DIGITAL FORENSICS AND EVIDENCE MANAGEMENT SYSTEM**

Submitted in Partial fulfilment of the requirements for the award of the Degree of

**MASTER OF COMPUTER APPLICATIONS**

Submitted by

**<< Name of the Student >>**  
**USN NO**

Under the guidance of  
**<< Details of the guide >>**

**DECEMBER 2026**

**DAYANANDA SAGAR UNIVERSITY**  
Kudlu Gate, Hosur Road, Bengaluru – 560068

</div>

---

<div align="center">

**[INSERT ORIGINAL DAYANANDA SAGAR UNIVERSITY LOGO HERE — DO NOT MODIFY]**

### DAYANANDA SAGAR UNIVERSITY
### SCHOOL OF COMPUTER APPLICATIONS
### BONAFIDE CERTIFICATE

</div>

This is to certify that the project titled **“Forensic Vault – Advanced Digital Forensics and Evidence Management System”** is a bonafide record of the work undertaken by **<< Name of the Student (USN NO) >>** in partial fulfillment of the requirements for the award of the Master of Computer Applications degree at the School of Computer Applications, Dayananda Sagar University, Bengaluru, during the academic year 2025-2026.

| **GUIDE** | **DEAN** |
| :--- | :--- |
| << Guide name >> | Dr. S. Senthil |
| << Guide Affiliation >> | Professor and Dean |
| School of Computer Applications | School of Computer Applications |
| Dayananda Sagar University | Dayananda Sagar University |
| Bengaluru | Bengaluru |

Project Viva-voce held on `_____________________`.

**Internal Examiner** &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; **External Examiner**

---

<div align="center">

**[INSERT ORIGINAL DAYANANDA SAGAR UNIVERSITY LOGO HERE — DO NOT MODIFY]**

### DAYANANDA SAGAR UNIVERSITY
### SCHOOL OF COMPUTER APPLICATIONS
### DECLARATION

</div>

I, **<< Name of the Student >>**, a student of the **Master of Computer Applications** program at the **School of Computer Applications, Dayananda Sagar University**, hereby declare that this project, titled **“Forensic Vault – Advanced Digital Forensics and Evidence Management System”**, is the result of my independent work carried out under the supervision of **<< Guide’s Name and Designation >>**.

I am submitting this project work in partial fulfilment of the requirements for the award of the **Master of Computer Applications** degree by **Dayananda Sagar University, Bengaluru**, for the Academic Year 2025-2026.

I further affirm that this project report, in whole or in part, has not been submitted for the award of any other degree or diploma at this or any other university/institution.

Signed by me on: `________________`

**Signature of the Candidate**

This is to certify that the project work submitted by **<< Name of the Student >>** has been carried out under my guidance, and the declaration made by the candidate is true to the best of my knowledge.

**Signature of the Guide**

Date: `_______________`

---

<div align="center">

### ACKNOWLEDGEMENT

</div>

I express my heartfelt gratitude and salutations to my beloved and highly esteemed institute, Dayananda Sagar University, for providing me with an excellent platform to learn and grow. I am deeply thankful for the unwavering support and encouragement extended throughout my academic journey.

I extend my sincere gratitude to **Dr. D. Hemachandra Sagar**, Chancellor, and **Dr. Premachandra Sagar**, Pro Chancellor, Dayananda Sagar University, for their visionary leadership and continuous support in fostering an environment of academic excellence and innovation.

I am profoundly grateful to **Dr. C. Puttamadappa**, Officiating Vice-Chancellor and Registrar, Dayananda Sagar University, for his invaluable guidance and unwavering commitment to ensuring world-class education at the University. His dedication and leadership continue to be a source of inspiration.

I extend my heartfelt thanks to **Dr. S. Senthil**, Professor and Dean, School of Computer Applications, Dayananda Sagar University, for his valuable suggestions, expert advice, and constant support throughout my project. His insights and encouragement have been instrumental in the successful completion of this work.

I am deeply indebted to my guide, **<Mr./Ms. X, Assistant Professor> < Associate Professor / Professor>**, School of Computer Applications, Dayananda Sagar University, for his/her continuous support, necessary advice, and invaluable guidance, which played a significant role in shaping the outcome of my project. His/Her mentorship has been a guiding light throughout this journey.

I would also like to extend my appreciation to all the teaching and non-teaching staff members of the School of Computer Applications, Dayananda Sagar University, for their support and assistance during my academic tenure. Their efforts have contributed immensely to my learning experience.

Lastly, I am forever grateful to my parents and friends, whose unwavering support, motivation, and encouragement have been my strength throughout this journey. Their belief in me has been a driving force in achieving my goals.

I perceive this opportunity as a significant milestone in my career development. I will strive to utilize the knowledge and skills gained in the best possible way and will continue to work towards self-improvement to achieve my career aspirations. I look forward to continued collaboration and learning in the future.

**<< Student name >>**  
**[USN NO]**

---

<div align="center">

### CONTENTS

</div>

**CHAPTER 1: INTRODUCTION**
- 1.1 Project Overview
  - 1.1.1 Statement of the Problem
  - 1.1.2 Brief Description of the Project
  - 1.1.3 Objectives of the Project
  - 1.1.4 Scope of the Project
- 1.2 Software and Hardware Requirements
  - 1.2.1 Software Specifications
  - 1.2.2 Hardware Specifications
- 1.3 Functional and Non-Functional Requirements
- 1.4 Domain Profile

**CHAPTER 2: LITERATURE SURVEY**
- 2.1 Existing Research and Related Work
- 2.2 Gaps in Existing Systems
- 2.3 Overview of Technologies Used
- 2.4 Comparison of Different Approaches

**CHAPTER 3: METHODOLOGY & SYSTEM ANALYSIS**
- 3.1 Existing System
  - 3.1.1 Overview of Current System
  - 3.1.2 Challenges and Limitations
- 3.2 Proposed System
  - 3.2.1 System Architecture
  - 3.2.2 Features and Functionalities
- 3.3 Datasets and Forensic Artifacts Used
  - 3.3.1 Forensic Artifact Categories
  - 3.3.2 Artifact Ingestion & Storage Process
  - 3.3.3 Metadata Extraction & Preprocessing Techniques
- 3.4 Threat Detection Algorithm Selection
  - 3.4.1 Rule-Based Heuristic Justification vs. Black-Box ML
  - 3.4.2 Validation and Automated Verification Split
  - 3.4.3 Feature Extraction and Risk Scoring
- 3.5 Feasibility Study
  - 3.5.1 Technical Feasibility
  - 3.5.2 Economic Feasibility
  - 3.5.3 Operational Feasibility

**CHAPTER 4: SYSTEM DESIGN AND DEVELOPMENT**
- 4.1 System Architecture (High-Level Design)
  - 4.1.1 Conceptual Design
  - 4.1.2 Component Diagram
- 4.2 Detailed Design (Low-Level Design)
  - 4.2.1 Data Flow Diagram (DFD Level 0 & Level 1)
  - 4.2.2 Use Case Diagrams
  - 4.2.3 Activity Diagrams (Workflow Flowchart)
  - 4.2.4 Module & Middleware Architecture
- 4.3 Database Design
  - 4.3.1 ER Diagram
  - 4.3.2 Schema Design
- 4.4 Input/Output Interface Design
  - 4.4.1 User Interface (UI) Screens
  - 4.4.2 API Design
- 4.5 Module Description
  - 4.5.1 Description of Each Module
  - 4.5.2 Functionality and Interaction

**CHAPTER 5: IMPLEMENTATION & CODING**
- 5.1 Programming Language and Framework Used
- 5.2 Algorithmic Approach
  - 5.2.1 Pseudocode
  - 5.2.2 Flowcharts
  - 5.2.3 Security Hardening and Rule Calibration
- 5.3 Code Snippets and Explanation
  - 5.3.1 Key Functionalities

**CHAPTER 6: SOFTWARE TESTING**
- 6.1 Testing Strategies
  - 6.1.1 Unit Testing
  - 6.1.2 Integration Testing
  - 6.1.3 System Testing
- 6.2 Test Cases
  - 6.2.1 Sample Test Cases with Expected vs. Actual Results
- 6.3 Performance Metrics and Security Evaluation
  - 6.3.1 Tamper Detection & Integrity Matrix
  - 6.3.2 Role-Based Access Control (RBAC) Verification Matrix
  - 6.3.3 Automated Test Suite Summary

**CHAPTER 7: RESULTS AND DISCUSSION**
- 7.1 Experimental Setup
  - 7.1.1 Hardware/Software Setup
  - 7.1.2 Threat Scoring & Security Thresholds
- 7.2 System Performance & Security Analysis
  - 7.2.1 API Latency and Verification Consistency
  - 7.2.2 Hash-Chain Tamper Sensitivity Analysis
  - 7.2.3 Rule-Based Engine Explainability Comparison
- 7.3 Comparison with Existing Systems
- 7.4 Visualization of Results
  - 7.4.1 Graphs, Charts, and Investigation Trends
- 7.5 Screenshots of Working System

**CHAPTER 8: CONCLUSION AND FUTURE ENHANCEMENTS**
- 8.1 Conclusion
- 8.2 Limitations of the Project
- 8.3 Scope for Future Enhancements

**REFERENCES**

---

# CHAPTER 1: INTRODUCTION

## 1.1 Project Overview

Digital forensics investigations generate high-stakes electronic artifacts—ranging from phishing emails and system logs to disk extracts and PDF documents—whose legal and organizational admissibility depends entirely on proving **integrity**, **authenticity**, and an **unbroken chain of custody**. **Forensic Vault** is a full-stack web-based Digital Forensics and Evidence Management System designed to secure digital evidence from initial acquisition through investigation, cryptographic verification, threat triage, encrypted archival, and formal PDF certification.

### 1.1.1 Statement of the Problem
In many academic labs, corporate security teams, and small investigative units, digital evidence is tracked using disconnected shared folders, manual spreadsheets, and unencrypted file archives. These ad-hoc practices create severe forensic risks:
1. **Silent Evidence Tampering:** Without cryptographic fingerprinting on ingestion and periodic verification, altered or corrupted files go undetected.
2. **Broken or Mutable Custody Trails:** Plain database logs or spreadsheets can be edited, deleted, or reordered without leaving verifiable cryptographic proof of tampering.
3. **Weak Access Controls & Session Hygiene:** Generic shared logins fail to isolate administrative, investigative, and read-only review privileges or monitor failed logins and unauthorized actions.
4. **Manual Triage & Fragmented Reporting:** Investigators waste time manually inspecting phishing headers/URLs, checking duplicate artifacts across cases, and compiling court-ready case reports or verification certificates.

### 1.1.2 Brief Description of the Project
Forensic Vault (v3.0) solves these challenges through a modular React 18 + Node.js/Express + SQLite (`sql.js`) platform. Every uploaded evidence artifact is validated against an extension allowlist and magic-byte file signature check, fingerprinted via **SHA-256**, checked for vault-wide **duplicates**, parsed for **structured file metadata**, and recorded in a **SHA-256 hash-linked Chain of Custody ledger** (`prev_hash` → `entry_hash`). System-wide actions are recorded in a parallel **hash-linked Audit Log ledger** capable of detecting modified, missing, or reordered records.

The platform also provides a **Case Relationship Graph** (SVG interactive visualization), an **Investigation Timeline**, a transparent **Rule-Based AI Investigation Assistant** for phishing emails and suspicious URLs, **Server-Sent Events (SSE) Real-Time Notifications**, **Email Alert Dispatch/Logging**, **Interactive Analytics Charts**, **PDF Investigation Reports & Evidence Verification Certificates** (verified against live DB records), **AES-256-GCM Encrypted Backup & Recovery**, and a responsive **Dark/Light Mode** user interface.

### 1.1.3 Objectives of the Project
1. Design and implement a secure Role-Based Access Control (RBAC) platform enforcing **Admin**, **Investigator**, **Viewer**, and **Auditor** permissions at the backend API layer.
2. Guarantee evidence integrity through automatic SHA-256 hashing on acquisition, live integrity re-verification (`VERIFIED` / `INTEGRITY MISMATCH`), and formal PDF Verification Certificates.
3. Implement dual cryptographic hash chains (`prev_hash` + `entry_hash`) across both `chain_of_custody` and `audit_logs` to detect modifications, deletions, and timestamp reordering.
4. Provide browser-side and server-side SHA-256 duplicate evidence detection across all active and archived cases.
5. Deliver explainable, transparent rule-based phishing, header-spoofing, URL, and malware-indicator analysis alongside case-grounded investigation summaries.
6. Support real-time SSE alerts, priority-filtered notifications, global cross-entity search, advanced analytics charts, and automated/manual AES-256-GCM encrypted backup and recovery.

### 1.1.4 Scope of the Project
The scope encompasses end-to-end digital case management, secure evidence storage (up to 50 MB per artifact), automated metadata extraction (TXT, LOG, CSV, EML, PDF, PNG, JPEG, ZIP, PCAP, etc.), cryptographic verification certificates, case linkage graphs, real-time alert streaming, and full vault snapshot backup/restore. The system is scoped as a self-hosted web application suitable for university forensic labs, enterprise SOC/IR teams, and MCA major project demonstration without external cloud lock-in.

---

## 1.2 Software and Hardware Requirements

### 1.2.1 Software Specifications

*Table 1.1: Software Specifications*

| Component | Specification |
| :--- | :--- |
| **Operating System** | Windows 10 / 11 (64-bit), Linux, or macOS |
| **Runtime Environment** | Node.js (v18+ / tested on v24.22.1) & npm |
| **Backend Framework** | Express.js (`^4.21.0`), Helmet (`^7.1.0`), CORS (`^2.8.5`), Morgan (`^1.10.0`), Multer (`^1.4.5-lts.1`) |
| **Database Engine** | SQLite via `sql.js` (`^1.10.0` — pure JavaScript WebAssembly SQLite, zero native build tools required) |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken ^9.0.2`), `bcryptjs ^2.4.3`, Node.js `crypto` (SHA-256, AES-256-GCM), `uuid ^11.0.0` |
| **Frontend Stack** | React (`^18.2.0`), Vite (`^6.0.0`), React Router (`^6.21.1`), Tailwind CSS v4 (`^4.0.0`) |
| **Data Visualization & Icons** | Recharts (`^2.10.3`), Lucide React (`^0.303.0`), React Hot Toast (`^2.4.1`), Axios (`^1.6.3`) |
| **PDF & Report Generation** | PDFKit (`^0.15.0`) + Custom CSV Serializer |
| **Supported Browsers** | Google Chrome, Microsoft Edge, Mozilla Firefox (with Web Crypto API & EventSource SSE support) |

### 1.2.2 Hardware Specifications

*Table 1.2: Hardware Specifications*

| Resource | Minimum Requirement | Recommended Specification |
| :--- | :--- | :--- |
| **Processor** | Dual-Core x64 CPU (2.0 GHz+) | Quad-Core Intel Core i5 / AMD Ryzen 5 or higher |
| **RAM** | 4 GB | 8 GB or higher |
| **Storage** | 500 MB free disk space | 5 GB SSD free space (for evidence uploads & `.fvbackup` snapshots) |
| **Display** | 1280 × 720 resolution | 1920 × 1080 Full HD (responsive down to mobile viewports) |

---

## 1.3 Functional and Non-Functional Requirements

**Functional Requirements:**
1. **Authentication & Session Management:** JWT login, bcrypt password verification, active session tracking (`user_sessions`), session revocation, password change, failed login monitoring, and unauthorized action logging.
2. **Case & Relationship Management:** Full case CRUD (`FV-YYYY-NNNN` auto-numbering), case status/priority tracking, investigator assignment validation, chronological investigation timeline, and case relationship linking with interactive SVG visualization.
3. **Evidence Vault:** Drag-and-drop upload with browser pre-upload SHA-256 duplicate check, magic-byte file signature enforcement, metadata extraction, inline file preview (images, PDFs, text), integrity verification, authenticated download, and side-by-side duplicate comparison.
4. **Custody & Audit Ledgers:** Hash-linked `chain_of_custody` and `audit_logs` with automated tamper verification (`verify-chain`), user-wise filters, CSV/PDF exports, and suspicious login tracking.
5. **AI Investigation Assistant:** Rule-based phishing/URL/header inspection, case-scoped Q&A grounded in SQLite records, and persisted scan history.
6. **Notifications, Reports & Backup:** Live SSE notifications with priority preferences, SMTP/logged email alerts, Case PDF Reports, Evidence Verification Certificates (`CERT-FV-...`) verifiable via `/api/reports/verify/:uid`, and AES-256-GCM encrypted backup/restore with background scheduling.

**Non-Functional Requirements:**
- **Security:** Helmet HTTP security headers, server-side RBAC enforcement (`requireRole`), zero hardcoded credential exposure in API responses, AES-256-GCM authenticated encryption for backups.
- **Reliability & Data Preservation:** Idempotent schema migrations (`migrateSchema()`) preserving all existing database records and user accounts on upgrade.
- **Usability & Responsiveness:** Responsive mobile drawer + desktop layout, consistent glassmorphism UI with persisted Dark/Light themes, and explicit loading/empty/error states.

---

## 1.4 Domain Profile

Digital forensics combines computer science, cryptography, and legal procedure to acquire, preserve, validate, analyze, and present digital evidence from electronic media. Standards such as **NIST SP 800-86** (*Guide to Integrating Forensic Techniques into Incident Response*) emphasize repeatable acquisition, cryptographic hashing (SHA-256), documented chain of custody, and objective reporting. **Forensic Vault** translates these industry standards into an integrated web platform tailored for cybercrime labs, corporate incident response, and academic forensic training.

---

# CHAPTER 2: LITERATURE SURVEY

## 2.1 Existing Research and Related Work

1. **Autopsy / The Sleuth Kit (TSK):** Open-source desktop digital forensics suites widely used for disk image carving, timeline reconstruction, and keyword indexing. While strong for raw filesystem analysis, Autopsy lacks multi-user web collaboration, centralized RBAC, and cryptographic audit log chaining.
2. **DFIR-IRIS:** An open-source incident response collaborative platform offering case timelines, IOC tracking, and notes, primarily focused on SOC incident workflows rather than per-file cryptographic verification certificates or encrypted self-contained backups.
3. **Blockchain / Hash-Chained Evidence Ledgers (Academic Literature):** Several papers propose Ethereum/Hyperledger-based chain-of-custody ledgers for immutable logging. However, public/consortium blockchains introduce latency, gas/infrastructure overhead, and complexity unsuitable for lightweight single-organization deployment.

## 2.2 Gaps in Existing Systems

- Heavy forensic suites lack modern web RBAC (Admin vs. Investigator vs. Read-Only Viewer) and real-time multi-user alerts.
- Traditional SQL-backed web apps log audit trails in mutable database rows where silent `UPDATE`/`DELETE` tampering cannot be detected.
- Standalone phishing/email analyzers operate separately from case evidence vaults, breaking traceability.
- Desktop tools rarely generate signed-style Evidence Verification Certificates cross-checkable against live stored hashes.

## 2.3 Overview of Technologies Used

- **Cryptographic Hash Chaining (SHA-256):** Inspired by Merkle/blockchain linked structures, storing `prev_hash` alongside `entry_hash = SHA256(record_fields + prev_hash)` ensures any modification, row deletion, or chronological reordering breaks downstream verification inside SQLite without external blockchain nodes.
- **Authenticated Backup Encryption (AES-256-GCM + Gzip):** Provides both confidentiality and integrity via a 96-bit random IV and 128-bit GCM authentication tag (`authTag`) over compressed database and evidence bundles.
- **Deterministic Rule-Based Heuristic Engine:** Uses regex pattern matching, Punycode/IDN homograph inspection, URL shortener/IP detection, `From`/`Reply-To`/`Return-Path` comparisons, and SPF/DKIM/DMARC header checks—delivering 100% explainable, zero-hallucination triage findings.
- **Server-Sent Events (SSE):** Enables low-overhead, persistent HTTP push notifications natively supported by browsers (`EventSource`) and Vite proxying.

## 2.4 Comparison of Different Approaches

*Table 2.1: Comparison of Forensic Evidence Management Approaches*

| Feature / Criterion | Spreadsheets & Shared Drives | Traditional Desktop Tools (e.g., Autopsy) | Public Blockchain Custody Prototypes | Proposed System (**Forensic Vault v3.0**) |
| :--- | :--- | :--- | :--- | :--- |
| **Multi-User Web RBAC** | None | Single-user desktop | Partial | 4-Role Backend Enforced RBAC |
| **Tamper-Evident Audit & Custody** | Mutable | File logs only | High cost / latency | Lightweight SHA-256 Hash Chaining |
| **Duplicate SHA-256 Detection** | Manual | Within single image | Optional | Pre-upload Web Crypto + Vault-wide |
| **Email / Phishing Analysis** | External tool | Limited | None | Integrated Explainable Rule Engine |
| **Encrypted Backup & Recovery** | Manual copy | Manual project folder | Off-chain manual | AES-256-GCM Automated + Upload Restore |
| **Certificates & Live Verification** | Manual Word doc | Static HTML report | Hash lookup only | PDF Certificates verified vs. live DB |

---

# CHAPTER 3: METHODOLOGY & SYSTEM ANALYSIS

## 3.1 Existing System

### 3.1.1 Overview of Current System
In conventional evidence tracking setups, investigators save acquired files onto local drives or NAS shares and manually record filenames, dates, and custodian signatures in spreadsheets or basic unverified CRUD trackers. Hash verification is performed via ad-hoc CLI commands (`sha256sum` / `Get-FileHash`), and reports are assembled manually in word processors.

### 3.1.2 Challenges and Limitations
- High risk of human transcription errors when recording 64-character SHA-256 hashes manually.
- Inability to verify whether historical audit logs or custody entries were silently altered or deleted.
- Duplicate evidence uploaded across related cases goes unnoticed, fragmenting investigations.
- No unified platform connecting case metadata, evidence previews, threat indicators, notifications, and encrypted disaster recovery.

## 3.2 Proposed System

### 3.2.1 System Architecture
Forensic Vault follows a layered **Client–Server Architecture**:
1. **Presentation Layer (React 18 + Tailwind CSS v4):** Single-page application featuring `AuthContext`, `NotificationContext` (SSE), `ThemeContext` (Dark/Light), browser Web Crypto hashing, Recharts analytics, and interactive SVG case relationship graphs.
2. **Application & Security Layer (Node.js + Express.js):** Enforces Helmet headers, CORS, JWT verification with `user_sessions` revocation checks, server-side RBAC middleware (`requireRole`), Multer extension/magic-byte validation, and modular route handlers.
3. **Service Layer:** Dedicated modules for real-time SSE broadcasting (`notificationBus.js`), rule-based NLP/phishing triage (`analysis.js`), SMTP/ledger email dispatch (`emailService.js`), and AES-256-GCM snapshot creation & scheduled backups (`backupService.js`).
4. **Persistence Layer:** `sql.js` SQLite database (`forensic_vault.db`) paired with disk storage directories `server/uploads/` and `server/backups/`.

### 3.2.2 Features and Functionalities
- JWT Authentication, Active Session Revocation, Failed Login Alerts, and Unauthorized Action Logging.
- Case CRUD, Auto-Numbering (`FV-YYYY-NNNN`), Timeline Reconstruction, and Case Relationship Graph.
- Evidence Vault with Magic-Byte Validation, SHA-256 Duplicate Detection, Metadata Extraction, Inline Preview, and Verification.
- Hash-Linked Chain of Custody Ledger and Audit Logs Ledger with tamper-detection (`modified`, `missing`, `reordered`).
- AI Investigation Assistant (Email/URL Inspector, Case Intelligence Chat, Scan History).
- Priority-Filtered Real-Time Notifications & User Notification Preferences + Email Alert Outbox.
- PDF Investigation Reports, PDF Evidence Verification Certificates, Audit PDF/CSV Exports, and Certificate Authenticity Verifier.
- Automated & Manual AES-256-GCM Encrypted Backup and Recovery.

## 3.3 Datasets and Forensic Artifacts Used
*(Adapted to Digital Forensics Artifact Ingestion & Rule-Based Analysis)*

### 3.3.1 Forensic Artifact Categories
Unlike black-box ML classifiers that depend on static offline training datasets, Forensic Vault operates directly on live digital forensic artifacts uploaded by investigators:
- **Email Samples (`.eml`, `.msg`, `.txt`):** Headers (`From`, `Reply-To`, `Return-Path`, `Received-SPF`, `Subject`) and message bodies.
- **Text, Logs & Structured Data (`.log`, `.csv`, `.json`, `.xml`, `.html`, `.md`, `.yaml`):** Application, firewall, and script logs.
- **Documents & Media (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.zip`, `.pcap`):** Binary artifacts verified via file headers and inspected for metadata.

### 3.3.2 Artifact Ingestion and Storage Process
1. Browser computes a preview SHA-256 hash using `crypto.subtle.digest` and calls `/api/evidence/check-duplicate/:hash` prior to submission.
2. Backend Multer middleware enforces extension allowlists/blocklists and stores files under UUID filenames inside `server/uploads/`.
3. `validateFileSignature()` inspects the first 16 bytes against executable PE (`MZ`) / ELF (`0x7F ELF`) headers and format signatures (`%PDF-`, PNG, JPEG, ZIP).

### 3.3.3 Metadata Extraction and Preprocessing Techniques
During ingestion (`extractMetadata()` in `server/routes/evidence.js`), the system extracts filesystem timestamps (`birthtime`, `mtime`, `atime`), byte sizes, MIME types, UTF-8 text line/word/character counts, PDF specification versions (`%PDF-X.Y`), and PNG/JPEG pixel dimensions from binary SOF/IHDR headers.

## 3.4 Threat Detection Algorithm Selection

### 3.4.1 Algorithm Justification
In digital forensics, **explainability and reproducibility** are mandatory for court and audit defensibility. Consequently, Forensic Vault uses a **Deterministic Rule-Based Heuristic Engine** (explicitly labeled as `rule_based_only` in API responses and UI banners) rather than an opaque neural model. Every detected risk score maps deterministically to named rule IDs (`FV-SUSPICIOUS_URL-01`, `FV-PHISHING_KEYWORD-02`, `FV-EMAIL_MISMATCH-03`, `FV-MALWARE_INDICATOR-04`), exact weights (+1 to +4 points), and human-readable explanations.

### 3.4.2 Validation and Automated Verification Split
Instead of a train/test split, engine accuracy and system correctness are continuously validated via the automated verification suite (`server/tests/run-tests.js`) against synthetic phishing `.eml` payloads, disguised `.exe`/spoofed `.pdf` binaries, and multi-role RBAC matrices.

### 3.4.3 Threat Indicator Extraction and Risk Scoring
- **URL Inspection (`inspectUrl`):** Flags URL shorteners (`bit.ly`, `tinyurl.com`, etc.), raw IP hosts, `@` credential obfuscation, Punycode (`xn--`), typosquatted brand patterns, high-risk TLDs paired with brand keywords, and HTTP links.
- **Header & Auth Checks:** Compares `From` vs. `Reply-To` and `Return-Path` domains and checks for `SPF=fail|softfail`, `DKIM=fail`, or `DMARC=fail`.
- **Weighted Severity Scoring:** Critical (+4), High (+3), Medium (+2), Low (+1) mapped to overall Risk Levels: `low` (<4), `medium` (4–7), `high` (8–14), `critical` (≥15).

## 3.5 Feasibility Study

### 3.5.1 Technical Feasibility
Built entirely on mature, cross-platform JavaScript technologies (`Node.js`, `Express`, `React`, `Vite`, `sql.js`) requiring zero C++ compilers or proprietary database servers. Standard browser APIs (`Web Crypto`, `EventSource`, `Blob`) eliminate heavy client dependencies.

### 3.5.2 Economic Feasibility
Uses 100% open-source MIT/Apache-licensed packages and embedded SQLite (`sql.js`), incurring zero licensing costs and requiring only minimal commodity hardware to deploy.

### 3.5.3 Operational Feasibility
Role-specific workflows (`Admin`, `Investigator`, `Viewer`, `Auditor`), pre-seeded demo accounts, real-time notifications, Dark/Light UI modes, and one-click PDF Certificate generation make the system intuitive for non-technical auditors as well as SOC analysts.

---

# CHAPTER 4: SYSTEM DESIGN AND DEVELOPMENT

## 4.1 System Architecture (High-Level Design)

### 4.1.1 Conceptual Design
The system decouples the **React SPA Client** from the **Express REST & SSE API Server**. Authentication relies on signed Bearer JWT tokens carrying unique session identifiers (`jti`). Every state-mutating request passes through authentication, RBAC (`requireRole`), input validation, and database transaction helpers that automatically update the hash-chained Audit Ledger and broadcast real-time SSE alerts.

### 4.1.2 System Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (React 18 + Vite 6 + Tailwind CSS v4)"]
    UI["Pages: Dashboard, Cases, CaseMap, Evidence, AI Assistant, Audit Logs, Reports, Backup, Users, Profile"]
    CTX["Contexts: AuthContext (JWT), NotificationContext (SSE), ThemeContext (Dark/Light)"]
    WEBCRYPTO["Browser Web Crypto API (Pre-Upload SHA-256)"]
    UI --> CTX
    UI --> WEBCRYPTO
  end

  subgraph API["Backend REST + SSE Server (Node.js + Express.js)"]
    MW["Security Middleware: Helmet, CORS, JWT + Session Check, RBAC requireRole(), Multer Signature Filter"]
    ROUTES["Routes: /auth, /cases, /evidence, /custody, /timeline, /relationships, /analysis, /audit, /reports, /notifications, /search, /dashboard, /users, /backup"]
    BUS["notificationBus.js (SSE Stream)"]
    AI["analysis.js (Rule-Based Threat Engine)"]
    EMAIL["emailService.js (SMTP / Alert Outbox)"]
    BKS["backupService.js (AES-256-GCM + Gzip + Scheduler)"]
    MW --> ROUTES
    ROUTES --> BUS
    ROUTES --> AI
    ROUTES --> EMAIL
    ROUTES --> BKS
  end

  subgraph Storage["Persistence Layer"]
    DB[("SQLite via sql.js\n(forensic_vault.db)\n12 Tables + SHA-256 Hash Chains")]
    UPLOADS["uploads/ (Evidence Files)"]
    BACKUPS["backups/ (.fvbackup Encrypted Archives)"]
  end

  Client -->|"HTTP/REST JSON + Bearer JWT"| MW
  BUS -->|"Server-Sent Events (/api/notifications/stream)"| CTX
  ROUTES --> DB
  ROUTES --> UPLOADS
  BKS --> DB
  BKS --> UPLOADS
  BKS --> BACKUPS
```
*Fig. 4.1: Forensic Vault System Architecture Diagram*

---

## 4.2 Detailed Design (Low-Level Design)

### 4.2.1 Data Flow Diagrams (DFD Level 0 & Level 1)

```mermaid
flowchart LR
  ADMIN["Admin"]
  INV["Investigator"]
  VIEW["Viewer / Auditor"]
  SMTP["External SMTP (Optional)"]

  SYSTEM(("Forensic Vault\nSystem"))

  ADMIN -->|"User/Session Admin, Backup & Restore, Case/Evidence CRUD"| SYSTEM
  SYSTEM -->|"Audit Ledger, Alerts, Backups, Certificates, Reports"| ADMIN

  INV -->|"Cases, Evidence Upload, Verify, AI Scan, Custody Logs"| SYSTEM
  SYSTEM -->|"SHA-256 Hashes, Certificates, PDF Reports, Real-Time Alerts"| INV

  VIEW -->|"Read Requests, Search, Verify Ledger, Export Reports"| SYSTEM
  SYSTEM -->|"Permitted Cases, Evidence Previews, Audit Trail (Read-Only)"| VIEW

  SYSTEM -->|"Critical Security & Investigation Email Alerts"| SMTP
```
*Fig. 4.2: Data Flow Diagram — Level 0 (Context Diagram)*

```mermaid
flowchart TB
  USER(["Authenticated User"])

  P1(["1.0 Auth, Sessions & RBAC\n(/api/auth, /api/users)"])
  P2(["2.0 Case, Timeline & Map\n(/api/cases, /relationships, /timeline)"])
  P3(["3.0 Evidence Vault & Custody\n(/api/evidence, /custody)"])
  P4(["4.0 AI Investigation Assistant\n(/api/analysis)"])
  P5(["5.0 Certificates, Reports & Audit\n(/api/reports, /audit)"])
  P6(["6.0 Alerts & Encrypted Backup\n(/api/notifications, /backup)"])

  D1[("D1: users & user_sessions")]
  D2[("D2: cases & case_relationships")]
  D3[("D3: evidence & chain_of_custody + uploads/")]
  D4[("D4: evidence_analysis")]
  D5[("D5: audit_logs")]
  D6[("D6: notifications, preferences, email_alerts, backups/")]

  USER -->|"Credentials / Sessions"| P1
  P1 <--> D1
  P1 -->|"LOGIN / FAILED_LOGIN / UNAUTHORIZED"| D5

  USER -->|"Case CRUD & Links"| P2
  P2 <--> D2
  P2 -->|"Hash-Linked Audit"| D5
  P2 -->|"Case Alerts"| P6

  USER -->|"Evidence Upload / Verify / Custody"| P3
  P3 <--> D3
  P3 -->|"Hash-Linked Audit"| D5
  P3 -->|"Tamper / Dup Alerts"| P6

  USER -->|"Email / URL / Query"| P4
  P4 <--> D3
  P4 <--> D2
  P4 <--> D4
  P4 -->|"Threat Alerts"| P6

  USER -->|"PDF / CSV / Certificate Verify"| P5
  P5 <-- D2
  P5 <-- D3
  P5 <-- D4
  P5 <--> D5

  USER -->|"Backup / Restore / Alert Prefs"| P6
  P6 <--> D6
  P6 <--> D3
```
*Fig. 4.3: Data Flow Diagram — Level 1*

### 4.2.2 Use Case Diagram

```mermaid
flowchart LR
  subgraph Actors
    A["Admin"]
    I["Investigator"]
    V["Viewer / Auditor"]
  end

  subgraph System["Forensic Vault Use Cases"]
    UC1(["Sign In, Manage Profile & Revoke Sessions"])
    UC2(["View Analytics Dashboard & Global Search"])
    UC3(["View Cases, Timeline & Preview Evidence"])
    UC4(["Create & Update Assigned Cases"])
    UC5(["Link Related Cases (SVG Graph)"])
    UC6(["Upload Evidence & Pre-Check Duplicates"])
    UC7(["Verify SHA-256 & Custody Ledger"])
    UC8(["Run Rule-Based Phishing & URL Analysis"])
    UC9(["Export Case PDF, Certificate PDF & Audit PDF/CSV"])
    UC10(["Verify Audit Hash Chain & Certificate IDs"])
    UC11(["Manage Users & Delete Cases"])
    UC12(["Encrypted Backup, Schedule & Restore"])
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
*Fig. 4.4: Use Case Diagram (4-Role RBAC)*

### 4.2.3 Activity Diagram / Application Workflow

```mermaid
flowchart TD
  START(["User Opens Forensic Vault"]) --> LOGIN["Authenticate via JWT + bcrypt + Create Session (jti)"]
  LOGIN -->|"Invalid"| FAIL["Log FAILED_LOGIN -> Alert Admin after >=3 Failures"]
  LOGIN -->|"Valid"| ROLE{"Check Role & Session\n(Admin / Investigator / Viewer / Auditor)"}

  ROLE --> DASH["Dashboard Analytics, Security Feed & Global Search"]
  DASH --> UPLOAD["Select Case & Upload Digital Evidence"]
  UPLOAD --> PRECHECK["Browser SHA-256 Pre-Check (/api/evidence/check-duplicate)"]
  PRECHECK --> VALIDATE["Multer Allowlist + Magic-Byte File Signature Check"]
  VALIDATE -->|"Blocked / Spoofed"| REJ["Reject Upload (400 Bad Request)"]
  VALIDATE -->|"Valid"| HASH["Compute SHA-256 + Extract Metadata + Save on Disk"]
  HASH --> COC["Append Hash-Linked Custody Record (prev_hash -> entry_hash)"]
  COC --> AUDIT["Append Hash-Linked Audit Log Entry"]
  AUDIT --> NOTIFY["Push SSE Notification + Dispatch/Log Email Alert"]

  HASH --> OPS{"Investigation Operations"}
  OPS --> PREVIEW["Inline Preview & Side-by-Side Duplicate Comparison"]
  OPS --> VERIFY["Verify Integrity (Stored vs Live SHA-256) + Ledger Check"]
  OPS --> AI["Rule-Based Phishing, URL & Header Analysis"]
  OPS --> CERT["Export PDF Investigation Report / Verification Certificate"]
  OPS --> BACKUP["Admin: Automated / Manual AES-256-GCM Backup & Restore"]
```
*Fig. 4.5: Complete Application Workflow Flowchart*

---

## 4.3 Database Design

### 4.3.1 ER Diagram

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
  user_sessions {
    INTEGER id PK
    TEXT jti UK
    INTEGER user_id FK
    TEXT ip_address
    TEXT user_agent
    INTEGER revoked
    DATETIME created_at
    DATETIME expires_at
  }
  cases {
    INTEGER id PK
    TEXT case_number UK
    TEXT title
    TEXT description
    TEXT status
    TEXT priority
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
    TEXT risk_level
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
    TEXT severity
    TEXT title
    TEXT message
    TEXT link
    INTEGER is_read
    DATETIME created_at
  }
  notification_preferences {
    INTEGER user_id PK_FK
    INTEGER critical_alerts
    INTEGER high_alerts
    INTEGER medium_alerts
    INTEGER low_alerts
    INTEGER email_enabled
    INTEGER sse_enabled
  }
  issued_reports {
    INTEGER id PK
    TEXT report_uid UK
    TEXT report_type
    INTEGER entity_id
    TEXT evidence_sha256
    INTEGER ledger_valid
    INTEGER issued_by FK
    DATETIME created_at
  }
  backups {
    INTEGER id PK
    TEXT filename
    INTEGER size_bytes
    TEXT sha256_hash
    INTEGER evidence_count
    TEXT trigger_type
    INTEGER created_by FK
    DATETIME created_at
  }

  users ||--o{ user_sessions : "owns"
  users ||--|| notification_preferences : "configures"
  users ||--o{ cases : "manages"
  users ||--o{ evidence : "uploads"
  users ||--o{ chain_of_custody : "logs"
  users ||--o{ audit_logs : "records"
  users ||--o{ issued_reports : "generates"
  users ||--o{ backups : "creates"
  cases ||--o{ evidence : "contains"
  cases ||--o{ case_relationships : "links"
  evidence ||--o{ chain_of_custody : "hashes"
  evidence ||--o{ evidence_analysis : "scanned"
```
*Fig. 4.6: Entity Relationship Diagram (12 Core Tables; Supporting: `email_alerts`, `system_settings`)*

### 4.3.2 Schema Design
Implemented in `server/database.js` (`createTables()` and idempotent `migrateSchema()`):
1. **`users`** — Stores user credentials (`password_hash` via bcryptjs), roles (`admin`, `investigator`, `auditor`, `viewer`), and account active state.
2. **`user_sessions`** — Tracks issued JWT tokens via `jti`, IP/user-agent, expiry, and `revoked` flag for immediate session invalidation.
3. **`cases`** — Stores unique case numbers (`FV-YYYY-NNNN`), status (`open`, `in_progress`, `closed`, `archived`), priority (`low`, `medium`, `high`, `critical`), and ownership FKs.
4. **`evidence`** — Stores disk filenames, sanitized original names, MIME types, sizes, SHA-256 fingerprints, JSON metadata, and verification status (`is_verified`).
5. **`chain_of_custody`** — Hash-linked evidence event ledger storing `prev_hash` (`GENESIS` for initial entry) and `entry_hash`.
6. **`audit_logs`** — System-wide tamper-evident hash-linked ledger covering authentication, CRUD, verification, exports, and unauthorized attempts.
7. **`case_relationships`** — Stores unique bidirectional case links (`related`, `linked_investigation`, `parent_child`, `duplicate`, `follow_up`).
8. **`evidence_analysis`** — Persists risk levels, rule-based JSON findings, summaries, and analyst FKs.
9. **`notifications` & `notification_preferences`** — Priority-classified real-time notifications (`critical`, `high`, `medium`, `low`) and per-user delivery preferences.
10. **`issued_reports`** — Verification ledger storing unique Certificate & Report UIDs alongside evidence SHA-256 snapshots.
11. **`backups`, `email_alerts` & `system_settings`** — Tracks AES-256-GCM encrypted backup snapshots, dispatched/logged emails, and automated backup policies.

---

## 4.4 Input/Output Interface Design

### 4.4.1 User Interface (UI) Screens
The frontend spans 15 React views inside `client/src/pages/`:
- `Login.jsx` (Auth + Demo role selector + Dark/Light toggle)
- `Dashboard.jsx` (KPIs, Integrity Health, Storage, Activity AreaChart, Status PieChart, Investigator Workload, Security Monitoring)
- `Cases.jsx`, `CaseForm.jsx`, `CaseDetail.jsx` (Filters, Timeline, Mini Relationship Graph, Case PDF)
- `CaseRelationships.jsx` (Interactive full-vault SVG node-edge map)
- `Evidence.jsx`, `EvidenceUpload.jsx`, `EvidenceDetail.jsx` (Duplicate pre-check, File Preview, Duplicate Comparison, Metadata Viewer, Integrity Checker, Verification Certificate PDF, Hash-Linked Custody Ledger)
- `Assistant.jsx` (Email/URL Inspector, Case Intelligence Chat, Scan History)
- `AuditLogs.jsx` (User/Action/Entity/Date filters, Tamper Verification, Security Alert Filters, PDF/CSV Export)
- `Reports.jsx` (Case PDF, Evidence Certificate PDF, Audit PDF, CSV Exports, Certificate UID Verifier)
- `Backup.jsx` (Automation Policy, Encrypted Snapshots, Verify/Restore/Download, Email Outbox)
- `Users.jsx` & `Profile.jsx` (User CRUD, Password Update, Active Sessions, Notification Preferences)

### 4.4.2 API Design

*Table 4.1: Key Implemented REST & SSE Endpoints*

| Module | Endpoint | Method | Access | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Auth | `/api/auth/login`, `/logout`, `/sessions` | POST/GET/DEL | Public / Auth | Login, failed-login tracking, session revocation |
| Cases | `/api/cases`, `/api/cases/:id` | GET/POST/PUT/DEL | Role-enforced | CRUD, filters, assigned investigator check |
| Timeline & Map | `/api/timeline/case/:id`, `/api/relationships/*` | GET/POST/DEL | Auth / Inv+Adm | Chronological timeline & case links |
| Evidence | `/api/evidence/upload`, `/:id/preview`, `/:id/verify` | GET/POST/DEL | Inv+Adm (writes) | Magic-byte check, SHA-256, preview, verify |
| Duplicates | `/api/evidence/check-duplicate/:hash`, `/duplicates` | GET | Auth | Pre-upload and cross-case duplicate detection |
| Custody | `/api/custody`, `/evidence/:id/verify-chain` | GET/POST | Inv+Adm (writes) | Hash-linked custody entry & tamper verification |
| AI Assistant | `/api/analysis/inspect`, `/ask`, `/history`, `/:id` | GET/POST | Auth / Inv+Adm | Heuristic phishing/URL inspection & history |
| Audit | `/api/audit`, `/api/audit/verify-chain` | GET | Auth | User/date filters & hash-chain verification |
| Notifications | `/api/notifications/stream`, `/`, `/preferences`, `/emails` | GET/PUT/POST | Auth / Admin | Live SSE push, priorities, preferences, emails |
| Reports | `/api/reports/case/:id/pdf`, `/evidence/:id/certificate/pdf`, `/audit/pdf`, `/verify/:uid` | GET | Auth | Branded PDFs with Page X of Y & UID verification |
| Backup | `/api/backup`, `/create`, `/:id/verify`, `/:id/restore`, `/schedule` | GET/POST/PUT/DEL | Admin | AES-256-GCM snapshots, restore & schedule |

---

## 4.5 Module Description

- **Authentication & Session Module:** Generates signed JWT tokens (`jti`), logs `FAILED_LOGIN` events, monitors brute-force bursts, and revokes compromised sessions in real time.
- **Evidence Acquisition & Integrity Module:** Enforces upload security policy, computes SHA-256 fingerprints, extracts metadata, flags duplicates, serves inline previews, and compares live hashes against stored originals.
- **Cryptographic Ledger Module:** Computes SHA-256 links (`prev_hash` → `entry_hash`) across both custody and audit tables, verifying chronological order, link continuity, and payload immutability.
- **Reporting & Certificate Module:** Builds PDFKit documents with dynamic page numbering (`bufferPages: true`), persists certificate UIDs in `issued_reports`, and exposes `/api/reports/verify/:uid` to confirm authenticity.
- **Encrypted Backup & Alerting Module:** Compresses and encrypts SQLite + uploaded artifacts with AES-256-GCM, schedules automated backups, pushes SSE alerts, and records investigation email notifications.

---

# CHAPTER 5: IMPLEMENTATION & CODING

## 5.1 Programming Language and Framework Used
- **Backend:** JavaScript (Node.js CommonJS) with **Express.js** REST API, **sql.js** (WebAssembly SQLite), **PDFKit**, **Multer**, **bcryptjs**, **jsonwebtoken**, and Node built-in **crypto** / **zlib** / **net** / **tls**.
- **Frontend:** **React 18** (JSX), **Vite 6** bundler, **Tailwind CSS v4** (`@tailwindcss/vite`), **Recharts**, **Axios**, **React Router DOM v6**, and **Lucide React**.

## 5.2 Algorithmic Approach

### 5.2.1 Pseudocode — Cryptographic Hash-Chain Verification
```text
FUNCTION VerifyHashChain(records[]):
  expectedPrev = "GENESIS"
  prevTimestamp = 0
  FOR EACH record IN records (ordered by id ASC):
    linkValid  = (record.prev_hash == expectedPrev)
    recomputed = SHA256(JSON_SERIALIZE(record_fields + record.prev_hash + record.created_at))
    hashValid  = (record.entry_hash == recomputed)
    orderValid = (Timestamp(record.created_at) >= prevTimestamp)
    IF NOT (linkValid AND hashValid AND orderValid):
      FLAG Tampering(record.id, modified=!hashValid, broken=!linkValid, reordered=!orderValid)
    expectedPrev  = record.entry_hash
    prevTimestamp = Timestamp(record.created_at)
  RETURN Summary(valid, counts, flaggedEntryId)
```

### 5.2.2 Pseudocode — AES-256-GCM Backup Creation & Verification
```text
FUNCTION CreateEncryptedBackup():
  dbBytes    = ReadFile("forensic_vault.db")
  files[]    = ReadAllFilesWithSHA256("uploads/")
  bundle     = { version, database_sha256: SHA256(dbBytes), database_base64, evidence_files: files }
  compressed = GzipCompress(JSON(bundle))
  iv         = RandomBytes(12)
  key        = SHA256("fv-backup-key::" + BACKUP_SECRET)
  ciphertext, authTag = AES_256_GCM_Encrypt(compressed, key, iv)
  WriteArchive({ format: "FORENSIC_VAULT_BACKUP_V1", iv, authTag, payload: ciphertext })
```

### 5.2.3 Security Hardening and Rule Calibration
- Blocked 18 executable/script extensions (`BLOCKED_EXTENSIONS`) and inspected raw magic bytes before accepting uploads.
- Calibrated heuristic weights (+4 Critical for malware/SPF-DKIM-DMARC failure, +3 High for deceptive URLs/Base64/header mismatch, +2 Medium for phishing keywords/IPs) with explicit `engine_info` transparency.

## 5.3 Code Snippets and Explanation

### 5.3.1 Key Functionalities

**1. Hash-Linked Custody & Audit Computation (`server/database.js`):**
```javascript
function computeCustodyHash({ evidence_id, action, performed_by, details, ip_address, prev_hash, created_at }) {
  const payload = JSON.stringify({
    evidence_id: Number(evidence_id),
    action: action || '',
    performed_by: performed_by != null ? Number(performed_by) : null,
    details: details || null,
    ip_address: ip_address || null,
    prev_hash: prev_hash || 'GENESIS',
    created_at: created_at || '',
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}
```
*Explanation:* Serializes deterministic fields including `prev_hash` and computes an irreversible SHA-256 digest (`entry_hash`), ensuring any database row tampering breaks subsequent records.

**2. Magic-Byte File Signature Validation (`server/routes/evidence.js`):**
```javascript
if (bytesRead >= 2 && buf[0] === 0x4D && buf[1] === 0x5A) {
  return { valid: false, reason: 'Executable PE/MZ header blocked for security.' };
}
if (ext === '.pdf') {
  const isPdf = bytesRead >= 5 && buf.slice(0, 5).toString('ascii') === '%PDF-';
  if (!isPdf) return { valid: false, reason: 'Invalid PDF header signature.' };
}
```
*Explanation:* Prevents attackers from renaming Windows `.exe` binaries as `.pdf` or `.png` before uploading into the Evidence Vault.

**3. Session-Verified RBAC Guard (`server/middleware/auth.js`):**
```javascript
if (decoded.jti) {
  const session = getOne('SELECT id, revoked FROM user_sessions WHERE jti = ?', [decoded.jti]);
  if (session && session.revoked) {
    return res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
  }
}
```
*Explanation:* Ensures logged-out or admin-revoked tokens are immediately rejected even before their 24-hour JWT expiry elapses.

---

# CHAPTER 6: SOFTWARE TESTING

## 6.1 Testing Strategies

### 6.1.1 Unit Testing
Validated individual pure functions including SHA-256 digest generation, deterministic custody/audit hash linkage, URL/phishing heuristic pattern extractors, and AES-256-GCM encryption/decryption envelopes.

### 6.1.2 Integration Testing
Verified end-to-end REST API routes against live `sql.js` persistence via an automated integration runner (`server/tests/run-tests.js`) covering authentication, multipart uploads, database migrations, PDF generation, and live database reloads after backup restoration.

### 6.1.3 System & RBAC Security Testing
Executed cross-role authorization scenarios across all four system roles (`admin`, `investigator`, `viewer`, `auditor`), malicious file upload attempts, and tamper-detection simulations.

## 6.2 Test Cases

### 6.2.1 Sample Test Cases with Expected vs. Actual Results

*Table 6.1: Automated Test Cases Executed (`server/tests/run-tests.js`)*

| TC ID | Test Description | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Health Check (`GET /api/health`) | `200 OK`, status `"ok"` | Returned `200 OK` (`v3.0.0`) | **PASS** |
| TC-02 | Multi-role Login (`admin`, `investigator`, `viewer`, `auditor`) | `200 OK`, JWT + `jti` returned | All 4 logins & sessions created | **PASS** |
| TC-03 | Failed Login Monitoring (`admin` wrong password) | `401`, `FAILED_LOGIN` audit recorded | Returned `401`, session list `200` | **PASS** |
| TC-04 | Audit Log Cryptographic Hash-Chain Verification | `valid: true`, intact ledger | Verified intact across all entries | **PASS** |
| TC-05 | Case CRUD & Unassignment (`assigned_to: null`) + Invalid ID | `201`/`200` CRUD, `400` on invalid ID | Case unassign & validation passed | **PASS** |
| TC-06 | Secure Upload Rejection (`.exe` & spoofed `.pdf`) | Both blocked with `400 Bad Request` | Rejected with `400` | **PASS** |
| TC-07 | Evidence Upload, Metadata Extraction & Duplicate SHA-256 | `201`, `line_count` extracted, dup flagged | Duplicate pre-check & flag `true` | **PASS** |
| TC-08 | Evidence Download, Preview, Integrity & Custody Verify | `200`, `kind: 'text'`, `VERIFIED`, chain intact | All 4 operations succeeded | **PASS** |
| TC-09 | AI Assistant Scan, Direct Inspect, History & Ask | `rule_based_only`, `rule_id`, history saved | Returned `high/critical` + citations | **PASS** |
| TC-10 | Case PDF, Verification Certificate PDF, Audit PDF & CSV | Valid `%PDF` headers & CSV columns | All 4 exports generated validly | **PASS** |
| TC-11 | Notifications Read/Unread, Preferences, Emails & Search | Priority updates & live search hits | Returned expected DB records | **PASS** |
| TC-12 | 4-Role RBAC (`viewer`/`auditor` blocked, `UNAUTHORIZED` logged) | `403` on writes, `UNAUTHORIZED` logged | Blocked & audited accurately | **PASS** |
| TC-13 | Encrypted Backup Create, Verify, Restore & Cleanup | Snapshot created, verified & restored | All steps succeeded cleanly | **PASS** |

## 6.3 Performance Metrics and Security Evaluation

### 6.3.1 Integrity & Tamper Detection Matrix
- Evidence SHA-256 verification detects single-bit file modifications (`VERIFIED` → `INTEGRITY MISMATCH`) and triggers critical notifications + email alerts.
- Custody & Audit hash chains independently detect **row payload edits** (`!hash_valid`), **row deletions** (`!link_valid`), and **chronological reordering** (`!order_valid`).

### 6.3.2 Role-Based Access Control (RBAC) Matrix

*Table 6.2: Role-Based Access Control Enforcement Matrix*

| Capability | Admin | Investigator | Viewer | Auditor |
| :--- | :---: | :---: | :---: | :---: |
| View Dashboard, Cases, Evidence, Previews & Timeline | Yes | Yes | Yes | Yes |
| Create Cases / Upload Evidence / Verify Integrity / AI Scan | Yes | Yes | No (`403`) | No (`403`) |
| Edit Cases | Any Case | Assigned / Created | No (`403`) | No (`403`) |
| Delete Cases / Manage Users / Backup & Restore | Yes | No (`403`) | No (`403`) | No (`403`) |

### 6.3.3 Automated Test Suite Summary
- **Backend Test Runner (`npm test`):** **13 passed, 0 failed** (100% pass rate).
- **Frontend Production Build (`npx vite build`):** **1,900 modules transformed, 0 errors**.

---

# CHAPTER 7: RESULTS AND DISCUSSION

## 7.1 Experimental Setup

### 7.1.1 Hardware/Software Setup
Executed on Windows (x64) running Node.js with Express.js bound to port `3000` and Vite 6 serving the React 18 SPA on port `5173` (proxying `/api/*` requests to `localhost:3000`). SQLite persistence was backed by `server/forensic_vault.db`.

### 7.1.2 Threat Scoring & Security Thresholds
- Phishing / malware rule weights: Critical (`+4`), High (`+3`), Medium (`+2`), Low (`+1`); Risk Tiers: Critical (`≥15`), High (`8–14`), Medium (`4–7`), Low (`<4`).
- Suspicious login threshold: `≥3` `FAILED_LOGIN` events within 15 minutes triggers a `critical` real-time SSE alert and email alert.

## 7.2 System Performance & Security Analysis

### 7.2.1 API Latency and Verification Consistency
API server logs confirmed sub-10ms response times for metadata queries, audit hash-chain verification (`~3–4 ms`), duplicate SHA-256 checks (`~1 ms`), and dashboard analytics (`~5 ms`), while PDF generation (Case Report and Verification Certificate) completed in `~17–40 ms`.

### 7.2.2 Hash-Chain Tamper Sensitivity Analysis
Any direct SQL modification, deletion, or timestamp alteration in `chain_of_custody` or `audit_logs` immediately invalidates the `entry_hash` or downstream `prev_hash`, pinpointing the exact `broken_at_id`.

### 7.2.3 Rule-Based Engine Explainability Comparison
Unlike opaque AI summaries, returning `rule_id` and per-indicator point weights allows investigators to defend *exactly why* an email or URL was flagged (e.g., `From`/`Reply-To` mismatch + shortened redirect URL + `Received-SPF: fail`).

## 7.3 Comparison with Existing Systems
Forensic Vault bridges the gap between lightweight web case trackers and heavyweight standalone desktop forensic tools by combining multi-user RBAC, cryptographic hash-linked custody/audit ledgers, duplicate detection, inline file previews, rule-based phishing inspection, PDF verification certificates, and AES-256-GCM backups inside one zero-cost web deployment.

## 7.4 Visualization of Results

### 7.4.1 Graphs, Charts, and Performance Trends
The **Forensic Command Dashboard** renders real-time SQLite aggregations using Recharts:
- **14-Day Activity AreaChart:** Tracks daily audit & investigative event volume.
- **Cases by Status Donut PieChart:** Clickable status segments (`open`, `in_progress`, `closed`, `archived`) filtering `/cases`.
- **Monthly Evidence BarChart:** Tracks evidence intake volume over configurable windows (30/90/180/365 days).
- **Case Resolution Progress & Security Monitoring Strip:** Displays resolution percentage, integrity health %, duplicate SHA-256 groups, vault storage used, and 24h failed/unauthorized login alerts.

## 7.5 Screenshots of Working System

*(Run the application locally at `http://localhost:5173`, sign in with `admin / admin123`, and insert captured screenshots below before printing for submission.)*

- **[Screenshot Placeholder 7.1]** Login Screen (Dark Cybersecurity Theme & Role Credentials)
  *Fig. 7.1: Secure JWT Login Interface*
- **[Screenshot Placeholder 7.2]** Forensic Command Dashboard (KPIs, Recharts Analytics & Security Alerts)
  *Fig. 7.2: Advanced Investigation Analytics Dashboard*
- **[Screenshot Placeholder 7.3]** Case Detail View (Investigation Timeline & SVG Case Relationship Graph)
  *Fig. 7.3: Case Detail with Timeline and Relationship Graph*
- **[Screenshot Placeholder 7.4]** Evidence Detail View (Metadata, Preview, Integrity Checker & Hash-Linked Custody Ledger)
  *Fig. 7.4: Evidence Detail, Preview, and Custody Ledger Verification*
- **[Screenshot Placeholder 7.5]** AI Investigation Assistant (Explainable Rule-Based Phishing & URL Inspector)
  *Fig. 7.5: AI Investigation Assistant Threat Assessment*
- **[Screenshot Placeholder 7.6]** Tamper-Evident Audit Logs & Encrypted Backup Recovery Console
  *Fig. 7.6: Audit Hash-Chain Verification and AES-256-GCM Backup Console*

---

# CHAPTER 8: CONCLUSION AND FUTURE ENHANCEMENTS

## 8.1 Conclusion
**Forensic Vault – Advanced Digital Forensics and Evidence Management System** successfully achieves all objectives of an industry-grade MCA major project. It delivers a cohesive, secure, and tamper-evident platform spanning authentication, session revocation, 4-role RBAC enforcement, SHA-256 integrity verification, duplicate evidence detection, dual hash-linked Custody and Audit ledgers, explainable phishing/URL triage, SSE real-time alerts, PDF investigation reports and verification certificates, and AES-256-GCM encrypted backup and recovery—validated with **13/13 passing automated tests** and a clean Vite production build.

## 8.2 Limitations of the Project
1. Evidence storage currently targets local disk (`server/uploads/`) with a 50 MB per-file upload cap rather than distributed multi-gigabyte disk image (`E01`/`DD`) streaming.
2. The AI Investigation Assistant runs deterministic rule-based heuristics by default unless an external LLM API key is explicitly integrated, and email delivery relies on local database logging unless SMTP credentials are configured.
3. `sql.js` stores the active SQLite database in memory with automatic disk synchronization, which works well for departmental scale but is less suited than PostgreSQL for heavy concurrent multi-server deployments.

## 8.3 Scope for Future Enhancements
- Migrate persistence to **PostgreSQL** with S3/MinIO object storage for multi-gigabyte raw disk images (`E01`, `AFF4`).
- Integrate optional hardware-backed **HSM / X.509 digital signatures** on PDF Verification Certificates.
- Add automated YARA rule scanning and PCAP packet-level protocol visualization inside the Evidence Vault.
- Enable Multi-Factor Authentication (TOTP MFA) and SSO (OAuth2/OIDC) for enterprise SOC teams.

---

# REFERENCES

1. National Institute of Standards and Technology (NIST), *SP 800-86: Guide to Integrating Forensic Techniques into Incident Response*, 2006.
2. National Institute of Standards and Technology (NIST), *FIPS PUB 180-4: Secure Hash Standard (SHS — SHA-256)*, 2015.
3. National Institute of Standards and Technology (NIST), *SP 800-38D: Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (AES-GCM)*, 2007.
4. Jones, M., Bradley, J., & Sakimura, N., *RFC 7519: JSON Web Token (JWT)*, IETF, 2015.
5. OpenJS Foundation, *Node.js Documentation — Crypto, Zlib, File System, and Stream APIs*, https://nodejs.org/docs.
6. Express.js & Multer Documentation, *Routing, Middleware Security & Multipart Upload Handling*, https://expressjs.com.
7. Meta Open Source & Vite Team, *React 18 & Vite 6 Documentation*, https://react.dev and https://vite.dev.
8. SQLite & sql.js Contributors, *WebAssembly SQLite Documentation*, https://sql.js.org.
9. PDFKit Contributors, *PDF Generation Library for Node.js*, https://pdfkit.org.
