# Detonex Desktop — Build Guide

**Valyris Systems · Ballistics Analysis Suite**  
Offline-capable Windows desktop application with embedded local AI.

---

## Editions

| Edition       | AI Model                   | RAM Requirement | Target                    |
|--------------|----------------------------|-----------------|---------------------------|
| Standard     | `mistral:7b-instruct-q4_K_M` | 16 GB           | Laptops / field systems   |
| Professional | `qwen2.5:14b-q4_K_M`        | 32 GB           | Workstations / servers    |

---

## Prerequisites (Windows build machine)

- **Windows 10/11 x64** — electron-builder produces Windows-only installers from this repo
- **Node.js 20 LTS** — https://nodejs.org
- **pnpm 10+** — `npm i -g pnpm`
- **Python 3.10–3.12** — https://python.org (add to PATH)
- **Visual C++ Build Tools** — required for `better-sqlite3` native module
- **Ollama** — https://ollama.com/download (for model pull during installer)

---

## Quick Build

### Standard Edition (Mistral 7B)
```bat
cd artifacts\detonex-desktop\scripts
build-standard.bat
```
Output: `artifacts\detonex-desktop\dist\Detonex-Standard-1.0.0-x64-Setup.exe`

### Professional Edition (Qwen2.5 14B)
```bat
cd artifacts\detonex-desktop\scripts
build-professional.bat
```
Output: `artifacts\detonex-desktop\dist\Detonex-Professional-1.0.0-x64-Setup.exe`

---

## What the build scripts do

1. **Install workspace dependencies** — `pnpm install`
2. **Build the React frontend** with `VITE_DESKTOP_MODE=true` (ballistics-only, auth required)
3. **Build the Node.js API server** — handles auth, Ollama proxy, audit logging
4. **Bundle the Python ballistics engine** via PyInstaller into `detonex-engine.exe`
5. **Compile the Electron main process** TypeScript
6. **Package with electron-builder** → NSIS installer `.exe`

---

## Architecture (packaged app)

```
Detonex.exe (Electron)
├── Electron main process
│   ├── Spawns resources/engine/detonex-engine.exe  (FastAPI, SQLite, port 18001)
│   ├── Spawns embedded Node.js API server          (Express, port 13000)
│   └── Manages Ollama subprocess                   (localhost:11434)
├── Renderer (file:// — built React app)
│   ├── Login screen (JWT auth, SQLite user store)
│   ├── Ballistics designer + results
│   ├── AI Analysis panel (streams from Ollama)
│   ├── Reactant database browser
│   ├── User management (admin)
│   └── Audit log viewer (admin/senior_analyst)
└── Data directory: %APPDATA%\Detonex\
    ├── detonex-auth.db    (users, sessions, audit log)
    ├── ballistics.db      (regression laws, calibration data)
    └── detonex.log
```

---

## First-run default credentials

| Username | Password        | Role  |
|----------|-----------------|-------|
| `admin`  | `Detonex@Admin1` | Admin |

**Change the admin password immediately after first login** via User Management.

The default password can be overridden at build time:
```bat
set DETONEX_ADMIN_PASSWORD=YourSecurePassword
build-standard.bat
```

---

## Python engine SQLite migration

The ballistics engine normally uses PostgreSQL. For the desktop build, it uses SQLite via a modified `DATABASE_URL`:

```
DATABASE_URL=sqlite:///C:\Users\<user>\AppData\Roaming\Detonex\ballistics.db
```

The Electron main process sets this env var before spawning the engine. On first run, `desktop_init.py` initialises the SQLite schema automatically.

If you have existing PostgreSQL data to migrate, run the included migration helper:
```bat
cd services\ballistics-engine
python migrate_to_sqlite.py --source postgresql://... --dest sqlite:///detonex.db
```

---

## Ollama model management

The NSIS installer automatically:
1. Installs Ollama if not present
2. Runs `ollama pull <model>` in the background during installation

For offline environments without internet access during install:
1. Pull the model on a connected machine: `ollama pull mistral:7b-instruct-q4_K_M`
2. Export: `ollama export mistral:7b-instruct-q4_K_M > mistral.tar`  
3. Import on target: `ollama import mistral < mistral.tar`

---

## Environment variables (runtime)

| Variable               | Default                     | Description                          |
|-----------------------|-----------------------------|--------------------------------------|
| `DETONEX_EDITION`     | `standard`                  | `standard` or `professional`         |
| `DETONEX_MODEL`       | Edition-derived             | Override Ollama model name           |
| `DETONEX_AUTH_DB_PATH`| `%APPDATA%\Detonex\auth.db` | Override SQLite auth DB path         |
| `DETONEX_JWT_SECRET`  | Auto-generated per-install  | JWT signing key (32+ random bytes)   |
| `DETONEX_ADMIN_PASSWORD` | `Detonex@Admin1`         | Default admin password (build-time)  |
| `OLLAMA_URL`          | `http://localhost:11434`    | Ollama API endpoint                  |
| `BALLISTICS_PY_URL`   | `http://localhost:18001`    | Python engine endpoint               |

---

## RBAC roles

| Role             | Permissions                                      |
|-----------------|--------------------------------------------------|
| `analyst`        | Run ballistics simulations, view results, AI     |
| `senior_analyst` | All analyst permissions + view audit log         |
| `admin`          | All permissions + user management + full audit   |

---

## Signing the installer (optional)

To code-sign the Windows installer, add to `electron-builder.base.yml`:
```yaml
win:
  certificateFile: path/to/cert.pfx
  certificatePassword: ${CERT_PASSWORD}
```

Or use `signtool.exe` on the output `.exe` after build.
