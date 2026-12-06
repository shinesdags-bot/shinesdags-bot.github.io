/* Neska Chats v1 */
(() => {
'use strict';
const SB_URL = 'https://pxpllllascqigmbyhpmq.supabase.co';
const SB_KEY = 'sb_publishable_T-k5ESUJ2O4i0GjAvHPNZQ_BqellNPc';
const BUCKET = 'chats';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'neskachats.auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, realtime: { params: { eventsPerSecond: 20 } } });
window.NC = { sb };  // test hooks attached below

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const ICON = {
  tick1: '<svg viewBox="0 0 17 12"><path d="M3 6.5l3 3L13 2.5"/></svg>',
  tick2: '<svg viewBox="0 0 17 12"><path d="M1 6.5l3 3L11 2.5M7.5 8.5l1 1L15.5 2.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.5"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M6.6 3.5h2.6l1.5 4.2-2 1.4a11.5 11.5 0 0 0 6.2 6.2l1.4-2 4.2 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg>',
  phoneIn: '<svg viewBox="0 0 24 24"><path d="M6.6 3.5h2.6l1.5 4.2-2 1.4a11.5 11.5 0 0 0 6.2 6.2l1.4-2 4.2 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/><path d="M20.5 3.5l-5 5M15.5 4.5v4h4"/></svg>',
  phoneOut: '<svg viewBox="0 0 24 24"><path d="M6.6 3.5h2.6l1.5 4.2-2 1.4a11.5 11.5 0 0 0 6.2 6.2l1.4-2 4.2 1.5v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/><path d="M15.5 8.5l5-5M16.5 3.5h4v4"/></svg>',
  check: '<svg viewBox="0 0 24 24" style="width:14px;height:14px;stroke:#3b1230;stroke-width:3"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};
const NAME_COLORS = ['#f0b9a0', '#e79bb4', '#d7b4f0', '#9fd4c4', '#f3d38a', '#a9c6f5', '#f5a3a3', '#c8e29a'];

const S = {
  me: null, profile: null,
  chats: new Map(),       // id -> {id,is_group,title,avatar_path,last_message_at, members:Map(uid->member row), last:msg, unread}
  profiles: new Map(),    // uid -> profile
  msgs: new Map(),        // chatId -> array of messages (ascending)
  full: new Set(),        // chatIds with all history loaded
  open: null,             // open chat id
  online: new Set(),
  typing: new Map(),      // chatId -> Map(uid -> ts)
  urls: new Map(),        // path -> {url, exp}
  localUrls: new Map(),   // msg id -> blob url (own uploads)
  pending: new Map(),     // msg id -> 'sending'|'failed'
  chosen: new Map(),      // group builder
  caps: new Map(),        // capsule msg id -> sealed content (only when visible to me)
  seal: null,             // Date when composer is in capsule mode
  ch: null, pres: null, typ: null
};

/* ---------- small helpers ---------- */
function toast(t, ms = 2600) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, ms); }
function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('show', s.id === id); }
function initials(n) { n = (n || '?').trim(); let p = n.split(/\s+/); const w = p.filter(x => /^\p{L}/u.test(x)); if (w.length) p = w; return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?'; }
function nameOf(uid) { if (uid === S.me?.id) return 'You'; const p = S.profiles.get(uid); return p?.display_name || (p?.username ? '@' + p.username : '') || 'Someone'; }
function colorOf(uid) { let h = 0; for (const c of uid || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return NAME_COLORS[h % NAME_COLORS.length]; }
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
function hm(d) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function dayLabel(d) { const n = new Date(); const y = new Date(n); y.setDate(n.getDate() - 1); if (sameDay(d, n)) return 'Today'; if (sameDay(d, y)) return 'Yesterday'; const diff = (n - d) / 864e5; if (diff < 6) return d.toLocaleDateString([], { weekday: 'long' }); return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); }
function listTime(d) { const n = new Date(); if (sameDay(d, n)) return hm(d); const l = dayLabel(d); return l; }
function lastSeenText(uid) {
  if (S.online.has(uid)) return 'online';
  const p = S.profiles.get(uid); if (!p?.last_seen) return '';
  const d = new Date(p.last_seen); const l = dayLabel(d);
  return 'last seen ' + (l === 'Today' ? 'today' : l === 'Yesterday' ? 'yesterday' : l) + ' at ' + hm(d);
}
function fmtDur(ms) { const s = Math.max(0, Math.round((ms || 0) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function errMsg(e) { const m = e?.message || String(e || 'Something went wrong'); if (/invalid login/i.test(m)) return 'Wrong username or password.'; if (/already registered|already exists/i.test(m)) return 'That email already has an account. Sign in instead.'; if (/fetch|network/i.test(m)) return "Can't reach the server. Check your connection."; return m.charAt(0).toUpperCase() + m.slice(1); }

function avatarHTML(el, { uid, chat, cls = '' } = {}) {
  let label = '?', path = null, grp = false, on = false;
  if (chat) {
    if (chat.is_group) { label = initials(chat.title); path = chat.avatar_path; grp = true; }
    else { const o = otherOf(chat); label = initials(nameOf(o)); path = S.profiles.get(o)?.avatar_path; on = S.online.has(o); }
  } else if (uid) { const p = S.profiles.get(uid) || (uid === S.me?.id ? S.profile : null); label = initials(p?.display_name || p?.username); path = p?.avatar_path; on = uid !== S.me?.id && S.online.has(uid); }
  el.className = 'av ' + cls + (grp ? ' grp' : '');
  el.style.backgroundImage = ''; el.innerHTML = path ? '' : esc(label);
  if (path) signed(path).then(u => { if (u) el.style.backgroundImage = `url("${u}")`; else el.textContent = label; });
  if (on) el.insertAdjacentHTML('beforeend', '<i class="on"></i>');
  return el;
}
function avSpan(opts, cls = '') { const s = document.createElement('span'); return avatarHTML(s, { ...opts, cls }); }

/* signed URLs, cached */
async function signed(path) {
  const c = S.urls.get(path); if (c && c.exp > Date.now()) return c.url;
  if (c?.p) return c.p;
  const p = sb.storage.from(BUCKET).createSignedUrl(path, 3600 * 6).then(({ data, error }) => {
    if (error || !data) { S.urls.delete(path); return null; }
    S.urls.set(path, { url: data.signedUrl, exp: Date.now() + 3600 * 5 * 1000 }); return data.signedUrl;
  });
  S.urls.set(path, { p, exp: 0 }); return p;
}

/* ---------- viewport (iOS keyboard) ---------- */
function fitVH() { const h = window.visualViewport ? window.visualViewport.height : window.innerHeight; document.documentElement.style.setProperty('--vh', h + 'px'); if (window.visualViewport) window.scrollTo(0, 0); }
if (window.visualViewport) { visualViewport.addEventListener('resize', () => { const nearBottom = isNearBottom(); fitVH(); if (nearBottom) scrollBottom(); }); visualViewport.addEventListener('scroll', fitVH); }
window.addEventListener('resize', fitVH); fitVH();

/* ---------- auth ---------- */
let creating = false;
const USER_RE = /^[a-z0-9_.]{3,20}$/;
const cleanUser = v => v.trim().toLowerCase().replace(/^@+/, '');
const userOk = u => USER_RE.test(u) && !/^[._]|[._]$/.test(u);
const SYNTH = '@u.neska.invalid';
function setAuthMode(c) {
  creating = c; $('nameField').hidden = !c; $('userField').hidden = !c; $('mailField').hidden = !c; $('loginField').hidden = c;
  $('authEmail').required = !c; $('authUser').required = c;
  $('authBtn').textContent = c ? 'Create account' : 'Sign in'; $('authSwitch').textContent = c ? 'Have an account? Sign in' : 'New here? Create an account';
  $('authPass').autocomplete = c ? 'new-password' : 'current-password'; $('authErr').textContent = '';
}
$('authSwitch').onclick = () => setAuthMode(!creating);
function watchAvail(inp, out, selfOk) {
  let t; inp.addEventListener('input', () => {
    const u = cleanUser(inp.value); if (inp.value !== u && !inp.value.startsWith('@')) inp.value = u;
    clearTimeout(t); out.className = 'avail'; out.textContent = '';
    if (!u) return; if (!userOk(u)) { out.className = 'avail no'; out.textContent = '3 to 20 letters, numbers, dots or underscores'; return; }
    if (selfOk && selfOk() === u) return;
    t = setTimeout(async () => { const { data } = await sb.rpc('nc_username_free', { p_name: u }); if (cleanUser(inp.value) !== u) return; out.className = 'avail ' + (data ? 'ok' : 'no'); out.textContent = data ? '@' + u + ' is free ✓' : '@' + u + ' is taken'; }, 350);
  });
}
watchAvail($('authUser'), $('userAvail'));
async function signInUser(login, password) {
  if (login.includes('@') && !login.startsWith('@')) { const { error } = await sb.auth.signInWithPassword({ email: login.toLowerCase(), password }); if (error) throw error; return; }
  const u = cleanUser(login); if (!userOk(u)) throw new Error('Wrong username or password.');
  const first = await sb.auth.signInWithPassword({ email: u + SYNTH, password }); if (!first.error) return;
  const r = await fetch(SB_URL + '/functions/v1/nc-login', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ username: u, password }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error(j.error || 'Wrong username or password.');
  const { error } = await sb.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token }); if (error) throw error;
}
$('authForm').onsubmit = async e => {
  e.preventDefault(); const btn = $('authBtn'); btn.disabled = true; $('authErr').textContent = '';
  const password = $('authPass').value;
  try {
    if (creating) {
      const name = $('authName').value.trim(), u = cleanUser($('authUser').value), mail = $('authMail').value.trim().toLowerCase();
      if (!userOk(u)) throw new Error('Pick a username: 3 to 20 letters, numbers, dots or underscores.');
      const { data: free } = await sb.rpc('nc_username_free', { p_name: u }); if (!free) throw new Error('@' + u + ' is taken. Try another.');
      const email = mail || u + SYNTH;
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name, username: u } } });
      if (error) throw error;
      if (!data.session) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw new Error('Account created. Sign in to continue.'); }
      if (name) S.pendingName = name; S.pendingUser = u;
    } else await signInUser($('authEmail').value.trim(), password);
  } catch (err) { $('authErr').textContent = /already registered|already exists/i.test(err?.message || '') ? 'That email already has an account. Sign in instead.' : errMsg(err); }
  btn.disabled = false;
};
watchAvail($('pickIn'), $('pickAvail'));
$('pickForm').onsubmit = async e => {
  e.preventDefault(); $('pickErr').textContent = '';
  const { data, error } = await sb.rpc('nc_set_username', { p_name: $('pickIn').value }); if (error) { $('pickErr').textContent = errMsg(error); return; }
  S.profile.username = data; S.pickDone?.();
};

let booted = false;
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'TOKEN_REFRESHED' && session) { sb.realtime.setAuth(session.access_token); return; }
  if (session?.user) { if (!booted || S.me?.id !== session.user.id) { booted = true; S.me = session.user; setTimeout(start, 0); } }
  else if (ev === 'SIGNED_OUT' || ev === 'INITIAL_SESSION') { booted = false; stop(); S.me = null; setAuthMode(false); show('auth'); }
});

