import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';

let backendProcess;

const startBackend = () => {
  const backendPath = app.isPackaged
    ? path.join(process.resourcesPath, 'backend', 'server.ts')
    : path.join(app.getAppPath(), 'backend', 'server.ts');
  const localBun = path.join(homedir(), '.bun', 'bin', 'bun');
  backendProcess = spawn(
    existsSync(localBun) ? localBun : 'bun',
    ['run', backendPath],
    {
      cwd: app.isPackaged ? process.resourcesPath : app.getAppPath(),
      env: process.env,
      stdio: 'ignore',
    },
  );
  backendProcess.on('error', (error) =>
    console.error('Vidoo backend:', error.message),
  );
};

const backendReady = async () => {
  try {
    const response = await fetch('http://127.0.0.1:4187/health', {
      signal: AbortSignal.timeout(700),
    });
    return response.ok;
  } catch {
    return false;
  }
};

const ensureBackend = async () => {
  if (await backendReady()) return;
  startBackend();
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await backendReady()) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  console.error('Vidoo backend belum siap. Periksa Bun dan MySQL vidoo.');
};

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  await ensureBackend();
  createWindow();

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => backendProcess?.kill());

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
