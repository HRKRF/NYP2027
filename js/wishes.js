// Wish wall, review queue, admin page and avatar download counter — backed by Firebase.
// Data lives in Firestore; access rules are in firestore.rules (they, not this file, decide who may do what).
import { firebaseConfig, ADMIN_USERS } from './firebase-config.js';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
let initializeApp, getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut;
let getFirestore, collection, query, where, limit, onSnapshot, addDoc, updateDoc, deleteDoc, doc, getDoc, setDoc, serverTimestamp, increment;

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = t => { try { return new Date(t).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } };
const heart = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.4 1.1 4.2 2.4h2.8C14.2 6.1 15.6 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>';

const wf = $('wf'), wbtn = $('wbtn'), werr = $('werr'), wall = $('wall'), wname = $('wname'), wmsg = $('wmsg'), toasts = $('toasts'), adm = $('admin');
const GAP = 20000;
let me = null, isAdmin = false, loaded = false, shown = 24, lastSend = 0, inWish = false;
let pub = new Map(), mine = new Map(), all = new Map(), firstPub = true, avDownloads = 0, adF = 'pending';
let unsubMine = null, unsubAll = null;

/* ---------- word filter: flagged wishes go to the review queue ---------- */
const BAD_D = ['địt', 'đụ', 'đéo', 'lồn', 'cặc', 'buồi', 'đĩ', 'đm', 'đmm', 'đcm', 'đkm', 'đjt', 'vãi', 'khốn nạn', 'mất dạy', 'súc vật', 'chó má', 'đồ chó', 'óc chó', 'thằng chó', 'ngu', 'ngu si', 'đần', 'đần độn', 'ngu học', 'cút', 'chết tiệt', 'đồ điên', 'thằng điên', 'con điên', 'mặt dày', 'khốn kiếp', 'đồ khốn', 'bố láo', 'láo toét', 'vô học', 'rác rưởi', 'đồ rác', 'chết đi', 'biến đi', 'nghỉ việc'];
const BAD_N = ['dm', 'dmm', 'dcm', 'dkm', 'dmcs', 'djt', 'dit', 'ditme', 'dit me', 'du ma', 'duma', 'dume', 'du me', 'vcl', 'vkl', 'vl', 'vleu', 'cl', 'clgt', 'cmm', 'cc', 'loz', 'lz', 'cak', 'cax', 'fuck', 'fck', 'fuk', 'shit', 'bitch', 'wtf', 'stfu', 'occho', 'oc cho', 'khon nan', 'mat day', 'suc vat', 'cho ma', 'do cho', 'dan don', 'chet tiet', 'khon kiep', 'vo hoc', 'rac ruoi', 'nghi viec'];
const strip = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const prep = t => t.normalize('NFC').toLowerCase().replace(/[0@4]/g, c => ({ '0': 'o', '@': 'a', '4': 'a' }[c])).replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/(\p{L})\1{2,}/gu, '$1');
const toks = t => { const w = t.split(/[^\p{L}]+/u).filter(Boolean), o = []; let run = ''; for (const x of w) { if ([...x].length === 1) run += x; else { if (run) { o.push(run); run = '' } o.push(x) } } if (run) o.push(run); return o };
const hit = (list, tk) => { const line = ' ' + tk.join(' ') + ' ', sq = tk.join(''); return list.some(b => b.includes(' ') ? line.includes(' ' + b + ' ') || (b.length > 5 && sq.includes(b.replace(/ /g, ''))) : tk.includes(b) || (b.length >= 5 && sq.includes(b))) };
const flagged = txt => { const t = prep(txt); return hit(BAD_D, toks(t)) || hit(BAD_N, toks(strip(t))) };

/* ---------- helpers ---------- */
const norm = d => { const x = d.data() || {}; return { id: d.id, name: String(x.name || 'Người nhà Ká').slice(0, 40), msg: String(x.msg || '').slice(0, 240), st: x.st === 'pending' ? 'pending' : 'ok', uid: x.uid || '', ts: x.ts && x.ts.toMillis ? x.ts.toMillis() : (+x.tsc || Date.now()) } };
const sorted = m => [...m.values()].sort((a, b) => b.ts - a.ts);
const upd = () => { $('wcount').textContent = wmsg.value.length + '/240' };
wmsg.addEventListener('input', upd); upd();
const setNote = t => { $('wnote').textContent = t };