async function start() {
  show('splash');
  try {
    const PCOLS = 'id,username,display_name,avatar_path,about,last_seen';
    let { data: prof } = await sb.from('nc_profiles').select(PCOLS).eq('id', S.me.id).maybeSingle();
    if (!prof) { await sb.from('nc_profiles').insert({ id: S.me.id, email: S.me.email.toLowerCase(), display_name: S.pendingName || S.me.email.split('@')[0] }); ({ data: prof } = await sb.from('nc_profiles').select(PCOLS).eq('id', S.me.id).maybeSingle()); }
    else if (S.pendingName && prof.display_name !== S.pendingName) { await sb.from('nc_profiles').update({ display_name: S.pendingName }).eq('id', S.me.id); prof.display_name = S.pendingName; }
    if (S.pendingUser && !prof.username) { const { data: u } = await sb.rpc('nc_set_username', { p_name: S.pendingUser }); if (u) prof.username = u; }
    S.pendingName = null; S.pendingUser = null; S.profile = prof; S.profiles.set(prof.id, prof);
    if (!prof.username) { $('pickIn').value = ''; $('pickAvail').textContent = ''; show('pickUser'); await new Promise(res => { S.pickDone = res; }); S.pickDone = null; show('splash'); }
    avatarHTML($('meAv'), { uid: S.me.id, cls: 'sm' });
    await loadChats();
    subscribe();
    sb.rpc('nc_mark_delivered').then(() => {});
    touch();
    show('list'); syncPush(false); loadStatuses().catch(() => {});
    const want = location.hash.match(/^#c=([0-9a-f-]{36})/); if (want && S.chats.has(want[1])) openChat(want[1], true);
    const wc = location.hash.match(/^#call=([0-9a-f-]{36})/); if (wc) history.replaceState(null, '', location.pathname + location.search);
    checkIncoming(wc && wc[1]);
  } catch (e) { console.error(e); toast(errMsg(e)); show('list'); }
}
function stop() { try { if (CALL) endCall('hangup'); } catch {} try { S.ch && sb.removeChannel(S.ch); S.pres && sb.removeChannel(S.pres); S.typ && sb.removeChannel(S.typ); } catch {} S.ch = S.pres = S.typ = null; S.chats.clear(); S.msgs.clear(); S.full.clear(); S.profiles.clear(); S.open = null; S.online.clear(); S.caps.clear(); S.st?.clear(); }

/* ---------- data ---------- */
async function loadChats() {
  const { data: mine, error } = await sb.from('nc_members').select('chat_id').eq('user_id', S.me.id);
  if (error) throw error;
  const ids = (mine || []).map(r => r.chat_id);
  S.chats.clear();
  if (ids.length) {
    const [{ data: chats }, { data: members }] = await Promise.all([
      sb.from('nc_chats').select('*').in('id', ids),
      sb.from('nc_members').select('*').in('chat_id', ids)
    ]);
    for (const c of chats || []) S.chats.set(c.id, { ...c, members: new Map(), last: null, unread: 0 });
    for (const m of members || []) S.chats.get(m.chat_id)?.members.set(m.user_id, m);
    await loadProfiles([...new Set((members || []).map(m => m.user_id))]);
    await Promise.all([...S.chats.values()].map(loadPreview));
  }
  renderList();
}
async function loadProfiles(ids) {
  ids = ids.filter(Boolean); if (!ids.length) return;
  const { data } = await sb.from('nc_profiles').select('id,username,display_name,avatar_path,about,last_seen').in('id', ids);
  for (const p of data || []) S.profiles.set(p.id, p);
}
async function loadPreview(c) {
  const mine = c.members.get(S.me.id);
  const [{ data: last }, { count }] = await Promise.all([
    sb.from('nc_messages').select('*').eq('chat_id', c.id).order('created_at', { ascending: false }).limit(1),
    sb.from('nc_messages').select('id', { count: 'exact', head: true }).eq('chat_id', c.id).neq('sender_id', S.me.id).neq('kind', 'system').gt('created_at', mine?.last_read_at || '1970-01-01')
  ]);
  c.last = last?.[0] || null; c.unread = count || 0;
}
function otherOf(c) { for (const uid of c.members.keys()) if (uid !== S.me.id) return uid; return S.me.id; }
function chatTitle(c) { return c.is_group ? (c.title || 'Group') : nameOf(otherOf(c)); }

/* ticks for my message */
function tickState(m) {
  if (S.pending.has(m.id)) return S.pending.get(m.id) === 'failed' ? 'failed' : 'pending';
  const c = S.chats.get(m.chat_id); if (!c) return 'sent';
  const t = new Date(m.created_at).getTime(); let read = true, deliv = true, others = 0;
  for (const [uid, mem] of c.members) { if (uid === S.me.id) continue; others++; if (!(new Date(mem.last_read_at).getTime() >= t)) read = false; if (!(new Date(mem.last_delivered_at).getTime() >= t)) deliv = false; }
  if (!others) return 'sent';
  return read ? 'read' : deliv ? 'delivered' : 'sent';
}
function tickHTML(m) {
  const s = tickState(m);
  if (s === 'pending') return `<span class="tick pend" data-t="pending">${ICON.clock}</span>`;
  if (s === 'failed') return `<span class="tick" data-t="failed" style="color:#ff9c9c">!</span>`;
  return `<span class="tick ${s === 'read' ? 'read' : ''}" data-t="${s}">${s === 'sent' ? ICON.tick1 : ICON.tick2}</span>`;
}

/* ---------- list ---------- */
function previewText(m, c) {
  if (!m) return c.is_group ? 'Group created' : 'Say hi 👋';
  const who = c.is_group && m.kind !== 'system' ? (m.sender_id === S.me.id ? 'You: ' : nameOf(m.sender_id) + ': ') : '';
  if (m.kind === 'system') return esc(nameOf(m.sender_id) + ' ' + (m.body || ''));
  const tk = m.sender_id === S.me.id && !c.is_group ? tickHTML(m) : '';
  if (m.kind === 'capsule') { const u = new Date(m.unlock_at); return tk + esc(who) + (u <= Date.now() ? '🪙 Capsule opened' : '🪙 Capsule · opens ' + esc(whenLabel(u))); }
  if (m.deleted_at) return esc(who) + '🚫 ' + (m.sender_id === S.me.id ? 'You deleted this message' : 'This message was deleted');
  if (m.kind === 'call') { const ci = callInfo(m); return `<span class="${ci.bad ? 'callbad' : ''}">${ICON.phone} ${esc(ci.label)}</span>`; }
  if (m.kind === 'image') return tk + esc(who) + ICON.cam + ' Photo';
  if (m.kind === 'voice') return tk + esc(who) + ICON.mic + ' Voice note ' + fmtDur(m.duration_ms);
  return tk + esc(who + (m.body || ''));
}
function renderList() {
  const q = $('listSearch').value.trim().toLowerCase();
  const arr = [...S.chats.values()].sort((a, b) => new Date(b.last?.created_at || b.last_message_at) - new Date(a.last?.created_at || a.last_message_at));
  const box = $('chatList'); box.innerHTML = '';
  let n = 0, totalUnread = 0;
  for (const c of arr) {
    totalUnread += c.unread;
    const title = chatTitle(c); if (q && !title.toLowerCase().includes(q)) continue; n++;
    const b = document.createElement('button'); b.className = 'ci' + (c.unread ? ' unread' : ''); b.dataset.id = c.id;
    const typing = typingText(c.id);
    b.appendChild(avSpan({ chat: c }));
    b.insertAdjacentHTML('beforeend', `<div class="mid"><div class="top"><span class="name">${esc(title)}</span><span class="time">${c.last ? listTime(new Date(c.last.created_at)) : ''}</span></div><div class="bot"><span class="prev">${typing ? `<span style="color:var(--gold)">${esc(typing)}</span>` : previewText(c.last, c)}</span>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</div></div>`);
    b.onclick = () => openChat(c.id);
    box.appendChild(b);
  }
  $('emptyList').hidden = S.chats.size > 0 || S.tab === 'status';
  document.title = totalUnread ? `(${totalUnread}) Neska Chats` : 'Neska Chats';
  $('backUnread').textContent = (() => { let u = 0; for (const c of S.chats.values()) if (c.id !== S.open) u += c.unread; return u ? u : ''; })();
}
$('listSearch').oninput = renderList;

/* ---------- chat view ---------- */
async function openChat(id, fromHash) {
  const c = S.chats.get(id); if (!c) return;
  setSeal(null); setReply(null); S.open = id; tellSW(); clearNotifs(id); if (!fromHash) history.pushState({ c: id }, '', '#c=' + id);
  $('msgsInner').innerHTML = ''; renderHeader(); show('chat');
  if (!S.msgs.has(id)) await loadMessages(id);
  renderMessages(true);
  markRead();
  if (!matchMedia('(pointer:coarse)').matches) $('msgInput').focus();
}
function closeChat() { setSeal(null); setReply(null); S.open = null; tellSW(); stopRecording(true); show('list'); renderList(); }
$('backBtn').onclick = () => { if (location.hash.startsWith('#c=')) history.back(); else closeChat(); };
window.addEventListener('popstate', () => { const m = location.hash.match(/^#c=([0-9a-f-]{36})/); if (m) { if (S.open !== m[1]) openChat(m[1], true); } else if (S.open) closeChat(); });

function renderHeader() {
  const c = S.chats.get(S.open); if (!c) return;
  avatarHTML($('peerAv'), { chat: c, cls: 'sm' });
  $('peerName').textContent = chatTitle(c);
  $('callBtn').hidden = !!c.is_group;
  const st = $('peerStatus'); const typing = typingText(c.id);
  if (typing) { st.textContent = typing; st.className = 'typing'; }
  else if (c.is_group) { st.className = ''; st.textContent = [...c.members.keys()].map(u => u === S.me.id ? 'You' : nameOf(u)).join(', '); }
  else { st.className = ''; st.textContent = lastSeenText(otherOf(c)); }
}

async function loadMessages(id, before) {
  let q = sb.from('nc_messages').select('*').eq('chat_id', id).order('created_at', { ascending: false }).limit(50);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q; if (error) { toast(errMsg(error)); return; }
  const rows = (data || []).reverse();
  if ((data || []).length < 50) S.full.add(id);
  const cur = S.msgs.get(id) || [];
  const seen = new Set(cur.map(m => m.id));
  S.msgs.set(id, [...rows.filter(m => !seen.has(m.id)), ...cur]);
  await loadCaps(rows.filter(m => m.kind === 'capsule' && (m.sender_id === S.me.id || new Date(m.unlock_at) <= Date.now())).map(m => m.id));
}

function msgNode(m, prev) {
  const c = S.chats.get(m.chat_id); const d = new Date(m.created_at);
  const frag = document.createDocumentFragment();
  if (!prev || !sameDay(new Date(prev.created_at), d)) { const dd = document.createElement('div'); dd.className = 'day'; dd.textContent = dayLabel(d); frag.appendChild(dd); prev = null; }
  if (m.kind === 'system') { const s = document.createElement('div'); s.className = 'sys'; s.textContent = nameOf(m.sender_id) + ' ' + (m.body || ''); frag.appendChild(s); return frag; }
  const mine = m.sender_id === S.me.id;
  const cont = prev && prev.kind !== 'system' && prev.sender_id === m.sender_id && (d - new Date(prev.created_at)) < 5 * 60e3;
  const el = document.createElement('div'); el.className = `m ${mine ? 'me' : 'them'}${cont ? ' cont' : ' gap'}${m.kind === 'image' ? ' img' : ''}`; el.dataset.id = m.id;
  let who = c?.is_group && !mine && !cont ? `<div class="who" style="color:${colorOf(m.sender_id)}">${esc(nameOf(m.sender_id))}</div>` : '';
  if (m.deleted_at) { el.classList.add('del'); el.classList.remove('img'); el.innerHTML = `${who}<span class="txt"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>${mine ? 'You deleted this message' : 'This message was deleted'}</span><span class="meta">${hm(d)}</span>`; frag.appendChild(el); return frag; }
  if (m.reply_to) who += quoteHTML(m.reply_to, m.chat_id);
  if (m.status_quote) who += `<div class="quote stq"><b>${mine ? 'You replied to their status' : 'Replied to your status'}</b><span>${esc(m.status_quote)}</span></div>`;
  const meta = `<span class="meta">${hm(d)}${mine ? tickHTML(m) : ''}</span>`;
  if (m.kind === 'capsule') { renderCapsule(el, m, who, meta); frag.appendChild(el); return frag; }
  if (m.kind === 'call') { renderCallMsg(el, m, d); frag.appendChild(el); return frag; }
  fillContent(el, m, who, meta);
  frag.appendChild(el); return frag;
}
function fillContent(el, m, who, meta) {
  if (m.kind === 'image') {
    el.classList.add('img');
    const ratio = m.width && m.height ? `aspect-ratio:${m.width}/${m.height};` : '';
    el.innerHTML = `${who}<img alt="Photo" style="${ratio}">${meta}`;
    const img = el.querySelector('img');
    const local = S.localUrls.get(m.id);
    if (local) img.src = local; else if (m.media_path) signed(m.media_path).then(u => { if (u) img.src = u; });
    img.onclick = () => { $('viewerImg').src = img.src; $('viewer').hidden = false; };
  } else if (m.kind === 'voice') {
    el.innerHTML = `${who}<div class="voice"><button class="pp" aria-label="Play">${ICON.play}</button><div class="trk">${bars(m.id)}</div><span class="dur">${fmtDur(m.duration_ms)}</span></div>${meta}`;
    wireVoice(el, m);
  } else {
    el.innerHTML = `${who}<span class="txt">${linkify(esc(m.body || ''))}</span>${meta}`;
  }
}

/* ---------- Coin Capsules ---------- */
function capOpen(m) { return new Date(m.unlock_at).getTime() <= Date.now() && S.caps.has(m.id); }
function countdown(ms) {
  if (ms <= 0) return 'opening…';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
  if (d >= 1) return `${d}d ${h}h`; if (h >= 1) return `${h}h ${mi}m`; return `${mi}:${String(se).padStart(2, '0')}`;
}
function whenLabel(d) { const l = dayLabel(d); return (l === 'Today' ? 'today' : l === 'Yesterday' ? 'yesterday' : l) + ' at ' + hm(d); }
function renderCapsule(el, m, who, meta, reveal) {
  const u = new Date(m.unlock_at); const mine = m.sender_id === S.me.id; const cap = S.caps.get(m.id);
  el.classList.add('cap'); el.classList.remove('img');
  if (capOpen(m)) {
    el.classList.add('open'); el.classList.toggle('reveal', !!reveal);
    const x = { ...cap, id: m.id, chat_id: m.chat_id };
    const inner = document.createElement('div'); inner.className = 'capin' + (x.kind === 'image' ? ' img' : '');
    fillContent(inner, x, '', '');
    el.innerHTML = `${who}<div class="caphd"><img class="coin xs" src="emblem.png" alt="">Capsule · sealed ${esc(dayLabel(new Date(m.created_at)).toLowerCase())}</div>`;
    el.appendChild(inner); el.insertAdjacentHTML('beforeend', meta);
    return;
  }
  el.classList.add('locked');
  el.innerHTML = `${who}<div class="capbox"><img class="coin capcoin" src="emblem.png" alt=""><div class="captx"><b>Coin Capsule</b><span>Opens in <b class="cd" data-u="${u.getTime()}">${countdown(u - Date.now())}</b></span><small>${esc(whenLabel(u))}</small></div></div>${mine ? '<button class="peek">Only you can peek</button><div class="peekin" hidden></div>' : ''}${meta}`;
  if (mine) {
    const btn = el.querySelector('.peek'), box = el.querySelector('.peekin');
    btn.onclick = () => {
      if (!box.hidden) { box.hidden = true; box.innerHTML = ''; btn.textContent = 'Only you can peek'; return; }
      if (!cap) { toast('Still sealing…'); return; }
      const inner = document.createElement('div'); inner.className = 'capin' + (cap.kind === 'image' ? ' img' : '');
      fillContent(inner, { ...cap, id: m.id, chat_id: m.chat_id }, '', ''); box.appendChild(inner); box.hidden = false; btn.textContent = 'Hide';
    };
  }
}
async function loadCaps(ids) {
  ids = ids.filter(id => !S.caps.has(id)); if (!ids.length) return [];
  const { data } = await sb.from('nc_capsules').select('*').in('message_id', ids);
  for (const c of data || []) S.caps.set(c.message_id, c);
  return data || [];
}
let capBusy = false;
async function capTick() {
  // live countdowns in the open chat; open capsules whose time has come
  const now = Date.now(); const due = [];
  for (const b of document.querySelectorAll('#msgsInner .cd')) { const u = +b.dataset.u; b.textContent = countdown(u - now); if (u <= now) due.push(b.closest('.m').dataset.id); }
  if (due.length && !capBusy) {
    capBusy = true;
    try {
      await loadCaps(due);
      for (const id of due) {
        if (!S.caps.has(id)) continue;
        const m = (S.msgs.get(S.open) || []).find(x => x.id === id); const el = document.querySelector(`.m[data-id="${id}"]`);
        if (m && el) { const who = el.querySelector('.who')?.outerHTML || ''; const meta = el.querySelector('.meta')?.outerHTML || ''; renderCapsule(el, m, who, meta, true); }
      }
    } finally { capBusy = false; }
  }
  // chat list previews
  for (const c of S.chats.values()) if (c.last?.kind === 'capsule' && !c.last._shownOpen && new Date(c.last.unlock_at).getTime() <= now) { c.last._shownOpen = true; renderList(); break; }
}
setInterval(capTick, 1000);

function setSeal(d) {
  S.seal = d; if (d && S.reply) setReply(null); $('sealBar').hidden = !d; $('capBtn').classList.toggle('on', !!d);
  if (d) { $('sealWhen').textContent = whenLabel(d); input.placeholder = 'Seal a message, photo or voice note'; } else input.placeholder = 'Message';
}
function presetTimes() {
  const n = new Date(), out = [];
  out.push(['In 1 hour', new Date(n.getTime() + 3600e3)]);
  const tonight = new Date(n); tonight.setHours(21, 0, 0, 0);
  if (tonight - n > 30 * 60e3) out.push(['Tonight, 9 PM', tonight]);
  const morn = new Date(n); morn.setDate(n.getDate() + 1); morn.setHours(8, 0, 0, 0); out.push(['Tomorrow, 8 AM', morn]);
  const wk = new Date(n); wk.setDate(n.getDate() + 7); wk.setHours(9, 0, 0, 0); out.push(['In a week', wk]);
  const ny = new Date(n.getFullYear() + 1, 0, 1, 0, 0, 0); out.push([`New Year ${ny.getFullYear()}`, ny]);
  const yr = new Date(n); yr.setFullYear(n.getFullYear() + 1); out.push(['A year from now', yr]);
  return out;
}
function pad2(x) { return String(x).padStart(2, '0'); }
function localInput(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
$('capBtn').onclick = () => {
  if (S.seal) { setSeal(null); return; }
  const box = $('capPresets'); box.innerHTML = '';
  for (const [label, d] of presetTimes()) { const b = document.createElement('button'); b.className = 'preset'; b.innerHTML = `<b>${esc(label)}</b><small>${esc(whenLabel(d))}</small>`; b.onclick = () => { closeSheets(); setSeal(d); input.focus(); }; box.appendChild(b); }
  const min = new Date(Date.now() + 5 * 60e3); $('capCustom').min = localInput(min); $('capCustom').value = localInput(new Date(Date.now() + 24 * 3600e3)); $('capErr').textContent = '';
  openSheet('capSheet');
};
$('capCustomGo').onclick = () => {
  const v = $('capCustom').value; const d = v ? new Date(v) : null;
  if (!d || isNaN(d)) { $('capErr').textContent = 'Pick a date and time.'; return; }
  if (d - Date.now() < 2 * 60e3) { $('capErr').textContent = 'Pick a time at least a few minutes away.'; return; }
  closeSheets(); setSeal(d); input.focus();
};
$('sealOff').onclick = () => setSeal(null);

/* send a capsule: inner = {kind, body?, width?, height?, duration_ms?, media_mime?}, blob for media */
async function sendCapsule(inner, blob, ext) {
  const unlock = S.seal; setSeal(null);
  const m = localMsg({ kind: 'capsule', unlock_at: unlock.toISOString() });
  const cap = { message_id: m.id, chat_id: m.chat_id, sender_id: S.me.id, unlock_at: m.unlock_at, ...inner };
  if (blob) { cap.media_path = `${m.chat_id}/cap/${m.id}.${ext}`; S.localUrls.set(m.id, URL.createObjectURL(blob)); }
  S.caps.set(m.id, cap); S.pending.set(m.id, 'sending'); appendMessage(m);
  if (blob) {
    const up = await sb.storage.from(BUCKET).upload(cap.media_path, blob, { contentType: inner.media_mime, upsert: false });
    if (up.error) { S.pending.set(m.id, 'failed'); refreshTicks(m.chat_id); toast("Capsule didn't upload. " + errMsg(up.error)); return; }
  }
  const { data, error } = await sb.rpc('nc_send_capsule', { p_id: m.id, p_chat: m.chat_id, p_unlock: m.unlock_at, p_kind: inner.kind, p_body: inner.body ?? null, p_media_path: cap.media_path ?? null, p_media_mime: inner.media_mime ?? null, p_duration_ms: inner.duration_ms ?? null, p_width: inner.width ?? null, p_height: inner.height ?? null });
  if (error) { S.pending.set(m.id, 'failed'); refreshTicks(m.chat_id); toast("Couldn't seal it. " + errMsg(error)); return; }
  S.pending.delete(m.id); Object.assign(m, data);
  const c = S.chats.get(m.chat_id); if (c) { c.last = m; const me = c.members.get(S.me.id); if (me) { me.last_read_at = data.created_at; me.last_delivered_at = data.created_at; } }
  refreshTicks(m.chat_id); renderList();
  toast('Sealed until ' + whenLabel(unlock));
}
function linkify(s) { return s.replace(/\bhttps?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener" style="color:var(--gold)">${u}</a>`); }
function bars(seed) { let h = 0; for (const ch of seed) h = (h * 33 + ch.charCodeAt(0)) >>> 0; let s = ''; for (let i = 0; i < 28; i++) { h = (h * 1103515245 + 12345) >>> 0; s += `<i style="height:${6 + (h % 18)}px"></i>`; } return s; }

function renderMessages(toBottom) {
  const id = S.open; const arr = S.msgs.get(id) || []; const box = $('msgsInner');
  const sc = $('msgs'); const prevH = sc.scrollHeight, prevTop = sc.scrollTop, near = isNearBottom();
  box.innerHTML = '';
  if (!S.full.has(id) && arr.length) { const b = document.createElement('button'); b.className = 'more'; b.textContent = 'Load earlier messages'; b.onclick = loadEarlier; box.appendChild(b); }
  let prev = null; for (const m of arr) { box.appendChild(msgNode(m, prev)); prev = m; }
  if (toBottom || near) scrollBottom(); else sc.scrollTop = prevTop + (sc.scrollHeight - prevH) * 0;
}
async function loadEarlier() {
  const id = S.open; const arr = S.msgs.get(id) || []; if (!arr.length) return;
  const sc = $('msgs'); const h = sc.scrollHeight;
  await loadMessages(id, arr[0].created_at); renderMessages(false);
  sc.scrollTop = sc.scrollHeight - h;
}
function appendMessage(m) {
  const arr = S.msgs.get(m.chat_id); if (!arr) return;
  if (arr.some(x => x.id === m.id)) return;
  arr.push(m);
  if (S.open === m.chat_id) { const near = isNearBottom() || m.sender_id === S.me.id; $('msgsInner').appendChild(msgNode(m, arr[arr.length - 2])); if (near) scrollBottom(); else $('toBottom').hidden = false; }
}
function refreshTicks(chatId) {
  if (S.open !== chatId) return;
  for (const el of document.querySelectorAll('#msgsInner .m.me')) {
    const m = (S.msgs.get(chatId) || []).find(x => x.id === el.dataset.id); if (!m) continue;
    const t = el.querySelector('.tick'); const want = tickState(m);
    if (t && t.dataset.t !== want) t.outerHTML = tickHTML(m);
  }
}
function isNearBottom() { const s = $('msgs'); return s.scrollHeight - s.scrollTop - s.clientHeight < 120; }
function scrollBottom() { const s = $('msgs'); requestAnimationFrame(() => { s.scrollTop = s.scrollHeight; $('toBottom').hidden = true; }); }
$('msgs').addEventListener('scroll', () => { if (isNearBottom()) $('toBottom').hidden = true; });
$('toBottom').onclick = scrollBottom;
$('viewer').onclick = () => { $('viewer').hidden = true; $('viewerImg').src = ''; };

let readT = 0;
function markRead() {
  const c = S.chats.get(S.open); if (!c || document.hidden) return;
  c.unread = 0;
  clearTimeout(readT); readT = setTimeout(async () => {
    const { data } = await sb.rpc('nc_mark_read', { p_chat: c.id });
    const mem = c.members.get(S.me.id); if (mem && data) { mem.last_read_at = data; mem.last_delivered_at = data; }
  }, 150);
}

/* ---------- sending ---------- */
const input = $('msgInput');
function syncComposer() { const has = input.value.trim().length > 0; $('sendBtn').hidden = !has; $('micBtn').hidden = has; input.style.height = 'auto'; input.style.height = Math.min(130, input.scrollHeight) + 'px'; }
input.addEventListener('input', () => { syncComposer(); sendTyping(); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); sendText(); } });
$('sendBtn').addEventListener('pointerdown', e => e.preventDefault()); // keep keyboard up on iOS
$('sendBtn').onclick = sendText;

function localMsg(fields) {
  const m = { id: uuid(), chat_id: S.open, sender_id: S.me.id, created_at: new Date().toISOString(), ...fields };
  if (S.reply && S.reply.chat_id === m.chat_id && fields.kind !== 'capsule') m.reply_to = S.reply.id;
  setReply(null); return m;
}
async function insertMsg(m) {
  S.pending.set(m.id, 'sending'); appendMessage(m);
  const row = { id: m.id, chat_id: m.chat_id, sender_id: m.sender_id, kind: m.kind, body: m.body ?? null, media_path: m.media_path ?? null, media_mime: m.media_mime ?? null, duration_ms: m.duration_ms ?? null, width: m.width ?? null, height: m.height ?? null, reply_to: m.reply_to ?? null, status_quote: m.status_quote ?? null };
  const { data, error } = await sb.from('nc_messages').insert(row).select().single();
  if (error) { S.pending.set(m.id, 'failed'); refreshTicks(m.chat_id); toast("Couldn't send. " + errMsg(error)); return false; }
  S.pending.delete(m.id); Object.assign(m, data);
  const c = S.chats.get(m.chat_id); if (c) { c.last = m; const me = c.members.get(S.me.id); if (me) { me.last_read_at = data.created_at; me.last_delivered_at = data.created_at; } }
  refreshTicks(m.chat_id); return true;
}
async function sendText() {
  const body = input.value.trim(); if (!body || !S.open) return;
  input.value = ''; syncComposer(); input.focus();
  if (S.seal) return sendCapsule({ kind: 'text', body });
  await insertMsg(localMsg({ kind: 'text', body }));
}

/* photos */
$('photoBtn').onclick = () => $('photoInput').click();
$('photoInput').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !S.open) return;
  try {
    const { blob, w, h } = await shrink(f, 1600, 0.82);
    if (S.seal) return sendCapsule({ kind: 'image', width: w, height: h, media_mime: 'image/jpeg' }, blob, 'jpg');
    const m = localMsg({ kind: 'image', width: w, height: h, media_mime: 'image/jpeg' });
    m.media_path = `${m.chat_id}/${m.id}.jpg`;
    S.localUrls.set(m.id, URL.createObjectURL(blob));
    S.pending.set(m.id, 'sending'); appendMessage(m);
    const up = await sb.storage.from(BUCKET).upload(m.media_path, blob, { contentType: 'image/jpeg', upsert: false });
    if (up.error) { S.pending.set(m.id, 'failed'); refreshTicks(m.chat_id); toast("Photo didn't upload. " + errMsg(up.error)); return; }
    const arr = S.msgs.get(m.chat_id); const i = arr.findIndex(x => x.id === m.id); if (i >= 0) arr.splice(i, 1);
    const el = document.querySelector(`.m[data-id="${m.id}"]`); el?.remove();
    await insertMsg(m);
  } catch (err) { toast("Couldn't read that photo."); console.error(err); }
};
async function shrink(file, max, q) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const W = src.width || src.naturalWidth, H = src.height || src.naturalHeight; const k = Math.min(1, max / Math.max(W, H));
  const w = Math.round(W * k), h = Math.round(H * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(src, 0, 0, w, h);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
  return { blob, w, h };
}

/* voice notes */
let rec = null;
function pickMime() { const c = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']; for (const t of c) if (window.MediaRecorder?.isTypeSupported?.(t)) return t; return ''; }
$('micBtn').onclick = startRecording;
async function startRecording() {
  if (!S.open || rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast("This browser can't record voice notes."); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { toast('Allow microphone access to send voice notes.'); return; }
  const mime = pickMime(); const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec = { mr, stream, chunks, t0: Date.now(), chat: S.open, mime: mr.mimeType || mime || 'audio/webm' };
  // level meter
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(); const an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(stream).connect(an); rec.ac = ac; rec.an = an; } catch {}
  mr.start(250);
  $('typeRow').hidden = true; $('recRow').hidden = false; $('recWave').innerHTML = '';
  rec.timer = setInterval(() => {
    $('recTime').textContent = fmtDur(Date.now() - rec.t0);
    let lvl = 0.2; if (rec.an) { const a = new Uint8Array(rec.an.fftSize); rec.an.getByteTimeDomainData(a); let s = 0; for (const v of a) s += Math.abs(v - 128); lvl = Math.min(1, s / a.length / 30); }
    const w = $('recWave'); w.insertAdjacentHTML('beforeend', `<i style="height:${4 + lvl * 20}px"></i>`); while (w.children.length > 60) w.firstChild.remove();
    if (Date.now() - rec.t0 > 5 * 60e3) sendRecording();
  }, 120);
}
function stopRecording(discard) {
  if (!rec) return Promise.resolve(null);
  const r = rec; rec = null; clearInterval(r.timer);
  $('typeRow').hidden = false; $('recRow').hidden = true; $('recTime').textContent = '0:00';
  return new Promise(res => {
    r.mr.onstop = () => { r.stream.getTracks().forEach(t => t.stop()); try { r.ac?.close(); } catch {} res(discard ? null : { blob: new Blob(r.chunks, { type: r.mime.split(';')[0] }), ms: Date.now() - r.t0, chat: r.chat, mime: r.mime.split(';')[0] }); };
    try { r.mr.state !== 'inactive' ? r.mr.stop() : r.mr.onstop(); } catch { res(null); }
  });
}
$('recCancel').onclick = () => stopRecording(true);
$('recSend').onclick = sendRecording;
async function sendRecording() {
  const v = await stopRecording(false); if (!v || v.ms < 600 || !v.blob.size) { if (v) toast('Hold on a bit longer to record.'); return; }
  const ext = /mp4|aac|m4a/.test(v.mime) ? 'm4a' : /ogg/.test(v.mime) ? 'ogg' : 'webm';
  if (S.seal) { const sv = S.open; S.open = v.chat; try { return await sendCapsule({ kind: 'voice', duration_ms: v.ms, media_mime: v.mime }, v.blob, ext); } finally { S.open = sv; } }
  const m = { id: uuid(), chat_id: v.chat, sender_id: S.me.id, created_at: new Date().toISOString(), kind: 'voice', duration_ms: v.ms, media_mime: v.mime };
  m.media_path = `${m.chat_id}/${m.id}.${ext}`;
  S.localUrls.set(m.id, URL.createObjectURL(v.blob));
  S.pending.set(m.id, 'sending'); appendMessage(m);
  const up = await sb.storage.from(BUCKET).upload(m.media_path, v.blob, { contentType: v.mime, upsert: false });
  if (up.error) { S.pending.set(m.id, 'failed'); refreshTicks(m.chat_id); toast("Voice note didn't upload. " + errMsg(up.error)); return; }
  const arr = S.msgs.get(m.chat_id); const i = arr.findIndex(x => x.id === m.id); if (i >= 0) arr.splice(i, 1);
  document.querySelector(`.m[data-id="${m.id}"]`)?.remove();
  await insertMsg(m);
}
let playing = null;
function wireVoice(el, m) {
  const btn = el.querySelector('.pp'), trk = el.querySelector('.trk'), dur = el.querySelector('.dur'), bs = [...trk.children];
  let audio = null;
  const paint = () => { if (!audio) return; const d = (audio.duration && isFinite(audio.duration)) ? audio.duration : (m.duration_ms || 1) / 1000; const p = audio.currentTime / d; bs.forEach((b, i) => b.classList.toggle('p', i / bs.length < p)); dur.textContent = fmtDur(audio.currentTime * 1000); };
  btn.onclick = async () => {
    if (!audio) {
      audio = new Audio(); audio.preload = 'auto';
      audio.src = S.localUrls.get(m.id) || await signed(m.media_path) || '';
      audio.ontimeupdate = paint;
      audio.onended = () => { btn.innerHTML = ICON.play; bs.forEach(b => b.classList.remove('p')); dur.textContent = fmtDur(m.duration_ms); playing = null; };
      audio.onpause = () => { btn.innerHTML = ICON.play; };
      audio.onplay = () => { btn.innerHTML = ICON.pause; };
      audio.onerror = () => toast("Couldn't play this voice note on this device.");
    }
    if (audio.paused) { if (playing && playing !== audio) playing.pause(); playing = audio; audio.play().catch(() => toast("Couldn't play this voice note.")); }
    else audio.pause();
  };
  trk.onclick = e => { if (!audio || !audio.duration || !isFinite(audio.duration)) return; const r = trk.getBoundingClientRect(); audio.currentTime = (e.clientX - r.left) / r.width * audio.duration; paint(); };
}

/* ---------- typing ---------- */
let lastTyping = 0;
function sendTyping() { if (!S.typ || !S.open || Date.now() - lastTyping < 2500) return; lastTyping = Date.now(); S.typ.send({ type: 'broadcast', event: 'typing', payload: { chat: S.open, uid: S.me.id } }); }
function typingText(chatId) {
  const m = S.typing.get(chatId); if (!m) return '';
  const now = Date.now(); const who = [...m].filter(([, t]) => now - t < 4000).map(([u]) => u); if (!who.length) return '';
  const c = S.chats.get(chatId); return c?.is_group ? (who.map(nameOf).join(', ') + ' typing…') : 'typing…';
}
setInterval(() => { if (S.typing.size) { let changed = false; const now = Date.now(); for (const [cid, m] of S.typing) for (const [u, t] of m) if (now - t > 4000) { m.delete(u); changed = true; } if (changed) { renderList(); if (S.open) renderHeader(); } } }, 1500);

/* ---------- realtime ---------- */
function subscribe() {
  S.ch = sb.channel('nc-db-' + S.me.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nc_messages' }, p => onMessage(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'nc_messages' }, p => onMsgUpdate(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'nc_members' }, p => onMember(p))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'nc_statuses' }, p => onStatusChange(p))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nc_status_views' }, p => onStatusChange(p))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'nc_calls' }, p => onCallRow(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'nc_chats' }, p => { const c = S.chats.get(p.new.id); if (c) { Object.assign(c, { title: p.new.title, avatar_path: p.new.avatar_path }); renderList(); if (S.open === c.id) renderHeader(); } })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'nc_profiles' }, p => { if (S.profiles.has(p.new.id)) { S.profiles.set(p.new.id, { ...S.profiles.get(p.new.id), ...p.new }); renderList(); if (S.open) renderHeader(); } })
    .subscribe(st => { if (st === 'SUBSCRIBED' && S.resync) { S.resync = false; resync(); } if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') S.resync = true; });
  S.pres = sb.channel('nc-online', { config: { presence: { key: S.me.id } } })
    .on('presence', { event: 'sync' }, () => { S.online = new Set(Object.keys(S.pres.presenceState())); S.online.delete(S.me.id); renderList(); if (S.open) renderHeader(); })
    .subscribe(async st => { if (st === 'SUBSCRIBED' && !document.hidden) await S.pres.track({ at: Date.now() }); });
  S.typ = sb.channel('nc-typing', { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'typing' }, ({ payload }) => { if (!payload || !S.chats.has(payload.chat) || payload.uid === S.me.id) return; if (!S.typing.has(payload.chat)) S.typing.set(payload.chat, new Map()); S.typing.get(payload.chat).set(payload.uid, Date.now()); renderList(); if (S.open === payload.chat) renderHeader(); })
    .subscribe();
}
async function onMessage(m) {
  let c = S.chats.get(m.chat_id);
  if (!c) { await loadChats(); c = S.chats.get(m.chat_id); if (!c) return; }
  if (!S.profiles.has(m.sender_id)) await loadProfiles([m.sender_id]);
  S.pending.delete(m.id);
  const arr = S.msgs.get(m.chat_id); const existing = arr?.find(x => x.id === m.id);
  if (existing) { Object.assign(existing, m); refreshTicks(m.chat_id); }
  else appendMessage(m);
  if (!c.last || new Date(m.created_at) >= new Date(c.last.created_at)) c.last = m;
  S.typing.get(m.chat_id)?.delete(m.sender_id);
  if (m.sender_id !== S.me.id && m.kind !== 'system') {
    if (S.open === m.chat_id && !document.hidden) markRead();
    else { c.unread++; sb.rpc('nc_mark_delivered').then(() => {}); ping(); }
  }
  renderList(); if (S.open === m.chat_id) renderHeader();
}
async function onMember(p) {
  const row = p.new && Object.keys(p.new).length ? p.new : p.old;
  if (p.eventType === 'INSERT' && !S.chats.has(row.chat_id)) { await loadChats(); return; }
  const c = S.chats.get(row.chat_id); if (!c) return;
  if (p.eventType === 'DELETE') { c.members.delete(row.user_id); }
  else { if (!c.members.has(row.user_id) && !S.profiles.has(row.user_id)) await loadProfiles([row.user_id]); c.members.set(row.user_id, { ...c.members.get(row.user_id), ...row }); }
  refreshTicks(c.id); renderList(); if (S.open === c.id) renderHeader();
}
async function resync() {
  await loadChats(); sb.rpc('nc_mark_delivered'); checkIncoming();
  if (S.open) { S.msgs.delete(S.open); S.full.delete(S.open); await loadMessages(S.open); renderMessages(true); markRead(); }
}
function ping() { try { navigator.vibrate?.(30); } catch {} }

/* presence / last seen */
async function touch() { if (!S.me) return; const { data } = await sb.rpc('nc_touch'); if (data && S.profile) S.profile.last_seen = data; }
setInterval(() => { if (S.me && !document.hidden) touch(); }, 60e3);
document.addEventListener('visibilitychange', async () => {
  if (!S.me) return;
  if (document.hidden) { touch(); try { await S.pres?.untrack(); } catch {} stopRecording(true); }
  else { touch(); try { await S.pres?.track({ at: Date.now() }); } catch {} sb.rpc('nc_mark_delivered'); if (S.open) markRead(); resync(); }
});
window.addEventListener('pagehide', () => { if (S.me) touch(); });

/* ---------- new chat / group ---------- */
function openSheet(id) { $('scrim').hidden = false; $(id).hidden = false; }
function closeSheets() { $('scrim').hidden = true; for (const s of document.querySelectorAll('.sheet')) s.hidden = true; }
$('scrim').onclick = closeSheets;
function contacts() { const set = new Map(); for (const c of S.chats.values()) for (const u of c.members.keys()) if (u !== S.me.id) set.set(u, S.profiles.get(u)); return [...set.entries()].filter(([, p]) => p).sort((a, b) => nameOf(a[0]).localeCompare(nameOf(b[0]))); }
function personRow(uid, onClick, selectable) {
  const p = S.profiles.get(uid); const b = document.createElement('button'); b.className = 'ci' + (selectable && S.chosen.has(uid) ? ' sel' : '');
  b.appendChild(avSpan({ uid }, 'sm'));
  b.insertAdjacentHTML('beforeend', `<div class="mid"><div class="top"><span class="name">${esc(nameOf(uid))}</span>${selectable ? `<span class="chk">${S.chosen.has(uid) ? ICON.check : ''}</span>` : ''}</div><div class="bot"><span class="prev">${esc(p?.about || (p?.username ? '@' + p.username : ''))}</span></div></div>`);
  b.onclick = onClick; return b;
}
function openNew(tab = 'dm') {
  S.chosen.clear(); $('dmEmail').value = ''; $('groupName').value = ''; $('gEmail').value = ''; $('dmErr').textContent = ''; $('gErr').textContent = '';
  setTab(tab); openSheet('newSheet');
}
function setTab(t) { for (const b of document.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.tab === t); $('paneDm').hidden = t !== 'dm'; $('paneGroup').hidden = t !== 'group'; t === 'dm' ? renderContacts() : renderGroupPick(); }
for (const b of document.querySelectorAll('.tab')) b.onclick = () => setTab(b.dataset.tab);
$('newBtn').onclick = () => openNew(); $('emptyNew').onclick = () => openNew();
function renderContacts() { const box = $('contacts'); box.innerHTML = ''; const cs = contacts(); if (!cs.length) box.innerHTML = '<p class="muted">No one yet. Add a friend by their @username.</p>'; for (const [u] of cs) box.appendChild(personRow(u, () => startDm(u))); }
function renderGroupPick() {
  const box = $('gContacts'); box.innerHTML = ''; const cs = contacts();
  const extra = [...S.chosen.keys()].filter(u => !cs.some(([x]) => x === u));
  for (const u of [...extra, ...cs.map(([x]) => x)]) box.appendChild(personRow(u, () => { S.chosen.has(u) ? S.chosen.delete(u) : S.chosen.set(u, true); renderGroupPick(); }, true));
  if (!box.children.length) box.innerHTML = '<p class="muted">Add people by @username above.</p>';
  $('gChosen').innerHTML = [...S.chosen.keys()].map(u => `<span class="chip">${esc(nameOf(u))}</span>`).join('');
}
async function findByEmail(q) {
  q = q.trim(); if (!q) throw new Error('Type a @username.');
  const isMail = q.includes('@') && !q.startsWith('@');
  const me = cleanUser(q); if (!isMail && me === S.profile?.username || isMail && q.toLowerCase() === S.me.email.toLowerCase()) throw new Error("That's you.");
  const { data, error } = await sb.rpc('nc_find_user', { p_query: q }); if (error) throw error;
  const p = data?.[0]; if (!p) throw new Error(isMail ? 'No Neska account matches that.' : 'No one has @' + me + ' yet. Check the spelling.');
  S.profiles.set(p.id, { ...S.profiles.get(p.id), ...p }); return p;
}
$('dmForm').onsubmit = async e => { e.preventDefault(); $('dmErr').textContent = ''; try { const p = await findByEmail($('dmEmail').value); await startDm(p.id); } catch (err) { $('dmErr').textContent = errMsg(err); } };
async function startDm(uid) {
  const { data: cid, error } = await sb.rpc('nc_start_dm', { p_other: uid }); if (error) { toast(errMsg(error)); return; }
  if (!S.chats.has(cid)) await loadChats();
  closeSheets(); openChat(cid);
}
$('gAddForm').onsubmit = async e => { e.preventDefault(); $('gErr').textContent = ''; try { const p = await findByEmail($('gEmail').value); S.chosen.set(p.id, true); $('gEmail').value = ''; renderGroupPick(); } catch (err) { $('gErr').textContent = errMsg(err); } };
$('gCreate').onclick = async () => {
  $('gErr').textContent = ''; const title = $('groupName').value.trim();
  if (!title) { $('gErr').textContent = 'Give the group a name.'; return; }
  if (!S.chosen.size) { $('gErr').textContent = 'Add at least one person.'; return; }
  $('gCreate').disabled = true;
  const { data: cid, error } = await sb.rpc('nc_create_group', { p_title: title, p_members: [...S.chosen.keys()] });
  $('gCreate').disabled = false;
  if (error) { $('gErr').textContent = errMsg(error); return; }
  await loadChats(); closeSheets(); openChat(cid);
};

/* ---------- profile ---------- */
$('meBtn').onclick = () => { const p = S.profile; $('meName').value = p?.display_name || ''; $('meAbout').value = p?.about || ''; $('meUser').value = p?.username || ''; $('meEmail').textContent = S.me.email.endsWith(SYNTH) ? 'Signed in with @' + (p?.username || '') + '. No email on this account.' : S.me.email + ' · private, only you see this'; avatarHTML($('meAvBig'), { uid: S.me.id, cls: 'xl' }); openSheet('meSheet'); };
$('meSave').onclick = async () => {
  const display_name = $('meName').value.trim() || S.profile?.username || 'Me', about = $('meAbout').value.trim();
  const nu = cleanUser($('meUser').value);
  if (nu && nu !== S.profile?.username) { const { data, error } = await sb.rpc('nc_set_username', { p_name: nu }); if (error) { toast(errMsg(error)); return; } S.profile.username = data; }
  const { error } = await sb.from('nc_profiles').update({ display_name, about }).eq('id', S.me.id);
  if (error) { toast(errMsg(error)); return; }
  Object.assign(S.profile, { display_name, about }); closeSheets(); toast('Saved');
};
$('avChange').onclick = $('meAvBig').onclick = () => $('avInput').click();
$('avInput').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const { blob } = await shrink(f, 512, 0.85); const path = `avatars/${S.me.id}/${Date.now()}.jpg`;
    const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
    const { error } = await sb.from('nc_profiles').update({ avatar_path: path }).eq('id', S.me.id); if (error) throw error;
    S.profile.avatar_path = path; avatarHTML($('meAvBig'), { uid: S.me.id, cls: 'xl' }); avatarHTML($('meAv'), { uid: S.me.id, cls: 'sm' }); toast('Photo updated');
  } catch (err) { toast(errMsg(err)); }
};
$('signOut').onclick = async () => { closeSheets(); try { await S.pres?.untrack(); } catch {} await touch(); await dropPush(); await sb.auth.signOut(); };

