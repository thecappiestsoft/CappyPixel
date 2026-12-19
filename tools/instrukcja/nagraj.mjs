// Robi zrzuty ekranu i nagrania do instrukcji, przechodząc przez prawdziwy program.
// Użycie (po `npm run build`): node tools/instrukcja/nagraj.mjs <folder roboczy> [nazwa sceny...]
// Potem: python tools/instrukcja/zloz.py <folder roboczy> public/pomoc/img
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [out, ...only] = process.argv.slice(2), electron = createRequire(import.meta.url)('electron'), PORT = 9388, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });
const child = spawn(electron, ['.', `--remote-debugging-port=${PORT}`, '--force-device-scale-factor=1', '--lang=pl', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'kapixel-'))}`], { stdio: 'ignore' });
let page;
for (let i = 0; i < 120 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page' && t.url.startsWith('app:')); } catch { /* program startuje */ } if (!page) await sleep(250); }
if (!page) { child.kill(); throw new Error('Okno programu się nie otworzyło.'); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
let id = 0; const wait = new Map(), errors = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)(m.result); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); };
const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.exception?.description}\n${expression.slice(0, 200)}`); return r.result.value; };
await send('Runtime.enable'); await send('Page.enable');

/* ---- kursor, klatki ---- */
let pos = [640, 420], rec = null;
const helpers = `window.D={until:async f=>{for(let i=0;i<120;i++){const v=f();if(v)return v;await new Promise(r=>setTimeout(r,50))}throw new Error('Nie doczekano: '+f)},
 el:(t,root=document)=>{const l=[...root.querySelectorAll('button,summary,label,[role=tab],.item .name,.menu>button')].filter(b=>b.offsetParent);return l.find(b=>b.textContent.trim()===t)||l.find(b=>b.textContent.trim().startsWith(t))||[...root.querySelectorAll('[aria-label]')].filter(b=>b.offsetParent).find(b=>b.getAttribute('aria-label').startsWith(t))},
 mid:e=>{e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},
 stage:(n)=>[...document.querySelectorAll('.stage canvas')].find(c=>c.getAttribute('aria-label').startsWith(n)).getBoundingClientRect(),
 px:(x,y,w,h)=>{const r=D.stage('Płótno'),f=Math.max(.25,Math.min((r.width-48)/w,(r.height-48)/h)),z=f>=1?Math.floor(f):f;return [r.x+Math.round((r.width-w*z)/2)+(x+.5)*z,r.y+Math.round((r.height-h*z)/2)+(y+.5)*z]},
 rig:(x,y,w,h)=>{const r=D.stage('Przygotowanie'),z=Math.max(1,Math.floor(Math.min((r.width-32)/w,(r.height-32)/h)));return [r.x+Math.round((r.width-w*z)/2)+x*z,r.y+Math.round((r.height-h*z)/2)+y*z]},
 space:(x,y,w,h)=>{const r=D.stage('Podgląd przestrzenny'),z=Math.max(1,Math.floor(Math.min((r.width-24)/w,(r.height-24)/h)));return [r.x+Math.round((r.width-w*z)/2)+x*z,r.y+Math.round((r.height-h*z)/2)+y*z]}};
 if(!document.getElementById('kur')){const c=document.createElement('div');c.id='kur';c.innerHTML='<svg width="26" height="26" viewBox="0 0 13 13" shape-rendering="crispEdges"><path d="M1 0h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H6v2h1v2H5V9H4v1H3v1H1z" fill="#111"/><path d="M2 2h1v1h1v1h1v1h1v1h1v1H5v1H4v1H3v1H2z" fill="#fff"/></svg>';c.popover='manual';c.style.cssText='position:fixed;inset:auto;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none;display:none';document.body.append(c)}1`;
