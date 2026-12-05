/* Uirlis native-backed tools. These call small Rust commands (src-tauri/src/net.rs) so they work on the phone itself.
   In a plain browser preview they say so instead of pretending. */
const tauriCore = () => window.__TAURI__?.core;
async function httpReq(method, url, headers = {}, body = null, timeout = 60000) {
  const t = tauriCore();
  if (t && /^http:\/\//i.test(url)) return t.invoke('http_request', { method, url, headers: Object.entries(headers), body, timeoutMs: timeout });
  const ctl = new AbortController(), id = setTimeout(() => ctl.abort(), timeout);
  try { const r = await fetch(url, { method, headers, body, signal: ctl.signal }); return { status: r.status, body: await r.text() }; } finally { clearTimeout(id); }
}
const hasNative = () => !!tauriCore();
const nat = (cmd, args) => tauriCore().invoke(cmd, args);
// Native CoreNFC / CoreBluetooth plugin (iOS). Each resolves to {available:bool, ...}.
const natPlugin = (cmd, payload) => tauriCore().invoke('plugin:uirlis-native|' + cmd, payload || {});
const nfcReadNative = () => natPlugin('nfc_read');
const nfcWriteNative = (kind, value) => natPlugin('nfc_write', { payload: { kind, value } });
const bleScanNative = (timeoutMs = 6000) => natPlugin('ble_scan', { payload: { timeoutMs } });
const nfcAvailNative = () => natPlugin('nfc_available');
// Local iOS notification (shows in Notification Center when the app is backgrounded). No-op in preview.
const notifyNative = (title, body) => { if (!hasNative()) return Promise.resolve({ available: false }); return natPlugin('notify', { payload: { title: title || 'Uirlis', body: body || '' } }); };
// Native camera QR scanner (iOS). Opens a full-screen AVFoundation scanner; resolves {available, value} or {available, cancelled}.
const qrScanNative = () => { if (!hasNative()) return Promise.resolve({ available: false }); return natPlugin('qr_scan'); };
const needApp = (v) => v.append(h(`<div style="margin-top:12px">${warnNote('This tool talks to your local network, so it only works in the installed Uirlis app, not in a browser preview.')}</div>`));
const PORTNAME = { 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 110: 'POP3', 139: 'NetBIOS', 143: 'IMAP', 443: 'HTTPS', 445: 'SMB', 548: 'AFP', 631: 'Printing', 1883: 'MQTT', 3000: 'Dev server', 3306: 'MySQL', 3389: 'RDP', 5000: 'Web/AirPlay', 5432: 'PostgreSQL', 5900: 'VNC', 8006: 'Proxmox', 8060: 'Roku', 8080: 'HTTP alt', 8123: 'Home Assistant', 8443: 'HTTPS alt', 9100: 'Printer', 11434: 'Ollama', 25565: 'Minecraft', 62078: 'iPhone sync' };
const disclaimer = `<div style="margin-top:12px">${warnNote('Only scan networks and devices you own or have permission to test.')}</div>`;

IMPL['Wake-on-LAN'] = (v) => {
  S.wol = S.wol || []; const mac = h('<input placeholder="MAC address  AA:BB:CC:DD:EE:FF" class="mono" autocapitalize="characters">'), name = h('<input placeholder="Name (to save it)" style="margin-top:10px">'), list = h('<div style="margin-top:14px"></div>');
  const send = async (m) => { if (!/^([0-9a-f]{2}[:-]?){5}[0-9a-f]{2}$/i.test(m.trim())) return toast('Enter a valid MAC address'); if (!hasNative()) return toast('Works in the installed app'); try { await nat('wake_on_lan', { mac: m }); toast('Magic packet sent'); } catch (e) { toast(String(e)); } };
  const go2 = h(`<button class="btn full" style="margin-top:12px">${ic('power', 18)} Send magic packet</button>`), sv = h('<button class="btn alt full" style="margin-top:8px">Save this device</button>');
  const draw = () => { list.innerHTML = ''; S.wol.forEach((d, i) => { const r = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="rt"><b>${esc(d.n)}</b><span class="mono">${esc(d.m)}</span></span><button class="btn sm">Wake</button><button class="dim">${ic('close', 17)}</button></div>`); r.children[1].onclick = () => send(d.m); r.children[2].onclick = () => { S.wol.splice(i, 1); save(); draw(); }; list.append(r); }); };
  go2.onclick = () => send(mac.value); sv.onclick = () => { if (mac.value && name.value) { S.wol.push({ n: name.value, m: mac.value }); save(); draw(); } else toast('Enter a name and MAC'); };
  v.append(mac, name, go2, sv, list, h(`<div style="margin-top:12px">${warnNote('Sends a UDP broadcast on your Wi-Fi to wake your own computer. The PC needs Wake-on-LAN enabled in its BIOS and network adapter settings.')}</div>`)); draw(); if (!hasNative()) needApp(v);
};
const scanTool = (v, mode) => {
  const a = h(`<input placeholder="${mode === 'lan' ? 'Network prefix, e.g. 192.168.1' : 'Host or IP, e.g. 192.168.1.1'}" value="${mode === 'lan' ? '192.168.1' : '192.168.1.1'}" autocapitalize="off" class="mono">`), sel = h('<select><option value="common">Common ports</option><option value="web">Web ports</option><option value="low">Ports 1 to 1024</option></select>'), out = h('<div style="margin-top:14px"></div>'), b = h(`<button class="btn full" style="margin-top:12px">${ic('radar', 18)} Scan</button>`);
  const set = { common: [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 548, 631, 1883, 3389, 5000, 5900, 8080, 8123, 9100, 62078], web: [80, 443, 3000, 5000, 8000, 8080, 8123, 8443, 8888], low: Array.from({ length: 1024 }, (_, i) => i + 1) };
  b.onclick = async () => { if (!hasNative()) return toast('Works in the installed app'); out.innerHTML = '<div class="dim">Scanning… this can take up to 30 seconds</div>'; b.disabled = true; try { const ports = set[sel.value]; if (mode === 'lan') { const r = await nat('lan_scan', { prefix: a.value.trim().replace(/\.$/, ''), ports: set.common.slice(0, 12), timeoutMs: 350 }); out.innerHTML = r.length ? '' : '<div class="dim">No hosts responded on common ports. Check the network prefix.</div>'; r.forEach(([ip, op]) => out.append(h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('screen', 19)}</span><span class="rt"><b class="mono">${esc(ip)}</b><span>${op.map((p) => `${p} ${PORTNAME[p] || ''}`.trim()).join(', ')}</span></span></div>`))); } else { const r = await nat('port_scan', { host: a.value.trim(), ports, timeoutMs: 600 }); out.innerHTML = r.length ? `<div class="pre glass">${r.map((p) => `${String(p).padEnd(6)} open  ${PORTNAME[p] || ''}`).join('\n')}</div>` : '<div class="dim">No open ports found in that set.</div>'; } } catch (e) { out.innerHTML = `<div class="pre glass">Error: ${esc(String(e))}</div>`; } b.disabled = false; };
  v.append(a); if (mode === 'port') v.append(h('<div style="height:10px"></div>'), sel); v.append(b, out, h(disclaimer)); if (!hasNative()) needApp(v);
};
IMPL['LAN scanner'] = (v) => scanTool(v, 'lan'); IMPL['Port scanner'] = (v) => scanTool(v, 'port');
['Ping sweep', 'Network map', 'Bonjour browser', 'SSDP / UPnP finder'].forEach((n) => (IMPL[n] = IMPL['LAN scanner']));