/* chat info */
$('peerBtn').onclick = () => {
  const c = S.chats.get(S.open); if (!c) return;
  avatarHTML($('infoAv'), { chat: c, cls: 'xl' }); $('infoName').textContent = chatTitle(c);
  const body = $('infoBody'); body.innerHTML = '';
  if (c.is_group) {
    $('infoSub').textContent = `Group · ${c.members.size} members`;
    body.insertAdjacentHTML('beforeend', '<h4>Members</h4>');
    const box = document.createElement('div'); box.className = 'people';
    for (const u of c.members.keys()) box.appendChild(personRow(u, () => { if (u !== S.me.id) { closeSheets(); startDm(u); } }));
    body.appendChild(box);
    const add = document.createElement('form'); add.className = 'inline'; add.innerHTML = '<input autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Add member by @username" autocomplete="off"><button class="btn sm">Add</button>';
    add.onsubmit = async e => { e.preventDefault(); try { const p = await findByEmail(add.querySelector('input').value); const { error } = await sb.rpc('nc_add_members', { p_chat: c.id, p_members: [p.id] }); if (error) throw error; c.members.set(p.id, { chat_id: c.id, user_id: p.id, last_read_at: new Date(0).toISOString(), last_delivered_at: new Date(0).toISOString() }); closeSheets(); toast(nameOf(p.id) + ' added'); renderHeader(); } catch (err) { toast(errMsg(err)); } };
    body.appendChild(add);
    const leave = document.createElement('button'); leave.className = 'btn full ghost'; leave.style.color = '#ff9c9c'; leave.textContent = 'Leave group';
    leave.onclick = async () => { if (!confirm('Leave this group?')) return; const { error } = await sb.rpc('nc_leave_group', { p_chat: c.id }); if (error) { toast(errMsg(error)); return; } S.chats.delete(c.id); closeSheets(); history.back(); };
    body.appendChild(leave);
  } else {
    const o = otherOf(c); const p = S.profiles.get(o);
    $('infoSub').textContent = lastSeenText(o);
    body.innerHTML = `<div class="field"><span>About</span><div>${esc(p?.about || '')}</div></div><div class="field"><span>Username</span><div>${p?.username ? '@' + esc(p.username) : ''}</div></div>`;
  }
  openSheet('infoSheet');
};


