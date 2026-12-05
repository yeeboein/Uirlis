/* Uirlis tools, part 7: GPS tools and a GPS manipulator (simulate the phone's location
   over USB from the paired PC, using Apple's own developer "simulate location" feature).
   For your own device and testing. */

/* ---------- a tiny OpenStreetMap slippy map (tap to pick a point) ---------- */
const TILE = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const lon2xt = (lon, z) => ((lon + 180) / 360) * Math.pow(2, z);
const lat2yt = (lat, z) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * Math.pow(2, z); };
const xt2lon = (x, z) => (x / Math.pow(2, z)) * 360 - 180;
const yt2lat = (y, z) => { const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z); return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

function slippyMap(opts) {
  opts = opts || {};
  let lat = opts.lat != null ? opts.lat : 53.3498, lon = opts.lon != null ? opts.lon : -6.2603, z = opts.z || 13;
  const H = opts.height || 300;
  const wrap = h(`<div style="position:relative;height:${H}px;border-radius:var(--r);overflow:hidden;background:#0d1b2a;touch-action:none;border:1px solid var(--line)"></div>`);
  const tiles = h('<div style="position:absolute;inset:0"></div>');
  const marker = h(`<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-100%);pointer-events:none;z-index:5;font-size:28px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))">📍</div>`);
  const ctrls = h('<div style="position:absolute;right:8px;bottom:8px;z-index:6;display:flex;flex-direction:column;gap:6px"></div>');
  const zi = h('<button class="btn sm" style="width:40px;height:40px;padding:0;font-size:22px">+</button>');
  const zo = h('<button class="btn sm" style="width:40px;height:40px;padding:0;font-size:22px">−</button>');
  const attr = h('<div style="position:absolute;left:4px;bottom:2px;z-index:6;font-size:8px;color:#cbd5e1;background:rgba(0,0,0,.4);padding:1px 4px;border-radius:4px">© OpenStreetMap</div>');
  ctrls.append(zi, zo); wrap.append(tiles, marker, ctrls, attr);

  const draw = () => {
    const W = wrap.clientWidth || 340, Ht = H;
    const cwx = lon2xt(lon, z) * 256, cwy = lat2yt(lat, z) * 256;
    const left = cwx - W / 2, top = cwy - Ht / 2;
    const x0 = Math.floor(left / 256), y0 = Math.floor(top / 256);
    const x1 = Math.floor((left + W) / 256), y1 = Math.floor((top + Ht) / 256);
    const max = Math.pow(2, z);
    tiles.innerHTML = '';
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= max) continue;
      const wx = ((tx % max) + max) % max;
      const img = h(`<img alt="" style="position:absolute;width:256px;height:256px" loading="lazy">`);
      img.src = TILE(z, wx, ty);
      img.style.left = (tx * 256 - left) + 'px';
      img.style.top = (ty * 256 - top) + 'px';
      img.onerror = () => { img.style.background = '#0d1b2a'; img.removeAttribute('src'); };
      tiles.append(img);
    }
  };
  const api = {
    el: wrap,
    get lat() { return lat; }, get lon() { return lon; }, get z() { return z; },
    setCenter(la, lo, zz) { lat = la; lon = lo; if (zz) z = zz; draw(); },
    redraw: draw,
  };
  // interaction: drag to pan, tap to pick
  let down = null, moved = 0;
  wrap.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, lat, lon }; moved = 0; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    const cwx = lon2xt(down.lon, z) * 256 - dx, cwy = lat2yt(down.lat, z) * 256 - dy;
    lon = xt2lon(cwx / 256, z); lat = yt2lat(cwy / 256, z); draw();
  });
  wrap.addEventListener('pointerup', (e) => {
    const was = down; down = null;
    if (!was) return;
    if (moved < 6 && opts.onPick) {
      const rect = wrap.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
      const cwx = lon2xt(lon, z) * 256, cwy = lat2yt(lat, z) * 256;
      const wx = cwx + (px - rect.width / 2), wy = cwy + (py - rect.height / 2);
      const plon = xt2lon(wx / 256, z), plat = yt2lat(wy / 256, z);
      lat = plat; lon = plon; draw(); opts.onPick(plat, plon);
    }
  });
  zi.onclick = () => { z = Math.min(19, z + 1); draw(); };
  zo.onclick = () => { z = Math.max(2, z - 1); draw(); };
  setTimeout(draw, 30);
  return api;
}

