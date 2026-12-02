/* Uirlis UI — runs inside Tauri's WebView (iOS) or any browser. Icons come from icons.js (hand drawn). */
const $ = (s, e = document) => e.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const warnNote = (t) => `<div class="warn">${ic('warn', 16)}<span>${t}</span></div>`;

/* ---------- catalog ---------- */
const TOOLS = {
  'Everyday': ['check', ['Notes','To-do','Reminders','Habit tracker','Journal','Countdowns','Shopping list','Checklists','Bookmarks','Read-later','Expense tracker','Budget','Bill split','Tip calculator','Loan calculator','Subscription tracker','Pomodoro','Timer','Stopwatch','World clock','Alarm','Date difference','Age calculator','Weather','Moon phase','Water tracker','Sleep log','Mood log','Birthdays','Wishlist','Goal tracker','Daily planner']],
  'Calculators': ['calc', ['Calculator','Scientific calc','Programmer calc','Unit converter','Currency','Percentage','Fraction','BMI','Calorie','Fuel cost','Roman numerals','Base converter','Random number','Dice','Coin flip','Wheel spinner','Matrix','Statistics','Prime checker','GCD / LCM']],
  'Text': ['text', ['Case converter','Word count','Find and replace','Lorem ipsum','Slugify','Text diff','Sort lines','Dedupe lines','Reverse text','Clean whitespace','Markdown preview','Text to speech','Speech to text','Morse code','Fancy fonts','ASCII art','Snippet expander','Reading time','Anagram solver']],
  'Dev': ['code', ['JSON formatter','YAML to JSON','CSV viewer','SQL formatter','Regex tester','Base64','URL encode','JWT decoder','Hash generator','UUID generator','Password generator','Timestamp converter','Cron helper','Colour converter','Gradient maker','Diff checker','HTTP client','WebSocket tester','DNS lookup','Ping','Whois','IP info','Subnet calculator','Chmod calculator','Unicode inspector','Minifier','SSH client','SFTP browser','Git cheatsheet','Shell cheatsheet']],
  'Files': ['folder', ['File browser','Zip / unzip','File info','Hash a file','Batch rename','Image to PDF','PDF merge','PDF split','PDF compress','PDF viewer','PDF sign','Doc scanner','WebDAV client','FTP client','SMB browser','Wi-Fi file share','Secure vault','Duplicate finder','Storage analyser']],
  'Media': ['media', ['Image resize','Image convert','Image compress','Crop / rotate','EXIF viewer','EXIF stripper','Colour picker','Palette extractor','Meme maker','Collage maker','Annotate','Watermark','Background remover','Video trimmer','Video to GIF','Audio trimmer','Audio converter','Voice recorder','Soundboard','Metronome','Tuner','Podcast player','Radio streams','QR scanner','QR generator','Barcode scanner']],
  'Security': ['shield', ['Password vault','TOTP authenticator','Passphrase generator','Password strength','Breach check','Secure notes','Encrypt / decrypt file','PGP tools','Hash verifier','Link unshortener','Phishing link checker','Wi-Fi password QR','Panic wipe','Decoy vault','Biometric lock']],
  'Sensors': ['sensor', ['Compass','Level','Magnifier','Flashlight','Barometer','Altimeter','Accelerometer logger','Gyroscope logger','Metal detector','Sound level meter','Light meter','Screen test','Touch test','Haptic tester','Camera test','Microphone test','GPS coordinates','Speedometer','Trip logger','Step counter']],
  'Travel': ['travel', ['Packing list','Phrasebook','Translator','Time zones','Plug types','Emergency numbers','Distance calculator','Language flashcards','Periodic table','Knot guide','First-aid notes','Cooking conversions','Recipe box','Brew timers']],
  'Productivity': ['chart', ['Kanban board','Eisenhower matrix','Time tracker','Meeting notes','Mind map','Outliner','Flashcards','Whiteboard','Sketchpad','Signature maker','Decision wheel','Pros / cons','OKR tracker','Study planner','GPA calculator','Book log','Workout log','Interval timer','Breathing exercises','Meditation timer','Gratitude log']],
  'Automation': ['bolt', ['Shortcuts actions','Macro chains','Scheduled reminders','NFC-triggered flows','Widgets','Share-sheet inbox','URL scheme triggers','Webhooks','Recipes']],
};
const LAB = {
  'NFC': ['nfc', ['NFC reader','Tag scanner','NDEF viewer','NDEF builder','Write text','Write URL','Write Wi-Fi','Write vCard','Write phone number','Write SMS','Write email','Write location','Write calendar event','Write app link','Write social profile','Write Bluetooth pairing','Write chat link','Write payment link','Tag cloner (NDEF)','Tag formatter','Tag eraser','Tag lock (read-only)','NTAG password protect','NTAG memory dump','NTAG counter','Originality signature check','Ultralight reader','ISO 15693 reader','FeliCa reader','APDU console','Tag type identifier','Tag capacity check','Tag speed test','Tag health test','Scan history','Saved tags','Tag templates','Batch writer','Tag diff','Tag inventory','Tag labels','Tap automation','Wi-Fi share card','Contact card','Pet chip reader','Library tag reader','Check-in tags','Tag scavenger hunt','Geocache tags','Business card designer','Tag QR twin']],
  'Bluetooth': ['bluetooth', ['Device radar','BLE scanner','RSSI graph','Fox hunt','Proximity alarm','Tracker detector','iBeacon scanner','iBeacon broadcaster','Eddystone viewer','Advertisement decoder','GATT explorer','Characteristic read / write','Service UUID lookup','Company ID lookup','BLE serial terminal','Battery level reader','Heart-rate viewer','Device history','Signal heatmap','BLE logger']],
  'Remote': ['remote', ['TV remote','Trackpad','Remote mouse','Remote keyboard','Presentation clicker','Media remote','Volume remote','Cast to TV','Wake-on-LAN','SSH terminal','VNC viewer','RDP viewer','Home Assistant panel','MQTT dashboard','Webhook buttons','HTTP button board','Shortcuts runner','Camera shutter remote','Minecraft RCON console','Linux box macros','Serial over BLE','ESP32 control panel','Smart plug control','Light control (local)']],
  'Network': ['radar', ['LAN scanner','Port scanner','Service banner grabber','Bonjour browser','SSDP / UPnP finder','Ping sweep','Traceroute','DNS lookup','Reverse DNS','Whois','TLS inspector','HTTP header viewer','Wi-Fi info','Router finder','Latency monitor','Speed test','Bandwidth meter','Public IP','ASN lookup','Subnet calculator','MAC vendor lookup','Captive portal checker','Network map','MTU test','IPv6 checker','DNS leak test']],
  'Crypto & CTF': ['hash', ['Hash generator','Hash identifier','HMAC','Base converter','Base64','Base32','Hex viewer','Magic bytes identifier','File entropy','Strings extractor','Cipher lab','Caesar / ROT','XOR tool','Morse code','Binary text','URL encode','HTML entities','JWT decoder','Steganography hide','Steganography extract','EXIF viewer','QR decoder','Password strength','Passphrase generator','One-time pad','AES text encrypt','RSA keygen','Checksum verifier','UUID analyser','Timestamp decoder','Regex tester','CTF cheatsheets','Frequency analysis','Wordlist builder','Unicode confusables']],
  'Signal': ['signal', ['Spectrum analyser','Spectrogram','Tone generator','DTMF generator','DTMF decoder','Morse flash','Sound level','Ultrasonic detector','Magnetometer graph','Metal detector','Accelerometer scope','Gyro scope','Barometer graph','GPS view','Light meter (lux)','Camera pulse','Optical morse decoder','Audio scope','Frequency counter','Vibration lab']],
  'Modules': ['chip', ['Connect module','ESP32 BLE bridge','Flipper Zero companion','Sub-GHz via module','Infrared via module','Wi-Fi scan via module','Serial terminal','GPIO panel','Logic analyser viewer','USB-C serial','Pairing manager','Module log recorder','Script runner']],
};
const AI_TOOLS = {
  'Chat': ['chat', ['Chat','Persona chats','Study buddy','Interview practice','Debate partner','Language tutor','Rubber-duck debugger','Brainstormer','Socratic tutor']],
  'Writing': ['edit', ['Rewrite','Proofread','Tone changer','Shorten / expand','Summarise','Email drafter','Reply suggester','Cover letter','Social post','Headline generator','Story starter','Poem','Product description','Blog outline','Meeting minutes','Translate','ELI5','Name generator','Bio writer','Speech writer','Caption writer']],
  'Code': ['code', ['Explain code','Fix bug','Write function','Refactor','Add comments','Write tests','Convert language','Regex from description','SQL from description','Shell from description','Commit message','Code review','Error explainer','Docs generator','Profound bridge']],
  'Documents': ['note', ['Chat with PDF','Chat with notes','Summarise PDF','Extract tables','Extract action items','Flashcards from notes','Quiz generator','Compare documents','Receipt extractor','Resume reviewer']],
  'Vision': ['eye', ['Describe image','OCR','Image Q&A','Alt-text writer','Handwriting to text','Math from photo','Screenshot explainer','Object counter']],
  'Speech': ['mic', ['Transcribe','Live captions','Voice notes to notes','Meeting transcriber','Text-to-speech','Voice chat','Podcast summariser']],
  'Image gen': ['palette', ['Text to image','Image to image','Upscale','Inpaint','Avatar maker','Icon generator','Wallpaper generator']],
  'Data': ['chart', ['CSV chat','Chart suggester','SQL helper','Data cleaner','Sentiment','Entity extraction','Keyword extraction','Topic clustering','Semantic search']],
  'Planner': ['cal', ['Task breakdown','Daily plan','Priority sorter','Meeting agenda','Weekly review','Habit coach','Decision helper','Study schedule','Email triage','Smart reminders']],
  'Fun': ['dice', ['Recipe from ingredients','Workout plan','Travel itinerary','Gift ideas','Trivia host','Riddle maker','RPG game master','Text adventure','Joke writer']],
  'Agents': ['cpu', ['Natural-language actions','Chain-of-tools agent','Batch processor','Prompt library','Prompt tester','Model compare','Token counter','Memory manager']],
};
const DATA = { tools: TOOLS, lab: LAB, ai: AI_TOOLS };
const HUE = { tools: 268, lab: 286, ai: 302, sub: 252, store: 236 };
const IMAP = { 'Calculator': 'calc', 'Timer': 'timer', 'Notes': 'note', 'To-do': 'check', 'World clock': 'clock', 'Dice': 'dice', 'Coin flip': 'coin', 'Weather': 'sun', 'QR scanner': 'qr', 'QR generator': 'qr', 'NDEF builder': 'tag', 'Remote mouse': 'mouse', 'Trackpad': 'mouse', 'Remote keyboard': 'keyboard', 'SSH terminal': 'terminal', 'Device radar': 'radar', 'Password generator': 'key', 'Tone generator': 'wave', 'DTMF generator': 'dpad', 'Wake-on-LAN': 'power', 'Hex viewer': 'hexa', 'Cipher lab': 'lock', 'Hash identifier': 'hash', 'TV remote': 'screen', 'Connect module': 'link', 'Flipper Zero companion': 'chip', 'Compass': 'sensor', 'Wi-Fi info': 'wifi', 'Public IP': 'globe', 'Speed test': 'bolt', 'Flashlight': 'sun', 'Voice recorder': 'mic', 'Magnifier': 'search', 'Unit converter': 'calc' };
const MODELS = [
  ['Small chat 1B', 'Q4 · 0.8 GB', 'Fast, any recent iPhone', 1],
  ['Chat 3B', 'Q4 · 2.0 GB', 'Better answers, 6 GB RAM+', 0],
  ['Code 1.5B', 'Q4 · 1.1 GB', 'Profound coding assistant', 0],
  ['Vision 2B', 'Q4 · 1.7 GB', 'Describe images, OCR', 0],
  ['Speech (Whisper-class)', 'Q5 · 0.5 GB', 'Offline transcription', 0],
  ['Embeddings', 'Q8 · 0.1 GB', 'Semantic search over Uirlis', 1],
];
const REPOS = [
  ['profound', 'ai', 'Local AI coding app', 'Embedded as the AI → Code section', 'ready'],
  ['karrot', 'globe', 'Privacy browser with Tor', 'Tor via embedded client; iOS needs WebKit', 'partial'],
  ['SimplePythonTemplates', 'code', 'Python starter templates', 'Learn Python viewer + runner', 'ready'],
  ['paprika-launcher', 'game', 'Minecraft launcher', 'Companion: server status & notes (cannot run on iOS)', 'companion'],
  ['Drivekraft', 'db', 'Minecraft worlds on USB/server', 'Companion: world list & backups over LAN', 'companion'],
  ['interstellar', 'down', 'Linux app installer wizard', 'Companion: browse catalogue, send installs via SSH', 'companion'],
  ['devium-linux', 'terminal', 'Arch-based dev OS', 'Info page, release notes, SSH helper', 'companion'],
  ['KDElite', 'screen', 'Lightweight KDE', 'Info page and theme gallery', 'companion'],
  ['archpill', 'pin', 'Dynamic island for Arch', 'Theme gallery, remote config', 'companion'],
  ['linux-magnify', 'search', 'macOS-style dock magnify', 'Remote settings via SSH', 'companion'],
];
const STORE = [['Uirlis', 'tools', 'All-in-one toolbox', '0.1.0', 'Planned'], ['Profound', 'ai', 'Local AI coding', '0.1.0', 'Planned'], ['Karrot', 'globe', 'Privacy browser', '—', 'Planned']];

