// ===== ส่วนกลาง: ใช้ร่วมกันระหว่างหน้าสร้างลิงก์ (index.html) และหน้าติดตั้ง (app.html) =====

// อนุญาตให้เด้งไปเฉพาะโดเมนเหล่านี้ เพื่อกันไม่ให้ใครเอาเว็บเราไปใช้ส่งต่อไปเว็บหลอกลวง
const ALLOWED_HOSTS = ['script.google.com'];

// --- เข้ารหัส / ถอดรหัส ลิงก์ ---
function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// ตรวจลิงก์ Apps Script ว่าถูกต้องและอยู่ในโดเมนที่อนุญาต
function validateTarget(url) {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return null;
    if (!ALLOWED_HOSTS.includes(u.hostname)) return null;
    u.searchParams.delete('openExternalBrowser');
    return u.toString();
  } catch (e) { return null; }
}

// แปลงลิงก์ /exec เป็นพารามิเตอร์สั้น ๆ
// ลิงก์มาตรฐาน script.google.com/macros/s/ID/exec  -> s=ID (สั้นที่สุด)
// ลิงก์แบบอื่น (เช่น Workspace /a/macros/โดเมน/...) -> u=base64url
function targetToParams(url, params) {
  const u = new URL(url);
  const m = u.pathname.match(/^\/macros\/s\/([A-Za-z0-9_-]+)\/exec$/);
  if (m && !u.search && !u.hash) params.set('s', m[1]);
  else params.set('u', b64urlEncode(url));
}
function paramsToTarget(params) {
  if (params.get('s')) {
    const id = params.get('s');
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
    return 'https://script.google.com/macros/s/' + id + '/exec';
  }
  if (params.get('u')) {
    try { return validateTarget(b64urlDecode(params.get('u'))); } catch (e) { return null; }
  }
  return null;
}

// --- วาดไอคอนจากตัวอักษร/อีโมจิ + สี ---
// maskable=true: เว้นขอบให้เนื้อหาอยู่ในพื้นที่ปลอดภัยของ Android
function drawIcon(size, text, color, maskable) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, shade(color, 18));
  grad.addColorStop(1, shade(color, -22));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = (text || '?').trim();
  const chars = Array.from(t).length;
  const scale = maskable ? 0.78 : 1;
  let fs = size * (chars <= 1 ? 0.56 : chars === 2 ? 0.42 : chars === 3 ? 0.32 : 0.25) * scale;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${fs}px "Sarabun","Noto Sans Thai","Segoe UI Emoji","Apple Color Emoji",sans-serif`;
  const maxW = size * (maskable ? 0.62 : 0.82);
  while (g.measureText(t).width > maxW && fs > 8) {
    fs -= 2;
    g.font = `700 ${fs}px "Sarabun","Noto Sans Thai","Segoe UI Emoji","Apple Color Emoji",sans-serif`;
  }
  g.shadowColor = 'rgba(0,0,0,.25)';
  g.shadowBlur = size * 0.03;
  g.shadowOffsetY = size * 0.012;
  g.fillText(t, size / 2, size / 2 + fs * 0.06);
  return c.toDataURL('image/png');
}
function shade(hex, pct) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h, 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v + (pct / 100) * 255)));
  const r = f(n >> 16), gg = f((n >> 8) & 255), b = f(n & 255);
  return '#' + [r, gg, b].map(v => v.toString(16).padStart(2, '0')).join('');
}
function cleanColor(c) {
  return /^[0-9a-fA-F]{6}$/.test(c || '') ? '#' + c : '#1e4fa3';
}

// --- ตรวจอุปกรณ์ ---
const UA = navigator.userAgent;
const IS_IOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(UA);
const IN_LINE = /\bLine\//i.test(UA);
const IN_OTHER_INAPP = /FBAN|FBAV|Instagram|MicroMessenger|TikTok|GSA\//i.test(UA) || (/Android/i.test(UA) && /; wv\)/.test(UA));
const IS_STANDALONE = window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.matchMedia('(display-mode: minimal-ui)').matches ||
  window.navigator.standalone === true;

// --- ไอคอนแบบรูปโลโก้ (เก็บไว้ในโฟลเดอร์ icons/ ของ repo) ---
// ต่อ 1 โลโก้ ต้องมี 2 ไฟล์: icons/ชื่อ.png (512x512) และ icons/ชื่อ-maskable.png
// แล้วเพิ่มชื่อใน icons/icons.json เพื่อให้เลือกได้ในหน้าสร้างลิงก์
function cleanIconId(id) {
  return /^[a-z0-9_-]{1,60}$/i.test(id || '') ? id : null;
}
function siteBase() {
  return location.origin + location.pathname.replace(/[^/]*$/, '');
}
