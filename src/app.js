/* Uirlis UI — runs inside Tauri's WebView (iOS) or any browser. Icons come from icons.js (hand drawn). */
const $ = (s, e = document) => e.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const warnNote = (t) => `<div class="warn">${ic('warn', 16)}<span>${t}</span></div>`;

/* ---------- catalog: Lab only ---------- */
const LAB = {
  'NFC': ['nfc', ['NFC reader','Copy tag','Paste tag','Tag scanner','NDEF viewer','NDEF builder','Write text','Write URL','Write Wi-Fi','Write vCard','Write phone number','Write SMS','Write email','Write location','Write calendar event','Write app link','Write social profile','Write Bluetooth pairing','Write chat link','Write payment link','Tag cloner (NDEF)','Tag formatter','Tag eraser','Tag lock (read-only)','NTAG password protect','NTAG memory dump','NTAG counter','Originality signature check','Ultralight reader','ISO 15693 reader','FeliCa reader','APDU console','Tag type identifier','Tag capacity check','Tag speed test','Tag health test','Scan history','Saved tags','Tag templates','Batch writer','Tag diff','Tag inventory','Tag labels','Tap automation','Wi-Fi share card','Contact card','Pet chip reader','Library tag reader','Check-in tags','Tag scavenger hunt','Geocache tags','Business card designer','Tag QR twin']],
  'Bluetooth': ['bluetooth', ['Device radar','BLE scanner','RSSI graph','Fox hunt','Proximity alarm','Tracker detector','Tracker alert log','iBeacon scanner','iBeacon broadcaster','Eddystone viewer','Advertisement decoder','GATT explorer','Characteristic read / write','Service UUID lookup','Company ID lookup','BLE serial terminal','Battery level reader','Heart-rate viewer','Device history','Signal heatmap','BLE logger']],
  'Remote': ['remote', ['Remote PC','Open page on PC','Controller','Screen view','Display on PC','TV remote','Wake-on-LAN','SSH terminal','VNC viewer','RDP viewer','Home Assistant panel','MQTT dashboard','Webhook buttons','HTTP button board','Shortcuts runner','Camera shutter remote','Minecraft RCON console','Linux box macros','Serial over BLE','ESP32 control panel','Smart plug control','Light control (local)']],
  'Share': ['link', ['App inject','Injected apps','Wireless Share','USB file access','AirDrop to device']],
  'Network': ['radar', ['LAN scanner','Port scanner','Netcat','Service banner grabber','Bonjour browser','SSDP / UPnP finder','Ping sweep','Traceroute','DNS lookup','Reverse DNS','Whois','TLS inspector','Certificate inspector','HTTP header viewer','Email header analyser','Wi-Fi info','Router finder','Latency monitor','Speed test','Bandwidth meter','Public IP','ASN lookup','Subnet calculator','MAC vendor lookup','Captive portal checker','Network map','MTU test','IPv6 checker','DNS leak test','DoH/DoT tester','CVE lookup','Shodan lookup']],
  'GPS': ['globe', ['GPS tools','GPS manipulator','Where am I','Coordinate converter','Distance & bearing','Waypoints','Speedometer','Altitude & climb','Trip recorder','Compass heading','Route spoof','GPS view']],
  'Signal': ['signal', ['Spectrum analyser','Spectrogram','Tone generator','DTMF generator','DTMF decoder','Morse flash','Sound level','Ultrasonic detector','Wi-Fi channel scanner','Magnetometer graph','Metal detector','Accelerometer scope','Gyro scope','Barometer graph','Light meter (lux)','Optical morse decoder','Audio scope','Frequency counter','Vibration lab']],
  'Modules': ['chip', ['Connect module','ESP32 BLE bridge','Flipper Zero companion','Sub-GHz via module','Infrared via module','Wi-Fi scan via module','Serial terminal','GPIO panel','Logic analyser viewer','USB-C serial','Pairing manager','Module log recorder','Script runner']],
};
const DATA = { lab: LAB };
const HUE = { lab: 286 };
const IMAP = { 'NDEF builder': 'tag', 'Device radar': 'radar', 'Wake-on-LAN': 'power', 'Hex viewer': 'hexa', 'Cipher lab': 'lock', 'Cipher brute-forcer': 'key', 'Hash identifier': 'hash', 'TV remote': 'screen', 'Remote PC': 'mouse', 'Connect module': 'link', 'Flipper Zero companion': 'chip', 'Wi-Fi info': 'wifi', 'Public IP': 'globe', 'Speed test': 'bolt', 'Netcat': 'terminal', 'JWT builder': 'code', 'Bcrypt/Argon2 verifier': 'lock', 'Packet capture viewer': 'radar', 'Base58 / Base85': 'hash', 'Certificate inspector': 'shield', 'Email header analyser': 'note', 'Shodan lookup': 'globe', 'DoH/DoT tester': 'shield', 'Tracker alert log': 'bluetooth', 'Wi-Fi channel scanner': 'wifi', 'Wireless Share': 'link', 'USB file access': 'folder', 'Controller': 'game', 'Screen view': 'eye', 'Display on PC': 'screen', 'AirDrop to device': 'link', 'JWT builder': 'code', 'Email header analyser': 'note', 'DoH/DoT tester': 'shield', 'Cipher brute-forcer': 'key', 'GPS tools': 'globe', 'GPS manipulator': 'globe', 'App inject': 'down', 'Where am I': 'globe', 'Coordinate converter': 'hash', 'Distance & bearing': 'radar', 'Waypoints': 'tag', 'Speedometer': 'bolt', 'Altitude & climb': 'signal', 'Trip recorder': 'note', 'Compass heading': 'radar', 'Route spoof': 'globe', 'Injected apps': 'folder', 'Open page on PC': 'globe' };

/* ---------- registry: everything that can be a home tile ---------- */
const REG = {};
const reg = (id, name, icon, hue, open, live) => (REG[id] = { id, name, icon, hue, open, live });
reg('sec:lab', 'Lab', 'lab', HUE.lab, () => go({ tab: 'lab' }));
const PFX = { lab: 'l' };
for (const kind of ['lab'])
  Object.entries(DATA[kind]).forEach(([cat, [icon, list]]) =>
    list.forEach((n) => { const id = `${PFX[kind]}:${n}`; if (!REG[id]) reg(id, n, IMAP[n] || icon, HUE[kind], () => go({ tab: kind, sub: 'tool', name: n })); }));

