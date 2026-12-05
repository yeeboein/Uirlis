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
  const copy = h('<button>Copy</button>'), share = h('<button>Share</button>'), osm = h('<button>Open map</button>');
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
  osm.onclick = () => { if (last) openURL(`https://www.openstreetmap.org/?mlat=${last.latitude}&mlon=${last.longitude}#map=16/${last.latitude}/${last.longitude}`); };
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
  v.append(info, map.el, coords, inRow, set, reset, out,
    h(`<div style="margin-top:12px">${warnNote('This uses Apple\'s own developer "simulate location" feature, driven over USB by the receiver (pip install pymobiledevice3). Plug the phone into the PC running the receiver and trust it. iOS 17+ needs the receiver started with admin/sudo for the tunnel. It changes the location every app on the phone sees — use it on your own device, for testing. Tap Stop to return to the real GPS (unplugging or rebooting also clears it).')}</div>`));
};
alias(['Location spoofer', 'Mock location', 'Fake GPS'], 'GPS manipulator');