/* Roku remote: Roku's own local control API (ECP) on port 8060 */
IMPL['TV remote'] = (v) => {
  const ip = h('<input placeholder="Roku IP address, e.g. 192.168.1.40" class="mono" autocapitalize="off">'); ip.value = S.rokuIp || ''; ip.oninput = () => { S.rokuIp = ip.value.trim(); save(); };
  const key = async (k) => { if (!S.rokuIp) return toast('Enter your Roku IP address first'); try { const r = await httpReq('POST', `http://${S.rokuIp}:8060/keypress/${k}`, {}, '', 5000); toast(r.status < 300 ? k : `Roku replied ${r.status}`); } catch (e) { toast('Could not reach the Roku: ' + e.message); } };
  const rb = (i, l, k, cls = '') => { const b = h(`<button class="glass ${cls}" title="${l}">${i}</button>`); b.onclick = () => key(k); return b; };
  const rot = (d) => `<span style="display:block;transform:rotate(${d}deg)">${ic('chev', 26)}</span>`;
  const top = h('<div class="rgrid" style="grid-template-columns:repeat(3,1fr)"></div>'); top.append(rb(ic('power', 22), 'Power', 'PowerOff'), rb(ic('back', 22), 'Back', 'Back'), rb(ic('home', 22), 'Home', 'Home'));
  const dp = h('<div class="dpad glass"></div>'); [['u', rot(-90), 'Up'], ['d', rot(90), 'Down'], ['l', ic('back', 26), 'Left'], ['r', ic('chev', 26), 'Right']].forEach(([c, i, k]) => { const b = rb(i, k, k); b.className = c; dp.append(b); }); const ok = rb('OK', 'Select', 'Select'); ok.className = 'ok glass'; dp.append(ok);
  const mid = h('<div class="rgrid"></div>'); mid.append(rb(ic('prev', 22), 'Rewind', 'Rev'), rb(ic('play', 22), 'Play/Pause', 'Play'), rb(ic('next', 22), 'Forward', 'Fwd'), rb(ic('mute', 22), 'Mute', 'VolumeMute'));
  const vol = h('<div class="rgrid" style="grid-template-columns:1fr 1fr"></div>'); vol.append(rb(ic('vol', 22), 'Volume up', 'VolumeUp'), rb(ic('minus', 22), 'Volume down', 'VolumeDown'));
  v.append(ip, top, dp, mid, vol, h(`<div style="margin-top:14px">${warnNote('Controls Roku TVs and players on your Wi-Fi. Turn on "Control by mobile apps" in the Roku network settings. Other TV brands will come later.')}</div>`)); if (!hasNative()) needApp(v);
};