/* ---------- themes ---------- */
const THEMES = [
  ['plum', 'Neska Plum', '#1a0f1f', '#e8c4a8', '#c98a9b'],
  ['pearl', 'Rose Pearl', '#fbf4f1', '#c9995a', '#e7aab8'],
  ['gold', 'Midnight Gold', '#0d0b08', '#f0cf86', '#5a4520'],
  ['ocean', 'Ocean', '#06141f', '#8fe3d0', '#136a84'],
  ['emerald', 'Emerald', '#07150f', '#e6cf8a', '#1f6b4a'],
  ['sunset', 'Sunset', '#1c0c0c', '#ffc36b', '#ff8a6b'],
  ['lilac', 'Lilac', '#f5f2fb', '#a98bdc', '#d6a97c'],
];
function applyTheme(id) {
  const t = THEMES.find(x => x[0] === id) || THEMES[0];
  document.documentElement.dataset.theme = t[0]; try { localStorage.setItem('nc-theme', t[0]); } catch {}
  document.querySelector('meta[name="theme-color"]').content = t[2];
  for (const b of document.querySelectorAll('#themeGrid .sw')) b.classList.toggle('on', b.dataset.t === t[0]);
}
(function buildThemes() {
  const g = $('themeGrid'); if (!g) return;
  for (const [id, name, bg, a, b] of THEMES) {
    const el = document.createElement('button'); el.className = 'sw'; el.dataset.t = id;
    el.innerHTML = `<span class="chip" style="background:${bg}"><i style="background:linear-gradient(135deg,${a},${b})"></i><i style="background:${a};opacity:.55"></i></span><small>${name}</small>`;
    el.onclick = () => applyTheme(id); g.appendChild(el);
  }
  applyTheme(document.documentElement.dataset.theme || 'plum');
})();