/* ---------- wall ---------- */
function renderWall() {
  const merged = new Map(pub); mine.forEach((v, k) => merged.set(k, v));
  const list = sorted(merged);
  $('wtotal').textContent = pub.size ? pub.size + ' lời chúc' : '';
  if (!list.length) { wall.innerHTML = `<p class="empty gl">${loaded ? 'Chưa có lời chúc nào. Hãy là người đầu tiên gửi lời chúc tới nhà Ká!' : 'Đang tải lời chúc…'}</p>`; $('wmore').hidden = true; return }
  wall.innerHTML = list.slice(0, shown).map(w => { const p = w.st === 'pending', my = w.uid === me; return `<article class="wc gl${my ? ' mine' : ''}${p ? ' pend' : ''}">${p ? '<span class="badge">Đang chờ Ban tổ chức duyệt</span>' : ''}<q>${esc(w.msg)}</q><div class="meta"><span><b>${esc(w.name)}</b>, ${fmt(w.ts)}</span><span class="acts">${my ? `<button class="del" data-id="${esc(w.id)}" aria-label="Xóa lời chúc của bạn">Xóa</button>` : ''}</span></div></article>` }).join('');
  $('wmore').hidden = list.length <= shown;
}
$('wmore').addEventListener('click', () => { shown += 24; renderWall() });
wall.addEventListener('click', async e => {
  const b = e.target.closest('.del'); if (!b) return;
  if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Chắc chắn?'; setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ''; b.textContent = 'Xóa' } }, 3000); return }
  b.disabled = true; try { await deleteDoc(doc(db, 'wishes', b.dataset.id)) } catch (err) { werr.textContent = 'Không xóa được lời chúc này.'; b.disabled = false }
});
function toast(w) {
  if (!inWish) return;
  const el = document.createElement('div'); el.className = 'toast gl';
  el.innerHTML = `<span class="ti goldf">${heart}</span><div><b>${esc(w.name)} vừa gửi lời chúc</b><p>${esc(w.msg)}</p></div>`;
  toasts.prepend(el); while (toasts.children.length > 3) toasts.lastElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450) }, 5500);
}
new IntersectionObserver(es => { inWish = es[0].isIntersecting; toasts.classList.toggle('on', inWish) }, { threshold: .15 }).observe($('loi-chuc'));