/* ---------- state ---------- */
const KEY = 'uirlis.v3';
const mk = (ids) => ids.map((id) => ({ id, size: 1 }));
const DEFAULT = () => ({
  theme: 0, custom: '', layout: 'grid', wall: 0, radius: 24, active: 0, chargeBannerSeen: false,
  screens: [
    { name: 'Main', tiles: mk(['l:App inject', 'sec:lab', 'l:NFC reader', 'l:Copy tag', 'l:Device radar', 'l:GPS tools', 'l:GPS manipulator', 'l:Injected apps', 'l:Remote PC', 'l:TV remote', 'l:LAN scanner', 'l:Netcat', 'l:Wireless Share', 'l:Wake-on-LAN']) },
    { name: 'GPS', tiles: mk(['l:GPS tools', 'l:GPS manipulator', 'l:Where am I', 'l:Distance & bearing', 'l:Waypoints', 'l:Speedometer', 'l:Trip recorder', 'l:Route spoof']) },
    { name: 'Network', tiles: mk(['l:LAN scanner', 'l:Port scanner', 'l:Netcat', 'l:Whois', 'l:DNS lookup', 'l:Certificate inspector']) },
  ],
});
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || DEFAULT(); } catch { S = DEFAULT(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
/* On upgrade, surface new tools on an existing install without wiping the user's layout:
   add any tile in this list that isn't already placed on some screen to the first screen. */
const MIG_VER = 2;
(function migrateTiles() {
  try {
    if (S.tileMig === MIG_VER || !S.screens || !S.screens.length) { S.tileMig = MIG_VER; return; }
    const want = ['l:App inject', 'l:Injected apps', 'l:GPS tools', 'l:GPS manipulator', 'l:Where am I', 'l:Distance & bearing', 'l:Waypoints', 'l:Speedometer', 'l:Trip recorder', 'l:Route spoof', 'l:Open page on PC'];
    const have = new Set(S.screens.flatMap((sc) => (sc.tiles || []).map((t) => t.id)));
    const add = want.filter((id) => !have.has(id)).map((id) => ({ id, size: 1 }));
    if (add.length) S.screens[0].tiles = S.screens[0].tiles.concat(add);
    S.tileMig = MIG_VER; save();
  } catch { S.tileMig = MIG_VER; }
})();
const THEMES = [['Violet', '#a78bfa', '#7c3aed', '#4c1d95'], ['Lavender', '#c4b5fd', '#8b5cf6', '#5b21b6'], ['Indigo', '#818cf8', '#4f46e5', '#312e81'], ['Orchid', '#e879f9', '#c026d3', '#701a75'], ['Grape', '#b794f6', '#6b21a8', '#3b0764']];
const WALLS = [['Aurora', '#07050f', 1], ['Void', '#000000', .45], ['Plum', '#12061f', 1.2], ['Midnight', '#050818', .9]];
/* any-colour theming: the user picks one hex colour, we derive a light/mid/dark trio from it */
const hex2hsl = (hex) => { const [r, g, b] = hex2rgb(hex).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
const hsl2hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12, c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1); return Math.round(c * 255).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const themeTrio = (hex) => { const [h, s, l] = hex2hsl(hex); return [hsl2hex(h, Math.min(1, s + .1), Math.min(.86, l + .22)), hex, hsl2hex(h, Math.min(1, s + .08), Math.max(.12, l - .28))]; };
function applyTheme() {
  const r = document.documentElement.style, t = S.custom ? themeTrio(S.custom) : (THEMES[S.theme] || THEMES[0]).slice(1), w = WALLS[S.wall] || WALLS[0];
  r.setProperty('--a1', t[0]); r.setProperty('--a2', t[1]); r.setProperty('--a3', t[2]); r.setProperty('--accent', t[0]);
  r.setProperty('--bg', w[1]); r.setProperty('--orb', w[2]); r.setProperty('--r', S.radius + 'px');
}

/* ---------- router ---------- */
let route = { tab: 'home' }, edit = false, cleanup = null;
const stack = [];
function leave() { if (cleanup) { try { cleanup(); } catch {} cleanup = null; } }
function go(r, push = true) { leave(); if (push && route) stack.push(route); route = r; edit = false; render(); }
function back() { leave(); route = stack.pop() || { tab: 'home' }; edit = false; render(); }
function tab(t) { stack.length = 0; go({ tab: t }, false); }
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); }
/* Rich notification: a custom in-app banner when the app is open; a real iOS notification
   (via the native plugin) when the app is in the background. */
function notify(title, body, kind) {
  const bg = (typeof document !== 'undefined' && document.hidden);
  if (bg && typeof notifyNative === 'function') { try { notifyNative(title, body); return; } catch {} }
  let host = $('#notif');
  if (!host) { host = h('<div id="notif" style="position:fixed;left:12px;right:12px;top:10px;z-index:10000;display:flex;flex-direction:column;gap:8px;pointer-events:none"></div>'); document.body.appendChild(host); }
  const col = kind === 'warn' ? 'var(--a3)' : kind === 'err' ? '#7f1d1d' : 'var(--a2)';
  const card = h(`<div style="pointer-events:auto;background:var(--card,#16161c);border:1px solid var(--line,#24242d);border-left:4px solid ${col};border-radius:14px;padding:11px 13px;box-shadow:0 8px 28px rgba(0,0,0,.45);transform:translateY(-8px);opacity:0;transition:.22s"><b style="display:block;font-size:14px">${esc(title)}</b>${body ? `<span class="dim small">${esc(body)}</span>` : ''}</div>`);
  host.append(card); requestAnimationFrame(() => { card.style.transform = 'none'; card.style.opacity = '1'; });
  setTimeout(() => { card.style.opacity = '0'; card.style.transform = 'translateY(-8px)'; setTimeout(() => card.remove(), 240); }, 4200);
}
function sheet(html) { $('#sheet').innerHTML = html; $('#phone').classList.add('show'); }
function closeSheet() { $('#phone').classList.remove('show'); $('#sheetBack').onclick = () => closeSheet(); }
const _sb = () => closeSheet();
$('#sheetBack').onclick = _sb;
const SUBTITLE = {};
const TABS = [['home', 'home', 'Home'], ['lab', 'lab', 'Lab']];

/* ---------- companion-app prompt: shown when charging starts, or inside Remote PC with nothing paired ---------- */
const COMPANION_URL = 'https://github.com/yeeboein/Uirlis/releases/latest';
const openCompanionLink = () => { try { window.open(COMPANION_URL, '_blank'); } catch { location.href = COMPANION_URL; } };

