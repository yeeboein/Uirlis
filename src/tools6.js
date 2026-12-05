/* Uirlis tools, part 6: multi-brand TV remote, USB folder, Wireless Share, phone-as-controller,
   screen view, display-on-TV (signage), and a batch of pure-software network/crypto tools.
   Everything is for gear and networks you own or have permission to use. */

/* ---------- multi-brand TV remote (over plain HTTP/TCP on your own Wi-Fi) ---------- */
const TVBRANDS = {
  Roku: { setup: 'ip', note: 'Turn on "Control by mobile apps" in Settings → System → Advisor, or Network. No pairing needed.' },
  'Sony Bravia': { setup: 'ip+psk', note: 'On the TV: Settings → Network → Home network → IP control → Authentication → set a Pre-Shared Key, and enter the same key here.' },
  'Panasonic Viera': { setup: 'ip', note: 'Works on many Viera models with no setup. Newer models may need "TV Remote App" settings enabled.' },
  'Samsung (pre-2016)': { setup: 'ip', note: 'Legacy models only. 2016+ Samsung TVs use an encrypted connection the app cannot reach directly — use the companion receiver instead.' },
  Other: { setup: 'ip', note: 'Modern Samsung/LG/Android TV use encrypted pairing the app cannot do directly. Run the Uirlis receiver on a PC on the same network to relay, or use Wake-on-LAN below.' },
};
const ROKU = { Power: 'Power', Back: 'Back', Home: 'Home', Up: 'Up', Down: 'Down', Left: 'Left', Right: 'Right', OK: 'Select', Rewind: 'Rev', Play: 'Play', Forward: 'Fwd', Mute: 'VolumeMute', 'Vol+': 'VolumeUp', 'Vol-': 'VolumeDown' };
const SONY = { Power: 'AAAAAQAAAAEAAAAVAw==', Back: 'AAAAAgAAAJcAAAAjAw==', Home: 'AAAAAQAAAAEAAABgAw==', Up: 'AAAAAQAAAAEAAAB0Aw==', Down: 'AAAAAQAAAAEAAAB1Aw==', Left: 'AAAAAQAAAAEAAAA0Aw==', Right: 'AAAAAQAAAAEAAAAzAw==', OK: 'AAAAAQAAAAEAAABlAw==', Rewind: 'AAAAAgAAAJcAAAAbAw==', Play: 'AAAAAgAAAJcAAAAaAw==', Forward: 'AAAAAgAAAJcAAAAcAw==', Mute: 'AAAAAQAAAAEAAAAUAw==', 'Vol+': 'AAAAAQAAAAEAAAASAw==', 'Vol-': 'AAAAAQAAAAEAAAATAw==' };
const PANA = { Power: 'POWER', Back: 'RETURN', Home: 'HOME', Up: 'UP', Down: 'DOWN', Left: 'LEFT', Right: 'RIGHT', OK: 'ENTER', Rewind: 'REW', Play: 'PLAY', Forward: 'FF', Mute: 'MUTE', 'Vol+': 'VOLUP', 'Vol-': 'VOLDOWN' };
async function tvSend(brand, ip, psk, keyName) {
  if (!ip) return toast('Enter the TV IP address first');
  try {
    if (brand === 'Roku') { const r = await httpReq('POST', `http://${ip}:8060/keypress/${ROKU[keyName]}`, {}, '', 5000); toast(r.status < 300 ? keyName : 'TV replied ' + r.status); return; }
    if (brand === 'Sony Bravia') { const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>${SONY[keyName]}</IRCCCode></u:X_SendIRCC></s:Body></s:Envelope>`; const r = await httpReq('POST', `http://${ip}/sony/IRCC`, { 'X-Auth-PSK': psk || '', SOAPACTION: '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"', 'Content-Type': 'text/xml; charset=UTF-8' }, body, 5000); toast(r.status < 300 ? keyName : r.status === 403 ? 'Check the Pre-Shared Key' : 'TV replied ' + r.status); return; }
    if (brand === 'Panasonic Viera') { const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:X_SendKey xmlns:u="urn:panasonic-com:service:p00NetworkControl:1"><X_KeyEvent>NRC_${PANA[keyName]}-ONOFF</X_KeyEvent></u:X_SendKey></s:Body></s:Envelope>`; const r = await httpReq('POST', `http://${ip}:55000/nrc/control_0`, { SOAPACTION: '"urn:panasonic-com:service:p00NetworkControl:1#X_SendKey"', 'Content-Type': 'text/xml; charset=utf-8' }, body, 5000); toast(r.status < 300 ? keyName : 'TV replied ' + r.status); return; }
    if (brand === 'Samsung (pre-2016)') { if (!hasNative()) return toast('Works in the installed app'); const payload = `KEY_${({ Power: 'POWER', Back: 'RETURN', Home: 'HOME', Up: 'UP', Down: 'DOWN', Left: 'LEFT', Right: 'RIGHT', OK: 'ENTER', Rewind: 'REWIND', Play: 'PLAY', Forward: 'FF', Mute: 'MUTE', 'Vol+': 'VOLUP', 'Vol-': 'VOLDOWN' })[keyName]}`; await nat('tcp_send', { host: ip, port: 55000, data: [...new TextEncoder().encode(payload)], waitMs: 1500 }); toast(keyName); return; }
    toast('This brand needs the companion receiver');
  } catch (e) { toast('Could not reach the TV: ' + (e.message || e)); }
}
IMPL['TV remote'] = (v) => {
  S.tv = S.tv || { brand: 'Roku', ip: '', psk: '' };
  const brand = h(`<select>${Object.keys(TVBRANDS).map((b) => `<option ${b === S.tv.brand ? 'selected' : ''}>${b}</option>`).join('')}</select>`);
  const ip = h(`<input placeholder="TV IP address, e.g. 192.168.1.40" class="mono" autocapitalize="off" value="${esc(S.tv.ip)}">`);
  const psk = h(`<input placeholder="Pre-Shared Key (Sony only)" class="mono" autocapitalize="off" value="${esc(S.tv.psk || '')}">`);
  const note = h('<div class="dim small" style="margin:10px 2px"></div>');
  const sync = () => { S.tv.brand = brand.value; S.tv.ip = ip.value.trim(); S.tv.psk = psk.value.trim(); save(); psk.style.display = brand.value === 'Sony Bravia' ? '' : 'none'; note.textContent = TVBRANDS[brand.value].note; };
  brand.onchange = sync; ip.oninput = sync; psk.oninput = sync;
  const rb = (label, icon, rot) => { const b = h(`<button class="glass" title="${label}">${rot != null ? ic(icon, 22).replace('<svg ', `<svg style="transform:rotate(${rot}deg)" `) : ic(icon, 22)}</button>`); b.onclick = () => tvSend(S.tv.brand, S.tv.ip, S.tv.psk, label); return b; };
  const top = h('<div class="rgrid" style="grid-template-columns:repeat(3,1fr)"></div>'); top.append(rb('Power', 'power'), rb('Back', 'back'), rb('Home', 'home'));
  const dp = h('<div class="dpad glass"></div>'); const u = rb('Up', 'chev', -90); u.className = 'u'; const d = rb('Down', 'chev', 90); d.className = 'd'; const l = rb('Left', 'back'); l.className = 'l'; const r = rb('Right', 'chev'); r.className = 'r'; const ok = h('<button class="ok glass">OK</button>'); ok.onclick = () => tvSend(S.tv.brand, S.tv.ip, S.tv.psk, 'OK'); dp.append(u, d, l, r, ok);
  const mid = h('<div class="rgrid"></div>'); mid.append(rb('Rewind', 'prev'), rb('Play', 'play'), rb('Forward', 'next'), rb('Mute', 'mute'));
  const vol = h('<div class="rgrid" style="grid-template-columns:1fr 1fr"></div>'); vol.append(rb('Vol+', 'vol'), rb('Vol-', 'minus'));
  const wol = h(`<button class="btn alt full" style="margin-top:12px">${ic('power', 18)} Wake TV (Wake-on-LAN)</button>`); wol.onclick = () => go({ tab: 'lab', sub: 'tool', name: 'Wake-on-LAN' });
  v.append(h('<div class="dim small" style="margin:0 2px 5px">TV brand</div>'), brand, h('<div style="height:8px"></div>'), ip, h('<div style="height:8px"></div>'), psk, note, top, dp, mid, vol, wol, h(`<div style="margin-top:12px">${warnNote('Controls TVs on your own Wi-Fi over their local APIs. Roku needs no setup; Sony needs a Pre-Shared Key; modern Samsung/LG/Android TV use encrypted pairing and need the companion receiver.')}</div>`));
  sync(); if (!hasNative()) needApp(v);
};
alias(['Media remote', 'Volume remote'], 'TV remote');

/* ---------- USB file access: the Uirlis-ptUSB folder, shared over USB via Finder / Apple Devices ---------- */
IMPL['USB file access'] = (v) => {
  v.append(h(`<div class="card glass hero"><h3>${ic('folder', 20)} Uirlis-ptUSB</h3><div class="dim small">Files you put here show up on your computer when you plug the phone in: open <b>Finder</b> (Mac) or the <b>Apple Devices</b> app (Windows), pick your iPhone → Files → Uirlis, and drag files in or out of the Uirlis-ptUSB folder.</div></div>`));
  const list = h('<div style="margin-top:12px"></div>');
  const pick = h('<input type="file" multiple style="margin-top:4px">');
  const refresh = async () => {
    list.innerHTML = '';
    if (!hasNative()) { list.append(h(warnNote('Reading the folder works in the installed app. In this browser preview the folder does not exist.'))); return; }
    try {
      const files = await nat('usb_list', {});
      if (!files.length) list.append(h('<div class="hint">Folder is empty. Add files below, or drop them in from your computer.</div>'));
      files.forEach(([name, size]) => {
        const r = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('note', 19)}</span><span class="rt"><b>${esc(name)}</b><span>${fmtB(size)}</span></span><button class="btn alt sm">Share</button><button class="dim">${ic('close', 17)}</button></div>`);
        r.children[1].onclick = async () => { try { const bytes = await nat('usb_read', { name }); shareFile(new Blob([new Uint8Array(bytes)]), name); } catch (e) { toast('' + e); } };
        r.children[2].onclick = async () => { try { await nat('usb_delete', { name }); refresh(); } catch (e) { toast('' + e); } };
        list.append(r);
      });
    } catch (e) { list.append(h(warnNote('Could not read the folder: ' + e))); }
  };
  pick.onchange = async () => {
    if (!hasNative()) return toast('Works in the installed app');
    for (const f of pick.files) { try { await nat('usb_save', { name: f.name, data: [...new Uint8Array(await readFile(f))] }); } catch (e) { toast('' + e); } }
    pick.value = ''; toast('Added to Uirlis-ptUSB'); refresh();
  };
  v.append(h('<div class="sec">Add files to the folder</div>'), pick, h('<div class="sec">In the folder</div>'), list);
  refresh();
};

const u8b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

/* ---------- App inject: send the desktop app (or any file) to the PC, which must accept it ---------- */
const DESKTOP_ASSET = { Windows: 'Uirlis-Receiver-Windows.exe', Darwin: 'Uirlis-Receiver-macOS.zip', Linux: 'Uirlis-Receiver-Linux' };
const RELEASE_BASE = 'https://github.com/yeeboein/Uirlis/releases/latest/download';
const RAW_RECEIVER = 'https://raw.githubusercontent.com/yeeboein/Uirlis/main/companion/uirlis-receiver.py';
const osAssetUrl = (os) => `${RELEASE_BASE}/${DESKTOP_ASSET[os] || DESKTOP_ASSET.Windows}`;
const bootstrapCmd = (os) => os === 'Windows'
  ? `powershell -c "irm ${RAW_RECEIVER} -o uirlis-receiver.py; python uirlis-receiver.py"`
  : `curl -fsSL ${RAW_RECEIVER} -o uirlis-receiver.py && python3 uirlis-receiver.py`;
async function desktopAppFile(platform) {
  const asset = DESKTOP_ASSET[platform] || DESKTOP_ASSET.Windows;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
    const r = await fetch(`${RELEASE_BASE}/${asset}`, { signal: ctl.signal }); clearTimeout(t);
    if (r.ok) return { name: asset, bytes: new Uint8Array(await r.arrayBuffer()), kind: 'release' };
  } catch {}
  const r = await fetch('vendor/uirlis-receiver.py');
  if (!r.ok) throw new Error('The bundled desktop app is missing from this build');
  return { name: 'uirlis-receiver.py', bytes: new Uint8Array(await r.arrayBuffer()), kind: 'script' };
}
IMPL['App inject'] = (v) => {
  rcvSetup(v);
  let mode = 'uirlis', os = 'Windows';
  const seg = h(`<div class="seg glass" style="margin-top:14px"><button class="on" data-m="uirlis">Uirlis desktop app</button><button data-m="file">Any file</button></div>`);
  const osSeg = h(`<div class="seg glass" style="margin-top:10px"><button class="on" data-o="Windows">Windows</button><button data-o="Darwin">macOS</button><button data-o="Linux">Linux</button></div>`);
  const uirlisInfo = h(`<div class="row glass" style="--h:${HUE.lab};margin-top:12px"><span class="ri">${ic('screen', 19)}</span><span class="rt"><b>Uirlis desktop app</b><span>Sends the build for the PC's system</span></span></div>`);
  const pick = h('<input type="file" style="margin-top:12px;display:none">');
  const go2 = h(`<button class="btn full" style="margin-top:14px">${ic('down', 18)} Inject to a running PC</button>`);
  const fresh = h(`<button class="btn alt full" style="margin-top:8px">${ic('link', 17)} Set up a new PC — open GitHub</button>`);
  const boot = h('<div style="margin-top:10px;display:none"></div>');
  const bar = h('<div style="margin-top:12px;height:8px;border-radius:6px;background:var(--line,#24242d);overflow:hidden;display:none"><i style="display:block;height:100%;width:30%;border-radius:6px;background:linear-gradient(90deg,var(--a2),var(--a1));animation:uload 1.1s infinite"></i></div>');
  if (!document.getElementById('uload-kf')) { const st = h('<style id="uload-kf">@keyframes uload{0%{margin-left:-35%}100%{margin-left:100%}}</style>'); document.head.appendChild(st); }
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  seg.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    mode = b.dataset.m; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    uirlisInfo.style.display = mode === 'uirlis' ? '' : 'none'; pick.style.display = mode === 'file' ? '' : 'none';
    osSeg.style.display = mode === 'uirlis' ? '' : 'none'; fresh.style.display = mode === 'uirlis' ? '' : 'none';
  }));
  osSeg.querySelectorAll('button').forEach((b) => (b.onclick = () => { os = b.dataset.o; osSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
  go2.onclick = async () => {
    go2.disabled = true;
    try {
      let file;
      if (mode === 'file') {
        const f = pick.files[0]; if (!f) { toast('Pick a file first'); return; }
        file = { name: f.name, bytes: new Uint8Array(await readFile(f)) };
      } else {
        out.textContent = 'Checking the PC…';
        let p;
        try { p = await rcv('/ping'); }
        catch (e) { out.innerHTML = `No receiver is running on that PC, so there is nothing to inject into. On a fresh PC, use the button below to open the download and run it there once.`; return; }
        out.textContent = 'Getting the desktop app…';
        file = await desktopAppFile(p.platform);
      }
      out.textContent = `Waiting for the PC to accept ${file.name} (${fmtB(file.bytes.length)})…`;
      bar.style.display = '';
      const r = await rcv('/file', { name: file.name, b64: u8b64(file.bytes) }, 180000);
      bar.style.display = 'none';
      if (r.ok) { out.textContent = `Accepted. Saved to ${r.saved}` + (file.kind === 'script' ? ' (Python version: needs Python on the PC)' : ''); notify('Injection accepted', `${file.name} was saved on the PC`, 'ok'); }
      else { out.textContent = 'The PC rejected it. Nothing was saved.'; notify('Injection rejected', `${file.name} was not saved`, 'warn'); }
    } catch (e) { bar.style.display = 'none'; out.textContent = 'Could not inject: ' + e.message; }
    finally { go2.disabled = false; }
  };
  fresh.onclick = () => {
    openURL(COMPANION_URL);
    const cmd = bootstrapCmd(os);
    boot.style.display = '';
    boot.innerHTML = `<div class="dim small" style="margin-bottom:6px">Opened the GitHub releases page. Easiest: on that PC, paste this one line into ${os === 'Windows' ? 'PowerShell' : 'Terminal'} (needs Python):</div><div class="pre glass" style="font-size:11px;word-break:break-all">${esc(cmd)}</div>`;
    const cp = h('<button class="btn alt full" style="margin-top:8px">Copy command</button>');
    cp.onclick = () => { try { navigator.clipboard.writeText(cmd); } catch {} toast('Command copied'); };
    boot.append(cp);
    out.textContent = `Run it on that PC once, then Inject works for everything after.`;
  };
  v.append(seg, osSeg, uirlisInfo, pick, go2, fresh, boot, bar, out, h(`<div style="margin-top:12px">${warnNote('Inject sends to a PC already running the receiver, which shows "Accept or reject App Injection" first — reject and nothing is saved. A fresh PC has nothing listening, so there the button opens GitHub and gives a one-line install for the person at that PC to run once; it cannot install itself.')}</div>`));
};

/* ---------- Wireless Share: send a file to the computer running the receiver ---------- */
IMPL['Wireless Share'] = (v) => {
  rcvSetup(v);
  const f = h('<input type="file" style="margin-top:14px">');
  const to = h(`<div class="seg glass" style="margin-top:10px"><button class="on" data-d="pc">To this computer</button><button data-d="usb">To Uirlis-ptUSB</button></div>`);
  let dest = 'pc';
  to.querySelectorAll('button').forEach((b) => (b.onclick = () => { dest = b.dataset.d; to.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
  const send = h(`<button class="btn full" style="margin-top:12px">${ic('down', 18)} Send file</button>`);
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  send.onclick = async () => {
    const file = f.files[0]; if (!file) return toast('Pick a file first');
    const bytes = [...new Uint8Array(await readFile(file))];
    if (dest === 'usb') { if (!hasNative()) return toast('Works in the installed app'); try { out.textContent = await nat('usb_save', { name: file.name, data: bytes }); } catch (e) { out.textContent = '' + e; } return; }
    out.textContent = 'Sending to your computer…';
    try { const r = await rcv('/file', { name: file.name, b64: u8b64(new Uint8Array(bytes)) }, 180000); out.textContent = r.ok ? `Sent ${file.name} (${fmtB(file.size)}) to ${r.saved || 'the computer'}` : 'The computer rejected it. Nothing was saved.'; } catch (e) { out.textContent = 'Could not send: ' + e.message; }
  };
  v.append(h('<div class="sec">Choose a file</div>'), f, to, send, out, h(`<div style="margin-top:12px">${warnNote('Sends over your Wi-Fi to the computer running the Uirlis receiver. The receiver drops it in a Uirlis-Received folder beside it.')}</div>`));
};

/* ---------- Phone as a controller (via the receiver's virtual gamepad) ---------- */
const PAD_LAYOUTS = {
  Xbox: { face: [['Y', '#f5c518', 70, 20], ['X', '#2563eb', 48, 42], ['B', '#dc2626', 92, 42], ['A', '#16a34a', 70, 64]], mid: [['Back', 42], ['Start', 58]], shoulder: ['LB', 'RB'] },
  PS5: { face: [['△', '#16a34a', 70, 20], ['□', '#ec4899', 48, 42], ['○', '#dc2626', 92, 42], ['✕', '#2563eb', 70, 64]], mid: [['Share', 42], ['Options', 58]], shoulder: ['L1', 'R1'] },
};
const PAD_SEND = { Back: 'Back', Start: 'Start', Share: 'Back', Options: 'Start', LB: 'LB', RB: 'RB', L1: 'LB', R1: 'RB', '△': 'Y', '□': 'X', '○': 'B', '✕': 'A' };
IMPL['Controller'] = (v) => {
  rcvSetup(v);
  const press = (btn, down) => rcv('/pad', { btn: PAD_SEND[btn] || btn, down }).catch(() => {});
  const trig = (side, val) => rcv('/pad', { trig: [side, val] }).catch(() => {});
  let mode = 'Xbox';
  const sel = h(`<div class="seg glass" style="margin-top:14px"><button class="on" data-m="Xbox">Xbox layout</button><button data-m="PS5">PS5 layout</button></div>`);
  // Full-screen landscape brick overlay
  const open = h(`<button class="btn full" style="margin-top:12px">${ic('screen', 18)} Open controller (landscape)</button>`);
  const pad = h(`<div id="padwrap" style="position:fixed;inset:0;z-index:9999;background:#0b0b0f;display:none"></div>`);
  document.body.appendChild(pad);
  track(() => { pad.remove(); });

  const mkBtn = (label, cls, style, onDown, onUp) => {
    const b = h(`<div class="${cls}" style="${style};touch-action:none;user-select:none;display:flex;align-items:center;justify-content:center">${label}</div>`);
    const d = (e) => { e.preventDefault(); b.style.filter = 'brightness(1.6)'; onDown(); }, u = (e) => { e && e.preventDefault(); b.style.filter = ''; onUp && onUp(); };
    b.addEventListener('pointerdown', d); b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u);
    return b;
  };
  const mkStick = (axisKey) => {
    const base = h(`<div style="position:absolute;width:118px;height:118px;border-radius:50%;background:var(--surface2);border:1px solid var(--line);touch-action:none"></div>`);
    const nub = h(`<div style="position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px;border-radius:50%;background:var(--a2)"></div>`);
    base.append(nub); let id = null;
    const move = (e) => { if (e.pointerId !== id) return; const r = base.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } nub.style.transform = `translate(${x * 33}px,${y * 33}px)`; rcv('/pad', { [axisKey]: [+x.toFixed(2), +y.toFixed(2)] }).catch(() => {}); };
    base.addEventListener('pointerdown', (e) => { id = e.pointerId; base.setPointerCapture(e.pointerId); });
    base.addEventListener('pointermove', move);
    const end = () => { id = null; nub.style.transform = ''; rcv('/pad', { [axisKey]: [0, 0] }).catch(() => {}); };
    base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
    return base;
  };
  let editMode = false;
  S.padPos = S.padPos || { Xbox: {}, PS5: {} };
  const posMap = () => (S.padPos[mode] = S.padPos[mode] || {});
  const place = (el, key) => { el.dataset.k = key; const p = posMap()[key]; if (p) { el.style.left = p.left + 'px'; el.style.top = p.top + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; } return el; };
  const makeEditable = (brick) => {
    brick.querySelectorAll('[data-k]').forEach((el) => {
      el.style.outline = '2px dashed var(--a2)';
      const shield = h('<div style="position:absolute;inset:0;z-index:20;cursor:move;touch-action:none"></div>');
      el.appendChild(shield);
      let sx, sy, sl, st2;
      shield.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); shield.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY; sl = el.offsetLeft; st2 = el.offsetTop; });
      shield.addEventListener('pointermove', (e) => { if (sx == null) return; el.style.left = (sl + e.clientX - sx) + 'px'; el.style.top = (st2 + e.clientY - sy) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; });
      const up = () => { if (sx == null) return; sx = null; posMap()[el.dataset.k] = { left: el.offsetLeft, top: el.offsetTop }; save(); };
      shield.addEventListener('pointerup', up); shield.addEventListener('pointercancel', up);
    });
  };
  const draw = () => {
    const L = PAD_LAYOUTS[mode];
    pad.innerHTML = '';
    const close = h(`<button class="glass" style="position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:30;padding:6px 16px;border-radius:12px;font-size:12px">${ic('chev', 14).replace('<svg ', '<svg style="transform:rotate(90deg);vertical-align:middle" ')} Back</button>`);
    close.onclick = () => { pad.style.display = 'none'; };
    pad.append(close);
    const ed = h(`<button class="glass" style="position:absolute;top:10px;right:14px;z-index:30;padding:6px 14px;border-radius:12px;font-size:12px">${editMode ? 'Done' : 'Edit layout'}</button>`);
    ed.onclick = () => { editMode = !editMode; draw(); };
    pad.append(ed);
    if (editMode) {
      const rst = h(`<button class="glass" style="position:absolute;top:10px;left:14px;z-index:30;padding:6px 14px;border-radius:12px;font-size:12px">Reset</button>`);
      rst.onclick = () => { S.padPos[mode] = {}; save(); draw(); };
      pad.append(rst);
      pad.append(h('<div style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);z-index:30;color:var(--a2);font-size:12px">Drag any control to move it, then tap Done</div>'));
    }
    const brick = h(`<div style="position:absolute;inset:0;padding:18px;box-sizing:border-box"></div>`);
    pad.append(brick);
    const bumperStyle = 'position:absolute;top:14px;width:120px;height:40px;border-radius:12px;font-weight:700;font-size:15px';
    const trigStyle = 'position:absolute;top:60px;width:120px;height:46px;border-radius:12px;font-weight:700;font-size:15px';
    brick.append(place(mkBtn(L.shoulder[0], 'glass', bumperStyle + ';left:18px', () => press(L.shoulder[0], true), () => press(L.shoulder[0], false)), 'lb'));
    brick.append(place(mkBtn(L.shoulder[1], 'glass', bumperStyle + ';right:18px', () => press(L.shoulder[1], true), () => press(L.shoulder[1], false)), 'rb'));
    brick.append(place(mkBtn(mode === 'PS5' ? 'L2' : 'LT', 'glass', trigStyle + ';left:18px', () => trig('L', 1), () => trig('L', 0)), 'lt'));
    brick.append(place(mkBtn(mode === 'PS5' ? 'R2' : 'RT', 'glass', trigStyle + ';right:18px', () => trig('R', 1), () => trig('R', 0)), 'rt'));
    // left stick
    const ls = mkStick('axis'); ls.style.left = '30px'; ls.style.top = '120px'; brick.append(place(ls, 'ls'));
    // d-pad lower-left
    const dpad = h(`<div style="position:absolute;left:44px;bottom:28px;width:130px;height:130px"></div>`); brick.append(place(dpad, 'dpad'));
    const dStyle = 'position:absolute;width:42px;height:42px;border-radius:10px';
    [['Up', 44, 0, 180], ['Down', 44, 88, 0], ['Left', 0, 44, 90], ['Right', 88, 44, -90]].forEach(([b, x, y, rot]) => dpad.append(mkBtn(ic('chev', 18).replace('<svg ', `<svg style="transform:rotate(${rot}deg)" `), 'glass', `${dStyle};left:${x}px;top:${y}px`, () => press('D' + b, true), () => press('D' + b, false))));
    // face buttons lower-right
    const faces = h(`<div style="position:absolute;right:36px;top:116px;width:150px;height:150px"></div>`); brick.append(place(faces, 'faces'));
    L.face.forEach(([label, col, x, y]) => faces.append(mkBtn(`<b style="color:${col};font-size:19px">${label}</b>`, 'glass', `position:absolute;left:${x - 12}%;top:${y - 12}%;width:48px;height:48px;border-radius:50%`, () => press(label, true), () => press(label, false))));
    // right stick lower-right under faces
    const rs = mkStick('axis2'); rs.style.right = '40px'; rs.style.bottom = '24px'; brick.append(place(rs, 'rs'));
    // centre menu buttons + guide, in the empty middle of the brick
    const midStyle = 'position:absolute;top:48%;width:72px;height:36px;border-radius:10px;font-size:11px';
    brick.append(place(mkBtn(L.mid[0][0], 'glass', midStyle + ';left:calc(50% - 112px)', () => press(L.mid[0][0], true), () => press(L.mid[0][0], false)), 'mid0'));
    brick.append(place(mkBtn(L.mid[1][0], 'glass', midStyle + ';right:calc(50% - 112px)', () => press(L.mid[1][0], true), () => press(L.mid[1][0], false)), 'mid1'));
    brick.append(place(mkBtn('◉', 'glass', 'position:absolute;top:calc(48% - 7px);left:50%;transform:translateX(-50%);width:50px;height:50px;border-radius:50%;font-size:20px', () => press('Guide', true), () => press('Guide', false)), 'guide'));
    // stick-click: double-tap the sticks presses LS/RS
    ls.addEventListener('dblclick', () => { press('LS', true); setTimeout(() => press('LS', false), 120); });
    rs.addEventListener('dblclick', () => { press('RS', true); setTimeout(() => press('RS', false), 120); });
    if (editMode) makeEditable(brick);
  };
  open.onclick = () => { pad.style.display = 'block'; draw(); };
  sel.querySelectorAll('button').forEach((b) => (b.onclick = () => { mode = b.dataset.m; sel.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); if (pad.style.display === 'block') draw(); }));
  v.append(sel, open, h(`<div style="margin-top:14px">${warnNote('Opens a full-screen landscape gamepad — turn the phone sideways. Everything is on one brick: both sticks (double-tap to click them), d-pad, four face buttons, bumpers, triggers and menu buttons. It drives a virtual Xbox 360 controller on the computer running the Uirlis receiver (vgamepad, the only kind Windows lets any app emulate, so "PS5 layout" is the same buttons relabelled). Needs the receiver with the vgamepad add-on.')}</div>`));
};

/* ---------- Screen view: pull screenshots of the PC ---------- */
IMPL['Screen view'] = (v) => {
  rcvSetup(v);
  const img = h('<img style="width:100%;border-radius:14px;margin-top:14px;background:var(--surface);border:1px solid var(--line)">');
  const live = h('<div class="seg glass" style="margin-top:10px"><button class="on" data-l="0">Single shot</button><button data-l="1">Live (2s)</button></div>');
  let iv = null;
  const shot = async () => { try { const r = await rcv('/screenshot'); if (r.b64) img.src = 'data:image/jpeg;base64,' + r.b64; } catch (e) { toast(e.message); } };
  const grab = h(`<button class="btn full" style="margin-top:12px">${ic('eye', 18)} Capture screen</button>`); grab.onclick = shot;
  live.querySelectorAll('button').forEach((b) => (b.onclick = () => { live.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); clearInterval(iv); iv = null; if (b.dataset.l === '1') { shot(); iv = setInterval(shot, 2000); } }));
  track(() => clearInterval(iv));
  v.append(grab, live, img, h(`<div style="margin-top:12px">${warnNote('Shows the screen of the computer running the receiver. View only — it does not control the screen.')}</div>`));
};

/* ---------- Display on PC / signage: push HTML or an image to a fullscreen browser on the PC/TV ---------- */
IMPL['Display on PC'] = (v) => {
  rcvSetup(v);
  const mode = h(`<div class="seg glass" style="margin-top:14px"><button class="on" data-m="html">HTML</button><button data-m="img">Image</button><button data-m="url">Web page</button></div>`);
  const ta = h('<textarea rows="7" style="margin-top:10px" placeholder="<h1 style=&quot;font:bold 10vw sans-serif;color:#fff;background:#111;height:100vh;display:grid;place-items:center&quot;>SALE 50% OFF</h1>"></textarea>');
  const urlIn = h('<input style="margin-top:10px;display:none" placeholder="https://example.com" autocapitalize="off">');
  const pic = h('<input type="file" accept="image/*" style="margin-top:10px;display:none">');
  let m = 'html';
  mode.querySelectorAll('button').forEach((b) => (b.onclick = () => { m = b.dataset.m; mode.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); ta.style.display = m === 'html' ? '' : 'none'; urlIn.style.display = m === 'url' ? '' : 'none'; pic.style.display = m === 'img' ? '' : 'none'; }));
  const go2 = h(`<button class="btn full" style="margin-top:12px">${ic('screen', 18)} Show on the screen</button>`);
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  go2.onclick = async () => {
    try {
      let html = '';
      if (m === 'html') html = ta.value || '<h1 style="color:#fff;background:#111;height:100vh;margin:0;display:grid;place-items:center;font-family:sans-serif">Uirlis</h1>';
      else if (m === 'url') { const u = urlIn.value.trim(); if (!/^https?:\/\//.test(u)) return toast('Enter a full URL'); html = `<style>html,body{margin:0;height:100%}iframe{border:0;width:100vw;height:100vh}</style><iframe src="${esc(u)}" allowfullscreen></iframe>`; }
      else { const f = pic.files[0]; if (!f) return toast('Pick an image'); const d = await readFile(f, 'url'); html = `<body style="margin:0;background:#000;height:100vh"><img src="${d}" style="width:100vw;height:100vh;object-fit:contain"></body>`; }
      out.textContent = 'Opening on the computer…';
      const r = await rcv('/display', { html });
      out.textContent = r.ok ? 'Opened fullscreen in the computer\'s browser.' : 'Failed';
    } catch (e) { out.textContent = 'Could not reach the computer: ' + e.message; }
  };
  v.append(h('<div class="sec">What to show</div>'), mode, ta, urlIn, pic, go2, out, h(`<div style="margin-top:12px">${warnNote('Opens a fullscreen page in the default browser of the computer running the receiver — handy for shop/mall screens and digital signage you run yourself.')}</div>`));
};
IMPL['HTML inject'] = IMPL['Display on PC'];

/* ---------- pure-software network tools ---------- */
form(['DoH/DoT tester'], [I_('n', 'Domain to resolve', 'example.com')], async (g, out) => {
  out.textContent = 'Testing encrypted DNS…';
  const providers = [['Cloudflare', 'https://cloudflare-dns.com/dns-query'], ['Google', 'https://dns.google/resolve'], ['Quad9', 'https://dns.quad9.net:5053/dns-query']];
  const lines = [];
  for (const [name, base] of providers) {
    try { const r = await fetch(`${base}?name=${encodeURIComponent(g('n'))}&type=A`, { headers: { accept: 'application/dns-json' } }); const j = await r.json(); const a = (j.Answer || []).filter((x) => x.type === 1).map((x) => x.data); lines.push(`${name.padEnd(11)} ${r.ok ? (a.join(', ') || 'no A record') : 'HTTP ' + r.status} — DoH reachable`); } catch (e) { lines.push(`${name.padEnd(11)} unreachable (${e.message})`); }
  }
  return lines.join('\n') + '\n\nIf these succeed, encrypted DNS-over-HTTPS works on your connection. (Plain DNS-over-TLS on port 853 needs a raw TLS socket the browser layer cannot open.)';
}, { btn: 'Test', auto: false });
form(['Shodan lookup'], [I_('k', 'Your Shodan API key', ''), I_('q', 'IP address or host', '8.8.8.8')], async (g, out) => {
  if (!g('k').trim()) return 'Enter your own Shodan API key (free at shodan.io → Account). Uirlis sends the query with your key only.';
  out.textContent = 'Querying Shodan…';
  const ip = g('q').trim();
  const r = await fetch(`https://api.shodan.io/shodan/host/${encodeURIComponent(ip)}?key=${encodeURIComponent(g('k').trim())}`);
  if (r.status === 401) return 'Invalid API key.';
  if (r.status === 404) return 'No information in Shodan for that host.';
  if (!r.ok) return 'Shodan replied ' + r.status;
  const j = await r.json();
  return `${j.ip_str}\n${[j.city, j.country_name].filter(Boolean).join(', ')}  ·  ${j.org || ''}\nOS: ${j.os || 'unknown'}\nOpen ports: ${(j.ports || []).join(', ')}\n\n${(j.data || []).slice(0, 6).map((d) => `Port ${d.port} ${d.transport || ''} ${d.product || ''}`.trim()).join('\n')}`;
}, { btn: 'Look up', auto: false });
form(['Certificate inspector'], [I_('d', 'Domain', 'example.com')], async (g, out) => {
  out.textContent = 'Fetching certificate history (crt.sh)…';
  const r = await fetch(`https://crt.sh/?q=${encodeURIComponent(g('d').trim())}&output=json`);
  if (!r.ok) return 'crt.sh replied ' + r.status + '. Try again shortly.';
  const j = await r.json();
  if (!j.length) return 'No certificates found in the public Certificate Transparency logs.';
  const seen = new Set(), rows = [];
  for (const c of j) { const k = c.serial_number; if (seen.has(k)) continue; seen.add(k); rows.push(`${c.not_before?.slice(0, 10)} → ${c.not_after?.slice(0, 10)}\n  Issuer: ${(c.issuer_name || '').replace(/,?\s*(C|O|CN)=/g, ' ').trim().slice(0, 70)}\n  Names: ${(c.name_value || '').split('\n').slice(0, 4).join(', ')}`); if (rows.length >= 8) break; }
  return `${j.length} certs logged for ${g('d').trim()} (most recent):\n\n${rows.join('\n\n')}\n\nFrom public CT logs. (Reading the exact certificate off a live TLS socket needs native TLS the browser layer cannot do.)`;
}, { btn: 'Inspect', auto: false });
form(['Email header analyser'], [A_('t', 'Paste the raw email headers', '', 'Received: from ... \\nAuthentication-Results: ...')], (g) => {
  const t = g('t'); if (!t.trim()) return 'Paste the full headers (in most mail apps: View source / Show original).';
  const get = (name) => { const re = new RegExp('^' + name + ':\\s*(.*(?:\\n[ \\t].*)*)', 'im'); const m = t.match(re); return m ? m[1].replace(/\n[ \t]+/g, ' ').trim() : ''; };
  const hops = [...t.matchAll(/^Received:\s*([\s\S]*?)(?=^\S|\Z)/gim)].map((m) => m[1].replace(/\s+/g, ' ').trim());
  const auth = get('Authentication-Results');
  const spf = /spf=pass/i.test(auth || t) ? 'pass' : /spf=fail/i.test(auth || t) ? 'FAIL' : /spf=softfail/i.test(auth || t) ? 'softfail' : 'not found';
  const dkim = /dkim=pass/i.test(auth || t) ? 'pass' : /dkim=fail/i.test(auth || t) ? 'FAIL' : 'not found';
  const dmarc = /dmarc=pass/i.test(auth || t) ? 'pass' : /dmarc=fail/i.test(auth || t) ? 'FAIL' : 'not found';
  return `From:    ${get('From')}\nTo:      ${get('To')}\nSubject: ${get('Subject')}\nDate:    ${get('Date')}\nReturn-Path: ${get('Return-Path')}\n\nSPF   ${spf}\nDKIM  ${dkim}\nDMARC ${dmarc}\n${spf.includes('FAIL') || dkim.includes('FAIL') || dmarc.includes('FAIL') ? '⚠ An authentication check FAILED — be cautious, this may be spoofed.' : spf === 'not found' && dkim === 'not found' ? 'No authentication results present.' : 'Authentication looks ok.'}\n\nDelivery path (${hops.length} hops, newest first):\n${hops.map((hpart, i) => `${i + 1}. ${hpart.slice(0, 100)}`).join('\n')}`;
});

/* ---------- pure-software crypto tools ---------- */
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58enc = (bytes) => { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let o = ''; while (n > 0n) { o = B58[Number(n % 58n)] + o; n /= 58n; } for (const b of bytes) { if (b === 0) o = '1' + o; else break; } return o || '1'; };
const b58dec = (s) => { let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error('Not Base58'); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; } for (const c of s) { if (c === '1') out.unshift(0); else break; } return new Uint8Array(out); };
const b85enc = (bytes) => { let o = ''; for (let i = 0; i < bytes.length; i += 4) { const chunk = bytes.slice(i, i + 4); let n = 0; for (let k = 0; k < 4; k++) n = n * 256 + (chunk[k] || 0); const g = []; for (let k = 0; k < 5; k++) { g.unshift(n % 85); n = Math.floor(n / 85); } o += g.slice(0, chunk.length + 1).map((x) => String.fromCharCode(x + 33)).join(''); } return o; };
form(['Base58 / Base85'], [A_('t', 'Text (encodes to both), or paste Base58 to decode', 'Hello')], (g) => {
  const s = g('t'); if (!s) return '';
  if (/^[1-9A-HJ-NP-Za-km-z]+$/.test(s.trim()) && s.trim().length > 3) { try { return 'Base58 decoded:\n' + new TextDecoder().decode(b58dec(s.trim())); } catch {} }
  const by = new TextEncoder().encode(s);
  return `Base58:\n${b58enc(by)}\n\nBase85 (ASCII85):\n${b85enc(by)}`;
});
form(['JWT builder'], [Sl('alg', 'Algorithm', ['HS256', 'HS384', 'HS512']), A_('p', 'Payload (JSON)', '{\n  "sub": "1234567890",\n  "name": "Rex",\n  "admin": true\n}'), I_('k', 'Secret key', 'your-256-bit-secret')], async (g, out) => {
  let payload; try { payload = JSON.parse(g('p')); } catch { return 'Payload must be valid JSON.'; }
  const alg = g('alg'), hash = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[alg];
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ alg, typ: 'JWT' }), body = enc(payload), data = head + '.' + body;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(g('k')), { name: 'HMAC', hash }, false, ['sign']);
  const sig = b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
  return data + '.' + sig;
}, { btn: 'Build & sign', auto: false });
form(['Cipher brute-forcer'], [I_('t', 'Ciphertext (Caesar / ROT / Atbash)', 'Wkh txlfn eurzq ira')], (g) => {
  const s = g('t'); if (!s) return '';
  const sh = (str, n) => str.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + n + 26) % 26) + b); });
  const atbash = s.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= 'Z' ? 155 : 219) - c.charCodeAt(0)));
  const COMMON = ['the', 'and', 'that', 'have', 'for', 'you', 'quick', 'brown', 'with', 'this', 'over'];
  const score = (str) => COMMON.reduce((a, w) => a + (new RegExp('\\b' + w + '\\b', 'i').test(str) ? 1 : 0), 0);
  const rows = []; for (let n = 1; n < 26; n++) rows.push([n, sh(s, n), score(sh(s, n))]);
  rows.sort((a, b) => b[2] - a[2]);
  const best = rows[0];
  return `Best guess — ROT${best[0]} (score ${best[2]}):\n${best[1]}\n\nAtbash:\n${atbash}\n\nAll Caesar shifts:\n${rows.slice().sort((a, b) => a[0] - b[0]).map(([n, r]) => `ROT${String(n).padStart(2)}: ${r}`).join('\n')}`;
});
IMPL['Packet capture viewer'] = (v) => {
  form('_pcap', [Fl('f', 'Open a .pcap file', '')], async (g) => {
    const f = g('f'); if (!f) return 'Choose a .pcap file (captured elsewhere — iOS cannot sniff packets itself).';
    const buf = new DataView(await readFile(f)); const magic = buf.getUint32(0, false);
    let le; if (magic === 0xa1b2c3d4) le = false; else if (buf.getUint32(0, true) === 0xa1b2c3d4) le = true; else return 'Not a classic .pcap file (pcapng is not supported here).';
    const linktype = buf.getUint32(20, le); let o = 24, n = 0, out = [`Link type ${linktype}${linktype === 1 ? ' (Ethernet)' : ''}`, ''];
    while (o + 16 <= buf.byteLength && n < 200) {
      const ts = buf.getUint32(o, le), caplen = buf.getUint32(o + 8, le); o += 16;
      if (o + caplen > buf.byteLength) break;
      let info = `#${n + 1} t+${ts} ${caplen}B`;
      if (linktype === 1 && caplen >= 34) { const eth = o + 14, etype = buf.getUint16(o + 12, false); if (etype === 0x0800) { const iph = eth, proto = buf.getUint8(iph + 9), src = [0, 1, 2, 3].map((k) => buf.getUint8(iph + 12 + k)).join('.'), dst = [0, 1, 2, 3].map((k) => buf.getUint8(iph + 16 + k)).join('.'); info += `  ${src} → ${dst} ${({ 6: 'TCP', 17: 'UDP', 1: 'ICMP' })[proto] || 'proto ' + proto}`; } else info += '  ' + (etype === 0x0806 ? 'ARP' : etype === 0x86dd ? 'IPv6' : 'ethertype 0x' + etype.toString(16)); }
      out.push(info); o += caplen; n++;
    }
    out.push('', `${n} packets shown`);
    return out.join('\n');
  }); IMPL._pcap(v);
};
IMPL['Tracker alert log'] = (v) => {
  S.trackers = S.trackers || [];
  v.append(h(`<div class="card glass hero"><h3>${ic('bluetooth', 20)} Unknown tracker alerts</h3><div class="dim small">A log of nearby unknown Bluetooth trackers (AirTag-style) that appear to follow you. Detection itself needs the Bluetooth plugin; this keeps the history and lets you note them.</div></div>`));
  const add = h('<div class="flex" style="margin-top:12px"><input placeholder="Note a tracker (name / where)"><button class="btn" style="flex:0">' + ic('plus', 18) + '</button></div>');
  const list = h('<div style="margin-top:14px"></div>');
  const draw = () => { list.innerHTML = ''; S.trackers.forEach((t, i) => { const r = h(`<div class="todo glass"><span>${esc(t.t)}</span><span class="dim small">${new Date(t.at).toLocaleDateString()}</span><button class="dim">${ic('close', 17)}</button></div>`); r.lastChild.onclick = () => { S.trackers.splice(i, 1); save(); draw(); }; list.append(r); }); if (!S.trackers.length) list.append(h('<div class="hint">No entries</div>')); };
  add.lastChild.onclick = () => { if (add.firstChild.value.trim()) { S.trackers.unshift({ t: add.firstChild.value.trim(), at: Date.now() }); add.firstChild.value = ''; save(); draw(); } };
  v.append(add, list); draw();
};

