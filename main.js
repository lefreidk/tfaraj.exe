const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, session, shell } = require('electron');
const path = require('path');

let mainWindow = null;
let splashWindow = null;
let tray = null;
let adBlockEnabled = true;

const AD_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'adservice.google.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'adsterra.com',
  'exoclick.com',
  'juicyads.com',
  'trafficjunky.net',
  'clickadu.com'
];

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
}

function setupAdBlocker() {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    if (!adBlockEnabled) {
      return callback({ cancel: false });
    }
    try {
      const url = new URL(details.url);
      const host = url.hostname.toLowerCase();
      const isBlocked = AD_DOMAINS.some((domain) => host === domain || host.endsWith('.' + domain));
      return callback({ cancel: isBlocked });
    } catch {
      return callback({ cancel: false });
    }
  });
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 320,
    frame: false,
    transparent: false,
    backgroundColor: '#0a0a0f',
    resizable: false,
    alwaysOnTop: true,
    center: true,
    icon: path.join(__dirname, 'build', 'icon.png')
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#0a0a0f',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0a0a0f',
      symbolColor: '#f0f0f5',
      height: 38
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, 'www', 'index.html'));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Allow Firebase Google Auth popups
    if (url.includes('accounts.google.com') || url.includes('firebaseapp.com')) {
      return { action: 'allow' };
    }
    // Open official social links in system browser
    if (
      url.includes('facebook.com') ||
      url.includes('instagram.com') ||
      url.includes('tiktok.com')
    ) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    // Block ad popups if enabled
    if (adBlockEnabled) {
      return { action: 'deny' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      setTimeout(() => {
        if (splashWindow && !splashWindow.isDestroyed()) {
          splashWindow.close();
          splashWindow = null;
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          mainWindow.focus();
        }
      }, 900);
    } else {
      mainWindow.show();
    }
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  tray = new Tray(path.join(__dirname, 'build', 'icon.png'));
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'فتح TFARAJ',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: 'إغلاق التطبيق نهائياً',
      click: () => {
        app.isQuiting = true;
        app.quit();
      }
    }
  ]);
  tray.setToolTip('TFARAJ');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

ipcMain.on('tfaraj:set-adblock', (_event, enabled) => {
  adBlockEnabled = Boolean(enabled);
});

ipcMain.on('tfaraj:toggle-fullscreen', () => {
  if (mainWindow) {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  }
});

app.whenReady().then(() => {
  setupAdBlocker();
  createSplashWindow();
  createMainWindow();
  createTray();

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F11' && input.type === 'keyDown') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    } else if (input.key === 'Escape' && input.type === 'keyDown') {
      if (mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(false);
      } else {
        mainWindow.webContents.executeJavaScript('window.tfarajHandleBack && window.tfarajHandleBack()');
      }
    } else if ((input.control || input.meta) && input.key.toLowerCase() === 'f' && input.type === 'keyDown') {
      mainWindow.webContents.executeJavaScript("var s = document.getElementById('searchInput'); if(s){ s.focus(); s.select(); }");
      event.preventDefault();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