/* ---------- reply / copy / delete ---------- */
function plainPreview(m) {
  if (!m) return 'Earlier message';
  if (m.deleted_at) return 'Deleted message';
  if (m.kind === 'capsule') return '🪙 Coin Capsule';
  if (m.kind === 'call') return '📞 ' + callInfo(m).label;
  if (m.kind === 'image') return '📷 Photo';
  if (m.kind === 'voice') return '🎤 Voice note ' + fmtDur(m.duration_ms);
  return (m.body || '').slice(0, 90);
}
function findMsg(id, chat) { return (S.msgs.get(chat) || []).find(x => x.id === id); }
function quoteHTML(id, chat) {
  const o = findMsg(id, chat); const name = !o ? '' : o.sender_id === S.me.id ? 'You' : nameOf(o.sender_id);
  return `<div class="quote" data-to="${id}"${o ? ` style="--qc:${o.sender_id === S.me.id ? 'var(--gold)' : colorOf(o.sender_id)}"` : ''}><b>${esc(name)}</b><span>${esc(plainPreview(o))}</span></div>`;
}
function setReply(m) {
  S.reply = m || null; const bar = $('replyBar'); bar.hidden = !m;
  if (m) { $('replyWho').textContent = m.sender_id === S.me.id ? 'You' : nameOf(m.sender_id); $('replyTxt').textContent = plainPreview(m); if (S.seal) setSeal(null); input.focus(); }
}
$('replyOff').onclick = () => setReply(null);
$('msgsInner').addEventListener('click', e => {
  const q = e.target.closest('.quote'); if (!q) return;
  const el = document.querySelector(`#msgsInner .m[data-id="${q.dataset.to}"]`);
  if (!el) { toast('That message is further back.'); return; }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
});
function onMsgUpdate(m) {
  const arr = S.msgs.get(m.chat_id); const ex = arr?.find(x => x.id === m.id);
  if (ex) Object.assign(ex, m);
  if (m.deleted_at) S.caps.delete(m.id);
  const c = S.chats.get(m.chat_id); if (c?.last?.id === m.id) Object.assign(c.last, m);
  if (S.open === m.chat_id) renderMessages(false);
  renderList();
}
// press-and-hold (and right-click) opens actions; swipe right to reply
let press = null;
function actFor(id) { return findMsg(id, S.open); }
function openActions(m, el) {
  if (!m || m.deleted_at || m.kind === 'system' || m.kind === 'call' || S.pending.get(m.id) === 'sending') return;
  navigator.vibrate?.(12);
  S.act = m; el.classList.add('held'); setTimeout(() => el.classList.remove('held'), 350);
  const mine = m.sender_id === S.me.id;
  $('actPreview').textContent = plainPreview(m);
  $('actCopy').hidden = !(m.kind === 'text' || (m.kind === 'capsule' && S.caps.get(m.id)?.kind === 'text' && (mine || capOpen(m))));
  $('actDelete').hidden = !mine;
  openSheet('actSheet');
}
const mi = $('msgsInner');
mi.addEventListener('contextmenu', e => { const el = e.target.closest('.m'); if (!el) return; e.preventDefault(); openActions(actFor(el.dataset.id), el); });
mi.addEventListener('pointerdown', e => {
  const el = e.target.closest('.m'); if (!el || e.target.closest('button,.quote,a,input')) return;
  press = { el, x: e.clientX, y: e.clientY, dx: 0, t: setTimeout(() => { if (press && Math.abs(press.dx) < 10) { openActions(actFor(el.dataset.id), el); press = null; } }, 480) };
});
mi.addEventListener('pointermove', e => {
  if (!press) return; const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { clearTimeout(press.t); press.el.style.transform = ''; press = null; return; }
  press.dx = dx; if (dx > 8) { clearTimeout(press.t); press.el.style.transition = 'none'; press.el.style.transform = `translateX(${Math.min(dx, 80)}px)`; press.el.classList.toggle('swipe', dx > 60); }
});
function endPress() {
  if (!press) return; clearTimeout(press.t); const { el, dx } = press; press = null;
  el.style.transition = ''; el.style.transform = ''; el.classList.remove('swipe');
  if (dx > 60) { const m = actFor(el.dataset.id); if (m && !m.deleted_at && m.kind !== 'system' && m.kind !== 'call') { navigator.vibrate?.(8); setReply(m); } }
}
mi.addEventListener('pointerup', endPress); mi.addEventListener('pointercancel', endPress);
$('msgs').addEventListener('scroll', () => { if (press) { clearTimeout(press.t); press = null; } }, { passive: true });
$('actReply').onclick = () => { const m = S.act; closeSheets(); setReply(m); };
$('actCopy').onclick = async () => {
  const m = S.act; closeSheets(); const t = m.kind === 'capsule' ? S.caps.get(m.id)?.body : m.body;
  try { await navigator.clipboard.writeText(t || ''); toast('Copied'); } catch { toast("Couldn't copy"); }
};
$('actDelete').onclick = async () => {
  const m = S.act; if (!m) return;
  if (!confirm('Delete this message for everyone?')) return;
  closeSheets();
  const paths = [m.media_path, S.caps.get(m.id)?.media_path].filter(Boolean);
  const { data, error } = await sb.rpc('nc_delete_message', { p_id: m.id });
  if (error) { toast("Couldn't delete. " + errMsg(error)); return; }
  if (paths.length) sb.storage.from(BUCKET).remove(paths).then(() => {});
  onMsgUpdate(data);
};