/* ---------- registry: everything that can be a home tile ---------- */
const REG = {};
const reg = (id, name, icon, hue, open, live) => (REG[id] = { id, name, icon, hue, open, live });
[
  ['sec:tools', 'Tools', 'tools', 'tools', () => go({ tab: 'tools' })],
  ['sec:lab', 'Lab', 'lab', 'lab', () => go({ tab: 'lab' })],
  ['sec:ai', 'AI', 'ai', 'ai', () => go({ tab: 'ai' })],
  ['sec:sub', 'Sub-apps', 'apps', 'sub', () => go({ tab: 'sub' })],
  ['sec:store', 'Store', 'store', 'store', () => go({ tab: 'store' })],
  ['sec:chat', 'AI Chat', 'chat', 'ai', () => go({ tab: 'ai', sub: 'chat' })],
  ['sec:chess', 'Learn Chess', 'chess', 'sub', () => go({ tab: 'sub', sub: 'chess' })],
  ['sec:snake', 'Snake', 'snake', 'sub', () => go({ tab: 'sub', sub: 'snake' })],
  ['sec:ttt', 'Tic-tac-toe', 'game', 'sub', () => go({ tab: 'sub', sub: 'ttt' })],
].forEach(([id, n, i, hk, o]) => reg(id, n, i, HUE[hk], o));
const PFX = { tools: 't', lab: 'l', ai: 'a' };
for (const kind of ['tools', 'lab', 'ai'])
  Object.entries(DATA[kind]).forEach(([cat, [icon, list]]) =>
    list.forEach((n) => { const id = `${PFX[kind]}:${n}`; if (!REG[id]) reg(id, (kind === 'ai' ? 'AI ' : '') + n, IMAP[n] || icon, HUE[kind], () => go({ tab: kind, sub: 'tool', name: n })); }));
