const { app, BrowserWindow, ipcMain, net, protocol, session } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

// Packaged builds carry the game in game/. During development it is the folder above.
const ROOT = app.isPackaged ? path.join(__dirname, 'game') : path.join(__dirname, '..');
app.setName('Dreamwick');
const SAVES = path.join(app.getPath('appData'), 'Dreamwick', 'saves');
app.setPath('userData', path.join(app.getPath('appData'), 'Dreamwick', 'runtime'));

// Needed for the Steam overlay to draw over an Electron window.
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('disable-direct-composition');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

protocol.registerSchemesAsPrivileged([{ scheme: 'dreamwick', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let win;
const file = (key) => { if (!/^[\w.-]{1,64}$/.test(key)) throw new Error('bad save name'); return path.join(SAVES, `${key}.json`); };
ipcMain.on('read', (e, key) => { try { e.returnValue = fs.readFileSync(file(key), 'utf8'); } catch { e.returnValue = null; } });
ipcMain.on('write', (_, key, text) => {
  // Write beside, then swap, so a crash mid-save cannot destroy the old one.
  try { const f = file(key); fs.mkdirSync(SAVES, { recursive: true }); fs.writeFileSync(`${f}.tmp`, String(text)); fs.renameSync(`${f}.tmp`, f); } catch (err) { console.error('save failed', err); }
});
ipcMain.on('quit', () => app.quit());
ipcMain.on('fullscreen', (_, on) => win?.setFullScreen(!!on));

app.whenReady().then(() => {
  protocol.handle('dreamwick', (req) => {
    const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (f !== ROOT && !f.startsWith(ROOT + path.sep)) return new Response('no', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  // Nothing in the game needs a permission beyond holding the pointer.
  session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'pointerLock' || what === 'fullscreen'));
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 640, minHeight: 400, fullscreen: !process.argv.includes('--windowed'), backgroundColor: '#120c26', autoHideMenuBar: true, title: 'Dreamwick', show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.removeMenu(); win.once('ready-to-show', () => win.show());
  const tell = () => win.webContents.send('fullscreen', win.isFullScreen()); win.on('enter-full-screen', tell); win.on('leave-full-screen', tell); win.webContents.on('did-finish-load', tell);
  win.webContents.on('before-input-event', (_, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) win.setFullScreen(!win.isFullScreen()); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadURL('dreamwick://game/index.html');
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
