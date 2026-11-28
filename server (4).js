// دردشتي - سيرفر محادثات بدون أي مكتبات خارجية، يشتغل على أي استضافة Node
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PAGE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>دردشتي</title>
<style>
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
  font-family: "Segoe UI", "Noto Kufi Arabic", Tahoma, Arial, sans-serif;
  background: #efeae2;
  color: #111b21;
}
.hidden { display: none !important; }
.app { max-width: 720px; margin: 0 auto; height: 100dvh; display: flex; flex-direction: column; background: #efeae2; box-shadow: 0 0 24px rgba(0,0,0,0.12); }

/* Join screen */
.join-screen { flex: 1; display: flex; align-items: center; justify-content: center; padding: 24px; background: #008069; }
.join-card { background: #fff; border-radius: 16px; padding: 32px 24px; width: 100%; max-width: 340px; text-align: center; }
.join-logo { font-size: 28px; font-weight: 700; color: #008069; margin-bottom: 8px; }
.join-sub { color: #667781; font-size: 14px; margin: 0 0 18px; }
.join-input { width: 100%; border: 1px solid #d1d7db; border-radius: 999px; padding: 12px 16px; font-size: 15px; margin-bottom: 12px; text-align: center; }
.join-btn { width: 100%; border: 0; border-radius: 999px; background: #008069; color: #fff; padding: 12px; font-size: 15px; font-weight: 600; cursor: pointer; }
.join-error { color: #ed313e; font-size: 12px; min-height: 16px; margin: 8px 0 0; }

/* Chat */
.chat { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.chat-roombar { display: flex; align-items: center; gap: 10px; padding: 12px 14px; background: #008069; color: #fff; }
.chat-room-main { display: flex; flex-direction: column; }
.chat-room-name { font-weight: 600; font-size: 16px; }
.chat-room-status { font-size: 12px; opacity: 0.85; }
.chat-messages { flex: 1; overflow-y: auto; padding: 16px 12px; display: flex; flex-direction: column; gap: 6px; }
.chat-bubble { max-width: 78%; align-self: flex-start; background: #fff; border-radius: 10px; border-start-start-radius: 2px; padding: 6px 10px 4px; box-shadow: 0 1px 1px rgba(0,0,0,0.08); display: flex; flex-direction: column; }
.chat-bubble.is-me { align-self: flex-end; background: #d9fdd3; border-start-start-radius: 10px; border-start-end-radius: 2px; }
.chat-bubble-name { font-size: 12px; font-weight: 600; color: #2a7f8e; margin-bottom: 1px; }
.chat-bubble-text { font-size: 15px; line-height: 1.45; overflow-wrap: anywhere; }
.chat-bubble-meta { font-size: 10px; color: #667781; align-self: flex-end; margin-top: 2px; display: flex; gap: 3px; }
.chat-ticks.is-read { color: #53bdeb; }
.chat-notice { align-self: center; background: #fdf3c6; color: #667781; font-size: 12px; border-radius: 8px; padding: 5px 12px; margin: 4px 0; }
.chat-typingbar { padding: 2px 14px 6px; font-size: 12px; color: #667781; }
.chat-composer { display: flex; gap: 8px; padding: 8px 10px; background: #f0f2f5; }
.chat-input { flex: 1; min-width: 0; border: 1px solid #d1d7db; border-radius: 999px; padding: 11px 14px; font-size: 15px; background: #fff; }
.chat-send { border: 0; border-radius: 999px; background: #008069; color: #fff; padding: 0 18px; font-size: 15px; cursor: pointer; min-height: 42px; }
.chat-attach { border: 0; border-radius: 999px; background: transparent; color: #667781; font-size: 20px; cursor: pointer; min-height: 42px; padding: 0 10px; }
.chat-image { max-width: 220px; max-height: 260px; border-radius: 8px; display: block; cursor: pointer; }
.chat-file-link { color: #0b6e63; font-size: 14px; text-decoration: none; overflow-wrap: anywhere; }

</style>
</head>
<body>
<div class="app">

  <div class="join-screen" id="joinScreen">
    <div class="join-card">
      <div class="join-logo">دردشتي</div>
      <p class="join-sub">محادثة حية بين الناس، زي واتساب. اكتب اسمك وادخل.</p>
      <input id="nameInput" class="join-input" type="text" maxlength="24" placeholder="اسمك" autocomplete="off">
      <button id="joinBtn" class="join-btn" type="button">ادخل المحادثة</button>
      <p class="join-error" id="joinError"></p>
    </div>
  </div>

  <div class="chat hidden" id="chatScreen">
    <div class="chat-roombar">
      <span class="chat-room-main">
        <span class="chat-room-name">دردشتي</span>
        <span class="chat-room-status" id="presence">جاري الاتصال…</span>
      </span>
    </div>
    <div class="chat-messages" id="messages"></div>
    <div class="chat-typingbar hidden" id="typingBar"><span id="typingText"></span></div>
    <div class="chat-composer">
      <button class="chat-attach" id="attachBtn" type="button" aria-label="ارفق ملف">📎</button>
      <input class="chat-input" id="msgInput" type="text" maxlength="1000" placeholder="اكتب رسالة" autocomplete="off">
      <button class="chat-send" id="sendBtn" type="button" aria-label="ابعت">➤</button>
      <input id="fileInput" type="file" class="hidden">
    </div>
  </div>

</div>
<script>
(function () {
  const joinScreen = document.getElementById('joinScreen');
  const chatScreen = document.getElementById('chatScreen');
  const nameInput = document.getElementById('nameInput');
  const joinBtn = document.getElementById('joinBtn');
  const joinError = document.getElementById('joinError');
  const messagesEl = document.getElementById('messages');
  const msgInput = document.getElementById('msgInput');
  const sendBtn = document.getElementById('sendBtn');
  const attachBtn = document.getElementById('attachBtn');
  const fileInput = document.getElementById('fileInput');
  const presenceEl = document.getElementById('presence');
  const typingBar = document.getElementById('typingBar');
  const typingText = document.getElementById('typingText');

  let ws = null;
  let myName = '';
  let typingTimer = null;
  let typingHideTimer = null;

  function fmtTime(iso) {
    const d = new Date(iso);
    let h = d.getHours();
    const m = d.getMinutes().toString().padStart(2, '0');
    const suffix = h < 12 ? 'ص' : 'م';
    h = h % 12;
    if (h === 0) h = 12;
    return h + ':' + m + ' ' + suffix;
  }

  function scrollDown() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addNotice(text) {
    const el = document.createElement('div');
    el.className = 'chat-notice';
    el.textContent = text;
    messagesEl.appendChild(el);
    scrollDown();
  }

  function addMessage(m) {
    const mine = m.name === myName;
    const el = document.createElement('div');
    el.className = 'chat-bubble' + (mine ? ' is-me' : '');
    if (!mine) {
      const name = document.createElement('span');
      name.className = 'chat-bubble-name';
      name.textContent = m.name;
      el.appendChild(name);
    }
    if (m.file) {
      if (m.file.mime && m.file.mime.indexOf('image/') === 0) {
        const img = document.createElement('img');
        img.className = 'chat-image';
        img.src = m.file.url;
        img.alt = m.file.name || 'صورة';
        img.loading = 'lazy';
        img.addEventListener('click', () => window.open(m.file.url, '_blank'));
        el.appendChild(img);
      } else {
        const link = document.createElement('a');
        link.className = 'chat-file-link';
        link.href = m.file.url;
        link.target = '_blank';
        link.textContent = '📎 ' + (m.file.name || 'ملف');
        el.appendChild(link);
      }
    } else {
      const text = document.createElement('span');
      text.className = 'chat-bubble-text';
      text.textContent = m.text;
      el.appendChild(text);
    }
    const meta = document.createElement('span');
    meta.className = 'chat-bubble-meta';
    meta.textContent = fmtTime(m.time);
    el.appendChild(meta);
    messagesEl.appendChild(el);
    scrollDown();
  }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(proto + '://' + location.host);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join', name: myName }));
      joinScreen.classList.add('hidden');
      chatScreen.classList.remove('hidden');
      msgInput.focus();
    };

    ws.onmessage = (ev) => {
      let data;
      try { data = JSON.parse(ev.data); } catch { return; }
      if (data.type === 'history') {
        data.messages.forEach(addMessage);
      } else if (data.type === 'message') {
        addMessage(data.message);
        typingBar.classList.add('hidden');
      } else if (data.type === 'notice') {
        addNotice(data.text);
      } else if (data.type === 'presence') {
        presenceEl.textContent = data.count === 1 ? 'متصل دلوقتي' : data.count + ' متصلين دلوقتي';
      } else if (data.type === 'typing') {
        typingText.textContent = data.name + ' بيكتب…';
        typingBar.classList.remove('hidden');
        clearTimeout(typingHideTimer);
        typingHideTimer = setTimeout(() => typingBar.classList.add('hidden'), 2500);
      }
    };

    ws.onclose = () => {
      presenceEl.textContent = 'انقطع الاتصال، بنحاول تاني…';
      setTimeout(connect, 2000);
    };
  }

  function join() {
    const name = nameInput.value.trim();
    if (!name) {
      joinError.textContent = 'اكتب اسمك الأول';
      return;
    }
    myName = name;
    joinError.textContent = '';
    connect();
  }

  function send() {
    const text = msgInput.value.trim();
    if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'message', text }));
    msgInput.value = '';
    msgInput.focus();
  }

  function readFileBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const max = 1280;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > max || h > max) {
          const s = Math.min(max / w, max / h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve((c.toDataURL('image/jpeg', 0.85).split(',')[1]) || '');
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  async function sendFile() {
    const f = fileInput.files[0];
    fileInput.value = '';
    if (!f || !ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      let data, mime, name;
      if (f.type && f.type.indexOf('image/') === 0) {
        data = await compressImage(f);
        mime = 'image/jpeg';
        name = (f.name || 'image').replace(/\.[^.]+$/, '') + '.jpg';
      } else {
        if (f.size > 3 * 1024 * 1024) { addNotice('الملف أكبر من 3 ميجا'); return; }
        data = await readFileBase64(f);
        mime = f.type || 'application/octet-stream';
        name = f.name || 'file';
      }
      if (!data || data.length > 4500000) { addNotice('الملف أكبر من المسموح'); return; }
      ws.send(JSON.stringify({ type: 'file', name, mime, data }));
    } catch {
      addNotice('مقدرناش نبعت الملف، جرب تاني');
    }
  }

  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', sendFile);

  joinBtn.addEventListener('click', join);
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  sendBtn.addEventListener('click', send);
  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); send(); }
  });
  msgInput.addEventListener('input', () => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (!typingTimer || now - typingTimer > 1500) {
      typingTimer = now;
      ws.send(JSON.stringify({ type: 'typing' }));
    }
  });
})();

// Auto-join for testing: ?name=xxx
(function () {
  const params = new URLSearchParams(location.search);
  const name = params.get('name');
  if (name) {
    nameInput.value = name;
    join();
  }
})();

</script>
</body>
</html>
`;

// ---------- WebSocket helpers (RFC 6455, text frames only) ----------
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function acceptKey(key) {
  return crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
}

function encodeText(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81; header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81; header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodePong(payload) {
  return Buffer.concat([Buffer.from([0x8a, payload.length]), payload]);
}

function encodePing() {
  return Buffer.from([0x89, 0]);
}

function makeParser(handlers) {
  let buf = Buffer.alloc(0);
  return function (chunk) {
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      if (buf.length < 2) return;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2); offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2)); offset = 10;
      }
      let mask = null;
      if (masked) {
        if (buf.length < offset + 4) return;
        mask = buf.slice(offset, offset + 4); offset += 4;
      }
      if (buf.length < offset + len) return;
      let payload = buf.slice(offset, offset + len);
      if (masked) {
        const un = Buffer.alloc(len);
        for (let i = 0; i < len; i++) un[i] = payload[i] ^ mask[i % 4];
        payload = un;
      }
      buf = buf.slice(offset + len);
      if (opcode === 8) { handlers.onClose(); return; }
      if (opcode === 9) { handlers.onPing(payload); continue; }
      if (opcode === 1) { handlers.onText(payload.toString('utf8')); continue; }
      // ignore binary, pong, continuation
    }
  };
}

// ---------- Chat state ----------
const HISTORY_MAX = 500;
const history = [];
const clients = new Map(); // socket -> { name }
let nextId = 1;

// ---------- Persistence: رسايل بتتحفظ في ملف، وبتفضل حتى لو السيرفر عمل Restart ----------
// على Railway: لو في Volume متوصل، بنستخدم مساره تلقائيا. غير كده بنكتب في فولدر جنب السيرفر.
const DATA_DIR = process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'messages.jsonl');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const ACTIVITY_FILE = path.join(DATA_DIR, 'activity.jsonl');
const ACTIVITY_MAX = 500;
const activityLog = []; // { kind: 'join'|'message', name, time, text? }
const lastJoinByName = new Map(); // علشان إعادة الاتصال التلقائي متسجلش دخول كل مرة
const ACTIVITY_KEY = '851dfbdc99b667c28922efd03f2e3116d2152b97a124516b';
let storageReady = false;
let writesSinceCompact = 0;

function trimHistory() {
  while (history.length > HISTORY_MAX) {
    const old = history.shift();
    if (old && old.file && old.file.stored) {
      try { fs.unlinkSync(path.join(UPLOADS_DIR, old.file.stored)); } catch { /* ignore */ }
    }
  }
}

function initStorage() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    if (fs.existsSync(DATA_FILE)) {
      const lines = fs.readFileSync(DATA_FILE, 'utf8').split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const item = JSON.parse(line);
          history.push(item);
          if (item.id >= nextId) nextId = item.id + 1;
        } catch { /* تجاهل أي سطر بايظ */ }
      }
      trimHistory();
      const used = new Set(history.filter((m) => m.file && m.file.stored).map((m) => m.file.stored));
      for (const f of fs.readdirSync(UPLOADS_DIR)) {
        if (!used.has(f)) { try { fs.unlinkSync(path.join(UPLOADS_DIR, f)); } catch { /* ignore */ } }
      }
    }
    if (fs.existsSync(ACTIVITY_FILE)) {
      const alines = fs.readFileSync(ACTIVITY_FILE, 'utf8').split('\n');
      for (const line of alines) {
        if (!line.trim()) continue;
        try { activityLog.push(JSON.parse(line)); } catch { /* تجاهل أي سطر بايظ */ }
      }
      while (activityLog.length > ACTIVITY_MAX) activityLog.shift();
    }
    fs.appendFileSync(DATA_FILE, '');
    storageReady = true;
    console.log('التخزين شغال في ' + DATA_FILE + ' - رسايل محفوظة: ' + history.length);
  } catch (err) {
    console.log('مفيش تخزين متاح، الرسايل هتتمسح مع إعادة التشغيل: ' + err.message);
  }
}

function persistMessage(item) {
  if (!storageReady) return;
  try {
    fs.appendFileSync(DATA_FILE, JSON.stringify(item) + '\n');
    writesSinceCompact++;
    if (writesSinceCompact >= 500) {
      writesSinceCompact = 0;
      const snapshot = history.map((m) => JSON.stringify(m)).join('\n') + '\n';
      fs.writeFileSync(DATA_FILE, snapshot);
    }
  } catch { /* الشات يفضل شغال حتى لو الكتابة فشلت */ }
}

function recordActivity(item) {
  activityLog.push(item);
  while (activityLog.length > ACTIVITY_MAX) activityLog.shift();
  if (!storageReady) return;
  try { fs.appendFileSync(ACTIVITY_FILE, JSON.stringify(item) + '\n'); } catch { /* الشات يفضل شغال حتى لو الكتابة فشلت */ }
}

function sendTo(socket, payload) {
  if (!socket.destroyed && socket.writable) {
    try { socket.write(encodeText(JSON.stringify(payload))); } catch { /* ignore */ }
  }
}

function broadcast(payload) {
  const frame = encodeText(JSON.stringify(payload));
  for (const socket of clients.keys()) {
    if (!socket.destroyed && socket.writable) {
      try { socket.write(frame); } catch { /* ignore */ }
    }
  }
}

function presence() {
  const names = [...clients.values()].map((c) => c.name);
  broadcast({ type: 'presence', count: names.length, names });
}

function dropClient(socket) {
  const client = clients.get(socket);
  if (client) {
    clients.delete(socket);
    broadcast({ type: 'notice', text: client.name + ' خرج من المحادثة' });
    presence();
  }
  try { socket.destroy(); } catch { /* ignore */ }
}

function handleMessage(socket, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }

  if (msg.type === 'join' && typeof msg.name === 'string') {
    const name = msg.name.trim().slice(0, 24) || 'ضيف';
    clients.set(socket, { name });
    const now = Date.now();
    const lastJoin = lastJoinByName.get(name) || 0;
    if (now - lastJoin > 5 * 60 * 1000) {
      lastJoinByName.set(name, now);
      recordActivity({ kind: 'join', name, time: new Date().toISOString() });
    }
    sendTo(socket, { type: 'history', messages: [] }); // اللي يخش يشوف بس اللي بيتبعت بعد ما يدخل
    broadcast({ type: 'notice', text: name + ' دخل المحادثة' });
    presence();
    return;
  }

  const client = clients.get(socket);
  if (!client) return;

  if (msg.type === 'message' && typeof msg.text === 'string') {
    const text = msg.text.trim().slice(0, 1000);
    if (!text) return;
    const item = { id: nextId++, name: client.name, text, time: new Date().toISOString() };
    history.push(item);
    trimHistory();
    persistMessage(item);
    recordActivity({ kind: 'message', name: item.name, text, time: item.time });
    broadcast({ type: 'message', message: item });
    return;
  }

  if (msg.type === 'file' && typeof msg.data === 'string') {
    if (!storageReady) { sendTo(socket, { type: 'notice', text: 'التخزين مش متاح دلوقتي، جرب بعدين' }); return; }
    let buf;
    try { buf = Buffer.from(msg.data, 'base64'); } catch { return; }
    if (!buf.length || buf.length > 4 * 1024 * 1024) { sendTo(socket, { type: 'notice', text: 'الملف كبير، الحد 3 ميجا' }); return; }
    const mime = (typeof msg.mime === 'string' && msg.mime.length > 0 && msg.mime.length < 100) ? msg.mime : 'application/octet-stream';
    const rawName = (typeof msg.name === 'string' && msg.name.trim()) ? msg.name.trim() : 'file';
    const fname = rawName.replace(/[^\w.؀-ۿ -]/g, '_').slice(0, 80);
    const stored = nextId + '-' + Date.now() + '-' + fname;
    try { fs.writeFileSync(path.join(UPLOADS_DIR, stored), buf); } catch { return; }
    const item = { id: nextId++, name: client.name, text: '', time: new Date().toISOString(), file: { url: '/files/' + encodeURIComponent(stored), mime, name: fname, size: buf.length, stored } };
    history.push(item);
    trimHistory();
    persistMessage(item);
    recordActivity({ kind: 'message', name: item.name, text: '[ملف: ' + fname + ']', time: item.time });
    broadcast({ type: 'message', message: item });
    return;
  }

  if (msg.type === 'typing') {
    const frame = encodeText(JSON.stringify({ type: 'typing', name: client.name }));
    for (const other of clients.keys()) {
      if (other !== socket && !other.destroyed && other.writable) {
        try { other.write(frame); } catch { /* ignore */ }
      }
    }
  }
}

// ---------- HTTP + upgrade ----------
const server = http.createServer((req, res) => {
  if (req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, storage: storageReady, volume: Boolean(process.env.RAILWAY_VOLUME_MOUNT_PATH), messages: history.length }));
    return;
  }
  if (req.url && req.url.indexOf('/activity') === 0) {
    let key = '';
    try { key = new URL(req.url, 'http://localhost').searchParams.get('key') || ''; } catch { key = ''; }
    const a = Buffer.from(String(key));
    const b = Buffer.from(ACTIVITY_KEY);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.writeHead(403); res.end('Forbidden'); return; }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, count: activityLog.length, activity: activityLog }));
    return;
  }
  if (req.url && req.url.indexOf('/files/') === 0) {
    let stored;
    try { stored = path.basename(decodeURIComponent(req.url.slice(7).split('?')[0])); } catch { res.writeHead(400); res.end('Bad request'); return; }
    const owner = history.find((m) => m.file && m.file.stored === stored);
    fs.readFile(path.join(UPLOADS_DIR, stored), (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, {
        'Content-Type': owner ? owner.file.mime : 'application/octet-stream',
        'Content-Length': data.length,
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      res.end(data);
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(PAGE);
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.destroy();
    return;
  }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + acceptKey(key) + '\r\n\r\n'
  );
  socket.setNoDelay(true);

  const parse = makeParser({
    onText: (text) => handleMessage(socket, text),
    onPing: (payload) => { try { socket.write(encodePong(payload)); } catch { /* ignore */ } },
    onClose: () => dropClient(socket),
  });
  socket.on('data', parse);
  socket.on('close', () => dropClient(socket));
  socket.on('error', () => dropClient(socket));
});

// Keep connections alive on free hosts
setInterval(() => {
  for (const socket of clients.keys()) {
    if (!socket.destroyed && socket.writable) {
      try { socket.write(encodePing()); } catch { /* ignore */ }
    }
  }
}, 30000);

initStorage();

server.listen(PORT, () => {
  console.log('دردشتي شغال على المنفذ ' + PORT);
});