reg('w:clock', 'Clock', 'clock', HUE.store, () => go({ tab: 'tools', sub: 'tool', name: 'Timer' }),
  () => `<div class="big">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div><div class="live">${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })}</div>`);
reg('w:todo', 'Next to-do', 'check', HUE.tools, () => go({ tab: 'tools', sub: 'tool', name: 'To-do' }),
  () => { const t = S.todos.filter((x) => !x.d); return t.length ? `<div class="live"><b style="color:var(--text)">${esc(t[0].t)}</b><br>${t.length} open</div>` : '<div class="live">All clear</div>'; });
reg('w:notes', 'Notes', 'note', HUE.lab, () => go({ tab: 'tools', sub: 'tool', name: 'Notes' }),
  () => `<div class="live">${esc((S.notes || '').slice(0, 80)) || 'Tap to write…'}</div>`);

/* ---------- state ---------- */
const KEY = 'uirlis.v2';
const mk = (ids) => ids.map((id) => ({ id, size: 1 }));
const DEFAULT = () => ({
  theme: 0, layout: 'grid', wall: 0, radius: 24, active: 0, todos: [], notes: '',
  screens: [
    { name: 'Main', tiles: [{ id: 'w:clock', size: 4 }, { id: 'w:todo', size: 2 }, { id: 'w:notes', size: 2 }, ...mk(['sec:lab', 'sec:tools', 'sec:ai', 'sec:sub', 'l:NFC reader', 'l:Device radar', 'l:TV remote', 't:Calculator', 'sec:store', 'sec:chat', 'sec:chess', 't:Timer'])] },
    { name: 'Lab', tiles: mk(['l:NFC reader', 'l:NDEF builder', 'l:Device radar', 'l:TV remote', 'l:Trackpad', 'l:LAN scanner', 'l:Hash identifier', 'l:Cipher lab', 'l:Tone generator', 'l:DTMF generator', 'l:Hex viewer', 'l:Connect module']) },
    { name: 'Dev', tiles: mk(['t:JSON formatter', 't:Base64', 't:UUID generator', 't:Password generator', 't:Regex tester', 't:Hash generator', 't:Timestamp converter', 'a:Explain code']) },
    { name: 'Play', tiles: mk(['sec:snake', 'sec:ttt', 'sec:chess', 't:Dice', 't:Coin flip']) },
  ],
});
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || DEFAULT(); } catch { S = DEFAULT(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const THEMES = [['Violet', '#a78bfa', '#7c3aed', '#4c1d95'], ['Lavender', '#c4b5fd', '#8b5cf6', '#5b21b6'], ['Indigo', '#818cf8', '#4f46e5', '#312e81'], ['Orchid', '#e879f9', '#c026d3', '#701a75'], ['Grape', '#b794f6', '#6b21a8', '#3b0764']];
const WALLS = [['Aurora', '#07050f', 1], ['Void', '#000000', .45], ['Plum', '#12061f', 1.2], ['Midnight', '#050818', .9]];
function applyTheme() {
  const r = document.documentElement.style, t = THEMES[S.theme] || THEMES[0], w = WALLS[S.wall] || WALLS[0];
  r.setProperty('--a1', t[1]); r.setProperty('--a2', t[2]); r.setProperty('--a3', t[3]); r.setProperty('--accent', t[1]);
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
function sheet(html) { $('#sheet').innerHTML = html; $('#phone').classList.add('show'); }
function closeSheet() { $('#phone').classList.remove('show'); $('#sheetBack').onclick = () => closeSheet(); }
const _sb = () => closeSheet();
$('#sheetBack').onclick = _sb;
const SUBTITLE = { chat: 'AI Chat', chess: 'Learn Chess', snake: 'Snake', ttt: 'Tic-tac-toe', models: 'Models', repos: 'GitHub apps' };
const TABS = [['home', 'home', 'Home'], ['tools', 'tools', 'Tools'], ['lab', 'lab', 'Lab'], ['ai', 'ai', 'AI'], ['sub', 'apps', 'Sub-apps'], ['store', 'store', 'Store']];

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
  ({ home: vHome, tools: vSection, lab: vSection, ai: vAI, sub: vSub, store: vStore }[route.tab])(view);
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
  const groups = { 'Sections and sub-apps': Object.keys(REG).filter((i) => i.startsWith('sec:')), 'Widgets': ['w:clock', 'w:todo', 'w:notes'] };
  for (const kind of ['lab', 'tools', 'ai']) Object.entries(DATA[kind]).forEach(([c, [, l]]) => (groups[`${kind === 'tools' ? 'Tools' : kind === 'lab' ? 'Lab' : 'AI'} / ${c}`] = l.map((n) => `${PFX[kind]}:${n}`)));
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
  <div class="sec">Theme</div><div class="sw" id="acc"></div>
  <div class="sec">Background</div><div class="chips" id="wal"></div>
  <div class="sec">Tile roundness</div><input type="range" id="rad" min="8" max="34" value="${S.radius}">
  <div class="sec">Home screens</div><div class="dim small">Use the Screen pill to add more. The edit button renames, deletes and rearranges.</div>
  <div class="sec">Layout file</div><div class="flex"><button class="btn alt sm" id="exp">Copy layout</button><button class="btn alt sm" id="rst">Reset</button></div>`);
  const lay = () => $('#lay').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.l === S.layout));
  $('#lay').querySelectorAll('button').forEach((b) => (b.onclick = () => { S.layout = b.dataset.l; save(); lay(); render(); }));
  lay();
  THEMES.forEach((t, i) => { const b = h(`<button title="${t[0]}" class="${i === S.theme ? 'on' : ''}" style="background:${t[2]}"></button>`); b.onclick = () => { S.theme = i; save(); applyTheme(); $('#acc').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); render(); }; $('#acc').append(b); });
  WALLS.forEach((w, i) => { const b = h(`<button class="chip glass ${i === S.wall ? 'on' : ''}">${w[0]}</button>`); b.onclick = () => { S.wall = i; save(); applyTheme(); $('#wal').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; $('#wal').append(b); });
  $('#rad').oninput = (e) => { S.radius = +e.target.value; save(); applyTheme(); };
  $('#exp').onclick = () => { navigator.clipboard?.writeText(JSON.stringify(S)); toast('Layout copied'); };
  $('#rst').onclick = async () => { if (await confirmBox('Reset all home screens and theme?')) { S = DEFAULT(); save(); closeSheet(); render(); } };
}

/* ---------- tools + lab ---------- */
function rowEl(kind, n, icon, sub) {
  const r = h(`<button class="row glass" style="--h:${HUE[kind]}"><span class="ri">${ic(icon, 19)}</span><span class="rt"><b>${esc(n)}${status(kind, n)}</b><span>${esc(sub)}</span></span><span class="chev">${ic('chev', 18)}</span></button>`);
  if (status(kind, n).includes('Soon')) r.style.opacity = .55;
  r.onclick = () => go({ tab: kind, sub: 'tool', name: n }); return r;
}
function catGrid(v, kind) {
  const cats = DATA[kind];
  const q = h(`<input class="search" placeholder="Search all ${kind === 'ai' ? 'AI tools' : kind === 'lab' ? 'lab tools' : 'tools'}">`); v.append(q);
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
  const kind = route.tab;
  if (route.sub === 'cat') { const [i, l] = DATA[kind][route.cat]; [...l].sort((a, b) => (isWorking(kind, b) - isWorking(kind, a))).forEach((n) => v.append(rowEl(kind, n, IMAP[n] || i, route.cat))); return; }
  if (route.sub === 'tool') return runTool(v, route.name, kind);
  const total = Object.values(DATA[kind]).reduce((a, [, l]) => a + l.length, 0);
  if (kind === 'lab') {
    v.append(h(`<div class="card glass hero"><h3>${ic('lab', 20)} Uirlis Lab</h3><div class="dim small">A pocket multitool for tags, radios and networks. Built for gear you own or have permission to test. ${Object.values(LAB).reduce((a, [, l]) => a + l.filter((n) => isWorking('lab', n)).length, 0)} of ${total} tools work today.</div></div>`));
    const q = h('<div class="rgrid"></div>');
    [['nfc', 'NFC reader'], ['radar', 'Device radar'], ['remote', 'TV remote'], ['hash', 'Cipher lab']].forEach(([i, n]) => { const b = h(`<button class="glass">${ic(i, 24)}</button>`); b.title = n; b.onclick = () => go({ tab: 'lab', sub: 'tool', name: n }); q.append(b); });
    v.append(q, h('<div style="height:14px"></div>'));
  } else v.append(h(`<div class="dim small" style="margin:0 2px 12px">${Object.values(TOOLS).reduce((a, [, l]) => a + l.filter((n) => isWorking('tools', n)).length, 0)} of ${total} tools work today. Pin any of them to Home from its page.</div>`));
  catGrid(v, kind);
  if (kind === 'lab') v.append(h(`<div style="margin-top:12px">${warnNote('iPhone hardware can’t emulate NFC cards, transmit infrared or sub-GHz, or put Wi-Fi in monitor mode. Those tools unlock with a Module (ESP32, Flipper Zero or a Uirlis dongle) over Bluetooth or USB-C.')}</div>`));
}
const IMPL = {};
function runTool(v, name, kind) {
  const f = IMPL[name];
  if (f) return f(v);
  const cat = Object.entries(DATA[kind] || TOOLS).find(([, [, l]]) => l.includes(name));
  v.append(h(`<div class="card glass hero"><h3>${ic(IMAP[name] || (cat ? cat[1][0] : 'tools'), 20)} ${esc(name)}</h3><div class="dim small">Not built yet. It is on the list. Tools without the Soon tag in each menu work today.</div></div>`));
  const pin = h(`<button class="btn full">${ic('pin', 18)} Pin to Home</button>`);
  pin.onclick = () => { S.screens[S.active].tiles.push({ id: `${PFX[kind] || 't'}:${name}`, size: 1 }); save(); toast('Pinned to ' + S.screens[S.active].name); };
  v.append(pin);
  if (kind === 'lab' && cat && ['NFC', 'Bluetooth', 'Remote', 'Modules'].includes(cat[0])) v.append(h(`<div style="margin-top:12px">${warnNote('This needs direct hardware access (NFC, Bluetooth). NFC needs a paid Apple developer account to ship, and Bluetooth is planned. Some of it will come through a connected Module.')}</div>`));
}
const alias = (names, src) => names.forEach((n) => (IMPL[n] = IMPL[src]));

/* --- everyday tools --- */
IMPL['Notes'] = (v) => { const t = h('<textarea style="min-height:60vh" placeholder="Start typing. Saved on this device."></textarea>'); t.value = S.notes || ''; t.oninput = () => { S.notes = t.value; save(); }; v.append(t); };
IMPL['To-do'] = (v) => {
  const inp = h(`<div class="flex"><input placeholder="Add a task"><button class="btn" style="flex:0">${ic('plus', 18)}</button></div>`);
  const list = h('<div style="margin-top:14px"></div>'); v.append(inp, list);
  const draw = () => { list.innerHTML = ''; S.todos.forEach((t, i) => { const r = h(`<div class="todo glass ${t.d ? 'done' : ''}"><input type="checkbox" ${t.d ? 'checked' : ''}><span>${esc(t.t)}</span><button class="dim">${ic('close', 17)}</button></div>`); r.children[0].onchange = (e) => { t.d = e.target.checked; save(); draw(); }; r.children[2].onclick = () => { S.todos.splice(i, 1); save(); draw(); }; list.append(r); }); if (!S.todos.length) list.append(h('<div class="hint">Nothing here yet</div>')); };
  const add = () => { const i = inp.children[0]; if (i.value.trim()) { S.todos.unshift({ t: i.value.trim(), d: 0 }); i.value = ''; save(); draw(); } };
  inp.children[1].onclick = add; inp.children[0].onkeydown = (e) => e.key === 'Enter' && add(); draw();
};
const UNITS = { km: 1000, m: 1, cm: .01, mm: .001, mi: 1609.344, miles: 1609.344, mile: 1609.344, ft: .3048, feet: .3048, in: .0254, inch: .0254, yd: .9144, kg: 1, g: .001, lb: .45359237, lbs: .45359237, oz: .0283495 };
function calc(s) {
  s = s.trim().toLowerCase(); if (!s) return '';
  let m;
  if ((m = s.match(/^([\d.]+)\s*%\s*of\s*([\d.]+)$/))) return String(+m[1] * +m[2] / 100);
  if ((m = s.match(/^(-?[\d.]+)\s*(\w+)\s*(?:in|to)\s*(\w+)$/))) {
    const [, n, a, b] = m;
    if (['c', 'f'].includes(a) && ['c', 'f'].includes(b)) return a === 'c' ? (n * 9 / 5 + 32).toFixed(2) + ' F' : ((n - 32) * 5 / 9).toFixed(2) + ' C';
    if (UNITS[a] && UNITS[b]) return +(n * UNITS[a] / UNITS[b]).toPrecision(8) + ' ' + b;
  }
  if (!/^[\d+\-*/().%^\s]+$/.test(s)) return 'Error';
  try { const r = Function('"use strict";return (' + s.replace(/\^/g, '**') + ')')(); return Number.isFinite(r) ? String(+r.toPrecision(12)) : 'Error'; } catch { return 'Error'; }
}
IMPL['Calculator'] = (v) => {
  const inp = h('<input placeholder="5 km in miles, 20% of 340, (2+3)*4" autocapitalize="off">'); const out = h('<div class="big-out">0</div>');
  const keys = h('<div class="keys"></div>');
  '7 8 9 / 4 5 6 * 1 2 3 - 0 . = +'.split(' ').forEach((k) => { const b = h(`<button class="glass ${'/*-+='.includes(k) ? 'op' : ''}">${k}</button>`); b.onclick = () => { if (k !== '=') inp.value += k; out.textContent = calc(inp.value) || '0'; }; keys.append(b); });
  const clr = h('<button class="btn alt full" style="margin-top:10px">Clear</button>'); clr.onclick = () => { inp.value = ''; out.textContent = '0'; };
  inp.oninput = () => (out.textContent = calc(inp.value) || '0');
  v.append(inp, out, keys, clr);
};
alias(['Unit converter', 'Scientific calc', 'Percentage'], 'Calculator');
IMPL['Timer'] = (v) => {
  let left = 300, iv = null, run = false;
  const disp = h('<div class="timer">05:00</div>'); const set = h('<input type="number" value="5" min="1" placeholder="Minutes">');
  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const btn = h('<button class="btn full" style="margin-top:14px">Start</button>');
  set.oninput = () => { if (!run) { left = Math.max(1, +set.value || 1) * 60; disp.textContent = fmt(left); } };
  btn.onclick = () => { run = !run; btn.textContent = run ? 'Pause' : 'Start'; if (run) iv = setInterval(() => { left--; disp.textContent = fmt(Math.max(left, 0)); if (left <= 0) { clearInterval(iv); run = false; btn.textContent = 'Start'; toast('Time is up'); navigator.vibrate?.(300); } }, 1000); else clearInterval(iv); };
  cleanup = () => clearInterval(iv);
  v.append(disp, set, btn);
};
alias(['Pomodoro', 'Stopwatch', 'Interval timer', 'Meditation timer'], 'Timer');
IMPL['Case converter'] = (v) => {
  const t = h('<textarea placeholder="Type or paste text"></textarea>'); const row = h('<div class="chips" style="margin-top:12px"></div>');
  const m = { UPPER: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(), 'Title Case': (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), snake_case: (s) => s.trim().toLowerCase().replace(/\W+/g, '_'), 'kebab-case': (s) => s.trim().toLowerCase().replace(/\W+/g, '-'), camelCase: (s) => s.trim().toLowerCase().replace(/\W+(.)/g, (_, c) => c.toUpperCase()) };
  Object.entries(m).forEach(([k, f]) => { const b = h(`<button class="chip glass">${k}</button>`); b.onclick = () => (t.value = f(t.value)); row.append(b); });
  v.append(t, row);
};
IMPL['Word count'] = (v) => { const t = h('<textarea placeholder="Paste text"></textarea>'); const o = h('<div class="card glass" style="margin-top:12px"></div>'); const u = () => { const s = t.value.trim(), n = s ? s.split(/\s+/).length : 0; o.innerHTML = `<b>${n}</b> words, <b>${t.value.length}</b> characters, about <b>${Math.max(1, Math.round(n / 220))}</b> min read`; }; t.oninput = u; u(); v.append(t, o); };
const io = (v, ph, fn) => {
  const i = h(`<textarea placeholder="${ph}"></textarea>`); const o = h('<div class="pre glass" style="margin-top:12px"></div>');
  const u = () => { try { o.textContent = fn(i.value); } catch (e) { o.textContent = 'Error: ' + e.message; } };
  i.oninput = u; v.append(i, o);
  const c = h(`<button class="btn alt full" style="margin-top:12px">${ic('copy', 17)} Copy result</button>`); c.onclick = () => { navigator.clipboard?.writeText(o.textContent); toast('Copied'); }; v.append(c); u();
};
IMPL['JSON formatter'] = (v) => io(v, '{"paste":"json"}', (s) => (s.trim() ? JSON.stringify(JSON.parse(s), null, 2) : ''));
IMPL['Base64'] = (v) => io(v, 'Text to Base64, or paste Base64 to decode', (s) => { if (!s) return ''; try { if (/^[A-Za-z0-9+/=\s]+$/.test(s) && s.length % 4 === 0) return decodeURIComponent(escape(atob(s.trim()))); } catch {} return btoa(unescape(encodeURIComponent(s))); });
IMPL['URL encode'] = (v) => io(v, 'Text or URL', (s) => (s.includes('%') ? decodeURIComponent(s) : encodeURIComponent(s)));
IMPL['Timestamp converter'] = (v) => io(v, 'Unix seconds/ms or a date', (s) => { s = s.trim(); if (!s) return new Date().toISOString() + '\n' + Math.floor(Date.now() / 1000); const d = /^\d+$/.test(s) ? new Date(s.length > 11 ? +s : s * 1000) : new Date(s); return isNaN(d) ? 'Invalid' : d.toISOString() + '\n' + Math.floor(d / 1000); });
alias(['Timestamp decoder'], 'Timestamp converter'); alias(['Base32'], 'Base64');
IMPL['Hash generator'] = (v) => { const i = h('<textarea placeholder="Text to hash (SHA-256)"></textarea>'); const o = h('<div class="pre glass" style="margin-top:12px"></div>'); i.oninput = async () => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(i.value)); o.textContent = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }; v.append(i, o); };
IMPL['UUID generator'] = (v) => { const o = h('<div class="pre glass"></div>'); const b = h('<button class="btn full" style="margin-top:12px">Generate</button>'); const g = () => (o.textContent = Array.from({ length: 5 }, () => crypto.randomUUID()).join('\n')); b.onclick = g; g(); v.append(o, b); };
IMPL['Password generator'] = (v) => { const len = h('<input type="range" min="8" max="64" value="20">'); const o = h('<div class="pre glass" style="margin:12px 0"></div>'); const g = () => { const cs = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_'; const a = crypto.getRandomValues(new Uint32Array(+len.value)); o.textContent = [...a].map((x) => cs[x % cs.length]).join(''); }; len.oninput = g; const b = h('<button class="btn full">Regenerate</button>'); b.onclick = g; g(); v.append(len, o, b); };
IMPL['Dice'] = (v) => { const o = h('<div class="timer">?</div>'); const row = h('<div class="chips" style="justify-content:center"></div>'); [4, 6, 8, 10, 12, 20, 100].forEach((n) => { const b = h(`<button class="chip glass">d${n}</button>`); b.onclick = () => (o.textContent = 1 + Math.floor(Math.random() * n)); row.append(b); }); v.append(o, row); };
IMPL['Coin flip'] = (v) => { const o = h('<div class="timer">?</div>'); const b = h('<button class="btn full">Flip</button>'); b.onclick = () => (o.textContent = Math.random() < .5 ? 'Heads' : 'Tails'); v.append(o, b); };
IMPL['Tip calculator'] = (v) => { const a = h('<input type="number" placeholder="Bill amount">'), p = h('<input type="number" value="15" placeholder="Tip %">'), n = h('<input type="number" value="1" min="1" placeholder="People">'); const o = h('<div class="card glass"></div>'); const u = () => { const bill = +a.value || 0, tip = bill * (+p.value || 0) / 100, tot = bill + tip; o.innerHTML = `Tip <b>${tip.toFixed(2)}</b>, total <b>${tot.toFixed(2)}</b><br>Each (${n.value || 1}): <b>${(tot / (+n.value || 1)).toFixed(2)}</b>`; }; [a, p, n].forEach((e) => (e.oninput = u)); u(); const w = h('<div class="stack"></div>'); w.append(a, p, n, o); v.append(w); };
IMPL['World clock'] = (v) => { const z = ['Europe/Dublin', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney', 'Asia/Kolkata']; const l = h('<div></div>'); const u = () => (l.innerHTML = z.map((t) => `<div class="row glass" style="--h:${HUE.store}"><span class="ri">${ic('clock', 19)}</span><span class="rt"><b>${t.split('/')[1].replace('_', ' ')}</b><span>${t}</span></span><b>${new Date().toLocaleTimeString([], { timeZone: t, hour: '2-digit', minute: '2-digit' })}</b></div>`).join('')); u(); const iv = setInterval(u, 5000); cleanup = () => clearInterval(iv); v.append(l); };

/* --- lab: NFC --- */
const kv = (o) => `<div class="kv">${Object.entries(o).map(([k, x]) => `<b>${k}</b><span>${esc(x)}</span>`).join('')}</div>`;
IMPL['NFC reader'] = (v) => {
  const stage = h(`<div class="rings"><i></i><i></i><i></i><div class="core">${ic('nfc', 40)}</div></div>`);
  const msg = h('<div class="dim" style="text-align:center;margin-bottom:12px">Hold the top of your iPhone against a tag</div>'); const out = h('<div></div>');
  const b = h('<button class="btn full">Start scan</button>');
  b.onclick = () => { out.innerHTML = ''; msg.textContent = 'Scanning…'; setTimeout(() => { msg.textContent = 'Tag found (sample data)'; out.append(h(`<div class="card glass">${kv({ Type: 'NTAG215 (ISO 14443-3A)', UID: '04:7A:2C:B1:5E:90:81', Memory: '504 bytes, 62 used', Locked: 'No', Record: 'URL  https://example.com', Writable: 'Yes' })}</div>`), h(`<div class="flex"><button class="btn alt sm">Save</button><button class="btn alt sm">Clone to tag</button><button class="btn alt sm">Dump</button></div>`)); out.lastChild.querySelectorAll('button').forEach((x) => (x.onclick = () => toast('Needs a real iPhone (CoreNFC)'))); }, 1500); };
  v.append(stage, msg, b, h('<div style="height:14px"></div>'), out, h(`<div style="margin-top:12px">${warnNote('Shown with sample data. On device this uses CoreNFC: it reads and writes NDEF and common tag types. iOS cannot emulate cards or read MIFARE Classic.')}</div>`));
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
  const w = h(`<button class="btn full" style="margin-top:6px">${ic('nfc', 18)} Write to tag</button>`); w.onclick = () => toast('Needs a real iPhone (CoreNFC)');
  v.append(chips, a, b2, info, out, w); upd();
};
alias(['Write text', 'Write URL', 'Write phone number', 'Write SMS', 'Write email', 'Write location', 'Write vCard', 'Contact card', 'Tag templates', 'Batch writer', 'Business card designer'], 'NDEF builder');

/* --- lab: Bluetooth radar --- */
IMPL['Device radar'] = (v) => {
  const devs = [['Headphones', 38, 0.35, 4], ['Fitness band', 120, 0.62, 3], ['Smart bulb', 205, 0.8, 2], ['Unnamed device', 300, 0.5, 3], ['Keyboard', 250, 0.28, 4]];
  const r = h('<div class="radar"><div class="sweep"></div></div>');
  devs.forEach(([, ang, d], i) => { const a = (ang * Math.PI) / 180; const dot = h('<i class="dot"></i>'); dot.style.left = `calc(50% + ${Math.sin(a) * d * 46}% - 4px)`; dot.style.top = `calc(50% - ${Math.cos(a) * d * 46}% - 4px)`; dot.style.animationDelay = `${(ang / 360) * 2.6}s`; r.append(dot); });
  v.append(r, h('<div class="sec">Nearby (sample data)</div>'));
  devs.forEach(([n, , , s]) => v.append(h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('bluetooth', 19)}</span><span class="rt"><b>${n}</b><span class="mono">-${40 + (5 - s) * 12} dBm</span></span><div class="rssi">${[1, 2, 3, 4].map((k) => `<i class="${k <= s ? 'on' : ''}" style="height:${4 + k * 3}px"></i>`).join('')}</div></div>`)));
  v.append(h(`<div style="margin-top:6px">${warnNote('Sample devices. On device this uses CoreBluetooth to list advertising BLE devices and signal strength. iOS hides MAC addresses.')}</div>`));
};
alias(['BLE scanner', 'Fox hunt', 'Tracker detector', 'iBeacon scanner', 'RSSI graph', 'Proximity alarm', 'Signal heatmap'], 'Device radar');

