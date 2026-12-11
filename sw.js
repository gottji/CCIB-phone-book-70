// Service worker ขั้นต่ำ: มีไว้ให้ Chrome บน Android รุ่นเก่ายอมแสดงปุ่ม "ติดตั้งแอป"
// ไม่เก็บแคชใด ๆ ทุกคำขอวิ่งไปที่เครือข่ายตามปกติ
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