/* ---------- coordinate formatting ---------- */
const toDMS = (v, pos, neg) => { const d = Math.abs(v), deg = Math.floor(d), min = Math.floor((d - deg) * 60), sec = ((d - deg - min / 60) * 3600).toFixed(1); return `${deg}°${min}'${sec}"${v >= 0 ? pos : neg}`; };
const fmtLatLon = (lat, lon) => `${fx(lat, 6)}, ${fx(lon, 6)}`;

/* ---------- GPS tools: your real location ---------- */
IMPL['GPS tools'] = (v) => {
  if (!('geolocation' in navigator)) { v.append(h('<div class="hint">This device has no geolocation.</div>')); return; }
  const big = h('<div class="card glass hero"><h3>Locating…</h3><div class="dim small">Allow location when asked</div></div>');
  const grid = h('<div class="kv" style="margin-top:12px"></div>');
  const map = slippyMap({ height: 260, z: 15 });
  const btns = h('<div class="seg glass" style="margin-top:12px"></div>');
  const copy = h('<button>Copy</button>'), share = h('<button>Share</button>'), osm = h('<button>Apple Maps</button>');
  btns.append(copy, share, osm);
  let last = null;
  const id = navigator.geolocation.watchPosition((p) => {
    const c = p.coords; last = c;
    big.innerHTML = `<h3>${fmtLatLon(c.latitude, c.longitude)}</h3><div class="dim small">${toDMS(c.latitude, 'N', 'S')}  ${toDMS(c.longitude, 'E', 'W')}</div>`;
    grid.innerHTML = Object.entries({
      Accuracy: c.accuracy != null ? `±${fx(c.accuracy, 0)} m` : '—',
      Altitude: c.altitude != null ? `${fx(c.altitude, 0)} m (${fx(c.altitude * 3.281, 0)} ft)` : '—',
      'Alt. accuracy': c.altitudeAccuracy != null ? `±${fx(c.altitudeAccuracy, 0)} m` : '—',
      Speed: c.speed != null ? `${fx(c.speed * 3.6, 1)} km/h (${fx(c.speed * 2.237, 1)} mph)` : '—',
      Heading: c.heading != null ? `${fx(c.heading, 0)}°` : '—',
    }).map(([k, x]) => `<b>${k}</b><span>${esc(x)}</span>`).join('');
    map.setCenter(c.latitude, c.longitude);
  }, (e) => { big.innerHTML = `<h3>Location unavailable</h3><div class="dim small">${esc(e.message || 'Permission denied')}</div>`; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  track(() => navigator.geolocation.clearWatch(id));
  copy.onclick = () => { if (last) { try { navigator.clipboard.writeText(fmtLatLon(last.latitude, last.longitude)); } catch {} toast('Coordinates copied'); } };
  share.onclick = () => { if (last && navigator.share) navigator.share({ title: 'My location', url: `https://maps.google.com/?q=${last.latitude},${last.longitude}` }).catch(() => {}); else toast('Sharing not available'); };
  osm.onclick = () => { if (last) appleMaps(last.latitude, last.longitude, 'I am here'); };
  v.append(big, map.el, grid, btns, h(`<div style="margin-top:12px">${warnNote('Reads your real location from the phone GPS (CoreLocation). Nothing leaves the phone unless you tap Share or Open map.')}</div>`));
};
alias(['GPS view', 'GPS coordinates'], 'GPS tools');

/* ---------- GPS manipulator: set the phone's location via the cabled PC ---------- */
IMPL['GPS manipulator'] = (v) => {
  rcvSetup(v);
  let picked = null;
  const info = h('<div class="sec" style="margin-top:14px">Tap the map to choose a spot</div>');
  const coords = h('<div class="pre glass" style="margin-top:8px">No point chosen yet</div>');
  const map = slippyMap({ height: 320, z: 4, onPick: (la, lo) => { picked = { lat: la, lon: lo }; coords.textContent = fmtLatLon(la, lo); } });
  const inRow = h('<div class="seg glass" style="margin-top:10px"></div>');
  const latI = h('<input placeholder="lat" class="mono" inputmode="decimal" style="flex:1">');
  const lonI = h('<input placeholder="lon" class="mono" inputmode="decimal" style="flex:1">');
  const goI = h('<button>Go</button>');
  inRow.append(latI, lonI, goI);
  goI.onclick = () => { const la = parseFloat(latI.value), lo = parseFloat(lonI.value); if (Number.isFinite(la) && Number.isFinite(lo)) { picked = { lat: la, lon: lo }; coords.textContent = fmtLatLon(la, lo); map.setCenter(la, lo, 13); } else toast('Enter numeric lat and lon'); };
  const set = h(`<button class="btn full" style="margin-top:12px">${ic('globe', 18)} Set phone to this spot</button>`);
  const reset = h(`<button class="btn alt full" style="margin-top:8px">Stop — back to real GPS</button>`);
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  set.onclick = async () => {
    if (!picked) return toast('Tap the map first');
    out.textContent = 'Sending to the PC over the cable…'; set.disabled = true;
    try { const r = await rcv('/gps', { lat: picked.lat, lon: picked.lon }, 45000); out.textContent = r.ok ? `Phone location set to ${fmtLatLon(picked.lat, picked.lon)}. Every app now sees this spot until you Stop.` : ('Failed: ' + (r.message || 'see the PC')); }
    catch (e) { out.textContent = 'Could not reach the PC receiver: ' + e.message; }
    finally { set.disabled = false; }
  };
  reset.onclick = async () => {
    out.textContent = 'Clearing…'; reset.disabled = true;
    try { const r = await rcv('/gps/reset', {}, 45000); out.textContent = r.ok ? 'Back to the real GPS.' : ('Failed: ' + (r.message || 'see the PC')); }
    catch (e) { out.textContent = 'Could not reach the PC receiver: ' + e.message; }
    finally { reset.disabled = false; }
  };
  v.append(info, map.el, coords, inRow, set, reset, appleMapsBtn(() => picked, 'Simulated spot'), out,
    h(`<div style="margin-top:12px">${warnNote('This uses Apple\'s own developer "simulate location" feature, driven over USB by the receiver (pip install pymobiledevice3). Plug the phone into the PC running the receiver and trust it. iOS 17+ needs the receiver started with admin/sudo for the tunnel. It changes the location every app on the phone sees — use it on your own device, for testing. Tap Stop to return to the real GPS (unplugging or rebooting also clears it).')}</div>`));
};
alias(['Location spoofer', 'Mock location', 'Fake GPS'], 'GPS manipulator');

/* ---------- Apple Maps / geo helpers ---------- */
const appleMaps = (lat, lon, label) => { const q = label ? `&q=${encodeURIComponent(label)}` : ''; openURL(`https://maps.apple.com/?ll=${lat},${lon}${q}`); };
const appleMapsBtn = (getPt, label) => { const b = h(`<button class="btn alt full" style="margin-top:8px">${ic('globe', 17)} Open in Apple Maps</button>`); b.onclick = () => { const p = getPt(); if (p) appleMaps(p.lat, p.lon, label); else toast('No point yet'); }; return b; };
const haversine = (a, b) => { const R = 6371000, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180, la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180; const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const bearing = (a, b) => { const y = Math.sin((b.lon - a.lon) * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180), x = Math.cos(a.lat * Math.PI / 180) * Math.sin(b.lat * Math.PI / 180) - Math.sin(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.cos((b.lon - a.lon) * Math.PI / 180); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const compassPoint = (deg) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(deg / 22.5) % 16];
const fmtDist = (m) => m >= 1000 ? `${fx(m / 1000, 2)} km` : `${fx(m, 0)} m`;
const getOnce = (opts) => new Promise((res, rej) => { if (!('geolocation' in navigator)) return rej(new Error('No geolocation')); navigator.geolocation.getCurrentPosition((p) => res(p.coords), (e) => rej(e), opts || { enableHighAccuracy: true, timeout: 15000 }); });

/* ---------- Where am I ---------- */
IMPL['Where am I'] = (v) => {
  const big = h('<div class="card glass hero"><h3>Locating…</h3></div>');
  const map = slippyMap({ height: 240, z: 16 });
  const b = h(`<button class="btn full" style="margin-top:12px">${ic('globe', 18)} Refresh</button>`);
  let last = null;
  const load = async () => { try { const c = await getOnce(); last = { lat: c.latitude, lon: c.longitude }; big.innerHTML = `<h3>${fmtLatLon(c.latitude, c.longitude)}</h3><div class="dim small">${toDMS(c.latitude, 'N', 'S')}  ${toDMS(c.longitude, 'E', 'W')} · ±${fx(c.accuracy, 0)} m</div>`; map.setCenter(c.latitude, c.longitude); } catch (e) { big.innerHTML = `<h3>Location unavailable</h3><div class="dim small">${esc(e.message || e)}</div>`; } };
  b.onclick = load;
  v.append(big, map.el, appleMapsBtn(() => last, 'I am here'), b);
  load();
};

/* ---------- Coordinate converter ---------- */
IMPL['Coordinate converter'] = (v) => {
  const inp = h('<input placeholder="lat, lon (e.g. 53.3498, -6.2603)" class="mono" style="margin-top:12px">');
  const out = h('<div class="kv" style="margin-top:12px"></div>');
  const upd = () => { const m = inp.value.split(/[ ,]+/).map(Number).filter((x) => !Number.isNaN(x)); if (m.length < 2) { out.innerHTML = '<b>Enter</b><span>lat, lon</span>'; return; } const [la, lo] = m; out.innerHTML = Object.entries({ Decimal: fmtLatLon(la, lo), DMS: `${toDMS(la, 'N', 'S')}  ${toDMS(lo, 'E', 'W')}`, 'Geo URI': `geo:${la},${lo}`, 'Plus-ish': `${fx(la, 5)},${fx(lo, 5)}` }).map(([k, x]) => `<b>${k}</b><span>${esc(x)}</span>`).join(''); };
  inp.oninput = upd;
  const cur = h('<button class="btn alt full" style="margin-top:10px">Use my location</button>');
  cur.onclick = async () => { try { const c = await getOnce(); inp.value = fmtLatLon(c.latitude, c.longitude); upd(); } catch (e) { toast('' + (e.message || e)); } };
  const mp = appleMapsBtn(() => { const m = inp.value.split(/[ ,]+/).map(Number).filter((x) => !Number.isNaN(x)); return m.length >= 2 ? { lat: m[0], lon: m[1] } : null; });
  v.append(inp, cur, out, mp); upd();
};

/* ---------- Distance & bearing ---------- */
IMPL['Distance & bearing'] = (v) => {
  const a = h('<input placeholder="From: lat, lon" class="mono" style="margin-top:12px">');
  const b = h('<input placeholder="To: lat, lon" class="mono" style="margin-top:8px">');
  const out = h('<div class="kv" style="margin-top:12px"></div>');
  const useA = h('<button class="btn alt full" style="margin-top:8px">Set From = my location</button>');
  const pt = (s) => { const m = s.value.split(/[ ,]+/).map(Number).filter((x) => !Number.isNaN(x)); return m.length >= 2 ? { lat: m[0], lon: m[1] } : null; };
  const upd = () => { const pa = pt(a), pb = pt(b); if (!pa || !pb) { out.innerHTML = '<b>Enter</b><span>both points</span>'; return; } const d = haversine(pa, pb), br = bearing(pa, pb); out.innerHTML = Object.entries({ Distance: fmtDist(d), Miles: `${fx(d / 1609.34, 2)} mi`, Bearing: `${fx(br, 0)}° ${compassPoint(br)}` }).map(([k, x]) => `<b>${k}</b><span>${esc(x)}</span>`).join(''); };
  a.oninput = upd; b.oninput = upd;
  useA.onclick = async () => { try { const c = await getOnce(); a.value = fmtLatLon(c.latitude, c.longitude); upd(); } catch (e) { toast('' + (e.message || e)); } };
  v.append(a, b, useA, out); upd();
};

/* ---------- Waypoints ---------- */
IMPL['Waypoints'] = (v) => {
  S.waypoints = S.waypoints || [];
  const list = h('<div style="margin-top:12px"></div>');
  const render = () => { list.innerHTML = ''; if (!S.waypoints.length) { list.append(h('<div class="hint">No saved points yet</div>')); return; } S.waypoints.forEach((w, i) => { const row = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic('tag', 18)}</span><span class="rt"><b>${esc(w.name)}</b><span class="mono">${fmtLatLon(w.lat, w.lon)}</span></span></div>`); const open = h('<button class="btn sm">Map</button>'); open.onclick = () => appleMaps(w.lat, w.lon, w.name); const del = h('<button class="btn sm alt">✕</button>'); del.onclick = () => { S.waypoints.splice(i, 1); save(); render(); }; row.append(open, del); list.append(row); }); };
  const add = h(`<button class="btn full" style="margin-top:12px">${ic('tag', 18)} Save my location</button>`);
  add.onclick = async () => { try { const c = await getOnce(); const name = prompt('Name this waypoint', `Point ${S.waypoints.length + 1}`) || `Point ${S.waypoints.length + 1}`; S.waypoints.unshift({ name, lat: c.latitude, lon: c.longitude, at: Date.now() }); save(); render(); } catch (e) { toast('' + (e.message || e)); } };
  v.append(add, list); render();
};

/* ---------- Speedometer ---------- */
IMPL['Speedometer'] = (v) => {
  const big = h('<div class="timer" style="font-size:64px;text-align:center">—</div>');
  const unit = h('<div class="dim" style="text-align:center">km/h</div>');
  const sub = h('<div class="dim small" style="text-align:center;margin-top:8px"></div>');
  let max = 0;
  const id = navigator.geolocation.watchPosition((p) => { const s = p.coords.speed; if (s == null || s < 0) { big.textContent = '—'; sub.textContent = 'Move to read speed'; return; } const kmh = s * 3.6; if (kmh > max) max = kmh; big.textContent = fx(kmh, 1); sub.textContent = `${fx(s * 2.237, 1)} mph · max ${fx(max, 1)} km/h`; }, (e) => { sub.textContent = e.message || 'Location off'; }, { enableHighAccuracy: true, maximumAge: 500, timeout: 20000 });
  track(() => navigator.geolocation.clearWatch(id));
  v.append(big, unit, sub, h(`<div style="margin-top:14px">${warnNote('GPS speed needs a clear sky view and movement; it reads 0 or blank when still.')}</div>`));
};

/* ---------- Altitude & climb ---------- */
IMPL['Altitude & climb'] = (v) => {
  const big = h('<div class="timer" style="font-size:56px;text-align:center">—</div>');
  const sub = h('<div class="dim small" style="text-align:center;margin-top:8px"></div>');
  let lastAlt = null, lastT = 0;
  const id = navigator.geolocation.watchPosition((p) => { const a = p.coords.altitude; if (a == null) { big.textContent = 'n/a'; sub.textContent = 'No altitude from this fix'; return; } big.textContent = fx(a, 0) + ' m'; const now = Date.now(); let climb = ''; if (lastAlt != null && now > lastT) { const vs = (a - lastAlt) / ((now - lastT) / 1000); climb = ` · ${vs >= 0 ? '↑' : '↓'} ${fx(Math.abs(vs), 1)} m/s`; } lastAlt = a; lastT = now; sub.textContent = `${fx(a * 3.281, 0)} ft · ±${fx(p.coords.altitudeAccuracy || 0, 0)} m${climb}`; }, (e) => { sub.textContent = e.message || 'Location off'; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  track(() => navigator.geolocation.clearWatch(id));
  v.append(big, sub);
};

/* ---------- Compass heading ---------- */
IMPL['Compass heading'] = (v) => {
  const dial = h(`<div class="radar" style="margin:10px auto"><div class="core" style="font-size:22px">N</div></div>`);
  const needle = h('<div style="position:absolute;left:50%;top:50%;width:3px;height:44%;background:var(--a1);transform-origin:bottom center;transform:translate(-50%,-100%)"></div>');
  dial.style.position = 'relative'; dial.append(needle);
  const read = h('<div class="timer" style="font-size:40px;text-align:center">—</div>');
  const handler = (e) => { let hd = e.webkitCompassHeading; if (hd == null && e.alpha != null) hd = 360 - e.alpha; if (hd == null) return; needle.style.transform = `translate(-50%,-100%) rotate(${hd}deg)`; read.textContent = `${fx(hd, 0)}° ${compassPoint(hd)}`; };
  const start = () => { window.addEventListener('deviceorientation', handler, true); track(() => window.removeEventListener('deviceorientation', handler, true)); };
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const b = h('<button class="btn full" style="margin-top:12px">Enable compass</button>'); b.onclick = async () => { try { const r = await DeviceOrientationEvent.requestPermission(); if (r === 'granted') { start(); b.remove(); } else toast('Permission denied'); } catch (e) { toast('' + e); } }; v.append(dial, read, b); }
  else { start(); v.append(dial, read); }
  v.append(h(`<div style="margin-top:12px">${warnNote('Uses the phone magnetometer. Keep away from metal and magnets; calibrate by moving in a figure-8 if it drifts.')}</div>`));
};

/* ---------- Route spoof: move the simulated location along a tapped path ---------- */
IMPL['Route spoof'] = (v) => {
  rcvSetup(v);
  let path = [];
  const info = h('<div class="sec" style="margin-top:14px">Tap the map to add route points</div>');
  const count = h('<div class="dim small" style="margin-top:6px">0 points</div>');
  const map = slippyMap({ height: 300, z: 5, onPick: (la, lo) => { path.push({ lat: la, lon: lo }); count.textContent = `${path.length} points${path.length > 1 ? ' · ' + fmtDist(path.reduce((a, _, i) => i ? a + haversine(path[i - 1], path[i]) : 0, 0)) : ''}`; } });
  const spd = h('<div class="seg glass" style="margin-top:10px"><button class="on" data-s="1.4">Walk</button><button data-s="4">Run</button><button data-s="13">Drive</button></div>');
  let mps = 1.4;
  spd.querySelectorAll('button').forEach((b) => (b.onclick = () => { mps = +b.dataset.s; spd.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
  const clear = h('<button class="btn alt full" style="margin-top:10px">Clear route</button>');
  clear.onclick = () => { path = []; count.textContent = '0 points'; };
  const run = h(`<button class="btn full" style="margin-top:8px">${ic('globe', 18)} Walk the route</button>`);
  const stop = h('<button class="btn alt full" style="margin-top:8px">Stop</button>');
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  let running = false;
  run.onclick = async () => {
    if (path.length < 2) return toast('Add at least 2 points');
    running = true; out.textContent = 'Walking the route…';
    track(() => { running = false; });
    try {
      for (let i = 1; i < path.length && running; i++) {
        const a = path[i - 1], b = path[i], dist = haversine(a, b), steps = Math.max(1, Math.round(dist / Math.max(1, mps)));
        for (let s = 0; s <= steps && running; s++) {
          const t = s / steps, la = a.lat + (b.lat - a.lat) * t, lo = a.lon + (b.lon - a.lon) * t;
          try { await rcv('/gps', { lat: la, lon: lo }, 20000); } catch (e) { out.textContent = 'Stopped: ' + e.message; running = false; break; }
          out.textContent = `Leg ${i}/${path.length - 1} · ${fmtLatLon(la, lo)}`;
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      if (running) out.textContent = 'Route finished.';
    } finally { running = false; }
  };
  stop.onclick = async () => { running = false; try { await rcv('/gps/reset', {}, 20000); out.textContent = 'Stopped, back to real GPS.'; } catch (e) { out.textContent = '' + e.message; } };
  v.append(info, map.el, count, spd, clear, run, stop, out, h(`<div style="margin-top:12px">${warnNote('Moves the simulated location point-to-point along your route at the chosen speed, so apps see you travelling. Needs the phone cabled to the PC receiver with pymobiledevice3 (same as GPS manipulator). For your own device/testing.')}</div>`));
};

/* ---------- Injected apps: list and re-open accepted injects on a PC ---------- */
IMPL['Injected apps'] = (v) => {
  rcvSetup(v);
  const list = h('<div style="margin-top:14px"></div>');
  const load = async () => {
    list.innerHTML = '<div class="dim small">Loading…</div>';
    try {
      const r = await rcv('/injected');
      list.innerHTML = '';
      const apps = r.apps || [];
      if (!apps.length) { list.append(h('<div class="hint">No accepted injects on this PC yet</div>')); return; }
      apps.forEach((a) => {
        const row = h(`<div class="row glass" style="--h:${HUE.lab}"><span class="ri">${ic(a.exe ? 'screen' : 'folder', 18)}</span><span class="rt"><b>${esc(a.name)}</b><span>${a.exe ? 'program' : 'file'} · ${new Date((a.at || 0) * 1000).toLocaleDateString()}</span></span></div>`);
        const open = h('<button class="btn sm">Open</button>');
        open.onclick = async () => { open.disabled = true; try { const rr = await rcv('/open', { name: a.name }, 60000); notify(rr.ok ? 'Opened on PC' : 'Not opened', rr.message || '', rr.ok ? 'ok' : 'warn'); } catch (e) { toast('' + e.message); } open.disabled = false; };
        row.append(open); list.append(row);
      });
    } catch (e) { list.innerHTML = `<div class="pre glass">Could not reach the PC: ${esc(e.message)}</div>`; }
  };
  const b = h(`<button class="btn full" style="margin-top:12px">${ic('radar', 17)} Refresh list</button>`);
  b.onclick = load;
  v.append(b, list, h(`<div style="margin-top:12px">${warnNote('Lists files/apps this PC accepted from your phone. Opening a program asks for confirmation on the PC first — it never runs silently.')}</div>`));
  load();
};

/* ---------- Open a web page on the PC ---------- */
IMPL['Open page on PC'] = (v) => {
  rcvSetup(v);
  const url = h('<input placeholder="https://example.com" class="mono" inputmode="url" autocapitalize="off" style="margin-top:14px" value="https://">');
  const b = h(`<button class="btn full" style="margin-top:10px">${ic('globe', 18)} Open on the PC</button>`);
  const out = h('<div class="dim small" style="margin-top:10px"></div>');
  b.onclick = async () => { let u = url.value.trim(); if (!/^https?:\/\//.test(u)) u = 'https://' + u; out.textContent = 'Opening…'; try { await rcv('/openurl', { url: u }, 10000); out.textContent = 'Opened ' + u + ' on the PC.'; } catch (e) { out.textContent = 'Could not reach the PC: ' + e.message; } };
  v.append(url, b, out, h(`<div style="margin-top:12px">${warnNote('Opens the page in the default browser on the PC running the receiver.')}</div>`));
};