/* --- lab: remotes --- */
const rbtn = (i, label, cls = '') => { const b = h(`<button class="glass ${cls}" title="${label}">${ic(i, 22)}</button>`); b.onclick = () => toast(label); return b; };
IMPL['TV remote'] = (v) => {
  const top = h('<div class="rgrid" style="grid-template-columns:repeat(3,1fr)"></div>'); top.append(rbtn('power', 'Power'), rbtn('back', 'Back'), rbtn('home', 'Home'));
  const dp = h(`<div class="dpad glass"><button class="u">${ic('chev', 26).replace('<svg ', '<svg style="transform:rotate(-90deg)" ')}</button><button class="d">${ic('chev', 26).replace('<svg ', '<svg style="transform:rotate(90deg)" ')}</button><button class="l">${ic('back', 26)}</button><button class="r">${ic('chev', 26)}</button><button class="ok glass">OK</button></div>`);
  dp.querySelectorAll('button').forEach((b) => (b.onclick = () => toast(b.className.includes('ok') ? 'OK' : 'Move')));
  const mid = h('<div class="rgrid"></div>'); mid.append(rbtn('prev', 'Rewind'), rbtn('play', 'Play / pause'), rbtn('next', 'Forward'), rbtn('mute', 'Mute'));
  const vol = h('<div class="rgrid" style="grid-template-columns:1fr 1fr"></div>'); vol.append(rbtn('vol', 'Volume up'), rbtn('minus', 'Volume down'));
  v.append(top, dp, mid, vol, h(`<div style="margin-top:14px">${warnNote('Preview of the UI. Real control talks to Roku, Android TV and other sets on your own Wi-Fi via their local APIs.')}</div>`));
};
alias(['Media remote', 'Volume remote', 'Cast to TV'], 'TV remote');
IMPL['Trackpad'] = (v) => {
  const pad = h(`<div class="pad glass">${ic('mouse', 34)}<div id="rd" class="mono">Drag to move the pointer</div></div>`);
  let last = null, tot = 0;
  pad.onpointerdown = (e) => { last = [e.clientX, e.clientY]; pad.setPointerCapture(e.pointerId); };
  pad.onpointermove = (e) => { if (!last) return; const dx = Math.round(e.clientX - last[0]), dy = Math.round(e.clientY - last[1]); last = [e.clientX, e.clientY]; tot++; $('#rd', pad).textContent = `dx ${dx}  dy ${dy}`; };
  pad.onpointerup = () => (last = null);
  const bt = h('<div class="flex"></div>'); [['Left click', 'mouse'], ['Right click', 'mouse'], ['Scroll', 'list']].forEach(([l, i]) => { const b = h(`<button class="btn alt">${ic(i, 18)} ${l}</button>`); b.onclick = () => toast(l); bt.append(b); });
  const k = h('<input style="margin-top:12px" placeholder="Type here to send keystrokes">');
  v.append(pad, bt, k, h(`<div style="margin-top:14px">${warnNote('Needs the small Uirlis receiver running on your computer (Windows, macOS or Linux), reached over your local network.')}</div>`));
};
alias(['Remote mouse', 'Remote keyboard'], 'Trackpad');
IMPL['Presentation clicker'] = (v) => {
  const t = h('<div class="timer">00:00</div>'); let s = 0; const iv = setInterval(() => { s++; t.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000); cleanup = () => clearInterval(iv);
  const g = h('<div class="flex"></div>'); [['prev', 'Previous slide'], ['next', 'Next slide']].forEach(([i, l]) => { const b = h(`<button class="big-btn glass">${ic(i, 34)}<span>${l.split(' ')[0]}</span></button>`); b.onclick = () => toast(l); g.append(b); });
  v.append(t, g, h(`<div style="margin-top:14px">${warnNote('Controls slides on a computer running the Uirlis receiver, or any app with local remote support.')}</div>`));
};
IMPL['Wake-on-LAN'] = (v) => {
  const m = h('<input placeholder="MAC address  AA:BB:CC:DD:EE:FF" class="mono">'); const b = h(`<button class="btn full" style="margin-top:12px">${ic('power', 18)} Send magic packet</button>`);
  b.onclick = () => { if (!/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(m.value.trim())) return toast('Enter a valid MAC address'); toast('Preview: packet is not sent here'); };
  v.append(m, b, h(`<div style="margin-top:14px">${warnNote('On device this broadcasts a UDP magic packet on your local network to wake your own computer.')}</div>`));
};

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

/* ---------- AI ---------- */
function vAI(v) {
  if (route.sub === 'chat') return aiChat(v);
  if (route.sub === 'models') return aiModels(v);
  if (route.sub === 'cat') { const [i, l] = AI_TOOLS[route.cat]; l.forEach((n) => v.append(rowEl('ai', n, i, route.cat))); return; }
  if (route.sub === 'tool') return aiTool(v, route.name);
  v.append(h(`<div class="card glass hero"><h3>${ic('ai', 20)} Local AI</h3><div class="dim small">Runs on your iPhone. No cloud, no account. Active model: <b style="color:var(--text)">Small chat 1B</b> <span class="badge g">preview</span></div></div>`));
  const r = h('<div class="flex"><button class="btn">Open chat</button><button class="btn alt">Models</button></div>');
  r.children[0].onclick = () => go({ tab: 'ai', sub: 'chat' }); r.children[1].onclick = () => go({ tab: 'ai', sub: 'models' });
  v.append(r, h(`<div class="sec">${Object.values(AI_TOOLS).reduce((a, [, l]) => a + l.length, 0)} AI tools</div>`));
  catGrid(v, 'ai');
}
function aiModels(v) {
  v.append(h('<div class="dim small" style="margin-bottom:12px">Download once, run offline. A RAM guard blocks models too big for your device. You can also point Uirlis at your own Ollama or LM Studio on your LAN.</div>'));
  MODELS.forEach(([n, s, d, on]) => { const r = h(`<div class="row glass" style="--h:${HUE.ai}"><span class="ri">${ic('cpu', 19)}</span><span class="rt"><b>${n}</b><span>${s} · ${d}</span></span><button class="btn sm ${on ? 'alt' : ''}">${on ? 'Installed' : 'Get'}</button></div>`); r.lastChild.onclick = () => toast('Preview: downloads not wired up'); v.append(r); });
  v.append(h('<div class="sec">Storage</div><div class="bar"><i style="width:22%"></i></div><div class="dim small" style="margin-top:8px">0.9 GB of models, 4.1 GB free</div>'));
}
function aiChat(v) {
  const c = h('<div class="chat"><div class="msg glass">Hi. I’m your on-device assistant. In the real app I answer with a local model, so nothing leaves your phone.</div></div>'); v.append(c);
  const comp = h(`<div class="composer glass"><input placeholder="Ask anything"><button class="btn">${ic('next', 18)}</button></div>`); $('#phone').append(comp);
  cleanup = () => comp.remove();
  const send = () => { const i = comp.firstChild; if (!i.value.trim()) return; c.append(h(`<div class="msg me">${esc(i.value)}</div>`)); i.value = ''; setTimeout(() => { c.append(h('<div class="msg glass dim">Preview mode: no model is loaded. Once the Rust inference engine is wired in, replies stream here.</div>')); v.scrollTop = v.scrollHeight; }, 400); v.scrollTop = v.scrollHeight; };
  comp.lastChild.onclick = send; comp.firstChild.onkeydown = (e) => e.key === 'Enter' && send();
}
function aiTool(v, name) {
  const cat = Object.entries(AI_TOOLS).find(([, [, l]]) => l.includes(name));
  v.append(h(`<div class="card glass hero"><h3>${ic(cat ? cat[1][0] : 'ai', 20)} ${esc(name)}</h3><div class="dim small">Runs locally with Small chat 1B.</div></div>`));
  const t = h(`<textarea style="min-height:130px" placeholder="Input for ${esc(name)}"></textarea>`); const o = h('<div class="pre glass" style="margin-top:12px">Result appears here.</div>');
  const b = h('<button class="btn full" style="margin-top:12px">Run</button>'); b.onclick = () => (o.textContent = 'Preview: model inference isn’t connected yet.');
  v.append(t, b, o);
}

/* ---------- sub-apps ---------- */
function vSub(v) {
  if (route.sub === 'snake') return snake(v);
  if (route.sub === 'ttt') return ttt(v);
  if (route.sub === 'chess') return chess(v);
  if (route.sub === 'repos') return repos(v);
  const row = (i, n, d, on) => { const r = h(`<button class="row glass" style="--h:${HUE.sub}"><span class="ri">${ic(i, 19)}</span><span class="rt"><b>${n}</b><span>${d}</span></span>${on ? `<span class="chev">${ic('chev', 18)}</span>` : ''}</button>`); if (on) r.onclick = on; else r.style.opacity = .5; return r; };
  v.append(h('<div class="sec" style="margin-top:4px">Games</div>'), row('snake', 'Snake', 'Classic, swipe or D-pad', () => go({ tab: 'sub', sub: 'snake' })), row('game', 'Tic-tac-toe', 'Versus the computer', () => go({ tab: 'sub', sub: 'ttt' })));
  ['2048', 'Minesweeper', 'Sudoku', 'Word puzzle', 'Memory match', 'Solitaire'].forEach((n) => v.append(row('game', n, 'Coming soon')));
  v.append(h('<div class="sec">Learn</div>'), row('chess', 'Learn Chess', 'Lessons, puzzles, board', () => go({ tab: 'sub', sub: 'chess' })));
  v.append(h('<div class="sec">From github.com/yeeboein</div>'), row('book', 'Your apps', '10 projects, and how each fits on iOS', () => go({ tab: 'sub', sub: 'repos', name: 'GitHub apps' })));
}
function repos(v) {
  const tag = { ready: ['g', 'Can embed'], partial: ['', 'Partial'], companion: ['', 'Companion'] };
  REPOS.forEach(([n, i, d, how, st]) => v.append(h(`<div class="row glass" style="--h:${HUE.sub}"><span class="ri">${ic(i, 19)}</span><span class="rt"><b>${n}<span class="badge ${tag[st][0]}">${tag[st][1]}</span></b><span>${esc(d)}</span><span style="white-space:normal;margin-top:2px">${esc(how)}</span></span></div>`)));
}
function ttt(v) {
  let b = Array(9).fill(''), over = false;
  const status = h('<div class="title" style="text-align:center;margin:6px 0">Your move (X)</div>'); const g = h('<div class="ttt"></div>');
  const W = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const win = (p) => W.some((l) => l.every((i) => b[i] === p));
  const draw = () => { g.innerHTML = ''; b.forEach((c, i) => { const k = h(`<button class="glass">${c}</button>`); k.style.color = c === 'X' ? 'var(--a1)' : '#fff'; k.onclick = () => play(i); g.append(k); }); };
  const end = () => { if (win('X')) return (over = true, status.textContent = 'You win'); if (win('O')) return (over = true, status.textContent = 'Computer wins'); if (b.every(Boolean)) return (over = true, status.textContent = 'Draw'); };
  const play = (i) => {
    if (over || b[i]) return; b[i] = 'X'; end();
    if (!over) { const f = (p) => W.filter((l) => l.filter((x) => b[x] === p).length === 2 && l.some((x) => b[x] === '')).map((l) => l.find((x) => b[x] === ''))[0];
      const free = b.map((c, k) => (c ? -1 : k)).filter((k) => k >= 0);
      const m = f('O') ?? f('X') ?? (b[4] === '' ? 4 : free[Math.floor(Math.random() * free.length)]); b[m] = 'O'; end(); }
    draw();
  };
  const r = h('<button class="btn alt full">New game</button>'); r.onclick = () => { b = Array(9).fill(''); over = false; status.textContent = 'Your move (X)'; draw(); };
  v.append(status, g, r); draw();
}
function snake(v) {
  const N = 16, cell = 20, cv = h(`<canvas width="${N * cell}" height="${N * cell}"></canvas>`), ctx = cv.getContext('2d');
  let sn, dir, food, score, iv, dead; const score_el = h('<div class="title" style="text-align:center">Score 0</div>');
  const place = () => { do food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; while (sn.some((s) => s[0] === food[0] && s[1] === food[1])); };
  const reset = () => { sn = [[8, 8], [7, 8], [6, 8]]; dir = [1, 0]; score = 0; dead = false; place(); score_el.textContent = 'Score 0'; };
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--a1').trim() || '#a78bfa';
  const draw = () => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(food[0] * cell + cell / 2, food[1] * cell + cell / 2, cell / 2 - 3, 0, 7); ctx.fill();
    sn.forEach((s, i) => { ctx.fillStyle = accent(); ctx.globalAlpha = i ? .75 : 1; ctx.beginPath(); ctx.roundRect(s[0] * cell + 1, s[1] * cell + 1, cell - 2, cell - 2, 6); ctx.fill(); }); ctx.globalAlpha = 1;
    if (dead) { ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Game over. Tap to restart', cv.width / 2, cv.height / 2); }
  };
  const tick = () => { if (dead) return; const hd = [sn[0][0] + dir[0], sn[0][1] + dir[1]];
    if (hd[0] < 0 || hd[1] < 0 || hd[0] >= N || hd[1] >= N || sn.some((s) => s[0] === hd[0] && s[1] === hd[1])) { dead = true; draw(); return; }
    sn.unshift(hd); if (hd[0] === food[0] && hd[1] === food[1]) { score++; score_el.textContent = 'Score ' + score; place(); } else sn.pop(); draw(); };
  const turn = (x, y) => { if (dir[0] + x !== 0 || dir[1] + y !== 0) dir = [x, y]; };
  const KM = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const key = (e) => { if (KM[e.key]) { e.preventDefault(); turn(...KM[e.key]); } };
  document.addEventListener('keydown', key);
  let t0; cv.addEventListener('pointerdown', (e) => { if (dead) { reset(); draw(); } t0 = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', (e) => { if (!t0) return; const dx = e.clientX - t0[0], dy = e.clientY - t0[1]; if (Math.abs(dx) > 18 || Math.abs(dy) > 18) Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy)); });
  const pad = h('<div class="dp2"><span></span><button class="glass"></button><span></span><button class="glass"></button><button class="glass"></button><button class="glass"></button></div>');
  const bs = [...pad.querySelectorAll('button')]; const spec = [['chev', -90, [0, -1]], ['back', 0, [-1, 0]], ['chev', 90, [0, 1]], ['chev', 0, [1, 0]]];
  bs.forEach((b, i) => { const [ico, rot, d] = spec[i]; b.innerHTML = ic(ico, 22).replace('<svg ', `<svg style="transform:rotate(${rot}deg)" `); b.onclick = () => turn(...d); });
  cleanup = () => { clearInterval(iv); document.removeEventListener('keydown', key); };
  reset(); draw(); iv = setInterval(tick, 130); v.append(score_el, cv, pad);
}
function chess(v) {
  let rows = ['rnbqkbnr', 'pppppppp', '        ', '        ', '        ', '        ', 'PPPPPPPP', 'RNBQKBNR'].map((r) => r.split(''));
  let sel = null; const bd = h('<div class="board"></div>');
  const draw = () => { bd.innerHTML = ''; rows.forEach((r, y) => r.forEach((c, x) => { const s = h(`<div class="sq ${(x + y) % 2 ? 'd' : 'l'} ${sel && sel[0] === x && sel[1] === y ? 'sel' : ''}">${c === ' ' ? '' : piece(c)}</div>`); s.onclick = () => { if (sel) { if (sel[0] !== x || sel[1] !== y) { rows[y][x] = rows[sel[1]][sel[0]]; rows[sel[1]][sel[0]] = ' '; } sel = null; } else if (c !== ' ') sel = [x, y]; draw(); }; bd.append(s); })); };
  draw(); v.append(bd, h('<div class="hint" style="padding-top:0">Free-move board: tap a piece, then a square. Rules, engine and puzzles arrive with the Stockfish module.</div>'), h('<div class="sec">Lessons</div>'));
  [['The board and pieces', 'Done'], ['How pieces move', '4 min'], ['Check, checkmate, stalemate', '6 min'], ['Castling, en passant, promotion', '5 min'], ['Basic tactics: forks and pins', '12 puzzles'], ['Opening principles', '8 min'], ['Simple endgames', '10 min']].forEach(([n, d], i) => v.append(h(`<div class="row glass" style="--h:${HUE.sub}"><span class="ri">${ic(i ? 'book' : 'check', 19)}</span><span class="rt"><b>${n}</b><span>${d}</span></span></div>`)));
  const b = h('<div class="flex"><button class="btn alt">Daily puzzle</button><button class="btn">Play engine</button></div>'); b.querySelectorAll('button').forEach((x) => (x.onclick = () => toast('Arrives with the chess engine'))); v.append(b);
}

/* ---------- store ---------- */
function vStore(v) {
  v.append(h(`<div class="card glass hero"><h3>${ic('store', 20)} Uirlis Store</h3><div class="dim small">Browse IPAs from source feeds, then hand them to SideStore, AltStore or Sideloadly to sign and install. Nothing installs without your confirmation.</div></div>`));
  v.append(h('<div class="sec">Sources</div>'));
  const src = h(`<div class="chips"><span class="chip on">Uirlis (curated)</span><button class="chip glass">${ic('plus', 15)} Add source URL</button></div>`); src.lastChild.onclick = async () => { const u = await ask('Paste an AltStore-format source URL'); if (u) toast('Source saved (preview)'); }; v.append(src);
  v.append(h('<div class="sec">Apps</div>'));
  STORE.forEach(([n, i, d, ver, st]) => { const r = h(`<div class="row glass" style="--h:${HUE.store}"><span class="ri">${ic(i, 19)}</span><span class="rt"><b>${n}<span class="badge">${st}</span></b><span>${d} · v${ver}</span></span><button class="btn sm">Install</button></div>`); r.lastChild.onclick = () => { sheet(`<h2>Install ${esc(n)}</h2><div class="stack"><div class="dim">Uirlis can’t sign apps itself. It passes the IPA to your sideloader.</div><div class="row glass" style="margin:0;--h:${HUE.store}"><span class="ri">${ic('link', 19)}</span><span class="rt"><b>Handoff</b><span>SideStore, AltStore or Sideloadly</span></span></div><div class="row glass" style="margin:0;--h:${HUE.store}"><span class="ri">${ic('shield', 19)}</span><span class="rt"><b>SHA-256 verified</b><span>Checked before handoff</span></span></div><button class="btn full" id="ho">Hand off</button></div>`); $('#ho').onclick = () => { closeSheet(); toast('Preview: nothing installed'); }; }; v.append(r); });
  v.append(h('<div class="hint">Unknown sources show a warning, hashes are verified, nothing auto-installs, and no piracy sources ship by default.</div>'));
}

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

render();
setInterval(() => { if (route.tab === 'home' && !edit && !route.sub && !$('#phone').classList.contains('show')) render(); }, 30000);