/* ---------- push notifications ---------- */
const VAPID = 'BHQXjxmDQD5VEpzpSl53HUjjyBE1km6OusfJt3dWdBUCHbQRYzSSKWWspiVBhXiGwuztpxeTbyQFt97tkj9GBzM';
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
function tellSW() { navigator.serviceWorker?.controller?.postMessage({ openChat: document.hidden ? null : S.open }); }
async function clearNotifs(chat) {
  try { navigator.clearAppBadge?.(); const r = await navigator.serviceWorker?.getRegistration(); if (r) (await r.getNotifications(chat ? { tag: 'nc-' + chat } : {})).forEach(n => n.close()); } catch {}
}
document.addEventListener('visibilitychange', () => { tellSW(); if (!document.hidden) clearNotifs(S.open); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.openCall) { checkIncoming(e.data.openCall); return; } const id = e.data?.openChat; if (id && S.chats.has(id) && S.open !== id) openChat(id); });
function pushState() {
  if (!pushOK()) return isIOS && !standalone ? 'install' : 'unsupported';
  return Notification.permission; // default | granted | denied
}
async function syncPush(ask) {
  renderPush(); const st = pushState();
  if (st !== 'granted' && !(ask && st === 'default')) return false;
  if (!ask && localStorage.getItem('nc-push-off') === '1') { S.pushOn = false; renderPush(); return false; }
  if (ask) localStorage.removeItem('nc-push-off');
  try {
    if (ask && st === 'default') { const r = await Notification.requestPermission(); if (r !== 'granted') { renderPush(); return false; } }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) }));
    const j = sub.toJSON();
    const { error } = await sb.rpc('nc_save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent });
    if (error) throw error;
    S.pushOn = true; renderPush(); if (ask) toast('Notifications are on 🔔'); return true;
  } catch (e) { console.warn('push', e); S.pushOn = false; renderPush(); $('pushTxt').textContent = "Couldn't set up notifications here. Try again from the Home Screen app."; if (ask) toast("Couldn't turn on notifications. " + (e.message || '')); return false; }
}
async function dropPush() {
  try { const reg = await navigator.serviceWorker?.getRegistration(); const sub = await reg?.pushManager?.getSubscription(); if (sub) { await sb.rpc('nc_drop_push', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch {}
  S.pushOn = false;
}
function renderPush() {
  const st = pushState(); const on = st === 'granted' && S.pushOn !== false;
  const txt = { install: 'On iPhone, open Chats from your Home Screen (Share → Add to Home Screen) to get notifications.', unsupported: "This browser can't show notifications.", denied: 'Notifications are blocked. Turn them on in Settings → Notifications → Chats.', default: 'Get a buzz for new messages and Coin Capsules, even when Chats is closed.', granted: on ? 'On. New messages and capsule openings will buzz this device.' : 'Allowed, finishing setup…' }[st];
  $('pushTxt').textContent = txt;
  $('pushBtn').hidden = !(st === 'default' || (st === 'granted' && S.pushOn === false)); $('pushOff').hidden = !(st === 'granted' && S.pushOn === true);
  if (st === 'granted' && S.pushOn === false) $('pushTxt').textContent = 'Off on this device.';
  let dismissed = false; try { dismissed = localStorage.getItem('nc-push-tip') === '1'; } catch {}
  $('pushTip').hidden = !(st === 'default' && !dismissed) || S.tab === 'status';
}
$('pushBtn').onclick = () => syncPush(true);
$('pushTipOn').onclick = () => syncPush(true);
$('pushTipX').onclick = () => { try { localStorage.setItem('nc-push-tip', '1'); } catch {} renderPush(); };
$('pushOff').onclick = async () => { await dropPush(); localStorage.setItem('nc-push-off', '1'); renderPush(); };
window.NC.syncPush = syncPush;


/* ---------- Status (24h updates) ---------- */
const ST_BG = {
  plum: 'linear-gradient(160deg,#5b2445 0%,#2a0b22 55%,#1a0f1f 100%)',
  rose: 'linear-gradient(150deg,#f3c9bd 0%,#d48a9e 50%,#8a3a5e 100%)',
  pearl: 'radial-gradient(120% 90% at 20% 10%,#fffaf6 0%,#f7dce3 45%,#e7c29a 100%)',
  gold: 'linear-gradient(150deg,#2a1e0c 0%,#8a6526 45%,#f0cf86 100%)',
  ocean: 'linear-gradient(160deg,#0d4a66 0%,#136a84 45%,#5fc8d8 100%)',
  emerald: 'linear-gradient(160deg,#06281a 0%,#1f6b4a 50%,#e6cf8a 120%)',
  sunset: 'linear-gradient(160deg,#ff8a6b 0%,#c94b5a 50%,#5b2445 100%)',
  lilac: 'linear-gradient(160deg,#c3aeef 0%,#a98bdc 45%,#d6a97c 100%)',
};
const ST_DARK_TEXT = new Set(['pearl']);
const ST_FONTS = ['serif', 'sans', 'script', 'mono'];
S.st = new Map(); S.stSeen = new Set(); S.stViews = new Map(); S.tab = 'chats';
S.stDraft = { bg: 'rose', font: 'serif' };

const stAlive = s => new Date(s.expires_at) > Date.now();
function agoText(d) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000));
  if (m < 1) return 'Just now'; if (m < 60) return m + 'm ago'; const h = Math.round(m / 60); return h < 24 ? h + 'h ago' : 'Yesterday';
}
function stPreview(s) { return s.kind === 'text' ? (s.body || '').slice(0, 100) : '📷 ' + (s.body ? s.body.slice(0, 90) : 'Photo'); }
async function loadStatuses() {
  const [{ data: rows }, { data: views }] = await Promise.all([
    sb.from('nc_statuses').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: true }),
    sb.from('nc_status_views').select('status_id,viewer_id,seen_at'),
  ]);
  S.st.clear(); S.stViews.clear(); // keep local seen ids: a view upsert may still be in flight
  for (const r of rows || []) { if (!S.st.has(r.user_id)) S.st.set(r.user_id, []); S.st.get(r.user_id).push(r); }
  const mine = new Set((S.st.get(S.me.id) || []).map(x => x.id));
  for (const v of views || []) {
    if (v.viewer_id === S.me.id) S.stSeen.add(v.status_id);
    if (mine.has(v.status_id)) { if (!S.stViews.has(v.status_id)) S.stViews.set(v.status_id, []); S.stViews.get(v.status_id).push(v); }
  }
  const missing = [...S.st.keys()].filter(u => !S.profiles.has(u)); if (missing.length) await loadProfiles(missing);
  renderStatus();
}
function ringHTML(list) {
  const n = list.length; if (!n) return '';
  const gap = n > 1 ? 5 : 0, seg = 360 / n; const stops = [];
  list.forEach((s, i) => {
    const c = S.stSeen.has(s.id) ? 'rgba(var(--ink-rgb),.28)' : null;
    const a = i * seg + gap / 2, b = (i + 1) * seg - gap / 2;
    const col = c || (i % 2 ? 'var(--rose)' : 'var(--gold)');
    if (gap) stops.push(`transparent ${a - gap / 2}deg ${a}deg`);
    stops.push(`${col} ${a}deg ${b}deg`);
    if (gap) stops.push(`transparent ${b}deg ${b + gap / 2}deg`);
  });
  return `conic-gradient(from -90deg, ${stops.join(',')})`;
}
function ringEl(uid, list) {
  const r = document.createElement('span'); r.className = 'ring'; r.style.background = ringHTML(list) || 'none';
  r.appendChild(avSpan({ uid }, 'sm')); return r;
}
function stGroups() {
  const out = [];
  for (const [uid, list0] of S.st) { if (uid === S.me.id) continue; const list = list0.filter(stAlive); if (!list.length) continue; out.push({ uid, list, last: list[list.length - 1], unseen: list.some(s => !S.stSeen.has(s.id)) }); }
  out.sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
  return out;
}
function renderStatus() {
  const mine = (S.st.get(S.me.id) || []).filter(stAlive);
  const r = $('stMeRing'); r.innerHTML = ''; r.style.background = mine.length ? ringHTML(mine) : 'none';
  r.appendChild(avSpan({ uid: S.me.id }, 'sm'));
  if (!mine.length) r.insertAdjacentHTML('beforeend', '<i class="plus">+</i>');
  $('stMeSub').textContent = mine.length ? `${mine.length} update${mine.length > 1 ? 's' : ''} · ${agoText(mine[mine.length - 1].created_at)}` : 'Tap to add an update';
  const g = stGroups(); const rec = g.filter(x => x.unseen), seen = g.filter(x => !x.unseen);
  for (const [box, h, arr] of [[$('stRecent'), $('stRecentH'), rec], [$('stSeen'), $('stSeenH'), seen]]) {
    box.innerHTML = ''; h.hidden = !arr.length;
    for (const x of arr) {
      const b = document.createElement('button'); b.className = 'ci st-row'; b.dataset.uid = x.uid;
      b.appendChild(ringEl(x.uid, x.list));
      b.insertAdjacentHTML('beforeend', `<div class="mid"><div class="top"><span class="name">${esc(nameOf(x.uid))}</span></div><div class="bot"><span class="prev">${esc(agoText(x.last.created_at))}</span></div></div>`);
      b.onclick = () => openViewer(g.map(y => y.uid), x.uid); box.appendChild(b);
    }
  }
  $('stEmpty').hidden = g.length > 0;
  $('statusDot').hidden = !rec.length;
}
setInterval(() => { if (S.me && S.tab === 'status') renderStatus(); }, 60000);

/* tabs */
function setMainTab(t) {
  S.tab = t;
  for (const b of document.querySelectorAll('#tabs .navtab')) b.classList.toggle('on', b.dataset.tab === t);
  const st = t === 'status';
  $('statusPane').hidden = !st; $('chatList').hidden = st; document.querySelector('#list .search').hidden = st;
  if (st) { $('emptyList').hidden = true; $('pushTip').hidden = true; } else { renderList(); renderPush(); }
  $('listTitle').textContent = st ? 'Status' : 'Chats';
  if (st) loadStatuses();
}
for (const b of document.querySelectorAll('#tabs .navtab')) b.onclick = () => setMainTab(b.dataset.tab);