const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
const cursor = (press = false) => ev(`(()=>{const c=document.getElementById('kur');c.style.left='${pos[0] - 2}px';c.style.top='${pos[1]}px';c.style.display='block';c.style.filter='${press ? 'drop-shadow(0 0 5px #ffcf5c) drop-shadow(0 0 5px #ffcf5c)' : 'none'}';try{c.hidePopover()}catch{}c.showPopover();return 1})()`);
async function frame(ms = 90, press = false) { if (!rec) return; await cursor(press); const name = `${rec.name}-${String(rec.frames.length).padStart(3, '0')}.png`; writeFileSync(join(out, name), await shot()); rec.frames.push([name, ms]); }
const mouse = (type, p, buttons = 0) => send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
async function move(p, steps = 7) { const a = pos; for (let i = 1; i <= (rec ? steps : 1); i++) { const t = rec ? i / steps : 1, k = t * t * (3 - 2 * t); pos = [a[0] + (p[0] - a[0]) * k, a[1] + (p[1] - a[1]) * k]; await mouse('mouseMoved', pos); await frame(50); } }
const find = async (t, root) => ev(`D.until(()=>D.el(${JSON.stringify(t)}${root ? `,document.querySelector(${JSON.stringify(root)})||document` : ''})).then(D.mid)`);
async function clickAt(p, hold = 450) { await move(p); await frame(160, true); await mouse('mousePressed', pos, 1); await mouse('mouseReleased', pos); await sleep(260); await frame(hold); }
const click = async (t, hold, root) => clickAt(await find(t, root), hold);
async function drag(points, hold = 400) { await move(points[0]); await frame(160, true); await mouse('mousePressed', pos, 1); const a = points; for (let k = 1; k < a.length; k++) { const n = Math.max(2, Math.round(Math.hypot(a[k][0] - a[k - 1][0], a[k][1] - a[k - 1][1]) / 14)); for (let i = 1; i <= n; i++) { pos = [a[k - 1][0] + ((a[k][0] - a[k - 1][0]) * i) / n, a[k - 1][1] + ((a[k][1] - a[k - 1][1]) * i) / n]; await mouse('mouseMoved', pos, 1); if (i % 2 === 0 || i === n) await frame(60, true); } } await mouse('mouseReleased', pos); await sleep(80); await frame(hold); }
const key = async (k, code, modifiers = 0) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, modifiers, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : { Escape: 27, Enter: 13 }[k] }); await sleep(250); };
async function play(n, ms) { for (let i = 0; i < n; i++) { await frame(ms); await sleep(Math.max(0, ms - 70)); } }
const quiet = () => ev(`D.until(()=>!document.querySelector('.toasts').children.length||1).then(()=>{document.getElementById('kur').style.display='none';document.querySelectorAll('.toasts>*').forEach(t=>t.style.visibility='hidden');return 1})`);
async function still(name) { await quiet(); await sleep(350); writeFileSync(join(out, `${name}.png`), await shot()); done.push({ name, still: true }); }
const menu = async (m, t) => { await click(m, 200, '.menus'); await click(t, 300, '.drop'); };
const mode = (t) => click(t, 300, '.tabs');
const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
async function fresh() { await ev(`localStorage.clear();localStorage.setItem('kapixel.lang','"pl"');localStorage.setItem('kapixel.hint','1');1`); await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('kapixel');q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`); await send('Page.reload'); await sleep(900); await ev(`new Promise(r=>{const f=()=>document.querySelector('.status')?r(1):setTimeout(f,60);f()})`); await ev(helpers); await sleep(300); pos = [640, 420]; }
const sample = async (t) => { await menu('Plik', `Projekt przykładowy: ${t}`); await sleep(500); if (await ev(`!!D.el('Porzuć zmiany')`)) await click('Porzuć zmiany'); await sleep(900); };
const KW = 64, KH = 56, rig = (x, y) => ev(`D.rig(${x},${y},${KW},${KH})`), space = (x, y) => ev(`D.space(${x},${y},80,70)`);
const character = async () => { await sample('Kapi krok po kroku'); await click('Rysunek gotowy'); await click('Zwierzę na czterech łapach'); await sleep(500); };
const motion = async (k = 'Chód') => { await character(); await click('Stawy na miejscu'); await click(k, 300, '.guide'); await sleep(300); };

const done = [];
const SCENES = {
  async start() { await menu('Plik', 'Ekran startowy'); await still('ekran-startowy'); },
  async draw() {
    await sample('Kapi krok po kroku'); await still('przewodnik-krok-1'); await click('Zamknij przewodnik'); await still('tryb-rysowanie');
    await click('Efekty i światło', 0); await click('Poświata', 0); await ev(`(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='*'));s.value='*';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await still('efekty');
    await click('Szukaj polecenia', 0, '.top'); await send('Input.insertText', { text: 'kontur' }); await sleep(250); await still('wyszukiwarka'); await key('Escape', 'Escape');
    await menu('Widok', 'Skróty klawiszowe'); await still('skroty'); await click('Gotowe'); await click('Układ', 0, '.menus'); await still('menu-uklad'); await click('Układ', 0, '.menus');
  },
  async rig() { await character(); await still('szkielet'); await click('Więcej narzędzi'); await ev(`D.el('Przednia góra.L').click();1`); await still('szkielet-narzedzia'); },
  async motionStills() {
    await motion(); await ev(`D.el('Zatrzymaj')?.click();1`); await sleep(200); await still('ruch-3d');
    await ev(`(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='handheld'));s.value='handheld';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`); await still('filtry-konsolka');
    await ev(`(()=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='handheld'));s.value='none';s.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`);
    await click('Swobodny podgląd'); await still('swobodny-podglad'); await click('Swobodny podgląd'); await click('Dopracuj klatkę'); await sleep(400); await still('dopracuj-klatke'); await click('Zakończ poprawianie'); await mode('Eksport'); await still('eksport');
  },
  async pond() { await sample('kapibary'); await click('Zatrzymaj'); await click('Onion skin', 200, '.low').catch(() => {}); await still('animacja-2d'); },
  /* ---- nagrania ---- */
  async 'film-rysowanie'() {
    await menu('Plik', 'Nowy projekt'); await ev(`(()=>{document.querySelector('dialog [name=size]').value='16';return 1})()`); await click('Utwórz'); await sleep(500); await start('film-rysowanie');
    const p = (x, y) => ev(`D.px(${x},${y},16,16)`); await frame(500);
    await click('Elipsa', 300, '.tools'); await drag([await p(2, 5), await p(13, 14)]); await click('Wypełnij', 300, '.tools'); await clickAt(await ev(`D.mid(document.querySelector('.swatches button:nth-child(11)'))`)); await clickAt(await p(7, 9));
    await click('Ołówek', 300, '.tools'); await clickAt(await ev(`D.mid(document.querySelector('.swatches button:nth-child(1)'))`)); await clickAt(await p(5, 8), 200); await clickAt(await p(10, 8), 200); await drag([await p(6, 11), await p(7, 12), await p(8, 12), await p(9, 11)]);
    await frame(1500);
  },
  async 'film-ozyw'() { await sample('Kapi krok po kroku'); await start('film-ozyw'); await frame(900); await click('Rysunek gotowy', 900); await click('Zwierzę na czterech łapach', 1300); await click('Stawy na miejscu', 900); await click('Chód', 100, '.guide'); await play(24, 84); await click('Bieg', 100, '.guide'); await play(16, 72); await finish(); },
  async 'film-stawy'() { await character(); await start('film-stawy'); await frame(800); await drag([await rig(...J.knee), await rig(J.knee[0] + 5, J.knee[1] - 4), await rig(J.knee[0] - 2, J.knee[1] + 1)], 700); await drag([await rig(...J.neck), await rig(J.neck[0] - 5, J.neck[1] - 3), await rig(J.neck[0] + 2, J.neck[1])], 1100); await finish(); },
  async 'film-poza'() { await motion(); await ev(`D.el('Zatrzymaj')?.click();1`); await sleep(200); await start('film-poza'); await frame(700); await drag([await space(...J.nose), await space(J.nose[0] - 3, J.nose[1] - 13)], 700); await click('Odtwórz', 60, 'main'); await play(26, 84); await finish(); },
  async 'film-do-2d'() { await motion(); await start('film-do-2d'); await play(6, 84); await click('Ruch gotowy', 800); await click('Wstaw do animacji 2D', 200); await play(26, 84); await finish(); },
  async 'film-klatki'() {
    await menu('Plik', 'Nowy projekt'); await ev(`(()=>{document.querySelector('dialog [name=size]').value='16';return 1})()`); await click('Utwórz'); await sleep(300); await mode('Animacja'); await sleep(500);
    const p = (x, y) => ev(`D.px(${x},${y},16,16)`); await ev(`D.el('Onion skin').click();1`); await click('Elipsa', 0, '.tools'); await ev(`D.el('Wypełniony').click();1`); await start('film-klatki'); await frame(500);
    await drag([await p(5, 1), await p(9, 5)]);
    for (const y of [5, 9]) { await click('Duplikuj klatkę', 300); await click('Przekształć', 250, '.tools'); await drag([await p(7, y - 2), await p(7, y + 2)], 250); await click('Zatwierdź', 250); }
    for (const t of ['Duplikuj klatkę']) { await click(t, 300); await click('Przekształć', 250, '.tools'); await drag([await p(7, 11), await p(7, 7)], 250); await click('Zatwierdź', 250); }
    await click('Odtwórz', 60, 'main'); await play(24, 100); await finish();
  },
  async 'film-panele'() {
    await sample('Kapi krok po kroku'); await click('Zamknij przewodnik'); await start('film-panele'); await frame(700);
    const a = await ev(`D.mid([...document.querySelectorAll('.dv-tab')].find(t=>t.textContent.includes('Podgląd')))`), r = await ev(`(()=>{const r=D.stage('Płótno');return [r.x+26,r.y+r.height/2]})()`); await move(a); await frame(300, true);
    await ev(`(()=>{const t=[...document.querySelectorAll('.dv-tab')].find(t=>t.textContent.includes('Podgląd'));window.dt=new DataTransfer();window.fire=(e,n,x,y)=>e.dispatchEvent(new DragEvent(n,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));fire(t,'dragstart',${a[0]},${a[1]});return 1})()`);
    for (let i = 1; i <= 10; i++) { pos = [a[0] + ((r[0] - a[0]) * i) / 10, a[1] + ((r[1] - a[1]) * i) / 10]; await ev(`(()=>{const e=document.elementFromPoint(${pos[0]},${pos[1]});fire(e,'dragenter',${pos[0]},${pos[1]});fire(e,'dragover',${pos[0]},${pos[1]});return 1})()`); await sleep(70); await frame(80, true); }
    await frame(500, true); await ev(`(()=>{fire(document.elementFromPoint(${pos[0]},${pos[1]}),'drop',${pos[0]},${pos[1]});return 1})()`); await sleep(500); await frame(1600); await finish();
  },
};
// punkty szablonu „Czworonóg” na rysunku Kapi (współrzędne rysunku; w widoku 3D przesunięte o margines 8×7)
const box = { x: 11, y: 16, w: 42, h: 34 }, at = (x, y) => [Math.round((box.x + x * box.w) * 2) / 2, Math.round((box.y + y * box.h) * 2) / 2], J = { knee: at(0.56, 0.78), neck: at(0.62, 0.36), nose: [0, 0] };
J.nose = at(0.9, 0.34).map((v, i) => v + [8, 7][i]);
async function start(name) { rec = { name, frames: [] }; await quiet(); }
async function finish() { await frame(900); }

await size(1280, 800);
for (const [name, run] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) continue;
  rec = null; await fresh();
  try { await run(); console.log('ok', name, rec ? `${rec.frames.length} klatek` : ''); } catch (e) { console.log('BŁĄD', name, e.message.slice(0, 300)); await cursor(); writeFileSync(join(out, `blad-${name}.png`), await shot()); }
  if (rec) done.push(rec);
}
writeFileSync(join(out, 'lista.json'), JSON.stringify(done));
console.log('wyjątki w programie:', errors.length ? errors : 'brak');
send('Browser.close'); await sleep(400); child.kill(); rmSync(join(out, 'tmp'), { force: true, recursive: true }); process.exit(0);