/* ---------- AirDrop-style: find computers running the receiver, pick one, send ---------- */
IMPL['AirDrop to device'] = (v) => {
  v.append(h(`<div class="card glass hero"><h3>${ic('link', 20)} Send to a device</h3><div class="dim small">Finds computers on your Wi-Fi running the Uirlis receiver, so you can pick one and send a file. The receiver pops up a prompt to accept before anything is saved.</div></div>`));
  const prefix = h('<input class="mono" placeholder="Network prefix, e.g. 192.168.1" value="192.168.1" autocapitalize="off">');
  const scan = h(`<button class="btn full" style="margin-top:10px">${ic('radar', 18)} Find devices</button>`);
  const list = h('<div style="margin-top:14px"></div>');
  scan.onclick = async () => {
    if (!hasNative()) return toast('Works in the installed app');
    list.innerHTML = '<div class="dim">Looking for devices…</div>';
    try {
      const hits = await nat('lan_scan', { prefix: prefix.value.trim().replace(/\.$/, ''), ports: [8765], timeoutMs: 400 });
      list.innerHTML = '';
      if (!hits.length) { list.append(h('<div class="hint">No devices found. Make sure the receiver is running on a computer on this Wi-Fi.</div>')); return; }
      for (const [ip] of hits) {
        const row = h(`<button class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('screen', 19)}</span><span class="rt"><b class="mono">${esc(ip)}</b><span>Uirlis receiver</span></span><span class="chev">${ic('chev', 18)}</span></button>`);
        row.onclick = () => { (S.rcv = S.rcv || {}).ip = ip; S.rcv.port = 8765; save(); toast('Selected ' + ip); go({ tab: 'lab', sub: 'tool', name: 'Wireless Share' }); };
        list.append(row);
      }
    } catch (e) { list.innerHTML = `<div class="pre glass">Error: ${esc('' + e)}</div>`; }
  };
  v.append(prefix, scan, list, h(`<div style="margin-top:12px">${warnNote('Phone-to-phone works only while both phones have Uirlis open (iOS stops background apps from receiving). Phone-to-computer works whenever the receiver is running.')}</div>`));
  if (!hasNative()) needApp(v);
};