/* HTTP buttons: tap to fire a webhook or local device URL */
IMPL['Webhook buttons'] = (v) => {
  S.hooks = S.hooks || []; const n = h('<input placeholder="Button name">'), m = h('<select style="margin-top:10px"><option>GET</option><option>POST</option></select>'), u = h('<input placeholder="URL (http:// or https://)" style="margin-top:10px" autocapitalize="off">'), b = h('<input placeholder="Body (optional)" style="margin-top:10px">'), add = h('<button class="btn full" style="margin-top:10px">Add button</button>'), grid = h('<div class="cats" style="margin-top:16px"></div>');
  const draw = () => { grid.innerHTML = ''; S.hooks.forEach((x, i) => { const c = h(`<button class="cat glass" style="min-height:80px"><b>${esc(x.n)}</b><span class="mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.m)} ${esc(x.u.replace(/^https?:\/\//, ''))}</span></button>`); c.onclick = async () => { try { const r = await httpReq(x.m, x.u, x.b ? { 'Content-Type': 'application/json' } : {}, x.b || null, 15000); toast(`${x.n}: ${r.status}`); } catch (e) { toast(`${x.n}: ${e.message}`); } }; let t; c.oncontextmenu = (e) => { e.preventDefault(); S.hooks.splice(i, 1); save(); draw(); }; c.addEventListener('touchstart', () => (t = setTimeout(() => { S.hooks.splice(i, 1); save(); draw(); toast('Removed'); }, 900))); c.addEventListener('touchend', () => clearTimeout(t)); grid.append(c); }); if (!S.hooks.length) grid.append(h('<div class="hint" style="grid-column:span 2">No buttons yet</div>')); };
  add.onclick = () => { if (!n.value || !/^https?:\/\//.test(u.value)) return toast('Enter a name and a full URL'); S.hooks.push({ n: n.value, m: m.value, u: u.value.trim(), b: b.value }); n.value = u.value = b.value = ''; save(); draw(); };
  v.append(n, m, u, b, add, grid, h('<div class="hint">Press and hold a button to delete it</div>')); draw();
};
IMPL['HTTP button board'] = IMPL['Webhook buttons'];
IMPL['Smart plug control'] = (v) => {
  const ip = h('<input placeholder="Tasmota device IP, e.g. 192.168.1.60" class="mono" autocapitalize="off">'); ip.value = S.plugIp || ''; ip.oninput = () => { S.plugIp = ip.value.trim(); save(); };
  const o = h('<div class="pre glass" style="margin-top:12px">Ready</div>'); const send = async (c) => { if (!S.plugIp) return toast('Enter the device IP'); try { const r = await httpReq('GET', `http://${S.plugIp}/cm?cmnd=${encodeURIComponent(c)}`, {}, null, 6000); o.textContent = r.body; } catch (e) { o.textContent = 'Error: ' + e.message; } };
  const g = h('<div class="flex" style="margin-top:12px"></div>'); [['On', 'Power On'], ['Off', 'Power Off'], ['Toggle', 'Power Toggle'], ['Status', 'Status 0']].forEach(([l, c]) => { const b = h(`<button class="btn ${l === 'On' || l === 'Toggle' ? '' : 'alt'}">${l}</button>`); b.onclick = () => send(c); g.append(b); });
  v.append(ip, g, o, h(`<div style="margin-top:12px">${warnNote('Works with Tasmota-flashed plugs, bulbs and relays on your network. Shelly and others can be added through Webhook buttons.')}</div>`)); if (!hasNative()) needApp(v);
};
IMPL['Light control (local)'] = IMPL['Smart plug control'];
IMPL['Home Assistant panel'] = (v) => {
  const u = h('<input placeholder="Home Assistant URL, e.g. http://192.168.1.10:8123" autocapitalize="off">'), t = h('<input type="password" placeholder="Long-lived access token" style="margin-top:10px">'), b = h('<button class="btn full" style="margin-top:10px">Connect</button>'), list = h('<div style="margin-top:14px"></div>'); u.value = S.haUrl || ''; t.value = S.haTok || '';
  const call = (p, m = 'GET', body = null) => httpReq(m, S.haUrl.replace(/\/$/, '') + p, { Authorization: 'Bearer ' + S.haTok, 'Content-Type': 'application/json' }, body, 15000);
  const load = async () => { try { const r = await call('/api/states'); if (r.status >= 400) throw new Error('HTTP ' + r.status + (r.status === 401 ? ' (bad token)' : '')); const st = JSON.parse(r.body).filter((e) => /^(light|switch|input_boolean|fan|lock|cover)\./.test(e.entity_id)); list.innerHTML = ''; st.forEach((e) => { const dom = e.entity_id.split('.')[0], row = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="rt"><b>${esc(e.attributes.friendly_name || e.entity_id)}</b><span>${esc(e.state)}</span></span><button class="btn sm ${e.state === 'on' ? '' : 'alt'}">Toggle</button></div>`); row.lastChild.onclick = async () => { await call(`/api/services/${dom === 'cover' || dom === 'lock' ? dom : 'homeassistant'}/toggle`.replace('cover/toggle', 'cover/toggle'), 'POST', JSON.stringify({ entity_id: e.entity_id })); setTimeout(load, 600); }; list.append(row); }); if (!st.length) list.append(h('<div class="hint">No lights or switches found</div>')); } catch (e) { list.innerHTML = `<div class="pre glass">Error: ${esc(e.message)}</div>`; } };
  b.onclick = () => { S.haUrl = u.value.trim(); S.haTok = t.value.trim(); save(); load(); }; v.append(u, t, b, list, h(`<div style="margin-top:12px">${warnNote('The token is stored only on this phone. Create one in Home Assistant under your profile → Security.')}</div>`)); if (S.haUrl && S.haTok) load(); if (!hasNative()) needApp(v);
};

/* Tools that are interface previews until native hardware access exists */
// Raw-format NFC reads (ISO 15693 / FeliCa / MIFARE Ultralight) need NFCTagReaderSession, which
// requires a paid Apple Developer entitlement, so they stay previews. NDEF read/write and BLE scan are real.
const DEMO = new Set(['Connect module', 'ESP32 BLE bridge', 'Flipper Zero companion', 'Sub-GHz via module', 'Infrared via module', 'Wi-Fi scan via module', 'GPIO panel', 'Pairing manager', 'USB-C serial', 'Shortcuts actions']);
