'use strict';
/* build/icon.svg から icon.png（512px）と icon.ico（16〜256px）を作る。絵を直した時だけ使う: npx electron scripts/icon.js */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const BUILD = path.join(__dirname, '..', 'build');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(BUILD, 'icon.svg'), 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  await win.loadURL('data:text/html,<title>icon</title>');
  const png = async (n) => Buffer.from((await win.webContents.executeJavaScript(`new Promise((ok, ng) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${n}; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, ${n}, ${n}); ok(c.toDataURL('image/png')); }; i.onerror = () => ng(new Error('svg')); i.src = 'data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}'; })`)).split(',')[1], 'base64');
  fs.writeFileSync(path.join(BUILD, 'icon.png'), await png(512));
  const images = []; for (const n of SIZES) images.push([n, await png(n)]);
  const head = Buffer.alloc(6 + 16 * images.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(([n, data], i) => { const o = 6 + 16 * i; head.writeUInt8(n === 256 ? 0 : n, o); head.writeUInt8(n === 256 ? 0 : n, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(data.length, o + 8); head.writeUInt32LE(at, o + 12); at += data.length; });
  fs.writeFileSync(path.join(BUILD, 'icon.ico'), Buffer.concat([head, ...images.map((x) => x[1])]));
  app.quit();
}).catch((e) => { console.error(e); app.exit(1); });
