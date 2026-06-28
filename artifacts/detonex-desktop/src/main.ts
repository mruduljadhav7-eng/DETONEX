import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  Menu,
  nativeTheme,
} from "electron";
import * as path from "path";
import * as fs from "fs";
import * as crypto from "crypto";
import { ChildProcess, spawn } from "child_process";

// ── Edition / model config ────────────────────────────────────────────────────

const EDITION = process.env.DETONEX_EDITION ?? "standard";
const MODEL_MAP: Record<string, string> = {
  standard:     "mistral:7b-instruct-q4_K_M",
  professional: "qwen2.5:14b-q4_K_M",
};
const MODEL = process.env.DETONEX_MODEL ?? MODEL_MAP[EDITION] ?? MODEL_MAP.standard;

// ── Paths ─────────────────────────────────────────────────────────────────────

const IS_PACKAGED = app.isPackaged;
const RESOURCES   = IS_PACKAGED ? process.resourcesPath : path.join(__dirname, "..", "resources");
const ENGINE_DIR  = path.join(RESOURCES, "engine");
const RENDERER_DIR = path.join(RESOURCES, "renderer");
const API_DIR     = path.join(RESOURCES, "api-server");
const USER_DATA   = app.getPath("userData");
const DB_PATH     = path.join(USER_DATA, "detonex-auth.db");
const LOG_PATH    = path.join(USER_DATA, "detonex.log");

// ── Port allocation ───────────────────────────────────────────────────────────

const ENGINE_PORT  = 18001;
const API_PORT     = 13000;
const OLLAMA_PORT  = 11434;
const OLLAMA_URL   = `http://localhost:${OLLAMA_PORT}`;

// ── Logging ──────────────────────────────────────────────────────────────────

function log(msg: string): void {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  process.stdout.write(line);
  fs.appendFileSync(LOG_PATH, line);
}

// ── Process handles ───────────────────────────────────────────────────────────

let engineProc: ChildProcess | null = null;
let apiProc:    ChildProcess | null = null;
let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;

// ── Health check ─────────────────────────────────────────────────────────────

async function waitForUrl(url: string, maxMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok || res.status < 500) return true;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// ── Spawn Python ballistics engine ────────────────────────────────────────────