/* ---------- in-app updater ---------- */
const APPVER = '0.1.2'; // kept in step with src-tauri/tauri.conf.json by the build
const GH_REPO = 'yeeboein/Uirlis';
// AltStore / SideStore read a source JSON and then update sideloaded apps on their own.
const ALT_SOURCE = `https://raw.githubusercontent.com/${GH_REPO}/main/altstore-source.json`;
const openURL = (u) => { try { window.open(u, '_blank'); } catch { location.href = u; } };
const verNum = (s) => String(s || '0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
const isNewer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function fetchLatest() {
  const url = `https://api.github.com/repos/${GH_REPO}/releases/latest`;
  const r = await httpReq('GET', url, { 'Accept': 'application/vnd.github+json', 'User-Agent': 'Uirlis' }, null, 12000);
  if (r.status === 404) throw new Error('No public release found (private repo?)');
  if (r.status >= 400) throw new Error('GitHub replied ' + r.status);
  const j = JSON.parse(r.body || '{}');
  const ipa = (j.assets || []).find((a) => /\.ipa$/i.test(a.name));
  return { tag: j.tag_name || '', notes: j.body || '', url: j.html_url || COMPANION_URL, ipa: ipa && ipa.browser_download_url };
}
async function checkForUpdate(manual) {
  try {
    const rel = await fetchLatest();
    if (isNewer(rel.tag, APPVER)) { updateBanner(rel); return rel; }
    if (manual) toast(`You're on the latest (${APPVER})`);
    return null;
  } catch (e) { if (manual) toast('Update check failed: ' + e.message); return null; }
}
function updateBanner(rel) {
  if ($('#updBanner')) return;
  const bn = h(`<div id="updBanner" class="charge-banner glass"><div class="ri">${ic('down', 19)}</div><div class="rt"><b>Update ${esc(rel.tag)}</b><span>You have ${APPVER}. Tap to install.</span></div><button class="btn sm" id="ubGo">Update</button><button class="dim" id="ubX">${ic('close', 16)}</button></div>`);
  $('#phone').append(bn);
  $('#ubGo', bn).onclick = () => { installUpdate(rel); bn.remove(); };
  $('#ubX', bn).onclick = () => bn.remove();
}
function installUpdate(rel) {
  // AltStore/SideStore installs over the existing app and keeps data. Fall back to the IPA/release page.
  sheet(`<h2>Install update ${esc(rel.tag)}</h2>
  <div class="dim small" style="margin-bottom:12px">You're on ${APPVER}. Pick how you sideload Uirlis.</div>
  <button class="btn full" id="uAlt">Update via AltStore / SideStore</button>
  <button class="btn alt full" id="uAlt2" style="margin-top:8px">Add Uirlis update source</button>
  ${rel.ipa ? `<button class="btn alt full" id="uIpa" style="margin-top:8px">Download IPA</button>` : ''}
  <button class="btn alt full" id="uWeb" style="margin-top:8px">Open release page</button>
  ${rel.notes ? `<div class="sec">What's new</div><div class="pre glass" style="max-height:160px;overflow:auto">${esc(rel.notes).slice(0, 2000)}</div>` : ''}
  <div style="margin-top:12px">${warnNote('A sideloaded app cannot replace itself on its own — iOS blocks that. AltStore or SideStore does the install; adding the source once lets them update Uirlis automatically from then on.')}</div>`);
  const src = ALT_SOURCE;
  $('#uAlt').onclick = () => openURL(`altstore://install?url=${encodeURIComponent(rel.ipa || src)}`);
  $('#uAlt2').onclick = () => openURL(`altstore://source?url=${encodeURIComponent(src)}`);
  if (rel.ipa) $('#uIpa').onclick = () => openURL(rel.ipa);
  $('#uWeb').onclick = () => openURL(rel.url);
}
function maybeShowChargeBanner() {
  if (S.chargeBannerSeen) return;
  navigator.getBattery?.().then((b) => {
    const show = () => { if (b.charging && !S.chargeBannerSeen) { S.chargeBannerSeen = true; save(); chargeBanner(); } };
    if (b.charging) show(); else b.addEventListener('chargingchange', show, { once: true });
  }).catch(() => {});
}
function chargeBanner() {
  const bn = h(`<div class="charge-banner glass"><div class="ri">${ic('link', 19)}</div><div class="rt"><b>Connected</b><span>Set up computer control?</span></div><button class="btn sm" id="cbGo">Get app</button><button class="dim" id="cbX">${ic('close', 16)}</button></div>`);
  $('#phone').append(bn);
  $('#cbGo', bn).onclick = () => { openCompanionLink(); bn.remove(); };
  $('#cbX', bn).onclick = () => bn.remove();
  setTimeout(() => bn.remove(), 9000);
}

function render() {
  applyTheme();
  const top = $('#top'), view = $('#view');
  top.innerHTML = '';
  if (route.sub) {
    const b = h(`<button class="ibtn glass">${ic('back', 20)}</button>`); b.onclick = back;
    top.append(b, h(`<div class="title">${esc(route.name || route.cat || SUBTITLE[route.sub] || '')}</div>`));
  } else {
    top.append(h(`<div class="brand">${LOGO()}<span class="wordmark">Uirlis</span></div>`), h('<div class="sp"></div>'));
    if (route.tab === 'home') {
      const e = h(`<button class="ibtn glass ${edit ? 'on' : ''}">${ic(edit ? 'check' : 'edit', 19)}</button>`); e.onclick = () => { edit = !edit; render(); };
      const c = h(`<button class="ibtn glass">${ic('palette', 19)}</button>`); c.onclick = customise;
      top.append(e, c);
    }
  }
  $('#tabs').innerHTML = TABS.map(([k, i, l]) => `<button class="tab ${route.tab === k ? 'on' : ''}" data-t="${k}">${ic(i, 21)}<span>${l}</span></button>`).join('');
  $('#tabs').querySelectorAll('.tab').forEach((b) => (b.onclick = () => tab(b.dataset.t)));
  view.innerHTML = ''; view.scrollTop = 0; view.className = '';
  ({ home: vHome, lab: vSection }[route.tab])(view);
}

/* ---------- home ---------- */
function vHome(v) {
  v.className = edit ? 'edit' : '';
  const pages = h('<div class="pages"></div>');
  S.screens.forEach((sc, i) => { const p = h(`<button class="pill glass ${i === S.active ? 'on' : ''}">${esc(sc.name)}</button>`); p.onclick = () => { S.active = i; save(); render(); }; pages.append(p); });
  const add = h(`<button class="pill glass">${ic('plus', 14)} Screen</button>`);
  add.onclick = async () => { const n = await ask('Name for the new home screen', 'Screen ' + (S.screens.length + 1)); if (n) { S.screens.push({ name: n, tiles: [] }); S.active = S.screens.length - 1; edit = true; save(); render(); } };
  pages.append(add); v.append(pages);
  const sc = S.screens[S.active] || (S.active = 0, S.screens[0]);
  const grid = h(`<div class="grid ${S.layout === 'list' ? 'list' : ''}"></div>`);
  sc.tiles.forEach((t, idx) => {
    const r = REG[t.id]; if (!r) return;
    const el = h(`<button class="tile glass s${t.size}" style="--h:${r.hue}"><div class="ti">${ic(r.icon, 19)}</div>${t.size > 1 && r.live ? r.live() : ''}<div class="tn">${esc(r.name)}</div></button>`);
    if (edit) {
      const x = h(`<span class="x">${ic('minus', 13)}</span>`); x.onpointerdown = (e) => e.stopPropagation();
      x.onclick = (e) => { e.stopPropagation(); sc.tiles.splice(idx, 1); save(); render(); };
      const z = h(`<span class="sz">${t.size === 1 ? '1x1' : t.size === 2 ? '2x1' : '2x2'}</span>`); z.onpointerdown = (e) => e.stopPropagation();
      z.onclick = (e) => { e.stopPropagation(); if (!r.live) { t.size = t.size === 1 ? 2 : 1; } else t.size = t.size === 1 ? 2 : t.size === 2 ? 4 : 1; save(); render(); };
      el.append(x, z); dragify(el, grid, sc);
    } else el.onclick = r.open;
    grid.append(el);
  });
  if (edit) { const plus = h(`<button class="tile addtile">${ic('plus', 26)}</button>`); plus.onclick = addTiles; grid.append(plus); }
  v.append(grid);
  if (edit) {
    v.append(h('<div class="hint">Drag tiles to reorder. Tap the minus to remove, the badge to resize.</div>'));
    const del = h('<div class="flex"><button class="btn alt sm">Rename screen</button><button class="btn alt sm">Delete screen</button></div>');
    del.children[0].onclick = async () => { const n = await ask('Rename screen', sc.name); if (n) { sc.name = n; save(); render(); } };
    del.children[1].onclick = async () => { if (S.screens.length > 1) { if (await confirmBox('Delete this screen?')) { S.screens.splice(S.active, 1); S.active = 0; save(); render(); } } else toast('Keep at least one screen'); };
    v.append(del);
  }
}
function dragify(el, grid, sc) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const start = { x: e.clientX, y: e.clientY }; let moved = false;
    const move = (m) => {
      const dx = m.clientX - start.x, dy = m.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      if (!moved) { moved = true; el.classList.add('drag'); }
      el.style.transform = `translate(${dx}px,${dy}px)`;
      el.style.pointerEvents = 'none';
      const under = document.elementFromPoint(m.clientX, m.clientY)?.closest('.tile:not(.addtile)');
      el.style.pointerEvents = '';
      if (under && under !== el && grid.contains(under)) {
        const kids = [...grid.querySelectorAll('.tile:not(.addtile)')];
        const a = kids.indexOf(el), b = kids.indexOf(under);
        const [t] = sc.tiles.splice(a, 1); sc.tiles.splice(b, 0, t);
        a < b ? under.after(el) : under.before(el);
        start.x = m.clientX; start.y = m.clientY; el.style.transform = '';
      }
    };
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); if (moved) { save(); render(); } };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
  });
}
function addTiles() {
  const groups = { 'Shortcuts': ['sec:lab'] };
  Object.entries(LAB).forEach(([c, [, l]]) => (groups['Lab / ' + c] = l.map((n) => 'l:' + n)));
  sheet(`<h2>Add to this screen</h2><input id="q" placeholder="Search ${Object.keys(REG).length} items" class="search"><div id="res"></div>`);
  const draw = () => {
    const q = $('#q').value.toLowerCase(); let out = '';
    for (const [g, ids] of Object.entries(groups)) {
      const m = ids.filter((id) => REG[id] && (REG[id].name.toLowerCase().includes(q) || g.toLowerCase().includes(q)));
      if (m.length) out += `<div class="sec">${esc(g)}</div><div class="chips">${m.slice(0, q ? 60 : 30).map((id) => `<button class="chip glass" data-id="${esc(id)}">${ic(REG[id].icon, 15)} ${esc(REG[id].name)}</button>`).join('')}</div>`;
    }
    $('#res').innerHTML = out || '<div class="dim">No matches</div>';
    $('#res').querySelectorAll('.chip').forEach((c) => (c.onclick = () => { S.screens[S.active].tiles.push({ id: c.dataset.id, size: 1 }); save(); toast('Added ' + REG[c.dataset.id].name); render(); }));
  };
  $('#q').oninput = draw; draw();
}
function customise() {
  sheet(`<h2>Customise</h2>
  <div class="sec">Layout</div><div class="seg glass" id="lay"><button data-l="grid">Grid</button><button data-l="list">List</button></div>
  <div class="sec">Colour</div>
  <div class="flex" style="align-items:center;gap:14px">
    <input type="color" id="pick" value="${S.custom || THEMES[S.theme][2]}" style="flex:none;width:56px;height:56px;padding:0;border-radius:16px;border:1px solid var(--line);background:none">
    <div class="dim small" style="flex:1">Pick any colour. Uirlis builds the whole theme around it.</div>
  </div>
  <div class="sec">Presets</div><div class="sw" id="acc"></div>
  <div class="sec">Background</div><div class="chips" id="wal"></div>
  <div class="sec">Tile roundness</div><input type="range" id="rad" min="8" max="34" value="${S.radius}">
  <div class="sec">Home screens</div><div class="dim small">Use the Screen pill to add more. The edit button renames, deletes and rearranges.</div>
  <div class="sec">Updates</div>
  <div class="row glass" style="--h:286"><span class="rt"><b>Uirlis ${APPVER}</b><span id="updState">Check GitHub for a newer build</span></span></div>
  <div class="flex" style="margin-top:8px"><button class="btn sm" id="updChk">Check for updates</button><button class="btn alt sm" id="updSrc">Auto-update source</button></div>
  <label class="flex" style="align-items:center;gap:10px;margin-top:10px"><input type="checkbox" id="updAuto" ${S.autoUpdate === false ? '' : 'checked'} style="width:auto;flex:none"><span class="dim small">Check automatically when the app opens</span></label>
  <div class="sec">Layout file</div><div class="flex"><button class="btn alt sm" id="exp">Copy layout</button><button class="btn alt sm" id="rst">Reset</button></div>`);
  $('#updChk').onclick = async () => { $('#updState').textContent = 'Checking…'; const r = await checkForUpdate(true); $('#updState').textContent = r ? `Update ${r.tag} available` : `On the latest (${APPVER})`; };
  $('#updSrc').onclick = () => openURL(`altstore://source?url=${encodeURIComponent(ALT_SOURCE)}`);
  $('#updAuto').onchange = (e) => { S.autoUpdate = e.target.checked; save(); };
  const lay = () => $('#lay').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.l === S.layout));
  $('#lay').querySelectorAll('button').forEach((b) => (b.onclick = () => { S.layout = b.dataset.l; save(); lay(); render(); }));
  lay();
  const markPreset = () => $('#acc').querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', !S.custom && i === S.theme));
  $('#pick').oninput = (e) => { S.custom = e.target.value; save(); applyTheme(); markPreset(); };
  THEMES.forEach((t, i) => { const b = h(`<button title="${t[0]}" class="${!S.custom && i === S.theme ? 'on' : ''}" style="background:${t[2]}"></button>`); b.onclick = () => { S.theme = i; S.custom = ''; save(); applyTheme(); $('#pick').value = t[2]; markPreset(); render(); }; $('#acc').append(b); });
  WALLS.forEach((w, i) => { const b = h(`<button class="chip glass ${i === S.wall ? 'on' : ''}">${w[0]}</button>`); b.onclick = () => { S.wall = i; save(); applyTheme(); $('#wal').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; $('#wal').append(b); });
  $('#rad').oninput = (e) => { S.radius = +e.target.value; save(); applyTheme(); };
  $('#exp').onclick = () => { navigator.clipboard?.writeText(JSON.stringify(S)); toast('Layout copied'); };
  $('#rst').onclick = async () => { if (await confirmBox('Reset all home screens and theme?')) { S = DEFAULT(); save(); closeSheet(); render(); } };
}

