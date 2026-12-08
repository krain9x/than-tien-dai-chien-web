/* Lưu trực tuyến bằng Firebase (đăng nhập Google + Firestore). Mỗi người chỉ đọc/ghi users/<uid> của mình (quy tắc bảo mật phía máy chủ).
   main.js gọi: Cloud.ready(), Cloud.user, Cloud.signIn(), Cloud.signOut(), Cloud.push(S) (tự gom 3 giây), Cloud.onUser(cb). */
(function () {
  // 8/12: 2 bản — TEST (thanmadaikiep.pages.dev, dự án Firebase than-ma-chien) và CHÍNH THỨC (tên miền chính thức, dự án Firebase riêng). Điền OFFICIAL_CFG + OFFICIAL_HOSTS khi tạo xong.
  const OFFICIAL_HOSTS = ['thanmadaikiep-chinhthuc.pages.dev'], OFFICIAL_CFG = { apiKey: 'AIzaSyB8JwcoPkAn87TmoMgWXWI2_NQ6KiOA35g', authDomain: 'than-ma-chinh-thuc.firebaseapp.com', projectId: 'than-ma-chinh-thuc', storageBucket: 'than-ma-chinh-thuc.firebasestorage.app', messagingSenderId: '887499682101', appId: '1:887499682101:web:3dd6f978c6226a8852dc7c' };
  window.TTDC_ENV = window.TTDC_ENV || (OFFICIAL_HOSTS.includes(location.hostname) ? 'official' : 'test');
  if (window.TTDC_ENV === 'test') { const b = document.createElement('div'); b.textContent = 'BẢN TEST'; b.style.cssText = 'position:fixed;left:calc(env(safe-area-inset-left,0px) + 6px);bottom:calc(env(safe-area-inset-bottom,0px) + 4px);z-index:99999;padding:0 8px;border-radius:8px;font:900 11px/18px sans-serif;color:#fff;background:rgba(200,40,40,.8);pointer-events:none;letter-spacing:1px'; (document.body ? Promise.resolve() : new Promise(r => addEventListener('DOMContentLoaded', r))).then(() => document.body.appendChild(b)); }
  const CFG = (window.TTDC_ENV === 'official') ? OFFICIAL_CFG : {
    apiKey: 'AIzaSyC4vLIy5lI-Rpb1qk09UaTPfuo98Q_YRx0', authDomain: 'than-ma-chien.firebaseapp.com', projectId: 'than-ma-chien',
    storageBucket: 'than-ma-chien.firebasestorage.app', messagingSenderId: '426424932823', appId: '1:426424932823:web:16a940aef1124dcfbd5392',
  };
  const C = window.Cloud = { ok: false, user: null, err: null, _cbs: [], _t: null, lastPush: 0 };
  if (window.TTDC_ENV === 'official' && !OFFICIAL_CFG) { C.err = 'Chưa cấu hình máy chủ chính thức'; return; }   // bản chính thức chưa có dự án Firebase riêng → không đụng dữ liệu bản test
  if (typeof firebase === 'undefined') { C.err = 'Không tải được Firebase'; return; }
  try { firebase.initializeApp(CFG); C.ok = true; } catch (e) { C.err = String(e); return; }
  const auth = firebase.auth(), db = firebase.firestore();
  // 29/11 máy chủ (Cloud Functions, Singapore)
  let fns = null; try { fns = firebase.app().functions('asia-southeast1'); } catch (e) { fns = null; }
  C.call = fns ? async (name, data) => { const r = await fns.httpsCallable(name, { timeout: 30000 })(data); return r.data; } : null;
  C.mailList = async sv => { const id = did(); const q = await db.collection('mail').where('to', 'in', ['all', id]).limit(50).get();
    const now = Date.now(), L = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => (!m.exp || m.exp > now) && (m.to !== 'all' || !m.sv || m.sv === sv));
    await Promise.all(L.map(async m => { const c = await db.collection('mail').doc(m.id).collection('claims').doc(id).get(); m.got = c.exists; }));
    return L.sort((a, b) => (b.ts || 0) - (a.ts || 0)); };
  const did = () => C.user.uid + ((window.SV_ID || 1) > 1 ? '_s' + window.SV_ID : '');   // mỗi máy chủ một bản lưu (S1 giữ id cũ)
  C.onUser = cb => { C._cbs.push(cb); if (C.user !== null) cb(C.user); };
  auth.onAuthStateChanged(u => { C.user = u || false; C._cbs.forEach(cb => { try { cb(C.user); } catch (e) { console.error(e); } }); });
  auth.getRedirectResult().catch(e => { C.err = e.message; });
  C.signIn = async () => {
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });   // 3/12: luôn hiện bảng chọn tài khoản (đăng xuất rồi đăng nhập không tự vào acc cũ)
    try { await auth.signInWithPopup(p); }
    catch (e) { if (/popup|cancelled|operation-not-supported/i.test(e.code || e.message)) return auth.signInWithRedirect(p); throw e; }
  };
  C.signOut = () => auth.signOut();
  // 1/12: tài khoản game (tên + mật khẩu) qua Firebase Email/Password, email ảo <tên>@tk.thanmadaikiep.game
  const em = u => u.toLowerCase() + '@tk.thanmadaikiep.game';
  C.signUpPw = async (u, pw) => { const r = await auth.createUserWithEmailAndPassword(em(u), pw); try { await r.user.updateProfile({ displayName: u }); } catch (e) {} C.user = auth.currentUser; return r; };
  C.signInPw = (u, pw) => auth.signInWithEmailAndPassword(em(u), pw);
  C.pull = async () => { if (!C.user) return null; const d = await db.collection('users').doc(did()).get(); return d.exists ? d.data() : null; };
  C.pushNow = async S => {
    if (!C.user) return;
    if (C.call) {   // 29/11: lưu qua máy chủ (kiểm tra gian lận rồi mới ghi)
      try { const r = await C.call('saveGame', { save: JSON.stringify(S), sv: window.SV_ID || 1, lb: C._lb || null }); C._lb = null; C.lastPush = Date.now();
        if (r && r.ok === false && r.save && window.__serverSave) window.__serverSave(r.save, 'Dữ liệu bất thường, đã khôi phục bản lưu trên máy chủ');
        return; } catch (e) { if (/permission-denied/.test(e.code || '')) { C.err = e.message; return; } console.warn('saveGame', e); }   // lỗi mạng/máy chủ: ghi thẳng như cũ
    }
    const data = JSON.parse(JSON.stringify(S));
    await db.collection('users').doc(did()).set({ save: JSON.stringify(data), ts: data.ts || Date.now(), name: C.user.displayName || '', v: 1 });
    C.lastPush = Date.now();
  };
  C.lbSet = d => C.user ? db.collection('lb').doc(did()).set(d) : Promise.resolve();
  // 29/11: đệm kết quả đọc (gói miễn phí 50.000 lượt đọc/ngày): bảng xếp hạng 5 phút, Luận Kiếm 2 phút
  const _cache = {}; const cached = (key, ms, fn) => { const c = _cache[key]; if (c && Date.now() - c.t < ms) return Promise.resolve(c.v); return fn().then(v => { _cache[key] = { t: Date.now(), v }; return v; }); };
  C.lbTop0 = async (field, n) => { const q = await db.collection('lb').orderBy(field, 'desc').limit(n).get(); return q.docs.map(d => ({ uid: d.id, ...d.data() })); };
  // Luận Kiếm: arena/{uid} = đội thủ + điểm (cần quy tắc arena trong firestore.rules)
  C.arenaSet = d => C.user ? db.collection('arena').doc(did()).set(d) : Promise.resolve();
  C.arenaList0 = async n => { const q = await db.collection('arena').orderBy('ts', 'desc').limit(n).get(); return q.docs.map(d => ({ uid: d.id, ...d.data() })); };
  C.arenaTop0 = async n => { const q = await db.collection('arena').orderBy('rating', 'desc').limit(n).get(); return q.docs.map(d => ({ uid: d.id, ...d.data() })); };
  // 29/11: gom ghi — tối đa 1 lần/phút (gói miễn phí 20.000 lượt ghi/ngày), rời game thì ghi ngay (flush)
  C.lbTop = (field, n) => cached('lb:' + field + ':' + n, 60000, () => C.lbTop0(field, n));
  C.arenaList = n => cached('al:' + n, 120000, () => C.arenaList0(n));
  C.arenaTop = n => cached('at:' + n, 120000, () => C.arenaTop0(n));
  // 29/11 công cụ quản trị: cấu hình chung (đọc công khai), khoá tài khoản, góp ý
  C.cfgAll = async () => { const q = await db.collection('config').get(); const o = {}; q.docs.forEach(d => { o[d.id] = d.data(); }); return o; };
  C.banGet = async () => { if (!C.user) return null; const d = await db.collection('bans').doc(did()).get(); return d.exists ? d.data() : null; };
  C.fbSend = d => C.user ? db.collection('feedback').add(Object.assign({ uid: C.user.uid, ts: Date.now(), done: false }, d)) : Promise.reject(new Error('chua dang nhap'));
  C.push = S => { if (!C.user) return; C._pend = S; if (C._t) return; const wait = Math.max(3000, 60000 - (Date.now() - C.lastPush));
    C._t = setTimeout(() => { C._t = null; const d = C._pend; C._pend = null; if (d) C.pushNow(d).catch(e => { C.err = e.message; console.warn('cloud', e); }); }, wait); };
  // 30/11: Tranh Đoạt — đẩy bản lưu đang chờ rồi mới gọi máy chủ quay; nghe bảng tuần trực tiếp (onSnapshot)
  C.flushAsync = async () => { if (!C.user || !C._pend) return; clearTimeout(C._t); C._t = null; const d = C._pend; C._pend = null; await C.pushNow(d); };
  C.tdListen = (w, sv, cb) => { if (!C.user) return () => {}; const col = db.collection('td_' + w + '_' + sv), out = { top: [], luck: [], tot: 0 }, fire = () => cb(out);
    const u1 = col.orderBy('n', 'desc').limit(60).onSnapshot(q => { out.top = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.n - a.n || a.t - b.t); fire(); }, e => console.warn('td', e));
    const u2 = col.orderBy('luck', 'asc').limit(20).onSnapshot(q => { out.luck = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.luck - b.luck || a.t - b.t); fire(); }, e => console.warn('tdl', e));
    const u3 = db.collection('td_meta').doc(w + '_' + sv).onSnapshot(d => { out.tot = d.exists ? (d.data().n || 0) : 0; fire(); }, e => console.warn('tdm', e));
    return () => { u1(); u2(); u3(); }; };
  C.myId = () => C.user ? did() : null;
  C.flush = () => { if (!C.user || !C._pend) return; clearTimeout(C._t); C._t = null; const d = C._pend; C._pend = null; C.pushNow(d).catch(e => { C.err = e.message; }); };
})();
