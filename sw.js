// Bộ nhớ đệm: ảnh/âm thanh lấy từ máy ngay (cập nhật ngầm để lần sau có bản mới); html luôn lấy mạng trước.
const C = 'ttdc-v153';   // tăng số này mỗi khi sửa hàng loạt ảnh: máy người chơi bỏ bản ảnh cũ trong bộ nhớ đệm, tải bản mới ngay lần mở đầu
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/js\/|\/css\/|\.js$|\.json$/.test(u.pathname)) {   // 2/12: mã + dữ liệu: lấy mạng trước (luôn bản mới), mất mạng mới dùng bản đệm
    e.respondWith(caches.open(C).then(c => fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => c.match(e.request))));
  } else if (/\/art\/|\/audio\//.test(u.pathname)) {
    e.respondWith(caches.open(C).then(async c => {
      const hit0 = await c.match(e.request), hit = hit0 && /text\/html/.test(hit0.headers.get('content-type') || '') ? null : hit0;
      const net = fetch(e.request).then(r => { if (r.ok && !/text\/html/.test(r.headers.get('content-type') || '')) c.put(e.request, r.clone()); return r; }).catch(() => hit);   // 4/12: không lưu trang lỗi HTML thay cho ảnh/video thiếu
      return hit || net;   // có sẵn thì trả ngay, đồng thời tải bản mới cho lần sau
    }));
  } else e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
