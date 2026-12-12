import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, deleteDoc, onSnapshot, serverTimestamp, query, where, writeBatch, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, ADMINS } from "./config.js";
import { DEFAULTS, PALETTES, EFFECTS } from "./defaults.js";
import { parse } from "./parser.js";

const { useState, useEffect, useRef, Fragment: F } = React, html = htm.bind(React.createElement);
const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const BLOB = "https://cdn.jsdelivr.net/npm/@upstash/blob@0.0.14/browser/+esm";
const authHeader = async () => ({ authorization: `Bearer ${await auth.currentUser.getIdToken()}` });
// one small record holds every folder's file count, so browsing costs very few reads
const countKeys = f => [f.category, f.year && `${f.category}|${f.year}`, f.subject && `${f.category}|${f.year}|${f.subject}`].filter(Boolean);
const bump = (batch, f, by) => batch.set(doc(db, "config", "counts"), { n: Object.fromEntries(countKeys(f).map(k => [k, increment(by)])) }, { merge: true });
const sub = (t, cb) => onSnapshot(t, cb, () => {});
const merge = d => ({ ...DEFAULTS, ...d, effects: { ...DEFAULTS.effects, ...d.effects } });
const fmt = t => t?.toDate ? t.toDate().toLocaleString() : t ? new Date(t).toLocaleString() : "—";
const SI = [[/math/i, "📐"], [/phys/i, "⚛️"], [/chem/i, "🧪"], [/electr/i, "⚡"], [/mech/i, "⚙️"], [/pps|oop|program/i, "💻"], [/evs/i, "🌿"], [/soft|commun/i, "🗣️"], [/^ds$|data s/i, "🌳"], [/dbms|big data/i, "🗄️"], [/coa|micro|vlsi/i, "🖥️"], [/^ai$|advanced ai|^ml$/i, "🤖"], [/^os$/i, "🐧"], [/network|iot/i, "🌐"], [/cloud/i, "☁️"], [/cyber/i, "🔐"], [/robot/i, "🦾"], [/project|intern/i, "🚀"], [/ethic|entre/i, "⚖️"], [/compiler/i, "🛠️"]];
const subjIcon = s => (SI.find(([r]) => r.test(s)) || [0, "📘"])[1];
const DEF = [[8, 10], [34, 4], [62, 12], [82, 36], [68, 62], [38, 58], [10, 60], [50, 30]];
const useNarrow = () => { const [n, setN] = useState(innerWidth < 700); useEffect(() => { const f = () => setN(innerWidth < 700); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []); return n; };

const G = () => html`<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>`;

// ---------------- App (auth + live data + user storage) ----------------
function App() {
  const [user, setUser] = useState(undefined), [C, setC] = useState(DEFAULTS), [files, setFiles] = useState([]), [counts, setCounts] = useState({}), [me, setMe] = useState({});
  const [adm, setAdm] = useState(false), [admins, setAdmins] = useState([]), [users, setUsers] = useState([]);
  const [nav, setNav] = useState({}), [modal, setModal] = useState(null);
  const isOwner = !!user && ADMINS.includes(user.email), isAdmin = isOwner || adm;
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (!user) return; const ud = doc(db, "users", user.uid);
    const u = [sub(doc(db, "config", "site"), d => setC(d.exists() ? merge(d.data()) : DEFAULTS)),
      sub(doc(db, "config", "counts"), d => setCounts(d.data()?.n || {})),
      sub(ud, d => d.exists() && setMe(d.data())),
      sub(doc(db, "admins", user.email), d => setAdm(d.exists()))];
    setDoc(ud, { name: user.displayName || "", email: user.email, photo: user.photoURL || "", lastLogin: serverTimestamp() }, { merge: true }).catch(() => {});
    return () => u.forEach(f => f && f());
  }, [user]);
  useEffect(() => {
    if (!isAdmin) return;
    const u = [sub(collection(db, "admins"), s => setAdmins(s.docs.map(d => d.id))), sub(collection(db, "users"), s => setUsers(s.docs.map(d => ({ id: d.id, ...d.data() }))))];
    return () => u.forEach(f => f && f());
  }, [isAdmin]);

  // load only the files of the folder that is open
  const cat = C.categories.find(c => c.id === nav.c);
  const ids = nav.c === "_lib" ? [...new Set([...(me.favorites || []), ...(me.recent || []).map(r => r.id)])].join() : "";
  useEffect(() => {
    setFiles([]);
    if (!user) return;
    if (ids) {
      let on = true;
      Promise.all(ids.split(",").map(id => getDoc(doc(db, "files", id)))).then(a => on && setFiles(a.filter(d => d.exists()).map(d => ({ id: d.id, ...d.data() }))));
      return () => { on = false; };
    }
    if (!cat || (!cat.flat && !nav.s)) return;
    const w = [where("category", "==", cat.id), ...(cat.flat ? [] : [where("year", "==", nav.y), where("subject", "==", nav.s)])];
    return sub(query(collection(db, "files"), ...w), s => setFiles(s.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [user, nav.c, nav.y, nav.s, cat?.flat, ids]);

  const P = me.prefs || {}, pid = P.palette || C.palette, pal = PALETTES[pid] || C.custom || PALETTES.sunset, fx = { ...C.effects, ...P.effects };
  useEffect(() => {
    const r = document.documentElement.style; r.setProperty("--bg", pal.bg); r.setProperty("--a", pal.a); pal.t.forEach((c, i) => r.setProperty("--t" + i, c));
    document.title = C.title; document.body.classList.toggle("light", !!P.light);
    EFFECTS.forEach(e => document.body.classList.toggle("no-" + e.id, !fx[e.id]));
  });
  useEffect(() => {   // cursor light, sparkle trail, icon tilt
    let last = 0;
    const mv = e => {
      const r = document.documentElement.style, b = document.body.classList; r.setProperty("--mx", e.clientX + "px"); r.setProperty("--my", e.clientY + "px");
      if (!b.contains("no-trail") && e.timeStamp - last > 45) { last = e.timeStamp; const s = document.createElement("i"); s.className = "spark"; s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px"; document.body.appendChild(s); setTimeout(() => s.remove(), 700); }
      const c = !b.contains("no-tilt") && e.target.closest?.(".icon .sq"); if (!c) return;
      const k = c.getBoundingClientRect(); c.style.setProperty("--ry", ((e.clientX - k.left) / k.width - .5) * 30 + "deg"); c.style.setProperty("--rx", -((e.clientY - k.top) / k.height - .5) * 30 + "deg");
    };
    const out = e => { const c = e.target.closest?.(".icon .sq"); if (c) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); } };
    addEventListener("pointermove", mv); addEventListener("pointerout", out); return () => { removeEventListener("pointermove", mv); removeEventListener("pointerout", out); };
  }, []);

  const S = { user, C, files, counts, me, isAdmin, isOwner, admins, users, nav, setNav, setModal,
    fav: id => { const a = me.favorites || []; setDoc(doc(db, "users", user.uid), { favorites: a.includes(id) ? a.filter(x => x !== id) : [...a, id] }, { merge: true }); },
    open: f => setDoc(doc(db, "users", user.uid), { recent: [{ id: f.id, name: f.name, at: Date.now() }, ...(me.recent || []).filter(r => r.id !== f.id)].slice(0, 10) }, { merge: true }),
    del: async f => { if (confirm(`Delete ${f.name}?`)) { const r = await fetch("/api/delete", { method: "POST", headers: await authHeader(), body: JSON.stringify({ path: f.storagePath }) });
      if (!r.ok) return alert("Could not delete the file from storage.");
      const b = writeBatch(db); b.delete(doc(db, "files", f.id)); bump(b, f, -1); await b.commit(); setFiles(x => x.filter(z => z.id !== f.id)); } } };
  if (user === undefined) return null;
  return html`<${F}>
    <${Fx}/>
    ${user ? html`<${Main} S=${S}/>` : html`<${Login}/>`}
    ${modal && html`<${Modal} onClose=${() => setModal(null)}>${modal === "upload" ? html`<${Upload} S=${S}/>` : modal === "theme" ? html`<${Theme} S=${S}/>` : html`<${Admin} S=${S}/>`}<//>`}
    <footer class="footer"><p><strong>${C.title}</strong></p><p>${C.footer}</p></footer>
  <//>`;
}

const EM = ["📚", "✍", "📕", "⭐", "📄", "🌸"];
function Fx() {
  const [s] = useState(() => Array.from({ length: 16 }, (_, i) => ({ e: EM[i % 6], l: Math.random() * 100, z: 16 + Math.random() * 26, d: 12 + Math.random() * 16, y: -Math.random() * 20 })));
  return html`<${F}><div class="glow"></div><div class="floaters">${s.map((x, i) => html`<span key=${i} style=${{ left: x.l + "%", fontSize: x.z, animationDuration: x.d + "s", animationDelay: x.y + "s" }}>${x.e}</span>`)}</div><//>`;
}

function Login() {
  const [t, setT] = useState("");
  useEffect(() => {
    const w = ["PYQs", "Notes", "Quantum", "Important Questions", "Syllabus"]; let wi = 0, ci = 0, d = 1;
    const iv = setInterval(() => { ci += d; setT(w[wi].slice(0, ci)); if (ci > w[wi].length + 8) d = -1; if (ci <= 0) { d = 1; wi = (wi + 1) % w.length; } }, 110); return () => clearInterval(iv);
  }, []);
  return html`<section class="login"><h1 class="brand">NOTEFLIX</h1><p class="tag">All your <b>${t}</b><i>|</i> in one place</p>
    <div class="lamp-login-container"><div class="lamp-area"><div class="cord"></div><div class="lamp"><div class="lamp-head"></div><div class="beam"></div><div class="lamp-stand"></div><div class="lamp-base"></div></div></div>
    <div class="login-box"><h2>STUDENTS LOGIN 📚</h2><button id="gbtn" onClick=${() => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => alert(e.message))}><${G}/> Continue with Google</button><p class="hint">Sign in to unlock free notes, PYQs and more</p></div></div></section>`;
}

// ---------------- main screens ----------------
const Icon = ({ e, label, n, i = 0, big, style, ...p }) => html`<div class=${"icon" + (big ? " big" : "")} style=${{ "--i": i, ...style }} ...${p}>
  <div class="sq" style=${{ background: `linear-gradient(145deg,var(--t${i % 3}),color-mix(in srgb,var(--t${i % 3}) 40%,#000))` }}><span>${e}</span>${n > 0 ? html`<b class="badge">${n}</b>` : null}</div><em>${label}</em></div>`;

function Main({ S }) {
  const { C, files, nav, setNav, isAdmin, user } = S, [edit, setEdit] = useState(false);
  const cat = C.categories.find(c => c.id === nav.c), lib = nav.c === "_lib";
  const cnt = f => S.counts[[f.category, f.year, f.subject].filter(Boolean).join("|")] || 0;
  const up = () => setNav(nav.s ? { c: nav.c, y: nav.y } : nav.y ? { c: nav.c } : {});
  let body;
  if (lib) body = html`<${Library} S=${S}/>`;
  else if (!cat) body = html`<${Desk} S=${S} edit=${edit} cnt=${cnt}/>`;
  else if (cat.flat) body = html`<${Files} S=${S} cat=${cat} fs=${files}/>`;
  else if (!nav.y) body = html`<div class="igrid">${Object.keys(C.years).map((y, i) => html`<${Icon} key=${y} i=${i} e="🎓" label=${y} n=${cnt({ category: cat.id, year: y })} onClick=${() => setNav({ c: cat.id, y })}/>`)}</div>`;
  else if (!nav.s) body = html`<div class="igrid">${(C.years[nav.y] || []).map((s, i) => html`<${Icon} key=${s} i=${i} e=${subjIcon(s)} label=${s} n=${cnt({ category: cat.id, year: nav.y, subject: s })} onClick=${() => setNav({ c: cat.id, y: nav.y, s })}/>`)}</div>`;
  else body = html`<${Files} S=${S} cat=${cat} fs=${files}/>`;
  return html`<main><header class="top"><b class="logo" onClick=${() => setNav({})}>📚 ${C.title}</b><span class="sp"></span>
    ${isAdmin && html`<button onClick=${() => S.setModal("upload")}>⬆ Upload</button>`}
    ${isAdmin && html`<button onClick=${() => setEdit(!edit)}>${edit ? "✔ Done" : "✎ Arrange"}</button>`}
    ${isAdmin && html`<button onClick=${() => S.setModal("admin")}>⚙ Admin</button>`}
    <button onClick=${() => S.setModal("theme")}>🎨 Style</button>
    <small>${user.displayName || user.email}</small><button onClick=${() => signOut(auth)}>Logout</button></header>
    ${(cat || lib) && html`<div class="crumb"><button onClick=${up}>⬅ Back</button><span>${[lib ? "My Library" : cat.label, nav.y, nav.s].filter(Boolean).join(" › ")}</span></div>`}
    ${body}</main>`;
}

function Desk({ S, edit, cnt }) {
  const { C, user } = S, [drag, setDrag] = useState(null), [pos, setPos] = useState({}), r = useRef(), narrow = useNarrow();
  const items = [...C.categories.map(c => ({ id: c.id, e: c.emoji, label: c.label, n: cnt({ category: c.id }) })), { id: "_lib", e: "⭐", label: "My Library" }];
  const at = (it, i) => pos[it.id] || C.layout?.[it.id] || { x: DEF[i % DEF.length][0], y: DEF[i % DEF.length][1] };
  const move = e => { if (!drag) return; const b = r.current.getBoundingClientRect(); setPos(p => ({ ...p, [drag]: { x: Math.max(0, Math.min(86, (e.clientX - b.left) / b.width * 100 - 6)), y: Math.max(0, Math.min(80, (e.clientY - b.top) / b.height * 100 - 8)) } })); };
  const end = () => { if (drag && pos[drag]) setDoc(doc(db, "config", "site"), { ...C, layout: { ...C.layout, [drag]: pos[drag] } }); setDrag(null); };
  const grid = narrow && !edit;
  return html`<div class=${"desk" + (grid ? " grid" : "") + (edit ? " edit" : "")} ref=${r} onPointerMove=${move} onPointerUp=${end}>
    ${!grid && html`<div class="hello">Welcome, ${(user.displayName || "student").split(" ")[0]} 👋<small>${edit ? "Drag the icons to arrange your desk" : "Tap an icon to start"}</small></div>`}
    ${items.map((it, i) => { const p = at(it, i); return html`<${Icon} key=${it.id} i=${i} big e=${it.e} label=${it.label} n=${it.n} style=${grid ? {} : { left: p.x + "%", top: p.y + "%" }}
      onClick=${() => !edit && S.setNav({ c: it.id })} onPointerDown=${edit ? () => setDrag(it.id) : null}/>`; })}</div>`;
}

const FileLink = ({ S, f, t }) => html`<span class="fl"><a href=${f.url} target="_blank" rel="noopener" onClick=${() => S.open(f)}>${t}</a>
  <button class="star" onClick=${() => S.fav(f.id)}>${(S.me.favorites || []).includes(f.id) ? "★" : "☆"}</button>${S.isAdmin ? html`<button class="del" onClick=${() => S.del(f)}>🗑</button>` : null}</span>`;

function Files({ S, cat, fs }) {
  if (!fs.length) return html`<p class="empty">Nothing uploaded here yet.</p>`;
  if (cat.id === "pyq") {
    const ys = [...new Set(fs.map(f => f.examYear || "—"))].sort().reverse();
    const cell = (y, s) => fs.filter(f => (f.examYear || "—") === y && (f.session || "") === s).map(f => html`<${FileLink} key=${f.id} S=${S} f=${f} t=${s ? s[0].toUpperCase() + s.slice(1) : f.name}/>`);
    return html`<table><thead><tr><th>Year</th><th>Odd</th><th>Even</th><th>Other</th></tr></thead><tbody>${ys.map(y => html`<tr key=${y}><td>${y}</td><td>${cell(y, "odd")}</td><td>${cell(y, "even")}</td><td>${cell(y, "")}</td></tr>`)}</tbody></table>`;
  }
  const s = [...fs].sort((a, b) => (a.unit || a.name).localeCompare(b.unit || b.name, undefined, { numeric: true }));
  return html`<table><tbody>${s.map(f => html`<tr key=${f.id}><td>${f.unit || f.name}</td><td><${FileLink} S=${S} f=${f} t="Open PDF"/></td></tr>`)}</tbody></table>`;
}

function Library({ S }) {
  const fv = S.files.filter(f => (S.me.favorites || []).includes(f.id)), rc = (S.me.recent || []).map(r => S.files.find(f => f.id === r.id)).filter(Boolean);
  const box = (t, a) => html`<h3 class="t">${t}</h3>${a.length ? html`<table><tbody>${a.map(f => html`<tr key=${f.id}><td>${f.name}<br/><small>${[f.subject, f.year].filter(Boolean).join(" · ")}</small></td><td><${FileLink} S=${S} f=${f} t="Open"/></td></tr>`)}</tbody></table>` : html`<p class="empty">Nothing yet.</p>`}`;
  return html`<${F}>${box("⭐ Bookmarks", fv)}${box("🕘 Recently opened", rc)}<//>`;
}

// ---------------- modals ----------------
const Modal = ({ onClose, children }) => html`<div class="modal"><div class="mbox"><button class="x" onClick=${onClose}>✖</button>${children}</div></div>`;
const Chk = ({ l, v, on }) => html`<label class="chk"><input type="checkbox" checked=${!!v} onChange=${e => on(e.target.checked)}/> ${l}</label>`;

function Theme({ S }) {
  const { me, user, C } = S, P = me.prefs || {}, pid = P.palette || C.palette, fx = { ...C.effects, ...P.effects };
  const set = o => setDoc(doc(db, "users", user.uid), { prefs: o }, { merge: true });
  return html`<h3>🎨 Colour grade</h3><div class="sw">${Object.entries(PALETTES).map(([k, p]) => html`<button key=${k} class=${"swb" + (pid === k ? " on" : "")} style=${{ background: `linear-gradient(135deg,${p.t[0]},${p.t[1]} 55%,${p.a})` }} onClick=${() => set({ palette: k })}>${p.name}</button>`)}
    <button class="swb" style=${{ background: "#333" }} onClick=${() => set({ palette: null })}>↺ Site default</button></div>
    <h3>✨ Effects</h3>${EFFECTS.map(e => html`<${Chk} key=${e.id} l=${e.label} v=${fx[e.id]} on=${v => set({ effects: { [e.id]: v } })}/>`)}
    <h3>🌗 Mode</h3><${Chk} l="Light mode" v=${P.light} on=${v => set({ light: v })}/><p class="hint">Saved to your account – follows you on every device.</p>`;
}

function Admin({ S }) {
  const { C, admins, users, isOwner, user } = S, [tab, setTab] = useState("general"), [em, setEm] = useState("");
  const [d, setD] = useState(() => ({ title: C.title, footer: C.footer, palette: C.palette, custom: C.custom, effects: C.effects, cats: JSON.stringify(C.categories, null, 1), years: JSON.stringify(C.years, null, 1) }));
  const up = (k, v) => setD(x => ({ ...x, [k]: v }));
  const save = async (extra = {}) => { try { await setDoc(doc(db, "config", "site"), { ...C, title: d.title, footer: d.footer, palette: d.palette, custom: d.custom, effects: d.effects, categories: JSON.parse(d.cats), years: JSON.parse(d.years), ...extra }); alert("Saved ✅"); } catch (e) { alert("Check your JSON: " + e.message); } };
  const tabs = [["general", "General"], ["look", "Look & effects"], ["struct", "Sections"], ["users", "Users"], ...(isOwner ? [["admins", "Admins"]] : [])];
  return html`<h3>⚙ Admin settings</h3><div class="tabs">${tabs.map(([k, l]) => html`<button key=${k} class=${tab === k ? "on" : ""} onClick=${() => setTab(k)}>${l}</button>`)}</div>
    ${tab === "general" && html`<label>Site title</label><input value=${d.title} onInput=${e => up("title", e.target.value)}/><label>Footer text</label><input value=${d.footer} onInput=${e => up("footer", e.target.value)}/>
      <br/><button onClick=${() => confirm("Put all icons back to default places?") && save({ layout: {} })}>↺ Reset icon positions</button>`}
    ${tab === "look" && html`<label>Default colour grade for everyone</label><select value=${d.palette} onChange=${e => up("palette", e.target.value)}>${Object.entries(PALETTES).map(([k, p]) => html`<option key=${k} value=${k}>${p.name}</option>`)}<option value="custom">Custom (below)</option></select>
      <label>Custom grade: background · accent · 3 tile tones</label><div class="row">${[["bg", d.custom.bg], ["a", d.custom.a], ...d.custom.t.map((c, i) => ["t" + i, c])].map(([k, v]) => html`<input key=${k} type="color" value=${v} onChange=${e => up("custom", k[0] === "t" && k.length === 2 ? { ...d.custom, t: d.custom.t.map((c, i) => i === +k[1] ? e.target.value : c) } : { ...d.custom, [k]: e.target.value })}/>`)}</div>
      <label>Effects switched on by default (students can still change their own)</label>${EFFECTS.map(e => html`<${Chk} key=${e.id} l=${e.label} v=${d.effects[e.id]} on=${v => up("effects", { ...d.effects, [e.id]: v })}/>`)}`}
    ${tab === "struct" && html`<label>Sections (id, label, emoji, keys = words used to auto-detect, flat = no year/subject)</label><textarea rows="8" value=${d.cats} onInput=${e => up("cats", e.target.value)}></textarea>
      <label>Years and subjects</label><textarea rows="8" value=${d.years} onInput=${e => up("years", e.target.value)}></textarea>`}
    ${["general", "look", "struct"].includes(tab) && html`<br/><button onClick=${() => save()}>Save changes</button>`}
    ${tab === "users" && html`<table><thead><tr><th>Name</th><th>Email</th><th>Last login</th><th>★</th></tr></thead><tbody>${users.map(u => html`<tr key=${u.id}><td>${u.name || "—"}</td><td>${u.email}</td><td>${fmt(u.lastLogin)}</td><td>${(u.favorites || []).length}</td></tr>`)}</tbody></table><p class="hint">${users.length} student(s) have signed in.</p>`}
    ${tab === "admins" && html`<p class="hint">Owner (from config.js): ${ADMINS.join(", ")}</p>${admins.map(a => html`<div key=${a} class="arow">${a} <button class="del" onClick=${() => deleteDoc(doc(db, "admins", a))}>Remove</button></div>`)}
      <label>Add an admin (Google email)</label><input value=${em} onInput=${e => setEm(e.target.value)} placeholder="friend@gmail.com"/><br/>
      <button onClick=${() => { const v = em.trim().toLowerCase(); if (v) { setDoc(doc(db, "admins", v), { by: user.email, at: serverTimestamp() }); setEm(""); } }}>Add admin</button>`}`;
}

const Sel = ({ v, o, on }) => html`<select value=${v} onChange=${e => on(e.target.value)}><option value="">—</option>${o.map(x => html`<option key=${x.v ?? x} value=${x.v ?? x}>${x.l ?? x}</option>`)}</select>`;
function Upload({ S }) {
  const { C } = S, [q, setQ] = useState([]), [msg, setMsg] = useState(""), a = useRef(), b = useRef();
  const add = fl => { const rows = [...fl].map(f => ({ f, ...parse(f.webkitRelativePath || f.name, C) })); setQ(x => [...x, ...rows]); };
  const set = (i, k, v) => setQ(x => x.map((r, j) => j === i ? { ...r, [k]: v, ...(k === "year" ? { subject: "" } : {}) } : r));
  const ok = r => { const c = C.categories.find(x => x.id === r.category); return c && (c.flat || (r.year && r.subject)); };
  const go = async () => {
    const ready = q.filter(ok); let n = 0;
    for (const r of ready) {
      setMsg(`Uploading ${++n}/${ready.length}: ${r.f.name}`);
      try {
        const { upload } = await import(BLOB);
        const blob = await upload(r.f, { route: "/api/upload", headers: authHeader }).done;
        const rec = { name: r.f.name, category: r.category, year: r.year, subject: r.subject, unit: r.unit, examYear: r.examYear, session: r.session };
        if (C.categories.find(x => x.id === r.category).flat) { rec.year = ""; rec.subject = ""; }
        const batch = writeBatch(db);
        batch.set(doc(collection(db, "files")), { ...rec, storagePath: blob.path, url: blob.url, size: r.f.size, createdAt: serverTimestamp() });
        bump(batch, rec, 1); await batch.commit();
        setQ(x => x.filter(z => z !== r));
      } catch (e) { alert(r.f.name + ": " + e.message); }
    }
    setMsg("Done ✅");
  };
  return html`<h3>⬆ Upload notes</h3><div class="drop" onDragOver=${e => e.preventDefault()} onDrop=${e => { e.preventDefault(); add(e.dataTransfer.files); }}>Drop files or a whole folder here<br/><br/>
    <input ref=${a} type="file" multiple hidden onChange=${e => { add(e.target.files); e.target.value = ""; }}/><input ref=${b} type="file" webkitdirectory="" hidden onChange=${e => { add(e.target.files); e.target.value = ""; }}/>
    <button onClick=${() => a.current.click()}>Choose files</button> <button onClick=${() => b.current.click()}>Choose folder</button></div>
    ${q.length > 0 && html`<p>Auto-sorted below – fix anything highlighted, then upload.<div style=${{ overflowX: "auto" }}><table><thead><tr><th>File</th><th>Section</th><th>Year</th><th>Subject</th><th>Unit</th><th>Exam yr</th><th>Odd/Even</th><th></th></tr></thead><tbody>
      ${q.map((r, i) => html`<tr key=${i} class=${ok(r) ? "" : "warn"}><td>${r.f.name}</td><td><${Sel} v=${r.category} o=${C.categories.map(c => ({ v: c.id, l: c.label }))} on=${v => set(i, "category", v)}/></td>
        <td><${Sel} v=${r.year} o=${Object.keys(C.years)} on=${v => set(i, "year", v)}/></td><td><${Sel} v=${r.subject} o=${r.year ? C.years[r.year] : Object.values(C.years).flat()} on=${v => set(i, "subject", v)}/></td>
        <td><${Sel} v=${r.unit} o=${[1, 2, 3, 4, 5].map(n => "Unit-" + n)} on=${v => set(i, "unit", v)}/></td><td><input size="5" value=${r.examYear} onInput=${e => set(i, "examYear", e.target.value)}/></td>
        <td><${Sel} v=${r.session} o=${["odd", "even"]} on=${v => set(i, "session", v)}/></td><td><button class="del" onClick=${() => setQ(x => x.filter((_, j) => j !== i))}>✖</button></td></tr>`)}</tbody></table></div>
      <button onClick=${go}>Upload ${q.filter(ok).length} of ${q.length} files</button>`} <span>${msg}</span>`;
}

ReactDOM.createRoot(document.getElementById("root")).render(html`<${App}/>`);