function startEngine(): Promise<void> {
  return new Promise((resolve, reject) => {
    const exe = path.join(
      ENGINE_DIR,
      process.platform === "win32" ? "detonex-engine.exe" : "detonex-engine"
    );

    if (!fs.existsSync(exe)) {
      log(`[ENGINE] Executable not found: ${exe}`);
      reject(new Error(`Ballistics engine executable not found: ${exe}`));
      return;
    }

    log(`[ENGINE] Starting ${exe} on port ${ENGINE_PORT}`);
    engineProc = spawn(exe, [], {
      env: {
        ...process.env,
        PORT: String(ENGINE_PORT),
        DATABASE_URL: `sqlite:///${path.join(USER_DATA, "ballistics.db")}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    engineProc.stdout?.on("data", (d: Buffer) => log(`[ENGINE] ${d.toString().trim()}`));
    engineProc.stderr?.on("data", (d: Buffer) => log(`[ENGINE-ERR] ${d.toString().trim()}`));
    engineProc.on("error", (e) => { log(`[ENGINE] error: ${e.message}`); reject(e); });

    waitForUrl(`http://localhost:${ENGINE_PORT}/api/ballistics/health`, 30_000)
      .then((ok) => {
        if (ok) { log("[ENGINE] Ready"); resolve(); }
        else reject(new Error("Ballistics engine failed to start within 30 s"));
      })
      .catch(reject);
  });
}

// ── Spawn embedded Node API server ────────────────────────────────────────────

function startApiServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    const entryPoint = IS_PACKAGED
      ? path.join(API_DIR, "index.cjs")
      : path.join(__dirname, "..", "..", "api-server", "dist", "index.cjs");

    if (!fs.existsSync(entryPoint)) {
      log(`[API] Entry point not found: ${entryPoint} — skipping embedded server`);
      resolve();
      return;
    }

    log(`[API] Starting on port ${API_PORT}`);
    apiProc = spawn(process.execPath, [entryPoint], {
      env: {
        ...process.env,
        PORT: String(API_PORT),
        NODE_ENV: "production",
        BALLISTICS_PY_URL: `http://localhost:${ENGINE_PORT}`,
        OLLAMA_URL,
        DETONEX_EDITION: EDITION,
        DETONEX_MODEL: MODEL,
        DETONEX_AUTH_DB_PATH: DB_PATH,
        DETONEX_JWT_SECRET: getOrCreateSecret(),
        DETONEX_RENDERER_DIR: RENDERER_DIR,
        DETONEX_DESKTOP: "true",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    apiProc.stdout?.on("data", (d: Buffer) => log(`[API] ${d.toString().trim()}`));
    apiProc.stderr?.on("data", (d: Buffer) => log(`[API-ERR] ${d.toString().trim()}`));
    apiProc.on("error", (e) => { log(`[API] error: ${e.message}`); reject(e); });

    waitForUrl(`http://localhost:${API_PORT}/api/healthz`, 15_000)
      .then((ok) => {
        if (ok) { log("[API] Ready"); resolve(); }
        else reject(new Error("API server failed to start within 15 s"));
      })
      .catch(reject);
  });
}

// ── JWT secret (persisted per-install) ───────────────────────────────────────

function getOrCreateSecret(): string {
  const secretPath = path.join(USER_DATA, ".jwt_secret");
  if (fs.existsSync(secretPath)) {
    return fs.readFileSync(secretPath, "utf8").trim();
  }
  const secret = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(secretPath, secret, { mode: 0o600 });
  return secret;
}

// ── Splash window ─────────────────────────────────────────────────────────────

function createSplash(): void {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.loadFile(path.join(__dirname, "splash.html"));
}

// ── Main window ───────────────────────────────────────────────────────────────

function createMainWindow(): void {
  nativeTheme.themeSource = "dark";

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    title: `Detonex ${EDITION === "professional" ? "Professional" : "Standard"} — Valyris Systems`,
    backgroundColor: "#0f1117",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      sandbox: true,
    },
  });

  // Always load renderer from the embedded HTTP server so that relative
  // /api/… fetch calls resolve correctly (file:// breaks same-origin requests).
  const rendererUrl = `http://localhost:${API_PORT}`;

  log(`[MAIN] Loading renderer: ${rendererUrl}`);
  void mainWindow.loadURL(rendererUrl);

  mainWindow.once("ready-to-show", () => {
    splashWindow?.close();
    splashWindow = null;
    mainWindow?.show();
  });

  mainWindow.on("closed", () => { mainWindow = null; });

  buildAppMenu();
}

// ── Application menu ─────────────────────────────────────────────────────────

function buildAppMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        { role: "quit", label: "Exit Detonex" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" }, { role: "redo" }, { type: "separator" },
        { role: "cut" }, { role: "copy" }, { role: "paste" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" }, { role: "forceReload" }, { type: "separator" },
        { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
        { type: "separator" }, { role: "togglefullscreen" },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "About Detonex",
          click: () => {
            void dialog.showMessageBox(mainWindow!, {
              type: "info",
              title: "About Detonex",
              message: `Detonex ${EDITION === "professional" ? "Professional" : "Standard"} v${app.getVersion()}`,
              detail: `Valyris Systems Ballistics Analysis Suite\nModel: ${MODEL}\nData: ${USER_DATA}`,
            });
          },
        },
        {
          label: "Open Log File",
          click: () => void shell.openPath(LOG_PATH),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ── IPC handlers ─────────────────────────────────────────────────────────────

ipcMain.handle("app:getVersion",  () => app.getVersion());
ipcMain.handle("app:getEdition",  () => EDITION);
ipcMain.handle("app:getModel",    () => MODEL);
ipcMain.handle("app:getApiPort",  () => API_PORT);

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  log(`[MAIN] Detonex ${EDITION} starting — v${app.getVersion()}`);
  log(`[MAIN] User data: ${USER_DATA}`);

  createSplash();

  try {
    await Promise.all([startEngine(), startApiServer()]);
    createMainWindow();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    log(`[MAIN] Fatal startup error: ${msg}`);
    void dialog.showErrorBox(
      "Detonex failed to start",
      `${msg}\n\nSee log: ${LOG_PATH}`
    );
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  log("[MAIN] Shutting down child processes");
  engineProc?.kill();
  apiProc?.kill();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

// ── Security: reject all permission requests ─────────────────────────────────

app.on("web-contents-created", (_e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (e, url) => {
    const allowed = [
      `http://localhost:${API_PORT}`,
      `file://`,
    ];
    if (!allowed.some((prefix) => url.startsWith(prefix))) {
      e.preventDefault();
      log(`[MAIN] Blocked navigation to: ${url}`);
    }
  });
});
