/* Uirlis AI: a real chat. Two engines:
   1) the built-in assistant (works offline, performs real actions: maths, timers, lists, hashes, opening tools...)
   2) any Ollama / LM Studio / OpenAI-compatible server on your network or computer (free-form chat and all AI tools). */
const tauriCore = () => window.__TAURI__?.core;
async function httpReq(method, url, headers = {}, body = null, timeout = 60000) {
  const t = tauriCore();
  if (t && /^http:\/\//i.test(url)) return t.invoke('http_request', { method, url, headers: Object.entries(headers), body, timeoutMs: timeout });
  const ctl = new AbortController(), id = setTimeout(() => ctl.abort(), timeout);
  try { const r = await fetch(url, { method, headers, body, signal: ctl.signal }); return { status: r.status, body: await r.text() }; } finally { clearTimeout(id); }
}
const aiCfg = () => (S.ai = S.ai || { url: '', model: '', style: 'ollama' });
const aiReady = () => !!(aiCfg().url && aiCfg().model);
async function askModel(messages) {
  const a = aiCfg(); if (!aiReady()) throw new Error('NOSERVER');
  const base = a.url.replace(/\/+$/, ''), openai = a.style === 'openai';
  const r = await httpReq('POST', base + (openai ? '/v1/chat/completions' : '/api/chat'), { 'Content-Type': 'application/json' }, JSON.stringify({ model: a.model, messages, stream: false }), 240000);
  if (r.status >= 400) throw new Error(`Server replied ${r.status}: ${r.body.slice(0, 160)}`);
  const j = JSON.parse(r.body); return (openai ? j.choices?.[0]?.message?.content : j.message?.content) || '(empty reply)';
}
async function listModels() {
  const a = aiCfg(), base = a.url.replace(/\/+$/, ''), openai = a.style === 'openai';
  const r = await httpReq('GET', base + (openai ? '/v1/models' : '/api/tags'), {}, null, 12000);
  if (r.status >= 400) throw new Error('Server replied ' + r.status);
  const j = JSON.parse(r.body); return openai ? (j.data || []).map((m) => m.id) : (j.models || []).map((m) => m.name);
}

/* ---------- built-in assistant ---------- */
const HELP = `I can do these right now, no internet or model needed:

• Maths: "5 km in miles", "20% of 340", "sqrt(144)+3^2"
• Timers: "timer 5 minutes"
• Lists: "add milk to shopping list", "add call mum to todo", "note: buy a gift"
• Dice and choices: "roll 2d6", "flip a coin", "pick pizza, tacos, sushi"
• Generators: "password 20", "uuid", "random number 1 to 100"
• Text: "sha256 hello", "md5 hello", "base64 hello", "decode base64 aGVsbG8=", "reverse hello", "uppercase hi", "morse sos", "rot13 hello", "count words ..."
• Dates: "time in tokyo", "days until 25 dec 2026", "what's the date"
• Online: "weather", "my ip", "convert 100 usd to eur"
• Tools: "open nfc reader", "open calculator"

For free-form questions, connect a model under AI → Models (Ollama or LM Studio on your computer).`;
const TZ = { tokyo: 'Asia/Tokyo', london: 'Europe/London', dublin: 'Europe/Dublin', paris: 'Europe/Paris', berlin: 'Europe/Berlin', 'new york': 'America/New_York', 'los angeles': 'America/Los_Angeles', chicago: 'America/Chicago', sydney: 'Australia/Sydney', delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', dubai: 'Asia/Dubai', singapore: 'Asia/Singapore', beijing: 'Asia/Shanghai', moscow: 'Europe/Moscow', 'sao paulo': 'America/Sao_Paulo', toronto: 'America/Toronto', cairo: 'Africa/Cairo', lagos: 'Africa/Lagos', seoul: 'Asia/Seoul', madrid: 'Europe/Madrid', rome: 'Europe/Rome' };
const JOKES = ['Why do programmers prefer dark mode? Because light attracts bugs.', 'There are 10 kinds of people: those who understand binary and those who don’t.', 'A SQL query walks into a bar, sees two tables and asks: can I join you?', 'I would tell you a UDP joke, but you might not get it.', 'Why did the developer go broke? He used up all his cache.', 'It works on my machine. Then we’ll ship your machine.'];
const LISTS = { shopping: ['shop', 'shopping list'], packing: ['pack', 'packing list'], wish: ['wish', 'wishlist'], gift: ['gifts', 'gift ideas'], reading: ['read', 'reading list'] };
function findTool(q) {
  q = L(q).replace(/^(the|my)\s+/, '').replace(/\s+(tool|app|screen|page)$/, '').trim(); if (!q) return null;
  let best = null, bs = 0;
  for (const r of Object.values(REG)) { if (r.id.startsWith('w:')) continue; const n = L(r.name).replace(/^ai /, ''); let s = n === q ? 100 : n.startsWith(q) ? 80 : n.includes(q) ? 60 : q.split(' ').every((w) => n.includes(w)) ? 40 : 0; if (s && /^[tl]:/.test(r.id) && IMPL[r.name]) s += 5; if (s > bs) { bs = s; best = r.id; } }
  return best;
}
const dnum = (s) => (/^\d+$/.test(s) ? +s : null);
async function assist(raw) {
  const t = raw.trim(), s0 = t.toLowerCase().replace(/[?.]+$/, ''), s = /\d!+$/.test(s0) ? s0 : s0.replace(/!+$/, ''); let m;
  if (!s) return null;
  if (/^(help|what can you do|commands|how do you work)/.test(s)) return HELP;
  if (/^(hi|hello|hey|yo|sup)\b/.test(s)) return 'Hi! Ask me to do something, like "timer 10 minutes", "5 km in miles" or "open NFC reader". Say "help" to see everything I can do.';
  if (/^(thanks|thank you|cheers)/.test(s)) return 'Any time.';
  if ((m = s.match(/^(?:open|go to|launch|show me|show)\s+(.+)$/))) { const id = findTool(m[1]); if (id) { setTimeout(() => REG[id].open(), 450); return `Opening ${REG[id].name}.`; } return `I couldn't find a tool called "${m[1]}". Try the Tools or Lab tab, or search by a shorter name.`; }
  if ((m = t.match(/^add\s+(.+?)\s+to\s+(?:my\s+|the\s+)?(shopping|packing|wish|gift|reading)(?:\s*list|\s+ideas)?$/i))) { const k = LISTS[m[2].toLowerCase()]; (S.lists[k[0]] = S.lists[k[0]] || []).unshift({ t: m[1], at: Date.now() }); save(); return `Added "${m[1]}" to your ${k[1]}.`; }
  if ((m = t.match(/^(?:add|remind me to|todo:?)\s+(.+?)(?:\s+to\s+(?:my\s+|the\s+)?(?:to-?do|todo|tasks?)(?:\s*list)?)?$/i)) && /to-?do|tasks?|^todo|^remind me/i.test(t)) { S.todos.unshift({ t: m[1], d: 0 }); save(); return `Added "${m[1]}" to your to-do list. (Uirlis can't send notifications while closed, so it won't ping you.)`; }
  if ((m = t.match(/^(?:note|remember|save note|jot)\s*:?\s+(.+)$/i))) { S.notes = (S.notes ? S.notes + '\n' : '') + m[1]; save(); return 'Saved to Notes.'; }
  if (/^(?:what'?s on |show |list )?(?:my )?(?:to-?do'?s?|tasks)(?: list)?$/.test(s)) { const o = S.todos.filter((x) => !x.d); return o.length ? 'Open tasks:\n' + o.map((x) => '• ' + x.t).join('\n') : 'Nothing on your to-do list.'; }
  if ((m = s.match(/^(?:set\s+(?:a\s+)?)?(?:timer|countdown)(?:\s+for)?\s+(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?)$/))) { const n = +m[1], u = m[2][0], ms = n * (u === 'h' ? 3600000 : u === 'm' ? 60000 : 1000); setTimeout(() => { toast('Timer finished'); chatPush?.('ai', `Your ${m[1]} ${m[2]} timer is done.`); try { const c = ctxA(), o = c.createOscillator(), g = c.createGain(); g.gain.value = .15; o.connect(g).connect(c.destination); o.start(); setTimeout(() => o.stop(), 1500); } catch {} }, ms); return `Timer set for ${m[1]} ${m[2]}. Keep Uirlis open; iOS pauses it in the background.`; }
  if ((m = s.match(/^roll\s+(?:a\s+)?(\d*)d(\d+)$/)) || s === 'roll a die' || s === 'roll dice' || s === 'roll') { const n = m ? +(m[1] || 1) : 1, d = m ? +m[2] : 6; if (n > 100 || d < 2) return 'Try something like "roll 2d6".'; const r = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * d)); return `${r.join(' + ')}${n > 1 ? ' = ' + r.reduce((a, x) => a + x, 0) : ''}  (${n}d${d})`; }
  if (/^(flip|toss)\s+(a\s+)?coin/.test(s)) return Math.random() < .5 ? 'Heads' : 'Tails';
  if ((m = s.match(/^(?:pick|choose|decide)(?:\s+between)?\s+(.+)$/)) && /,| or /.test(m[1])) { const o = m[1].split(/\s*,\s*|\s+or\s+/).filter(Boolean); return `I pick: ${o[Math.floor(Math.random() * o.length)]}`; }
  if ((m = s.match(/^random(?:\s+number)?(?:\s+between)?\s+(-?\d+)\s*(?:to|and|-)\s*(-?\d+)$/))) { const a = +m[1], b = +m[2]; return String(a + Math.floor(Math.random() * (b - a + 1))); }
  if ((m = s.match(/^(?:password|passwd)(?:\s+(\d+))?$/)) || /^generate (?:a )?password/.test(s)) { const n = Math.min(64, Math.max(6, +(m && m[1]) || 20)), cs = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_'; return [...crypto.getRandomValues(new Uint32Array(n))].map((x) => cs[x % cs.length]).join(''); }
  if (/^(uuid|guid)$/.test(s) || /^generate (?:a )?uuid/.test(s)) return crypto.randomUUID();
  if ((m = t.match(/^(sha-?256|sha-?1|sha-?512|md5)\s+(.+)$/i))) { const a = m[1].toLowerCase().replace('-', ''); return a === 'md5' ? md5(m[2]) : sha(a === 'sha256' ? 'SHA-256' : a === 'sha1' ? 'SHA-1' : 'SHA-512', m[2]); }
  if ((m = t.match(/^decode base64\s+(.+)$/i))) { try { return decodeURIComponent(escape(atob(m[1].trim()))); } catch { return 'That is not valid Base64.'; } }
  if ((m = t.match(/^(?:encode )?base64\s+(.+)$/i))) return btoa(unescape(encodeURIComponent(m[1])));
  if ((m = t.match(/^reverse\s+(.+)$/i))) return [...m[1]].reverse().join('');
  if ((m = t.match(/^(?:uppercase|upper)\s+(.+)$/i))) return m[1].toUpperCase();
  if ((m = t.match(/^(?:lowercase|lower)\s+(.+)$/i))) return m[1].toLowerCase();
  if ((m = t.match(/^slugify\s+(.+)$/i))) return m[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if ((m = t.match(/^rot13\s+(.+)$/i))) return m[1].replace(/[a-z]/gi, (c) => String.fromCharCode(((c.charCodeAt(0) - (c <= 'Z' ? 65 : 97) + 13) % 26) + (c <= 'Z' ? 65 : 97)));
  if ((m = t.match(/^morse\s+(.+)$/i))) return m[1].toLowerCase().split(/\s+/).map((w) => [...w].map((c) => MORSE[c] || '').join(' ')).join(' / ');
  if ((m = t.match(/^(?:count words|word count)\s+(.+)$/i))) return `${m[1].trim().split(/\s+/).length} words, ${m[1].length} characters`;
  if ((m = s.match(/^(?:what(?:'s| is) the )?time(?: now)?(?: in (.+))?$/)) || /^what time is it/.test(s)) { const c = m && m[1]; const tz = c ? TZ[c.trim()] : null; if (c && !tz) return `I don't know the time zone for "${c}". I know: ${Object.keys(TZ).join(', ')}.`; return `${new Date().toLocaleTimeString([], { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit', weekday: 'short' })}${c ? ' in ' + c : ''}`; }
  if (/^(?:what(?:'s| is) )?(?:the )?(?:date|day)(?: today)?$/.test(s) || s === 'today') return new Date().toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  if ((m = t.match(/^days (?:until|to|till)\s+(.+)$/i))) { const d = new Date(m[1]); if (isNaN(d)) return `I couldn't read "${m[1]}" as a date. Try "25 dec 2026".`; const n = Math.ceil((d - new Date()) / 864e5); return n >= 0 ? `${n} days until ${d.toDateString()}.` : `${-n} days since ${d.toDateString()}.`; }
  if (/^(?:tell me )?a joke$/.test(s)) return JOKES[Math.floor(Math.random() * JOKES.length)];
  if (s === 'weather' || /^(?:what'?s )?the weather/.test(s) || /^weather (?:now|today|here)/.test(s)) return new Promise((res) => navigator.geolocation.getCurrentPosition(async (p) => { try { const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current=temperature_2m,apparent_temperature,wind_speed_10m,precipitation`)).json(); res(`${Math.round(j.current.temperature_2m)}°C, feels like ${Math.round(j.current.apparent_temperature)}°C, wind ${Math.round(j.current.wind_speed_10m)} km/h, rain ${j.current.precipitation} mm.`); } catch (e) { res('Weather lookup failed: ' + e.message); } }, () => res('I need location access for that. Allow it for Uirlis and ask again.'), { timeout: 12000 }));
  if (/^(?:what'?s )?my (?:public )?ip/.test(s)) { try { const j = await (await fetch('https://ipwho.is/')).json(); return `${j.ip} (${j.city}, ${j.country}, ${j.connection?.isp || ''})`; } catch (e) { return 'Lookup failed: ' + e.message; } }
  if ((m = s.match(/^(?:convert\s+)?(\d+(?:\.\d+)?)\s*([a-z]{3})\s+(?:to|in)\s+([a-z]{3})$/)) && !UNITS[m[2]] ) { try { const r = await fetch(`https://api.frankfurter.app/latest?amount=${m[1]}&from=${m[2].toUpperCase()}&to=${m[3].toUpperCase()}`); if (!r.ok) return 'Unknown currency code.'; const j = await r.json(); return `${m[1]} ${j.base} = ${Object.entries(j.rates).map(([k, x]) => fx(x, 2) + ' ' + k)}`; } catch (e) { return 'Rate lookup failed: ' + e.message; } }
  const cleaned = s.replace(/^(?:what(?:'s| is)|calculate|calc|convert|how much is|compute|solve)\s+/, '').replace(/\s*=\s*\??$/, '').replace(/\s+plus\s+/g, ' + ').replace(/\s+minus\s+/g, ' - ').replace(/\s+(?:times|multiplied by)\s+/g, ' * ').replace(/\s+(?:divided by|over)\s+/g, ' / ').replace(/\s+squared$/, '^2');
  if (/\d/.test(cleaned)) { const r = calc(cleaned); if (r && r !== 'Error') return `${cleaned} = ${r}`; if (/^[\d\s+\-*/().,^%!a-z]+$/.test(cleaned) && /(sqrt|sin|cos|tan|log|ln|abs|pi|exp|!|\^)/.test(cleaned)) { try { return `${cleaned} = ${fx(sci(cleaned), 10)}`; } catch {} } }
  return null;
}

/* ---------- chat ---------- */
let chatPush = null;
const SYS = 'You are Uirlis, a concise assistant inside a phone toolbox app. Answer briefly and clearly. Use plain text.';
const fmtMsg = (s) => esc(s).replace(/```([\s\S]*?)```/g, '<div class="pre" style="margin:6px 0">$1</div>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<span class="mono">$1</span>').replace(/\n/g, '<br>');
function aiChat(v) {
  S.chat = S.chat || []; v.className = 'chatmode';
  const wrap = h(`<div class="chatwrap"><div class="chatbar"><span class="dim small" id="eng"></span><button class="dim small" id="clr">Clear</button></div><div class="msgs"></div><div class="inrow"><input id="ci" placeholder="Message Uirlis" enterkeyhint="send" autocomplete="off" autocorrect="on"><button class="btn" style="flex:none;padding:0 18px">${ic('next', 18)}</button></div></div>`);
  const msgs = $('.msgs', wrap), inp = $('#ci', wrap);
  $('#eng', wrap).textContent = aiReady() ? `Model: ${aiCfg().model}` : 'Built-in assistant (say "help")';
  const draw = (m) => { const e = h(`<div class="msg ${m.r === 'me' ? 'me' : 'glass'}">${fmtMsg(m.t)}</div>`); msgs.append(e); msgs.scrollTop = msgs.scrollHeight; return e; };
  if (!S.chat.length) S.chat.push({ r: 'ai', t: aiReady() ? `Connected to ${aiCfg().model}. Ask anything, or say "help" for built-in actions.` : 'Hi, I’m the built-in Uirlis assistant. I can do real things offline: maths, timers, lists, hashes, opening tools and more. Say "help" to see them. Connect a model under AI → Models for free-form chat.' });
  S.chat.forEach(draw);
  chatPush = (r, t) => { S.chat.push({ r, t }); save(); draw({ r, t }); };
  $('#clr', wrap).onclick = () => { S.chat = []; save(); render(); };
  let busy = false;
  const send = async () => {
    const text = inp.value.trim(); if (!text || busy) return; busy = true; inp.value = '';
    S.chat.push({ r: 'me', t: text }); draw({ r: 'me', t: text });
    const typing = h('<div class="msg glass dim">Thinking…</div>'); msgs.append(typing); msgs.scrollTop = msgs.scrollHeight;
    let reply;
    try {
      reply = await assist(text);
      if (reply == null) {
        if (aiReady()) { const hist = S.chat.slice(-12).map((m) => ({ role: m.r === 'me' ? 'user' : 'assistant', content: m.t })); reply = await askModel([{ role: 'system', content: SYS }, ...hist]); }
        else reply = 'I don’t know how to do that yet. The built-in assistant handles actions like maths, timers, lists, hashes and opening tools (say "help").\nFor open-ended questions, connect a model: AI → Models.';
      }
    } catch (e) { reply = e.message === 'NOSERVER' ? 'No model connected.' : `Couldn’t reach the model: ${e.message}\nCheck the server address under AI → Models.`; }
    typing.remove(); S.chat.push({ r: 'ai', t: String(reply) }); S.chat = S.chat.slice(-60); save(); draw({ r: 'ai', t: String(reply) }); busy = false; inp.focus();
  };
  wrap.lastChild.lastChild.onclick = send; inp.onkeydown = (e) => e.key === 'Enter' && send();
  v.append(wrap); track(() => (chatPush = null)); setTimeout(() => (msgs.scrollTop = msgs.scrollHeight), 50);
}

/* ---------- models / server ---------- */
function aiModels(v) {
  const a = aiCfg();
  v.append(h(`<div class="card glass hero"><h3>${ic('cpu', 20)} Connect a model</h3><div class="dim small">Uirlis can chat with a model running on your own computer, with nothing leaving your network. Install <b>Ollama</b> or <b>LM Studio</b> on your PC, start its server, and enter its address here.</div></div>`));
  const url = h(`<input placeholder="http://192.168.1.20:11434" value="${esc(a.url)}" autocapitalize="off" autocorrect="off">`), st = h('<select><option value="ollama">Ollama (port 11434)</option><option value="openai">OpenAI-compatible (LM Studio port 1234)</option></select>'), out = h('<div class="dim small" style="margin-top:10px"></div>'), chips = h('<div class="chips" style="margin-top:10px"></div>'), t = h('<button class="btn full" style="margin-top:12px">Test connection and list models</button>');
  st.value = a.style;
  t.onclick = async () => { a.url = url.value.trim(); a.style = st.value; save(); out.textContent = 'Connecting…'; chips.innerHTML = ''; try { const ms = await listModels(); out.textContent = ms.length ? 'Connected. Choose a model:' : 'Connected, but no models installed. Run "ollama pull llama3.2" on your computer.'; ms.forEach((m) => { const c = h(`<button class="chip glass ${m === a.model ? 'on' : ''}">${esc(m)}</button>`); c.onclick = () => { a.model = m; save(); chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); toast('Using ' + m); }; chips.append(c); }); } catch (e) { out.textContent = 'Could not connect: ' + e.message + '. Check the address, that the server is running, and that the phone is on the same Wi-Fi.'; } };
  v.append(h('<div class="dim small" style="margin:14px 2px 5px">Server address</div>'), url, h('<div class="dim small" style="margin:12px 2px 5px">Type</div>'), st, t, out, chips);
  if (a.model) v.append(h(`<div class="card glass" style="margin-top:14px">Active model: <b>${esc(a.model)}</b></div>`));
  v.append(h('<div class="sec">Tips</div>'), h(`<div class="warn" style="margin-bottom:8px">${ic('warn', 16)}<span>Ollama: run <span class="mono">OLLAMA_HOST=0.0.0.0 ollama serve</span> so your phone can reach it, then <span class="mono">ollama pull llama3.2</span>.</span></div>`), h(`<div class="warn">${ic('warn', 16)}<span>LM Studio: start the Local Server and enable "Serve on local network". iOS will ask permission for local network access the first time.</span></div>`), h('<div class="sec">On-device models</div>'), h('<div class="dim small">Running a model inside the phone itself is planned but not built yet, so there is nothing to download here.</div>'));
}

/* ---------- AI tools ---------- */
const sentLex = { good: 1, great: 2, love: 2, excellent: 2, happy: 1, amazing: 2, nice: 1, best: 2, wonderful: 2, awesome: 2, like: 1, fun: 1, bad: -1, terrible: -2, hate: -2, awful: -2, sad: -1, worst: -2, poor: -1, angry: -1, boring: -1, horrible: -2, disappointing: -1 };
const STOP = new Set('the a an and or but of to in on at for with is are was were be been it this that as by from not have has had you your we they he she i my our their so if then than which who what when where how'.split(' '));
const sentences = (t) => t.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [t];
const words = (t) => (t.toLowerCase().match(/[a-z']{3,}/g) || []).filter((w) => !STOP.has(w));
const freq = (t) => { const f = {}; words(t).forEach((w) => (f[w] = (f[w] || 0) + 1)); return f; };
const OFFLINE = {
  'Summarise': (t) => { const f = freq(t), ss = sentences(t), sc = ss.map((s, i) => [i, words(s).reduce((a, w) => a + (f[w] || 0), 0) / (words(s).length || 1)]); return sc.sort((a, b) => b[1] - a[1]).slice(0, Math.max(1, Math.ceil(ss.length / 4))).sort((a, b) => a[0] - b[0]).map(([i]) => ss[i].trim()).join(' '); },
  'Keyword extraction': (t) => Object.entries(freq(t)).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w, n]) => `${w} (${n})`).join('\n'),
  'Sentiment': (t) => { const ws = t.toLowerCase().match(/[a-z']+/g) || [], s = ws.reduce((a, w) => a + (sentLex[w] || 0), 0); return `${s > 0 ? 'Positive' : s < 0 ? 'Negative' : 'Neutral'} (score ${s})`; },
  'Token counter': (t) => `About ${Math.ceil(t.length / 4)} tokens (${t.length} characters, ${(t.match(/\S+/g) || []).length} words)`,
  'Name generator': () => { const a = ['Swift', 'Silver', 'Quiet', 'Bright', 'Misty', 'Golden', 'Brave', 'Lunar', 'Crimson', 'Velvet'], b = ['Fox', 'River', 'Harbor', 'Falcon', 'Meadow', 'Ember', 'Willow', 'Comet', 'Anchor', 'Orchid']; return Array.from({ length: 10 }, () => a[Math.floor(Math.random() * 10)] + ' ' + b[Math.floor(Math.random() * 10)]).join('\n'); },
  'Prompt library': () => ['Explain {topic} like I am 12.', 'Give me 5 pros and cons of {idea}.', 'Rewrite this to be shorter and friendlier: {text}', 'Act as a code reviewer and list bugs in: {code}', 'Make a 7-day study plan for {subject}.', 'Summarise this in three bullets: {text}', 'Turn these notes into a clear email: {notes}', 'List questions I should ask before {decision}.'].join('\n\n'),
  'Task breakdown': (t) => `Steps for "${t.trim()}":\n1. Define what done looks like\n2. List what you need\n3. Do the smallest first step now\n4. Schedule the rest\n5. Review and adjust`,
  'Shorten / expand': (t) => sentences(t).slice(0, 2).join(' ').trim(),
};
function aiTool(v, name) {
  const cat = Object.entries(AI_TOOLS).find(([, [, l]]) => l.includes(name)), off = OFFLINE[name];
  v.append(h(`<div class="card glass hero"><h3>${ic(cat ? cat[1][0] : 'ai', 20)} ${esc(name)}</h3><div class="dim small">${off ? 'Works offline. With a connected model it gives richer results.' : aiReady() ? `Runs on ${esc(aiCfg().model)}.` : 'Needs a model. Connect one under AI → Models.'}</div></div>`));
  const t = h(`<textarea rows="7" placeholder="Input for ${esc(name)}"></textarea>`), o = h('<div class="pre glass" style="margin-top:12px">Result appears here.</div>'), b = h('<button class="btn full" style="margin-top:12px">Run</button>'), cp = h('<button class="btn alt full" style="margin-top:8px">Copy result</button>');
  b.onclick = async () => { const input = t.value.trim(); if (!input && name !== 'Name generator' && name !== 'Prompt library') return toast('Enter some input first'); o.textContent = 'Working…'; try { if (aiReady()) o.textContent = await askModel([{ role: 'system', content: `You are the "${name}" tool inside the Uirlis app (category: ${cat ? cat[0] : 'AI'}). Perform exactly that task on the user's input. Reply with only the result, no preamble.` }, { role: 'user', content: input }]); else if (off) o.textContent = off(input); else { o.textContent = 'No model connected. Open AI → Models to connect Ollama or LM Studio.'; } } catch (e) { o.textContent = 'Error: ' + e.message; } };
  cp.onclick = () => copyTxt(o.textContent); v.append(t, b, o, cp);
}

/* ---------- AI home (overrides the placeholder in app.js) ---------- */
function vAI(v) {
  if (route.sub === 'chat') return aiChat(v);
  if (route.sub === 'models') return aiModels(v);
  if (route.sub === 'cat') { const [i, l] = AI_TOOLS[route.cat]; l.forEach((n) => v.append(rowEl('ai', n, i, route.cat))); return; }
  if (route.sub === 'tool') return aiTool(v, route.name);
  const total = Object.values(AI_TOOLS).reduce((a, [, l]) => a + l.length, 0);
  v.append(h(`<div class="card glass hero"><h3>${ic('ai', 20)} Uirlis AI</h3><div class="dim small">${aiReady() ? `Connected to <b style="color:var(--text)">${esc(aiCfg().model)}</b>. All ${total} AI tools are live.` : `Built-in assistant is ready. Connect a model to unlock free-form chat and all ${total} AI tools; ${Object.keys(OFFLINE).length} already work offline.`}</div></div>`));
  const r = h('<div class="flex"><button class="btn">Open chat</button><button class="btn alt">Models</button></div>'); r.children[0].onclick = () => go({ tab: 'ai', sub: 'chat' }); r.children[1].onclick = () => go({ tab: 'ai', sub: 'models' });
  v.append(r, h('<div class="sec">AI tools</div>')); catGrid(v, 'ai');
}