/* text composer */
function stApplyDraft() {
  const d = S.stDraft, c = $('stText');
  c.style.background = ST_BG[d.bg]; c.dataset.font = d.font; c.classList.toggle('dark', ST_DARK_TEXT.has(d.bg));
  $('stBgDot').style.background = ST_BG[d.bg];
  for (const x of document.querySelectorAll('#stSwatches button')) x.classList.toggle('on', x.dataset.bg === d.bg);
  stFit($('stTextIn'));
}
function stFit(t) { const n = t.value.length; t.style.fontSize = (n < 40 ? 34 : n < 100 ? 28 : n < 200 ? 22 : 18) + 'px'; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, innerHeight * 0.6) + 'px'; }
(function () {
  const sw = $('stSwatches');
  for (const k of Object.keys(ST_BG)) { const b = document.createElement('button'); b.dataset.bg = k; b.style.background = ST_BG[k]; b.setAttribute('aria-label', k); b.onclick = () => { S.stDraft.bg = k; stApplyDraft(); $('stTextIn').focus(); }; sw.appendChild(b); }
})();
$('stAddText').onclick = () => { $('stTextIn').value = ''; $('stText').hidden = false; stApplyDraft(); setTimeout(() => $('stTextIn').focus(), 50); };
$('stTextX').onclick = () => { $('stText').hidden = true; };
$('stFont').onclick = () => { const f = ST_FONTS; S.stDraft.font = f[(f.indexOf(S.stDraft.font) + 1) % f.length]; stApplyDraft(); };
$('stBgBtn').onclick = () => { const k = Object.keys(ST_BG); S.stDraft.bg = k[(k.indexOf(S.stDraft.bg) + 1) % k.length]; stApplyDraft(); };
$('stTextIn').addEventListener('input', e => stFit(e.target));
$('stTextPost').onclick = async () => {
  const body = $('stTextIn').value.trim(); if (!body) { toast('Write something first'); return; }
  $('stTextPost').disabled = true;
  const { error } = await sb.from('nc_statuses').insert({ kind: 'text', body, bg: S.stDraft.bg, font: S.stDraft.font });
  $('stTextPost').disabled = false;
  if (error) { toast("Couldn't post. " + errMsg(error)); return; }
  $('stText').hidden = true; toast('Status posted ✨'); loadStatuses();
};

/* photo composer */
let stBlob = null, stDim = null;
$('stAddPhoto').onclick = () => $('stPhotoInput').click();
$('stPhotoInput').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const r = await shrink(f, 1600, 0.84); stBlob = r.blob; stDim = r; $('stPhotoImg').src = URL.createObjectURL(r.blob); $('stCapIn').value = ''; $('stPhoto').hidden = false; }
  catch { toast("Couldn't read that photo."); }
};
$('stPhotoX').onclick = () => { $('stPhoto').hidden = true; stBlob = null; };
$('stPhotoPost').onclick = async () => {
  if (!stBlob) return; const btn = $('stPhotoPost'); btn.disabled = true;
  const id = uuid(); const path = `status/${S.me.id}/${id}.jpg`;
  const up = await sb.storage.from(BUCKET).upload(path, stBlob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) { btn.disabled = false; toast("Photo didn't upload. " + errMsg(up.error)); return; }
  const cap = $('stCapIn').value.trim();
  const { error } = await sb.from('nc_statuses').insert({ id, kind: 'image', body: cap || null, media_path: path, media_mime: 'image/jpeg', width: stDim.w, height: stDim.h });
  btn.disabled = false;
  if (error) { sb.storage.from(BUCKET).remove([path]); toast("Couldn't post. " + errMsg(error)); return; }
  $('stPhoto').hidden = true; stBlob = null; toast('Status posted ✨'); loadStatuses();
};
$('stMeMain').onclick = () => { const mine = (S.st.get(S.me.id) || []).filter(stAlive); if (mine.length) openViewer([S.me.id], S.me.id); else $('stAddText').click(); };

/* viewer */
const V = { users: [], ui: 0, si: 0, t0: 0, el: 0, dur: 5000, paused: false, raf: 0 };
function vList() { return (S.st.get(V.users[V.ui]) || []).filter(stAlive); }
function openViewer(users, uid) {
  V.users = users; V.ui = Math.max(0, users.indexOf(uid));
  const l = vList(); const fu = l.findIndex(s => !S.stSeen.has(s.id)); V.si = uid === S.me.id || fu < 0 ? 0 : fu;
  $('stView').hidden = false; $('stReplyIn').value = ''; showStatus();
}
function closeViewer() { cancelAnimationFrame(V.raf); $('stView').hidden = true; $('viewsSheet').hidden = true; $('stStage').innerHTML = ''; if (S.tab === 'status') renderStatus(); }
async function showStatus() {
  const l = vList(); const s = l[V.si]; if (!s) { closeViewer(); return; }
  const uid = s.user_id, mine = uid === S.me.id;
  $('stBars').innerHTML = l.map((x, i) => `<i><b style="width:${i < V.si ? 100 : 0}%"></b></i>`).join('');
  avatarHTML($('stAv'), { uid, cls: 'sm' }); $('stWho').textContent = mine ? 'My status' : nameOf(uid); $('stWhen').textContent = agoText(s.created_at);
  $('stDel').hidden = !mine; $('stViews').hidden = !mine; $('stReplyRow').hidden = mine;
  if (mine) $('stViewsN').textContent = (S.stViews.get(s.id) || []).length;
  const st = $('stStage'); st.innerHTML = ''; st.className = 'st-stage';
  if (s.kind === 'text') {
    st.classList.add('txt'); st.style.background = ST_BG[s.bg] || ST_BG.rose; st.dataset.font = s.font || 'serif'; st.classList.toggle('dark', ST_DARK_TEXT.has(s.bg));
    const n = (s.body || '').length; st.innerHTML = `<p style="font-size:${n < 40 ? 34 : n < 100 ? 28 : n < 200 ? 22 : 18}px">${esc(s.body)}</p>`;
    V.dur = Math.min(10000, 4500 + n * 35);
  } else {
    st.style.background = '#000'; st.classList.add('img');
    st.innerHTML = `<img alt="">${s.body ? `<p class="cap">${esc(s.body)}</p>` : ''}`;
    V.dur = 6500; V.paused = true;
    const u = await signed(s.media_path); const im = st.querySelector('img');
    if (!im) return; if (u) { im.onload = () => { V.paused = false; }; im.onerror = () => { V.paused = false; }; im.src = u; } else V.paused = false;
  }
  if (!mine && !S.stSeen.has(s.id)) { S.stSeen.add(s.id); sb.from('nc_status_views').upsert({ status_id: s.id }, { onConflict: 'status_id,viewer_id', ignoreDuplicates: true }).then(() => {}); }
  V.el = 0; V.t0 = performance.now(); if (s.kind === 'text') V.paused = false; cancelAnimationFrame(V.raf); tickV();
}
function tickV() {
  const now = performance.now(); if (!V.paused && $('viewsSheet').hidden && document.activeElement !== $('stReplyIn')) V.el += now - V.t0; V.t0 = now;
  const bar = document.querySelectorAll('#stBars b')[V.si]; if (bar) bar.style.width = Math.min(100, V.el / V.dur * 100) + '%';
  if (V.el >= V.dur) { nextStatus(); return; }
  V.raf = requestAnimationFrame(tickV);
}
function nextStatus() { if (V.si < vList().length - 1) V.si++; else { V.ui++; V.si = 0; if (V.ui >= V.users.length) { closeViewer(); return; } const l = vList(); const fu = l.findIndex(s => !S.stSeen.has(s.id)); V.si = fu < 0 ? 0 : fu; } showStatus(); }
function prevStatus() { if (V.si > 0) V.si--; else if (V.ui > 0) { V.ui--; V.si = Math.max(0, vList().length - 1); } showStatus(); }
$('stClose').onclick = closeViewer;
(function () {
  const stg = $('stStage'); let d = null;
  stg.addEventListener('pointerdown', e => { if (!$('viewsSheet').hidden) { $('viewsSheet').hidden = true; return; } d = { x: e.clientX, y: e.clientY, t: performance.now() }; V.paused = true; });
  stg.addEventListener('pointerup', e => {
    if (!d) return; const dt = performance.now() - d.t, dy = e.clientY - d.y; V.paused = false; V.t0 = performance.now();
    if (dy > 90) { closeViewer(); d = null; return; }
    if (dt < 280) { if (e.clientX < stg.getBoundingClientRect().width * 0.33) prevStatus(); else nextStatus(); }
    d = null;
  });
  stg.addEventListener('pointercancel', () => { d = null; V.paused = false; });
})();
$('stDel').onclick = async () => {
  const s = vList()[V.si]; if (!s || !confirm('Delete this status?')) return;
  const { error } = await sb.from('nc_statuses').delete().eq('id', s.id);
  if (error) { toast("Couldn't delete. " + errMsg(error)); return; }
  if (s.media_path) sb.storage.from(BUCKET).remove([s.media_path]).then(() => {});
  const l = S.st.get(S.me.id) || []; const i = l.findIndex(x => x.id === s.id); if (i >= 0) l.splice(i, 1);
  toast('Status deleted'); if (!vList().length) closeViewer(); else { V.si = Math.min(V.si, vList().length - 1); showStatus(); }
};
$('stViews').onclick = () => {
  const s = vList()[V.si]; const vs = (S.stViews.get(s.id) || []).slice().sort((a, b) => new Date(b.seen_at) - new Date(a.seen_at));
  const box = $('viewsList'); box.innerHTML = vs.length ? '' : '<p class="muted">No views yet.</p>';
  for (const v of vs) { const r = personRow(v.viewer_id, () => {}); r.querySelector('.prev').textContent = agoText(v.seen_at); box.appendChild(r); }
  $('viewsSheet').hidden = false;
};
$('viewsSheet').querySelector('.grab').onclick = () => { $('viewsSheet').hidden = true; };
async function replyToStatus(text) {
  const s = vList()[V.si]; if (!s || !text) return;
  const { data: cid, error } = await sb.rpc('nc_start_dm', { p_other: s.user_id }); if (error) { toast(errMsg(error)); return; }
  if (!S.chats.has(cid)) await loadChats();
  const m = { id: uuid(), chat_id: cid, sender_id: S.me.id, created_at: new Date().toISOString(), kind: 'text', body: text, status_quote: stPreview(s) };
  const ok = await insertMsg(m); if (ok) { toast('Reply sent to ' + nameOf(s.user_id)); renderList(); }
}
$('stReplyForm').onsubmit = e => { e.preventDefault(); const t = $('stReplyIn').value.trim(); $('stReplyIn').value = ''; $('stReplyIn').blur(); replyToStatus(t); };
for (const b of document.querySelectorAll('.st-reacts button')) b.onclick = () => { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); replyToStatus(b.textContent); };
function onStatusChange(p) {
  if (p.table === 'nc_status_views') {
    const v = p.new; const mine = (S.st.get(S.me.id) || []).some(x => x.id === v.status_id);
    if (mine) { if (!S.stViews.has(v.status_id)) S.stViews.set(v.status_id, []); const a = S.stViews.get(v.status_id); if (!a.some(x => x.viewer_id === v.viewer_id)) a.push(v); if (!$('stView').hidden) { const s = vList()[V.si]; if (s?.id === v.status_id) $('stViewsN').textContent = a.length; } }
    return;
  }
  clearTimeout(onStatusChange.t); onStatusChange.t = setTimeout(() => { if ($('stView').hidden) loadStatuses(); else loadStatuses().catch(() => {}); }, 400);
}
window.NC.loadStatuses = loadStatuses; window.NC.setMainTab = setMainTab;

/* ---------- boot ---------- */
window.NC.setSeal = setSeal; window.NC.S = S;
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
setTimeout(() => { if ($('splash').classList.contains('show') && !S.me) { sb.auth.getSession().then(({ data }) => { if (!data.session) show('auth'); }); } }, 2500);
syncComposer();

/* ---------- voice calls (v1.6): WebRTC, signalling via nc_calls + Realtime, TURN via nc-turn ---------- */
var CALL = null;
const ICE_FALLBACK = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
let iceCache = null;
async function iceServers() {
  if (iceCache && Date.now() - iceCache.at < 3600e3) return iceCache.list;
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/nc-turn', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, apikey: SB_KEY, 'Content-Type': 'application/json' }, body: '{}' });
    const j = await r.json(); if (!r.ok || !j.iceServers?.length) throw 0;
    iceCache = { at: Date.now(), list: j.iceServers, relay: j.relay }; return j.iceServers;
  } catch { return ICE_FALLBACK; }
}
function callInfo(m) {
  let j = {}; try { j = JSON.parse(m.body || '{}'); } catch {}
  const mine = m.sender_id === S.me?.id, st = j.status, dur = j.dur || 0;
  let label, bad = false;
  if (st === 'ended') label = (mine ? 'Outgoing call' : 'Incoming call') + (dur ? ' · ' + fmtDur(dur * 1000) : '');
  else if (st === 'declined') label = mine ? 'Call declined' : 'Declined call';
  else if (st === 'failed') { label = 'Call failed'; bad = true; }
  else if (st === 'busy') { label = mine ? 'Busy, on another call' : 'Missed voice call'; bad = !mine; }
  else if (mine) label = st === 'cancelled' ? 'Cancelled call' : 'No answer';
  else { label = 'Missed voice call'; bad = true; }
  return { label, bad, mine, status: st, dur };
}
function renderCallMsg(el, m, d) {
  const ci = callInfo(m);
  el.className = `m ${ci.mine ? 'me' : 'them'} gap callmsg${ci.bad ? ' bad' : ''}`;
  el.innerHTML = `<button class="cm" aria-label="Call back"><span class="cmi">${ci.mine ? ICON.phoneOut : ICON.phoneIn}</span><span class="cmt"><b>${esc(ci.label)}</b><small>Tap to call back</small></span></button><span class="meta">${hm(d)}</span>`;
  el.querySelector('.cm').onclick = () => startCall(m.chat_id);
}

