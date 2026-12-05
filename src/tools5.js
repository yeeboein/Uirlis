/* Uirlis tools, part 5: Netcat and a public CVE lookup.
   Everything here is for gear and networks you own, or have explicit permission to test. */

/* ---------- Network: Netcat (raw TCP/UDP), for your own servers and tools ---------- */
IMPL['Netcat'] = (v) => {
  const proto = h('<div class="seg glass"><button class="on" data-p="tcp">TCP</button><button data-p="udp">UDP</button></div>');
  const host = h('<input placeholder="Host or IP" class="mono" autocapitalize="off" style="margin-top:10px" value="192.168.1.1">');
  const port = h('<input type="number" placeholder="Port" value="80" style="margin-top:8px">');
  const data = h('<textarea rows="3" placeholder="Bytes to send (plain text; \\r\\n and \\n become real line breaks)" style="margin-top:8px"></textarea>');
  const out = h('<div class="pre glass" style="margin-top:12px;max-height:260px;overflow:auto">Response appears here</div>');
  const b = h('<button class="btn full" style="margin-top:10px">Send</button>');
  let p = 'tcp';
  proto.querySelectorAll('button').forEach((x) => (x.onclick = () => { p = x.dataset.p; proto.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === x)); }));
  b.onclick = async () => {
    if (!hasNative()) return toast('Works in the installed app');
    const payload = [...new TextEncoder().encode(data.value.replace(/\\r/g, '\r').replace(/\\n/g, '\n'))];
    out.textContent = 'Sending…';
    try {
      const resp = p === 'tcp'
        ? await nat('tcp_send', { host: host.value.trim(), port: +port.value, data: payload, waitMs: 4000 })
        : await nat('udp_send', { host: host.value.trim(), port: +port.value, data: payload, waitMs: 2500 });
      const bytes = new Uint8Array(resp);
      const text = new TextDecoder().decode(bytes).replace(/[^\x20-\x7e\r\n\t]/g, '.');
      out.textContent = bytes.length ? `${bytes.length} bytes back:\n\n${text}` : '(no reply, or the socket was closed)';
    } catch (e) { out.textContent = 'Error: ' + e; }
  };
  v.append(proto, host, port, data, b, out, h(`<div style="margin-top:12px">${warnNote('A general-purpose TCP/UDP client, like netcat. Only use it against your own servers or ones you have permission to test.')}</div>`));
  if (!hasNative()) needApp(v);
};

/* ---------- CVE lookup: public NVD database, read-only ---------- */
form(['CVE lookup'], [I_('q', 'CVE ID or keyword', 'CVE-2021-44228')], async (g, out) => {
  const q = g('q').trim(); if (!q) return 'Enter a CVE ID (CVE-2021-44228) or a product keyword';
  out.textContent = 'Searching the NVD…';
  const url = /^CVE-\d{4}-\d{4,}$/i.test(q)
    ? `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(q.toUpperCase())}`
    : `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(q)}&resultsPerPage=10`;
  const r = await fetch(url);
  if (!r.ok) return `NVD replied ${r.status}. It rate-limits anonymous requests; wait a moment and try again.`;
  const j = await r.json();
  const items = j.vulnerabilities || [];
  if (!items.length) return 'No results';
  return items.map(({ cve }) => {
    const desc = (cve.descriptions.find((d) => d.lang === 'en') || cve.descriptions[0] || {}).value || '';
    const m = cve.metrics || {};
    const sev = (m.cvssMetricV31 || m.cvssMetricV30 || m.cvssMetricV2 || [])[0];
    const score = sev ? `${sev.cvssData.baseScore} ${sev.cvssData.baseSeverity || ''}` : 'n/a';
    return `${cve.id}  (CVSS ${score})\nPublished ${cve.published?.slice(0, 10)}\n${desc}`;
  }).join('\n\n');
}, { btn: 'Search', auto: false });