/* ---------- admin page ---------- */
let adOpener = null;
function renderAdmin() {
  if (!adm.classList.contains('open')) return;
  const login = $('adlogin'), gate = $('adgate'), body = $('adbody');
  $('adout').hidden = !isAdmin;
  if (!db) { gate.hidden = false; login.hidden = true; body.hidden = true; return }
  if (!isAdmin) { gate.hidden = true; login.hidden = false; body.hidden = true; return }
  gate.hidden = true; login.hidden = true; body.hidden = false;
  const list = sorted(all), pend = list.filter(w => w.st === 'pending'), shownPub = list.filter(w => w.st !== 'pending');
  $('sPub').textContent = shownPub.length; $('sPend').textContent = pend.length; $('sDl').textContent = avDownloads;
  document.querySelector('.adtabs [data-f=pending]').textContent = `Chờ duyệt (${pend.length})`;
  $('adall').hidden = !pend.length;
  const q = $('adq').value.trim().toLowerCase();
  let rows = adF === 'all' ? list : adF === 'ok' ? shownPub : pend;
  if (q) rows = rows.filter(w => (w.name + ' ' + w.msg).toLowerCase().includes(q));
  $('adlist').innerHTML = rows.length ? rows.map(w => { const p = w.st === 'pending'; return `<div class="adrow gl${p ? ' pend' : ''}"><div><q>${esc(w.msg)}</q><small><b>${esc(w.name)}</b>, ${fmt(w.ts)}<span class="st${p ? '' : ' ok'}">${p ? 'Chờ duyệt' : 'Đang hiển thị'}</span></small></div><div class="ab">${p ? `<button class="y" data-a="ok" data-id="${esc(w.id)}">Duyệt</button>` : `<button data-a="hide" data-id="${esc(w.id)}">Ẩn khỏi tường</button>`}<button class="d" data-a="del" data-id="${esc(w.id)}">Xóa</button></div></div>` }).join('') : `<p class="adgate gl">${adF === 'pending' ? 'Không có lời chúc nào chờ duyệt.' : 'Không có lời chúc phù hợp.'}</p>`;
}
const openAdmin = () => { adOpener = document.activeElement; adm.classList.add('open'); document.body.style.overflow = 'hidden'; renderAdmin(); (isAdmin ? $('adx') : $('aduser')).focus() };
const closeAdmin = () => { adm.classList.remove('open'); document.body.style.overflow = ''; adOpener && adOpener.focus && adOpener.focus() };
document.querySelector('.top nav a.adm').addEventListener('click', e => { e.preventDefault(); openAdmin() });
$('adx').addEventListener('click', closeAdmin);
addEventListener('keydown', e => { if (e.key === 'Escape' && adm.classList.contains('open')) closeAdmin() });
document.querySelectorAll('.adtabs button').forEach(b => b.addEventListener('click', () => { adF = b.dataset.f; document.querySelectorAll('.adtabs button').forEach(o => o.setAttribute('aria-selected', o === b)); renderAdmin() }));
$('adq').addEventListener('input', renderAdmin);
$('adlist').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b || !isAdmin) return;
  const id = b.dataset.id, a = b.dataset.a;
  if (a === 'del' && b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Bấm lần nữa để xóa'; setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ''; b.textContent = 'Xóa' } }, 3000); return }
  b.disabled = true;
  try {
    if (a === 'del') await deleteDoc(doc(db, 'wishes', id)); else await updateDoc(doc(db, 'wishes', id), { st: a === 'ok' ? 'ok' : 'pending' });
    $('adnote').textContent = a === 'del' ? 'Đã xóa lời chúc.' : a === 'ok' ? 'Đã duyệt, lời chúc đã lên tường.' : 'Đã ẩn lời chúc khỏi tường.';
  } catch (err) { $('adnote').textContent = 'Chưa thực hiện được, bạn thử lại nhé.'; b.disabled = false }
});
$('adall').addEventListener('click', async () => {
  if (!isAdmin) return; $('adall').disabled = true;
  try { for (const w of sorted(all).filter(x => x.st === 'pending')) await updateDoc(doc(db, 'wishes', w.id), { st: 'ok' }); $('adnote').textContent = 'Đã duyệt tất cả lời chúc đang chờ.' }
  catch (err) { $('adnote').textContent = 'Có lời chúc chưa duyệt được, bạn thử lại nhé.' }
  $('adall').disabled = false;
});
$('adlogin').addEventListener('submit', async e => {
  e.preventDefault(); $('aderr').textContent = '';
  const u = $('aduser').value.trim().toUpperCase(), email = ADMIN_USERS[u];
  if (!email) { $('aderr').textContent = 'Tên đăng nhập hoặc mật khẩu chưa đúng.'; return }
  $('adgo').disabled = true; $('adgo').textContent = 'Đang đăng nhập…';
  try { await signInWithEmailAndPassword(auth, email, $('adpass').value); $('adpass').value = '' }
  catch (err) { $('aderr').textContent = err && err.code === 'auth/too-many-requests' ? 'Thử sai quá nhiều lần, vui lòng đợi một lát.' : 'Tên đăng nhập hoặc mật khẩu chưa đúng.' }
  $('adgo').disabled = false; $('adgo').textContent = 'Đăng nhập';
});
$('adout').addEventListener('click', async () => { await signOut(auth) });

