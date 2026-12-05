const { app, BrowserWindow, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

let localServer;
let mainWindow;

function logMainEvent(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  console.error(line.trim());

  try {
    const logFile = path.join(path.dirname(app.getPath('exe')), 'fray-hub-electron.log');
    fs.appendFileSync(logFile, line);
  } catch {
    // Keep the original console error if the user data folder is unavailable.
  }
}

function createLocalServer() {
  const webRoot = path.resolve(app.getAppPath(), 'www');
  const indexFile = path.join(webRoot, 'index.html');

  return http.createServer((request, response) => {
    let pathname;

    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    } catch {
      response.writeHead(400).end('Bad request');
      return;
    }

    const requestedFile = path.resolve(webRoot, `.${pathname}`);
    if (requestedFile !== webRoot && !requestedFile.startsWith(`${webRoot}${path.sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    let filePath = requestedFile;
    if (pathname.endsWith('/') || pathname === '/') filePath = indexFile;

    fs.stat(filePath, (error, stats) => {
      if (!error && stats.isFile()) {
        sendFile(filePath, response);
        return;
      }

      // Let Angular handle client-side routes, but keep missing asset requests as 404s.
      if (!path.extname(pathname)) {
        sendFile(indexFile, response);
        return;
      }

      response.writeHead(404).end('Not found');
    });
  });
}

function sendFile(filePath, response) {
  const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  response.writeHead(200, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff'
  });
  fs.createReadStream(filePath).pipe(response);
}

function createWindow(origin) {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: true,
    title: 'Fray Hub',
    icon: path.join(__dirname, 'assets', 'fray-hub.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#F8F9FA',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.setMenu(null);

  mainWindow.webContents.on('did-fail-load', (_event, code, description, validatedURL) => {
    logMainEvent(`Renderer load failed at ${validatedURL}: ${description} (${code})`);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logMainEvent(`Renderer process exited: ${details.reason} (${details.exitCode})`);
  });
  mainWindow.webContents.on('did-finish-load', () => logMainEvent(`Renderer loaded ${mainWindow.webContents.getURL()}`));
  mainWindow.on('closed', () => {
    logMainEvent('Browser window closed');
    mainWindow = null;
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });

  mainWindow.loadURL(origin).catch((error) => logMainError(`Could not open ${origin}: ${error.message}`));
  return mainWindow;
}

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('com.frayhub.desktop');
  logMainEvent(`Electron ready; appPath=${app.getAppPath()}`);
  localServer = createLocalServer();
  localServer.on('error', (error) => {
    logMainEvent(`Local web server failed: ${error.message}`);
    app.quit();
  });
  localServer.listen(0, '127.0.0.1', () => {
    const address = localServer.address();
    const origin = `http://127.0.0.1:${address.port}`;
    logMainEvent(`Local web server listening at ${origin}`);
    createWindow(origin);
    logMainEvent('Browser window created');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && localServer?.listening) {
      const address = localServer.address();
      createWindow(`http://127.0.0.1:${address.port}`);
    }
  });
}).catch((error) => {
  logMainEvent(`Electron startup failed: ${error.stack || error.message}`);
  app.quit();
});

app.on('before-quit', () => {
  logMainEvent('Electron is quitting');
  if (localServer?.listening) localServer.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
