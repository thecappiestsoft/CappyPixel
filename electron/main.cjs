// Okno programu na Windows, macOS i Linux. Strona działa z własnego protokołu app://, bez dostępu do Node.
const { app, BrowserWindow, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
// Dane zostają w folderze z czasów nazwy Kapixel, żeby po aktualizacji nie zniknęły projekty i ustawienia.
app.setPath('userData', path.join(app.getPath('appData'), 'Kapixel'));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function open() {
  const w = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, backgroundColor: '#171920', autoHideMenuBar: true, icon: path.join(__dirname, '..', 'build', 'icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  if (process.platform !== 'darwin') w.setMenu(null); // na Macu menu systemowe obsługuje Cmd+Q i schowek
  w.loadURL('app://kapixel/index.html');
}
// linki https otwiera przeglądarka, a instrukcja (app://) dostaje własne okno
app.on('web-contents-created', (_e, c) => {
  c.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('app://kapixel/pomoc/')) return { action: 'allow', overrideBrowserWindowOptions: { width: 1100, height: 850, autoHideMenuBar: true } };
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  c.on('will-navigate', (e, url) => { if (url.startsWith('https://')) shell.openExternal(url); if (!url.startsWith('app://kapixel/')) e.preventDefault(); });
});
app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const file = path.normalize(path.join(DIST, decodeURIComponent(new URL(req.url).pathname)));
    if (!file.startsWith(DIST + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  open();
});
app.on('window-all-closed', () => app.quit());