/* ---------- Firebase boot ---------- */
const configured = firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('YOUR_');
let app = null, auth = null, db = null;
if (!configured) {
  loaded = true; renderWall();
  wbtn.disabled = true; wbtn.textContent = 'Gửi lời chúc'; setNote('Tường lời chúc chưa được kết nối (thiếu cấu hình Firebase trong js/firebase-config.js).');
  $('adgate').innerHTML = '<p>Chưa cấu hình Firebase. Xem hướng dẫn trong README.md.</p>';
} else {
  try {
    ({ initializeApp } = await import(FB + 'firebase-app.js'));
    ({ getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut } = await import(FB + 'firebase-auth.js'));
    ({ getFirestore, collection, query, where, limit, onSnapshot, addDoc, updateDoc, deleteDoc, doc, getDoc, setDoc, serverTimestamp, increment } = await import(FB + 'firebase-firestore.js'));
  } catch (e) { loaded = true; renderWall(); wbtn.disabled = true; wbtn.textContent = 'Gửi lời chúc'; setNote('Không tải được thư viện Firebase. Kiểm tra kết nối mạng rồi tải lại trang.'); throw e }
  app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app);
  wbtn.disabled = true; wbtn.textContent = 'Đang kết nối…';

  // public wall: everyone can read wishes that are shown
  onSnapshot(query(collection(db, 'wishes'), where('st', '==', 'ok'), limit(1000)), snap => {
    const fresh = [];
    snap.docChanges().forEach(c => { if (c.type === 'removed') pub.delete(c.doc.id); else { const w = norm(c.doc); if (c.type === 'added' && !firstPub && w.uid !== me) fresh.push(w); pub.set(w.id, w) } });
    firstPub = false; loaded = true; fresh.forEach(toast); renderWall();
  }, () => { loaded = true; wall.innerHTML = '<p class="empty gl">Chưa tải được lời chúc. Bạn thử tải lại trang nhé.</p>' });

  // avatar download counter
  const statRef = doc(db, 'stats', 'avatar');
  onSnapshot(statRef, d => { avDownloads = d.exists() ? (+d.data().downloads || 0) : 0; $('avDl').textContent = avDownloads; $('avstat').hidden = false; renderAdmin() }, () => {});
  addEventListener('nyp:avatar-download', async () => {
    try { await updateDoc(statRef, { downloads: increment(1) }) }
    catch (e) { try { await setDoc(statRef, { downloads: 1 }) } catch (e2) {} }
  });

  onAuthStateChanged(auth, async user => {
    if (!user) { try { await signInAnonymously(auth) } catch (e) { wbtn.textContent = 'Gửi lời chúc'; setNote('Chưa kết nối được. Bạn thử tải lại trang nhé.') } return }
    me = user.uid;
    wbtn.disabled = false; wbtn.textContent = 'Gửi lời chúc'; setNote('Bạn có thể gửi nhiều lời chúc.');
    // your own wishes (incl. those waiting for review)
    unsubMine && unsubMine(); mine = new Map();
    unsubMine = onSnapshot(query(collection(db, 'wishes'), where('uid', '==', me)), snap => { mine = new Map(snap.docs.map(d => [d.id, norm(d)])); renderWall() }, () => {});
    // admin?
    isAdmin = false; unsubAll && unsubAll(); unsubAll = null; all = new Map();
    let why = '';
    if (!user.isAnonymous) {
      try { isAdmin = (await getDoc(doc(db, 'admins', user.uid))).exists(); if (!isAdmin) why = `Đăng nhập đúng, nhưng chưa có document "${user.uid}" trong collection "admins" của Firestore. Tạo document với ID đúng bằng dãy UID này.` }
      catch (e) { isAdmin = false; why = `Không đọc được danh sách quản trị (${e && e.code ? e.code : 'lỗi'}). Kiểm tra đã dán và bấm Publish nội dung firestore.rules trong Firestore → Rules chưa. UID của bạn: ${user.uid}` }
    }
    if (!user.isAnonymous && !isAdmin) { $('aderr').textContent = why || 'Tài khoản này chưa có quyền quản trị.'; $('aderr').style.userSelect = 'all'; await signOut(auth); return }
    if (isAdmin) unsubAll = onSnapshot(query(collection(db, 'wishes'), limit(2000)), snap => { all = new Map(snap.docs.map(d => [d.id, norm(d)])); renderAdmin() }, () => {});
    renderAdmin();
  });
}

/* ---------- send ---------- */
wf.addEventListener('submit', async e => {
  e.preventDefault(); werr.textContent = '';
  const name = wname.value.trim() || 'Người nhà Ká', msg = wmsg.value.trim();
  if (!msg) { werr.textContent = 'Bạn chưa viết lời chúc.'; wmsg.focus(); return }
  if (!db || !me) return;
  const wait = Math.ceil((lastSend + GAP - Date.now()) / 1000);
  if (wait > 0) { werr.textContent = `Bạn gửi hơi nhanh, đợi ${wait} giây rồi gửi tiếp nhé.`; return }
  const bad = flagged(name + ' \n ' + msg);
  wbtn.disabled = true; wbtn.textContent = 'Đang gửi…';
  try {
    await addDoc(collection(db, 'wishes'), { name, msg, st: bad ? 'pending' : 'ok', uid: me, ts: serverTimestamp(), tsc: Date.now() });
    lastSend = Date.now(); wmsg.value = ''; upd();
    if (bad) setNote('Lời chúc của bạn đang chờ Ban tổ chức duyệt trước khi hiển thị trên tường.');
    else { setNote('Đã gửi! Bạn có thể gửi thêm lời chúc.'); const was = inWish; inWish = true; toast({ name: 'Bạn', msg }); inWish = was }
  } catch (err) { werr.textContent = 'Chưa gửi được, bạn thử lại sau ít phút nhé.' }
  wbtn.disabled = false; wbtn.textContent = 'Gửi lời chúc';
});