/* ---------- lab ---------- */
function rowEl(kind, n, icon, sub) {
  const r = h(`<button class="row glass" style="--h:${HUE[kind]}"><span class="ri">${ic(icon, 19)}</span><span class="rt"><b>${esc(n)}${status(kind, n)}</b><span>${esc(sub)}</span></span><span class="chev">${ic('chev', 18)}</span></button>`);
  if (status(kind, n).includes('Soon')) r.style.opacity = .55;
  r.onclick = () => go({ tab: kind, sub: 'tool', name: n }); return r;
}
function catGrid(v, kind) {
  const cats = DATA[kind];
  const q = h(`<input class="search" placeholder="Search all lab tools">`); v.append(q);
  const body = h('<div></div>'); v.append(body);
  const draw = () => {
    const s = q.value.toLowerCase().trim(); body.innerHTML = '';
    if (!s) {
      const g = h('<div class="cats"></div>');
      Object.entries(cats).forEach(([c, [i, l]], k) => { const b = h(`<button class="cat glass" style="--h:${HUE[kind] + (k % 4) * 6 - 6}"><span class="ci">${ic(i, 21)}</span><b>${esc(c)}</b><span>${l.length} tools · ${l.filter((n) => isWorking(kind, n)).length} working</span></button>`); b.onclick = () => go({ tab: kind, sub: 'cat', cat: c }); g.append(b); });
      body.append(g);
    } else {
      Object.entries(cats).forEach(([c, [i, l]]) => l.filter((n) => n.toLowerCase().includes(s)).forEach((n) => body.append(rowEl(kind, n, IMAP[n] || i, c))));
      if (!body.children.length) body.append(h('<div class="dim">No matches</div>'));
    }
  };
  q.oninput = draw; draw();
}
function vSection(v) {
  const kind = 'lab';
  if (route.sub === 'cat') { const [i, l] = LAB[route.cat]; [...l].sort((a, b) => (isWorking(kind, b) - isWorking(kind, a))).forEach((n) => v.append(rowEl(kind, n, IMAP[n] || i, route.cat))); return; }
  if (route.sub === 'tool') return runTool(v, route.name, kind);
  const total = Object.values(LAB).reduce((a, [, l]) => a + l.length, 0);
  v.append(h(`<div class="card glass hero"><h3>${ic('lab', 20)} Uirlis Lab</h3><div class="dim small">A pocket multitool for tags, radios, networks and the computers you own. Built for gear you own or have permission to test. ${Object.values(LAB).reduce((a, [, l]) => a + l.filter((n) => isWorking('lab', n)).length, 0)} of ${total} tools work today.</div></div>`));
  const q = h('<div class="rgrid"></div>');
  [['nfc', 'NFC reader'], ['radar', 'Device radar'], ['mouse', 'Remote PC'], ['screen', 'TV remote'], ['lock', 'Cipher lab'], ['terminal', 'Netcat']].forEach(([i, n]) => { const b = h(`<button class="glass">${ic(i, 24)}</button>`); b.title = n; b.onclick = () => go({ tab: 'lab', sub: 'tool', name: n }); q.append(b); });
  v.append(q, h('<div style="height:14px"></div>'));
  catGrid(v, kind);
  v.append(h(`<div style="margin-top:12px">${warnNote('iPhone hardware can’t emulate NFC cards, transmit infrared or sub-GHz, or put Wi-Fi in monitor mode. Those tools unlock with a Module (ESP32, Flipper Zero or a Uirlis dongle) over Bluetooth or USB-C.')}</div>`));
}
const IMPL = {};
function runTool(v, name, kind) {
  const f = IMPL[name];
  if (f) return f(v);
  const cat = Object.entries(LAB).find(([, [, l]]) => l.includes(name));
  v.append(h(`<div class="card glass hero"><h3>${ic(IMAP[name] || (cat ? cat[1][0] : 'lab'), 20)} ${esc(name)}</h3><div class="dim small">Not built yet. It is on the list. Tools without the Soon tag in each menu work today.</div></div>`));
  const pin = h(`<button class="btn full">${ic('pin', 18)} Pin to Home</button>`);
  pin.onclick = () => { S.screens[S.active].tiles.push({ id: `${PFX[kind] || 'l'}:${name}`, size: 1 }); save(); toast('Pinned to ' + S.screens[S.active].name); };
  v.append(pin);
  if (cat && ['NFC', 'Bluetooth', 'Remote', 'Modules'].includes(cat[0])) v.append(h(`<div style="margin-top:12px">${warnNote('This needs direct hardware access (NFC, Bluetooth). Some of it will come through a connected Module.')}</div>`));
}
const alias = (names, src) => names.forEach((n) => (IMPL[n] = IMPL[src]));
const io = (v, ph, fn) => {
  const i = h(`<textarea placeholder="${ph}"></textarea>`); const o = h('<div class="pre glass" style="margin-top:12px"></div>');
  const u = () => { try { o.textContent = fn(i.value); } catch (e) { o.textContent = 'Error: ' + e.message; } };
  i.oninput = u; v.append(i, o);
  const c = h(`<button class="btn alt full" style="margin-top:12px">${ic('copy', 17)} Copy result</button>`); c.onclick = () => { navigator.clipboard?.writeText(o.textContent); toast('Copied'); }; v.append(c); u();
};

