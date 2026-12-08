// 4/12: nền động bằng video Veo lặp (kế hoạch VIDEO_PLAN_AGY đợt 1). Gắn <video> sau nền ảnh của từng màn; ảnh vẫn là poster/nền dự phòng.
(() => {
  const MAP = [
    ['.id9-bg', 'idle_scene'], ['.tg-scene', 'tg_hall'], ['.fi-pond', 'fish_pond'], ['.th-map', 'dn_forest'],
    ['.ew9.ew-bandao', 'bg_bandao'], ['.ew9.ew-hoyeu', 'bg_hoyeu'], ['.ew9.ew-phongthan', 'bg_phongthan'], ['.ew9.ew-thinhkinh', 'bg_thinhkinh'],
  ];
  const saveData = navigator.connection && navigator.connection.saveData;
  const attach = (el, name) => {
    if (el.__bgv || saveData) return; el.__bgv = 1;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.isolation = 'isolate';
    const v = document.createElement('video');
    v.className = 'bgv'; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.src = 'art/bgvid/' + name + '.mp4';
    v.addEventListener('playing', () => v.classList.add('on'));
    v.addEventListener('error', () => v.remove());
    el.prepend(v); v.play().catch(() => {});
  };
  const scan = () => { for (const [sel, name] of MAP) document.querySelectorAll(sel).forEach(el => attach(el, name)); };
  const st = document.createElement('style');
  st.textContent = '.bgv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;pointer-events:none;opacity:0;transition:opacity .6s;border-radius:inherit}.bgv.on{opacity:1}';
  document.head.appendChild(st);
  let q = 0; const sched = () => { if (!q) { q = 1; setTimeout(() => { q = 0; scan(); }, 250); } };
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); scan();
  document.addEventListener('visibilitychange', () => document.querySelectorAll('video.bgv').forEach(v => document.hidden ? v.pause() : v.play().catch(() => {})));
})();

// 5/12: video màn đăng nhập — mặc định 1440p (nhẹ); màn hình lớn độ phân giải cao (>2600 điểm ảnh thật, không bật đồ hoạ thấp) dùng bản 4K
(function () {
  const big = Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) > 2600 && !/gfxlow/.test(location.hash);
  if (!big) return;
  const swap = v => { if (v && v.classList && v.classList.contains('ent-vid') && /art\/brand\/vid\/login\.mp4$/.test(v.getAttribute('src') || '')) { v.setAttribute('src', 'art/brand/vid/login_4k.mp4'); try { v.load(); v.play().catch(() => {}); } catch (e) {} } };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; swap(n); n.querySelectorAll && n.querySelectorAll('video.ent-vid').forEach(swap); } }).observe(document.documentElement, { childList: true, subtree: true });
})();