/* tones (Web Audio, no files) */
let actx = null;
function audioCtx() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (actx.state === 'suspended') actx.resume().catch(() => {}); return actx; }
document.addEventListener('pointerdown', () => { audioCtx(); }, { once: true, capture: true });
function beep(freqs, t, len, vol = 0.12) {
  const c = audioCtx(); if (!c) return;
  for (const f of freqs) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + len - 0.06); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02); }
}
let toneT = null;
function stopTone() { clearInterval(toneT); toneT = null; try { navigator.vibrate?.(0); } catch {} }
function playTone(kind) {
  stopTone(); const c = audioCtx();
  const once = () => {
    const t = (c && c.currentTime) || 0;
    if (kind === 'ringback') beep([400, 450], t, 1.0, 0.07);
    else if (kind === 'ring') { [[659, 0], [784, 0.18], [988, 0.36], [784, 0.9], [988, 1.08], [1319, 1.26]].forEach(([f, o]) => beep([f], t + o, 0.32, 0.12)); try { navigator.vibrate?.([400, 200, 400]); } catch {} }
    else if (kind === 'end') beep([480, 620], t, 0.25, 0.08);
  };
  if (!c && kind !== 'ring') return;
  once(); if (kind === 'end') return;
  toneT = setInterval(once, kind === 'ringback' ? 4000 : 2600);
}

/* UI */
function cvShow(peer, mode) {
  const v = $('callView'); v.hidden = false; v.classList.remove('min'); $('callPill').hidden = true;
  avatarHTML($('cvAv'), { uid: peer, cls: 'cv-av' }); $('cvName').textContent = nameOf(peer);
  const p = S.profiles.get(peer); $('cvBg').style.backgroundImage = '';
  if (p?.avatar_path) signed(p.avatar_path).then(u => { if (u) $('cvBg').style.backgroundImage = `url("${u}")`; });
  $('cvIn').hidden = mode !== 'incoming'; $('cvCtrls').hidden = mode === 'incoming';
  $('cvRing').classList.toggle('pulse', mode !== 'active');
  cvButtons();
}
function cvState(t) { $('cvState').textContent = t; if (CALL) $('callPillT').textContent = t; }
function cvButtons() { $('cvMute').classList.toggle('on', !!CALL?.muted); $('cvSpk').classList.toggle('on', !!CALL?.speaker); }
function cvHide() { $('callView').hidden = true; $('callPill').hidden = true; $('cvAudio').srcObject = null; }
let durT = null;
function startTimer() { clearInterval(durT); CALL.t0 = Date.now(); $('cvRing').classList.remove('pulse'); const f = () => { if (CALL?.t0) cvState(fmtDur(Date.now() - CALL.t0)); }; f(); durT = setInterval(f, 1000); }

async function getMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Calls need microphone access, which this browser does not offer.');
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
  catch (e) { throw new Error(e?.name === 'NotAllowedError' ? 'Allow the microphone for Neska Chats to make calls.' : "Couldn't open the microphone."); }
}
function waitIce(pc, ms = 2500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(res => { const t = setTimeout(res, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
}
async function makePC() {
  const pc = new RTCPeerConnection({ iceServers: await iceServers(), iceCandidatePoolSize: 2 });
  pc.ontrack = e => { const a = $('cvAudio'); a.srcObject = e.streams[0] || new MediaStream([e.track]); a.play?.().catch(() => {}); };
  pc.onconnectionstatechange = () => {
    if (!CALL || CALL.pc !== pc) return; const s = pc.connectionState;
    if (s === 'connected') { clearTimeout(CALL.dropT); CALL.dropT = null; if (!CALL.t0) { stopTone(); startTimer(); } else cvState(fmtDur(Date.now() - CALL.t0)); }
    else if (s === 'disconnected') { cvState('Reconnecting…'); clearTimeout(CALL.dropT); CALL.dropT = setTimeout(() => { if (CALL?.pc === pc && pc.connectionState !== 'connected') endCall('failed'); }, 12000); }
    else if (s === 'failed') endCall(CALL.t0 ? 'hangup' : 'failed');
  };
  return pc;
}
function setRoute() {
  const a = $('cvAudio');
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
  if (a.setSinkId && navigator.mediaDevices?.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(ds => {
    const outs = ds.filter(d => d.kind === 'audiooutput'); if (!outs.length) return;
    const spk = outs.find(d => /speaker/i.test(d.label)), ear = outs.find(d => /earpiece|receiver|handset/i.test(d.label));
    const pick = CALL?.speaker ? spk : ear; if (pick) a.setSinkId(pick.deviceId).catch(() => {});
  }).catch(() => {});
}

async function startCall(chatId) {
  const c = S.chats.get(chatId); if (!c || c.is_group) return;
  if (CALL) { if (CALL.chatId === chatId) { $('callView').hidden = false; $('callPill').hidden = true; } else toast("You're already on a call"); return; }
  const peer = otherOf(c); if (peer === S.me.id) return;
  if (!window.RTCPeerConnection) { toast("This browser can't make calls"); return; }
  CALL = { id: uuid(), chatId, peer, role: 'caller', muted: false, speaker: false, status: 'starting' };
  const me = CALL; audioCtx();
  cvShow(peer, 'outgoing'); cvState('Calling…');
  try {
    me.stream = await getMic(); if (CALL !== me) { me.stream.getTracks().forEach(t => t.stop()); return; }
    me.pc = await makePC(); me.stream.getTracks().forEach(t => me.pc.addTrack(t, me.stream));
    await me.pc.setLocalDescription(await me.pc.createOffer({ offerToReceiveAudio: true }));
    await waitIce(me.pc); if (CALL !== me) return;
    const { data, error } = await sb.rpc('nc_start_call', { p_id: me.id, p_chat: chatId, p_offer: JSON.stringify(me.pc.localDescription) });
    if (error) throw error;
    if (CALL !== me) { sb.rpc('nc_end_call', { p_id: me.id, p_reason: 'cancel' }); return; }
    if (data.status === 'busy') { cvState('On another call'); playTone('end'); setTimeout(() => cleanup(me), 2200); return; }
    me.status = 'ringing'; cvState(S.online.has(peer) ? 'Ringing…' : 'Calling…'); playTone('ringback'); setRoute();
    me.noAns = setTimeout(() => { if (CALL === me && me.status === 'ringing') endCall('missed', 'No answer'); }, 45000);
  } catch (e) { toast(errMsg(e)); cvState('Call failed'); if (me.status === 'ringing') sb.rpc('nc_end_call', { p_id: me.id, p_reason: 'failed' }); setTimeout(() => cleanup(me), 1500); }
}
$('callBtn').onclick = () => S.open && startCall(S.open);

async function onCallRow(r) {
  if (!r || !S.me) return;
  if (CALL && r.id === CALL.id) {
    if (r.status === 'active' && CALL.role === 'caller' && CALL.status === 'ringing' && r.answer) {
      CALL.status = 'active'; clearTimeout(CALL.noAns); stopTone(); cvState('Connecting…');
      try { await CALL.pc.setRemoteDescription(JSON.parse(r.answer)); } catch (e) { console.error(e); endCall('failed'); }
    } else if (r.status === 'active' && CALL.role === 'callee' && CALL.status === 'ringing') {
      remoteEnded('Answered on another device');
    } else if (!['ringing', 'active'].includes(r.status)) {
      const txt = { declined: CALL.role === 'caller' ? 'Declined' : 'Call ended', missed: 'No answer', cancelled: 'Call ended', failed: 'Call failed', busy: 'On another call' }[r.status] || 'Call ended';
      remoteEnded(txt);
    }
    return;
  }
  if (r.callee === S.me.id && r.status === 'ringing') ringIn(r);
}
async function checkIncoming(id) {
  if (!S.me || CALL) return;
  let q = sb.from('nc_calls').select('*').eq('callee', S.me.id).eq('status', 'ringing').gt('created_at', new Date(Date.now() - 55e3).toISOString()).order('created_at', { ascending: false }).limit(1);
  if (id) q = sb.from('nc_calls').select('*').eq('id', id);
  const { data } = await q; const r = data?.[0];
  if (r && r.status === 'ringing' && r.callee === S.me.id) ringIn(r);
  else if (id && r && r.chat_id && S.chats.has(r.chat_id)) { openChat(r.chat_id); }
}
async function ringIn(r) {
  if (CALL) return; // server marks busy before inserting, so this is rare
  if (Date.now() - new Date(r.created_at).getTime() > 55e3) return;
  if (!S.chats.has(r.chat_id)) await loadChats();
  if (!S.profiles.has(r.caller)) await loadProfiles([r.caller]);
  CALL = { id: r.id, chatId: r.chat_id, peer: r.caller, role: 'callee', offer: r.offer, muted: false, speaker: false, status: 'ringing' };
  cvShow(r.caller, 'incoming'); cvState('Incoming voice call'); playTone('ring');
  closeCallNotif(r.id);
  const me = CALL; me.noAns = setTimeout(() => { if (CALL === me && me.status === 'ringing') remoteEnded('Missed call'); }, Math.max(5e3, 60e3 - (Date.now() - new Date(r.created_at).getTime())));
}
async function closeCallNotif(id) { try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) (await reg.getNotifications({ tag: 'call-' + id })).forEach(n => n.close()); } catch {} }
$('cvAccept').onclick = async () => {
  const me = CALL; if (!me || me.role !== 'callee' || me.status !== 'ringing') return;
  me.status = 'answering'; stopTone(); audioCtx(); clearTimeout(me.noAns);
  $('cvIn').hidden = true; $('cvCtrls').hidden = false; cvState('Connecting…');
  try {
    me.stream = await getMic(); if (CALL !== me) { me.stream.getTracks().forEach(t => t.stop()); return; }
    me.pc = await makePC(); me.stream.getTracks().forEach(t => me.pc.addTrack(t, me.stream));
    await me.pc.setRemoteDescription(JSON.parse(me.offer));
    await me.pc.setLocalDescription(await me.pc.createAnswer());
    await waitIce(me.pc); if (CALL !== me) return;
    const { error } = await sb.rpc('nc_answer_call', { p_id: me.id, p_answer: JSON.stringify(me.pc.localDescription) });
    if (error) throw error;
    me.status = 'active'; setRoute();
  } catch (e) { toast(errMsg(e)); endCall('failed'); }
};
$('cvDecline').onclick = () => endCall('decline');
$('cvEnd').onclick = () => endCall(CALL?.role === 'caller' && CALL?.status !== 'active' ? 'cancel' : 'hangup');
$('cvMute').onclick = () => { if (!CALL) return; CALL.muted = !CALL.muted; CALL.stream?.getAudioTracks().forEach(t => t.enabled = !CALL.muted); cvButtons(); };
$('cvSpk').onclick = () => { if (!CALL) return; CALL.speaker = !CALL.speaker; setRoute(); cvButtons(); };
$('callPill').onclick = () => { if (CALL) { $('callView').hidden = false; $('callPill').hidden = true; } };

async function endCall(reason, label) {
  const me = CALL; if (!me) return;
  const txt = label || (reason === 'decline' ? 'Declined' : reason === 'failed' ? 'Call failed' : 'Call ended');
  cvState(txt); playTone('end');
  if (me.status !== 'starting') sb.rpc('nc_end_call', { p_id: me.id, p_reason: reason }).then(() => {});
  cleanup(me, 1100);
}
function remoteEnded(txt) { const me = CALL; if (!me) return; cvState(txt); playTone('end'); cleanup(me, 1300); }
function cleanup(me, delay = 0) {
  if (CALL !== me) return;
  CALL = null; clearTimeout(me.noAns); clearTimeout(me.dropT); clearInterval(durT); stopTone();
  try { me.pc?.close(); } catch {} me.stream?.getTracks().forEach(t => t.stop());
  $('cvIn').hidden = true; $('cvCtrls').hidden = true;
  setTimeout(() => { if (!CALL) cvHide(); }, delay);
  closeCallNotif(me.id);
}
window.addEventListener('pagehide', e => { if (!e.persisted && CALL && CALL.status !== 'starting' && !(CALL.role === 'callee' && CALL.status === 'ringing')) sb.rpc('nc_end_call', { p_id: CALL.id, p_reason: 'hangup' }); });
Object.defineProperty(window.NC, 'call', { get: () => CALL });
})();