/* --- lab: NFC --- */
const kv = (o) => `<div class="kv">${Object.entries(o).map(([k, x]) => `<b>${k}</b><span>${esc(x)}</span>`).join('')}</div>`;
IMPL['NFC reader'] = (v) => {
  const stage = h(`<div class="rings"><i></i><i></i><i></i><div class="core">${ic('nfc', 40)}</div></div>`);
  const msg = h('<div class="dim" style="text-align:center;margin-bottom:12px">Hold the top of your iPhone against a tag</div>'); const out = h('<div></div>');
  const b = h('<button class="btn full">Start scan</button>');
  const sample = () => { msg.textContent = 'Tag found (sample data — open on iPhone for real tags)'; out.append(h(`<div class="card glass">${kv({ Type: 'NTAG215 (ISO 14443-3A)', UID: '04:7A:2C:B1:5E:90:81', Memory: '504 bytes, 62 used', Locked: 'No', Record: 'URL  https://example.com', Writable: 'Yes' })}</div>`)); };
  b.onclick = async () => {
    out.innerHTML = ''; msg.textContent = 'Scanning…';
    if (!hasNative()) { setTimeout(() => { sample(); }, 1200); return; }
    try {
      const r = await nfcReadNative();
      if (!r.available) { msg.textContent = r.reason || 'NFC not available'; return; }
      const recs = r.records || [];
      msg.textContent = recs.length ? 'Tag read' : 'Tag was empty';
      recs.forEach((rec) => out.append(h(`<div class="card glass">${kv({ Kind: rec.kind || 'raw', Content: rec.text || '' })}</div>`)));
    } catch (e) {
      const m = (e.message || '' + e);
      if (/not available/i.test(m)) { msg.textContent = 'NFC is turned off for this install'; out.append(h(`<div style="margin-top:10px">${warnNote('iPhone NFC only switches on when the app is signed with a paid Apple Developer certificate. A free-account sideload (AltStore/SideStore free) cannot get the NFC entitlement, so iOS reports it unavailable. Sign with a paid cert (AltStore PAL / a paid Apple ID) and NFC turns on — the entitlement is already in the build.')}</div>`)); }
      else msg.textContent = 'Scan ended: ' + m;
    }
  };
  const banner = h('<div style="margin-top:12px"></div>');
  v.append(stage, msg, b, h('<div style="height:14px"></div>'), out, banner, h(`<div style="margin-top:12px">${warnNote('On iPhone this uses CoreNFC to read NDEF tags. iOS cannot emulate cards or read MIFARE Classic. In the browser preview it shows sample data.')}</div>`));
  // Up-front availability check so NFC never just looks broken.
  if (hasNative()) nfcAvailNative().then((r) => { if (r && r.available === false) banner.innerHTML = warnNote('NFC is turned off for this install. iPhone only enables NFC when the app is signed with a PAID Apple Developer certificate — a free Apple ID (AltStore/SideStore free) cannot get the NFC entitlement, so iOS reports it unavailable. The entitlement is already in the build; sign with a paid cert to turn it on.'); }).catch(() => {});
};
alias(['Tag scanner', 'NDEF viewer', 'Tag type identifier', 'Ultralight reader', 'ISO 15693 reader', 'FeliCa reader', 'Pet chip reader', 'Library tag reader'], 'NFC reader');
const URIP = [['https://www.', 2], ['http://www.', 1], ['https://', 4], ['http://', 3], ['tel:', 5], ['mailto:', 6]];
function ndefBytes(type, a, b) {
  const enc = new TextEncoder(); let hdr = 0xD1, typ, pay;
  if (type === 'Text') { typ = enc.encode('T'); pay = [2, 101, 110, ...enc.encode(a)]; }
  else if (type === 'vCard') { hdr = 0xD2; typ = enc.encode('text/vcard'); pay = [...enc.encode(`BEGIN:VCARD\nVERSION:3.0\nFN:${a}\nTEL:${b}\nEND:VCARD`)]; }
  else {
    let u = { URL: a, Phone: 'tel:' + a, Email: 'mailto:' + a, SMS: 'sms:' + a, Location: 'geo:' + a }[type] || a, code = 0;
    for (const [p, c] of URIP) if (u.startsWith(p)) { code = c; u = u.slice(p.length); break; }
    typ = enc.encode('U'); pay = [code, ...enc.encode(u)];
  }
  const rec = [hdr, typ.length, pay.length, ...typ, ...pay];
  return [0x03, rec.length, ...rec, 0xFE];
}
IMPL['NDEF builder'] = (v) => {
  const types = ['Text', 'URL', 'Phone', 'Email', 'SMS', 'Location', 'vCard']; let cur = 'URL';
  const chips = h('<div class="chips" style="margin-bottom:12px"></div>');
  const a = h('<input placeholder="Value">'), b2 = h('<input placeholder="Phone (vCard)" style="margin-top:10px;display:none">');
  const out = h('<div class="pre glass" style="margin-top:12px"></div>'), info = h('<div class="dim small" style="margin:8px 2px"></div>');
  const ph = { Text: 'Text to store', URL: 'https://example.com', Phone: '+353 1 234 5678', Email: 'name@example.com', SMS: '+353871234567', Location: '53.3498,-6.2603', vCard: 'Full name' };
  const upd = () => { a.placeholder = ph[cur]; b2.style.display = cur === 'vCard' ? '' : 'none'; chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.textContent === cur)); const by = ndefBytes(cur, a.value || ph[cur], b2.value || '000'); out.textContent = by.map((x) => x.toString(16).padStart(2, '0')).join(' ').toUpperCase(); info.textContent = `${by.length} bytes on tag (NDEF message in TLV). Fits NTAG213 (144) / 215 (504) / 216 (888).`; };
  types.forEach((t) => { const c = h(`<button class="chip glass">${t}</button>`); c.onclick = () => { cur = t; upd(); }; chips.append(c); });
  a.oninput = upd; b2.oninput = upd;
  const w = h(`<button class="btn full" style="margin-top:6px">${ic('nfc', 18)} Write to tag</button>`);
  w.onclick = async () => {
    if (!hasNative()) return toast('Open on iPhone to write a tag');
    const val = a.value || ph[cur];
    const kind = cur === 'URL' ? 'url' : 'text';
    const payload = kind === 'url' ? val : (cur === 'Text' ? val : `${cur}: ${val}`);
    toast('Hold your iPhone to the tag…');
    try { const r = await nfcWriteNative(kind, payload); toast(r.written ? 'Written to tag' : (r.reason || 'Write ended')); }
    catch (e) { toast('Write ended: ' + (e.message || e)); }
  };
  v.append(chips, a, b2, info, out, w); upd();
};
alias(['Write text', 'Write URL', 'Write phone number', 'Write SMS', 'Write email', 'Write location', 'Write vCard', 'Contact card', 'Tag templates', 'Batch writer', 'Business card designer'], 'NDEF builder');

/* --- lab: Bluetooth radar --- */
const bleCompany = (id) => (typeof COMPANIES !== 'undefined' && COMPANIES[id]) || null;
const bleService = (uuid) => { const s = String(uuid).replace(/-/g, '').toUpperCase(); const short = s.length === 32 && s.startsWith('0000') ? s.slice(4, 8) : s.length <= 4 ? s.padStart(4, '0') : null; return (short && typeof GATT !== 'undefined' && GATT[short]) ? `${short} ${GATT[short]}` : String(uuid); };
const bleKind = (d) => {
  const c = d.companyId; const svc = (d.services || []).map((u) => bleService(u)).join(' ');
  if (c === 0x004C) { const mfg = d.manufacturerData || ''; if (/^4c0012/.test(mfg) || /^4c0019/.test(mfg)) return 'Apple device'; if (/^4c0007/.test(mfg)) return 'AirPods / audio'; if (/^4c0010/.test(mfg)) return 'Apple nearby'; if (/^4c0012/.test(mfg)) return 'Find My / AirTag'; return 'Apple device'; }
  if (c === 0x0075) return 'Samsung device';
  if (c === 0x00E0) return 'Google device';
  if (/Heart Rate/.test(svc)) return 'Heart-rate monitor';
  if (/Battery/.test(svc)) return 'Battery device';
  if (/Human Interface/.test(svc)) return 'Keyboard / mouse';
  if (d.name && /tile|airtag|smarttag|find/i.test(d.name)) return 'Tracker tag';
  return 'BLE device';
};
IMPL['Device radar'] = (v) => {
  const r = h('<div class="radar"><div class="sweep"></div></div>');
  const b = h(`<button class="btn full" style="margin-top:12px">${ic('radar', 18)} Scan again</button>`);
  const head = h('<div class="sec">Nearby</div>');
  const list = h('<div></div>');
  const rssiBars = (dbm) => { const s = dbm > -50 ? 4 : dbm > -65 ? 3 : dbm > -80 ? 2 : 1; return `<div class="rssi">${[1, 2, 3, 4].map((k) => `<i class="${k <= s ? 'on' : ''}" style="height:${4 + k * 3}px"></i>`).join('')}</div>`; };
  const plot = (devs) => {
    r.querySelectorAll('.dot,.dotlabel').forEach((d) => d.remove());
    devs.forEach((d, i) => {
      const ang = (i * 67) % 360, dist = Math.max(0.18, Math.min(0.95, (d.rssi + 100) / 70)), a = (ang * Math.PI) / 180;
      const x = 50 + Math.sin(a) * dist * 46, y = 50 - Math.cos(a) * dist * 46;
      const dot = h(`<i class="dot" title="${esc(d.name || 'Unknown')}"></i>`); dot.style.left = `calc(${x}% - 4px)`; dot.style.top = `calc(${y}% - 4px)`;
      const near = d.rssi > -55; if (near) dot.style.boxShadow = '0 0 10px 3px var(--a1)';
      r.append(dot);
    });
  };
  const detailRows = (d) => {
    const rows = [];
    rows.push(['Signal', `${d.rssi} dBm`]);
    if (d.distanceM != null) rows.push(['Distance', `~${d.distanceM} m`]);
    if (d.txPower != null) rows.push(['TX power', `${d.txPower} dBm`]);
    if (d.connectable != null) rows.push(['Connectable', d.connectable ? 'Yes' : 'No']);
    if (d.companyId != null) rows.push(['Maker', `${bleCompany(d.companyId) || 'Unknown'} (0x${d.companyId.toString(16).padStart(4, '0')})`]);
    if (d.services && d.services.length) rows.push(['Services', d.services.map(bleService).join('\n')]);
    if (d.serviceData) rows.push(['Service data', Object.entries(d.serviceData).map(([k, val]) => `${bleService(k)}: ${val}`).join('\n')]);
    if (d.manufacturerData) rows.push(['Mfg data', d.manufacturerData]);
    rows.push(['ID', d.id || '(hidden by iOS)']);
    return `<div class="kv" style="margin-top:8px">${rows.map(([k, val]) => `<b>${esc(k)}</b><span style="white-space:pre-wrap">${esc(val)}</span>`).join('')}</div>`;
  };
  let lastDevs = [];
  const render2 = (devs, note) => {
    lastDevs = devs || [];
    if (mapOn) buildMap();
    list.innerHTML = ''; head.textContent = note + (devs.length ? ` (${devs.length})` : '');
    if (!devs.length) { list.append(h('<div class="hint">No devices found. Move closer and scan again.</div>')); r.querySelectorAll('.dot').forEach((d) => d.remove()); return; }
    plot(devs);
    devs.sort((a, b2) => b2.rssi - a.rssi).forEach((d) => {
      const row = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('bluetooth', 19)}</span><span class="rt"><b>${esc(d.name || 'Unknown')}</b><span>${esc(bleKind(d))}${d.distanceM != null ? ' · ~' + d.distanceM + ' m' : ''}</span></span>${rssiBars(d.rssi)}<span class="chev">${ic('chev', 18)}</span></div>`);
      const det = h('<div style="display:none"></div>'); det.innerHTML = detailRows(d);
      row.onclick = () => { const open = det.style.display === 'none'; det.style.display = open ? '' : 'none'; row.querySelector('.chev').style.transform = open ? 'rotate(90deg)' : ''; };
      list.append(row, det);
    });
  };
  const sample = [{ name: 'AirPods Pro', rssi: -47, companyId: 0x004C, connectable: true, txPower: -20, distanceM: 1.3, manufacturerData: '4c0007' }, { name: 'Mi Band', rssi: -63, services: ['180D', '180F'], connectable: true, distanceM: 3.1 }, { name: 'Unknown', rssi: -81, companyId: 0x0075, distanceM: 8.4 }];
  const scan = async () => {
    if (!hasNative()) { render2(sample, 'Sample (open on iPhone to scan)'); return; }
    b.disabled = true; head.textContent = 'Scanning… (6s)'; r.classList.add('scanning');
    try { const res = await bleScanNative(6000); if (!res.available) { head.textContent = res.reason || 'Turn on Bluetooth'; } else render2(res.devices || [], 'Nearby'); }
    catch (e) { head.textContent = 'Scan failed: ' + (e.message || e); }
    r.classList.remove('scanning'); b.disabled = false;
  };
  b.onclick = scan;
  // Map view: plot your location, and devices around you at their estimated distance.
  let mapOn = false, radarMap = null;
  const mapWrap = h('<div style="display:none;margin-top:4px"></div>');
  const plotDevsOn = (m) => {
    m.el.querySelectorAll('.bledot').forEach((x) => x.remove());
    const mpp = 156543.03392 * Math.cos(m.lat * Math.PI / 180) / Math.pow(2, m.z);
    lastDevs.forEach((d, i) => {
      const dist = d.distanceM != null ? d.distanceM : Math.pow(10, ((d.txPower || -59) - d.rssi) / 20);
      const ang = (i * 61) % 360, a = ang * Math.PI / 180;
      const px = Math.max(-140, Math.min(140, Math.sin(a) * dist / mpp)), py = Math.max(-140, Math.min(140, -Math.cos(a) * dist / mpp));
      const dot = h(`<i class="dot bledot" title="${esc(d.name || 'Unknown')}" style="position:absolute;left:calc(50% + ${px}px - 5px);top:calc(50% + ${py}px - 5px);z-index:4"></i>`);
      m.el.append(dot);
    });
  };
  const buildMap = () => {
    if (typeof slippyMap !== 'function') { mapWrap.innerHTML = '<div class="hint">Map unavailable</div>'; return; }
    mapWrap.innerHTML = '';
    // Build immediately at a default centre; recenter when GPS arrives so it never dead-locks.
    const m = slippyMap({ lat: 53.3498, lon: -6.2603, z: 17, height: 300 });
    mapWrap.append(m.el, h(`<div style="margin-top:6px">${warnNote('Your position is the centre pin. BLE adverts carry no direction, so devices are placed at their estimated distance (from signal strength) at spread-out angles — the distance is rough, the bearing is not real. Allow location to centre the map on you.')}</div>`));
    plotDevsOn(m);
    if ('geolocation' in navigator) navigator.geolocation.getCurrentPosition((p) => { if (!mapOn) return; m.setCenter(p.coords.latitude, p.coords.longitude); plotDevsOn(m); }, () => {}, { enableHighAccuracy: true, timeout: 12000 });
  };
  const viewSeg = h('<div class="seg glass" style="margin-top:12px"><button class="on" data-v="radar">Radar</button><button data-v="map">Map</button></div>');
  viewSeg.querySelectorAll('button').forEach((x) => (x.onclick = () => { mapOn = x.dataset.v === 'map'; viewSeg.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === x)); r.style.display = mapOn ? 'none' : ''; mapWrap.style.display = mapOn ? '' : 'none'; if (mapOn) buildMap(); }));
  v.append(r, mapWrap, viewSeg, b, head, list, h(`<div style="margin-top:6px">${warnNote('Uses CoreBluetooth to list advertising BLE devices, signal and advertised details. iOS hides hardware MAC addresses. Tap a device for full details.')}</div>`));
  // Auto-scan on open (device); preview shows labelled sample.
  if (hasNative()) scan(); else render2(sample, 'Sample (open on iPhone to scan)');
};
alias(['BLE scanner', 'Fox hunt', 'Tracker detector', 'iBeacon scanner', 'RSSI graph', 'Proximity alarm', 'Signal heatmap'], 'Device radar');


/* --- lab: crypto and CTF --- */
IMPL['Hash identifier'] = (v) => io(v, 'Paste a hash', (s) => {
  s = s.trim(); if (!s) return 'Paste a hash to identify likely algorithms.';
  const hex = /^[0-9a-f]+$/i.test(s), L = s.length, r = [];
  if (/^\$2[aby]\$/.test(s)) r.push('bcrypt'); if (/^\$argon2/.test(s)) r.push('Argon2'); if (/^\$6\$/.test(s)) r.push('SHA-512 crypt'); if (/^\$5\$/.test(s)) r.push('SHA-256 crypt'); if (/^\$1\$/.test(s)) r.push('MD5 crypt');
  if (hex) { ({ 8: ['CRC32'], 32: ['MD5', 'NTLM', 'MD4'], 40: ['SHA-1'], 56: ['SHA-224', 'SHA3-224'], 64: ['SHA-256', 'SHA3-256', 'BLAKE2s'], 96: ['SHA-384'], 128: ['SHA-512', 'SHA3-512', 'BLAKE2b'] }[L] || []).forEach((x) => r.push(x)); }
  return r.length ? `Length ${L}, ${hex ? 'hex' : 'mixed'}\nLikely: ${r.join(', ')}` : `Length ${L}: no known match`;
});
alias(['Checksum verifier'], 'Hash identifier');
IMPL['Cipher lab'] = (v) => {
  const modes = ['Caesar', 'ROT13', 'Atbash', 'Vigenere', 'XOR (hex)']; let cur = 'Caesar', dec = false;
  const chips = h('<div class="chips" style="margin-bottom:12px"></div>'); const i = h('<textarea placeholder="Message"></textarea>'); const k = h('<input placeholder="Key or shift" style="margin-top:10px">');
  const o = h('<div class="pre glass" style="margin-top:12px"></div>'); const sg = h('<div class="seg glass" style="margin-top:10px"><button class="on">Encode</button><button>Decode</button></div>');
  const sh = (c, n) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + n + 26 * 50) % 26) + b); };
  const run = () => {
    const s = i.value, key = k.value; let r = '';
    if (cur === 'Caesar') { const n = (parseInt(key) || 3) * (dec ? -1 : 1); r = s.replace(/[a-z]/gi, (c) => sh(c, n)); }
    else if (cur === 'ROT13') r = s.replace(/[a-z]/gi, (c) => sh(c, 13));
    else if (cur === 'Atbash') r = s.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= 'Z' ? 90 : 122) - (c.charCodeAt(0) - (c <= 'Z' ? 65 : 97))));
    else if (cur === 'Vigenere') { const kk = (key || 'key').toLowerCase().replace(/[^a-z]/g, '') || 'key'; let j = 0; r = s.replace(/[a-z]/gi, (c) => sh(c, (kk.charCodeAt(j++ % kk.length) - 97) * (dec ? -1 : 1))); }
    else { const kb = new TextEncoder().encode(key || 'k'); if (dec) { const by = (s.match(/[0-9a-f]{2}/gi) || []).map((x) => parseInt(x, 16)); r = new TextDecoder().decode(new Uint8Array(by.map((x, n) => x ^ kb[n % kb.length]))); } else r = [...new TextEncoder().encode(s)].map((x, n) => (x ^ kb[n % kb.length]).toString(16).padStart(2, '0')).join(''); }
    o.textContent = r;
  };
  modes.forEach((m) => { const c = h(`<button class="chip glass ${m === cur ? 'on' : ''}">${m}</button>`); c.onclick = () => { cur = m; chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); run(); }; chips.append(c); });
  sg.querySelectorAll('button').forEach((b, n) => (b.onclick = () => { dec = !!n; sg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); run(); }));
  i.oninput = run; k.oninput = run; v.append(chips, i, k, sg, o);
};
alias(['Caesar / ROT', 'XOR tool', 'Frequency analysis', 'One-time pad'], 'Cipher lab');
IMPL['Hex viewer'] = (v) => io(v, 'Paste text to see a hex dump', (s) => { const by = [...new TextEncoder().encode(s)]; let o = ''; for (let n = 0; n < by.length; n += 16) { const ch = by.slice(n, n + 16); o += n.toString(16).padStart(8, '0') + '  ' + ch.map((x) => x.toString(16).padStart(2, '0')).join(' ').padEnd(47) + '  |' + ch.map((x) => (x > 31 && x < 127 ? String.fromCharCode(x) : '.')).join('') + '|\n'; } return o || 'Waiting for input'; });
alias(['Strings extractor', 'Binary text'], 'Hex viewer');
IMPL['File entropy'] = (v) => io(v, 'Paste data to measure Shannon entropy', (s) => { if (!s) return ''; const f = {}; for (const c of s) f[c] = (f[c] || 0) + 1; const e = -Object.values(f).reduce((a, x) => a + (x / s.length) * Math.log2(x / s.length), 0); return `${e.toFixed(3)} bits per character\n${e > 4.5 ? 'High: looks random, compressed or encrypted' : e > 3.2 ? 'Medium: natural text or code' : 'Low: repetitive data'}`; });
IMPL['Base converter'] = (v) => { const n = h('<input placeholder="Number">'), a = h('<input type="number" value="10" min="2" max="36" style="margin-top:10px">'), b = h('<input type="number" value="16" min="2" max="36" style="margin-top:10px">'); const o = h('<div class="big-out mono" style="font-size:28px"></div>'); const u = () => { const x = parseInt(n.value, +a.value); o.textContent = isNaN(x) ? '' : x.toString(+b.value).toUpperCase(); }; [n, a, b].forEach((e) => (e.oninput = u)); v.append(n, h('<div class="dim small" style="margin:10px 2px 0">From base, to base</div>'), a, b, o); };
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
IMPL['Morse code'] = (v) => io(v, 'Text, or morse using . - and spaces (/ between words)', (s) => { if (!s.trim()) return ''; if (/^[.\-/\s]+$/.test(s)) { const rev = Object.fromEntries(Object.entries(MORSE).map(([k, x]) => [x, k])); return s.trim().split(/\s*\/\s*/).map((w) => w.split(/\s+/).map((c) => rev[c] || '?').join('')).join(' '); } return s.toLowerCase().split(/\s+/).map((w) => [...w].map((c) => MORSE[c] || '').join(' ')).join(' / '); });
alias(['Morse flash', 'Optical morse decoder'], 'Morse code');

/* --- lab: signal --- */
let AC; const ctxA = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
IMPL['Tone generator'] = (v) => {
  let osc = null, type = 'sine'; const f = h('<input type="range" min="50" max="8000" value="440">'); const d = h('<div class="timer mono" style="font-size:54px">440 Hz</div>');
  const wv = h('<div class="seg glass" style="margin-bottom:10px"></div>'); ['sine', 'square', 'triangle', 'sawtooth'].forEach((t, n) => { const b = h(`<button class="${n ? '' : 'on'}">${t}</button>`); b.onclick = () => { type = t; wv.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); if (osc) osc.type = t; }; wv.append(b); });
  const b = h(`<button class="btn full" style="margin-top:12px">${ic('play', 18)} Play</button>`);
  const stop = () => { if (osc) { osc.stop(); osc = null; b.lastChild.textContent = ' Play'; } };
  f.oninput = () => { d.textContent = f.value + ' Hz'; if (osc) osc.frequency.value = +f.value; };
  b.onclick = () => { if (osc) return stop(); const c = ctxA(), g = c.createGain(); g.gain.value = .12; osc = c.createOscillator(); osc.type = type; osc.frequency.value = +f.value; osc.connect(g).connect(c.destination); osc.start(); b.lastChild.textContent = ' Stop'; };
  cleanup = stop; v.append(d, wv, f, b);
};
IMPL['DTMF generator'] = (v) => {
  const lo = [697, 770, 852, 941], hi = [1209, 1336, 1477]; const keys = '123456789*0#'; const o = h('<div class="big-out mono" style="min-height:60px"></div>'); const g = h('<div class="dtmf"></div>');
  keys.split('').forEach((k, n) => { const b = h(`<button class="glass">${k}</button>`); b.onclick = () => { const c = ctxA(), gn = c.createGain(); gn.gain.value = .1; gn.connect(c.destination); [lo[Math.floor(n / 3)], hi[n % 3]].forEach((fr) => { const os = c.createOscillator(); os.frequency.value = fr; os.connect(gn); os.start(); os.stop(c.currentTime + .16); }); o.textContent += k; }; g.append(b); });
  v.append(o, g, h(`<div style="margin-top:14px">${warnNote('Useful for testing your own phone systems, intercoms and PBX menus.')}</div>`));
};

/* --- lab: network + modules --- */
IMPL['LAN scanner'] = (v) => {
  const list = h('<div></div>'); const b = h(`<button class="btn full">${ic('radar', 18)} Scan my network</button>`);
  const rows = [['192.168.1.1', 'Router', 'wifi'], ['192.168.1.12', 'Laptop', 'screen'], ['192.168.1.24', 'Smart TV', 'screen'], ['192.168.1.31', 'Printer', 'note'], ['192.168.1.47', 'Phone', 'remote']];
  b.onclick = () => { list.innerHTML = ''; rows.forEach(([ip, n, i], k) => setTimeout(() => list.append(h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic(i, 19)}</span><span class="rt"><b>${n}</b><span class="mono">${ip}</span></span><span class="badge g">sample</span></div>`)), 250 * (k + 1))); };
  v.append(b, h('<div style="height:14px"></div>'), list, h(`<div style="margin-top:6px">${warnNote('Sample results. Only scan networks you own or have permission to test. iOS limits raw packet access, so the real tool uses ping sweeps and Bonjour.')}</div>`));
};
alias(['Ping sweep', 'Network map', 'Bonjour browser', 'SSDP / UPnP finder', 'Port scanner'], 'LAN scanner');
IMPL['Connect module'] = (v) => {
  v.append(h(`<div class="card glass hero"><h3>${ic('chip', 20)} Modules</h3><div class="dim small">Add hardware for what the iPhone can’t do: sub-GHz, infrared, extra radios, GPIO. Pair over Bluetooth or USB-C.</div></div>`));
  [['Uirlis dongle (USB-C)', 'Planned: sub-GHz + IR + GPIO', 'cpu'], ['ESP32 board (BLE)', 'Serial bridge, Wi-Fi scan of your network', 'chip'], ['Flipper Zero (BLE)', 'Companion mode over BLE serial', 'bluetooth']].forEach(([n, d, i]) => { const r = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic(i, 19)}</span><span class="rt"><b>${n}</b><span>${d}</span></span><button class="btn sm">Pair</button></div>`); r.lastChild.onclick = () => toast('Preview: pairing not wired up'); v.append(r); });
};
alias(['ESP32 BLE bridge', 'Flipper Zero companion', 'Sub-GHz via module', 'Infrared via module', 'Wi-Fi scan via module', 'GPIO panel', 'Pairing manager', 'USB-C serial'], 'Connect module');


/* ---------- status + in-app dialogs ---------- */
const isDemo = (n) => typeof DEMO !== 'undefined' && DEMO.has(n);
const isWorking = (kind, n) => (kind === 'ai' ? 1 : (IMPL[n] && !isDemo(n) ? 1 : 0));
const status = (kind, n) => (kind === 'ai' ? '' : isDemo(n) ? '<span class="badge">Demo</span>' : IMPL[n] ? '' : '<span class="badge">Soon</span>');
const ask = (title, def = '') => new Promise((res) => {
  sheet(`<h2>${esc(title)}</h2><input id="askin" value="${esc(def)}" autocomplete="off"><div class="flex" style="margin-top:14px"><button class="btn alt" id="askno">Cancel</button><button class="btn" id="askok">OK</button></div>`);
  const i = $('#askin'); setTimeout(() => { i.focus(); i.select(); }, 280);
  const done = (x) => { closeSheet(); res(x); };
  $('#askok').onclick = () => done(i.value.trim() || null); $('#askno').onclick = () => done(null); i.onkeydown = (e) => e.key === 'Enter' && done(i.value.trim() || null);
  $('#sheetBack').onclick = () => done(null);
});
const confirmBox = (msg) => new Promise((res) => {
  sheet(`<h2>${esc(msg)}</h2><div class="flex" style="margin-top:14px"><button class="btn alt" id="cno">Cancel</button><button class="btn" id="cok">Yes</button></div>`);
  const done = (x) => { closeSheet(); res(x); };
  $('#cok').onclick = () => done(true); $('#cno').onclick = () => done(false); $('#sheetBack').onclick = () => done(false);
});

// Bootstrap runs after every script tag has loaded, so helpers defined in later files
// (hex2rgb in tools.js, IMPL entries, native.js) are all available before the first render.
function boot() {
  const sp = $('#splash'); if (sp) setTimeout(() => { sp.classList.add('gone'); setTimeout(() => sp.remove(), 600); }, 1100);
  render();
  maybeShowChargeBanner();
  setTimeout(() => { if (S.autoUpdate !== false) checkForUpdate(false); }, 3500);
  setInterval(() => { if (route.tab === 'home' && !edit && !route.sub && !$('#phone').classList.contains('show')) render(); }, 30000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
