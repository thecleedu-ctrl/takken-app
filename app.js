"use strict";
/* 宅建 기출 풀이 - vanilla JS PWA. 데이터: data/index.json, data/<examId>.json, img/<examId>/NN_k.jpg */
const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const CATS = ["権利関係", "法令上の制限", "税・その他", "宅建業法", "その他(5問免除)"];
const CAT_KO = { "権利関係": "권리관계", "法令上の制限": "법령상 제한", "税・その他": "세금·기타", "宅建業法": "택건업법", "その他(5問免除)": "기타(5문 면제)" };
const LS = "takken.v1";
let S = (() => { try { return Object.assign({ ans: {}, marks: {}, hist: [] }, JSON.parse(localStorage.getItem(LS) || "{}")); } catch { return { ans: {}, marks: {}, hist: [] }; } })();
const save = () => localStorage.setItem(LS, JSON.stringify(S));
let INDEX = [];
const CACHE = {};
let tab = "years", Q = null, timerId = null;

const okAns = (q, sel) => q.answer.includes(sel);
const keyOf = (id, no) => id + ":" + no;
const LOCALFILE = location.protocol === "file:" || /[?&]js=1/.test(location.search);
function loadJs(name) {
  return new Promise((res, rej) => {
    if (window.TKD && window.TKD[name]) return res(window.TKD[name]);
    const el = document.createElement("script");
    el.src = `data/${name}.js`;
    el.onload = () => (window.TKD && window.TKD[name]) ? res(window.TKD[name]) : rej(new Error("no data " + name));
    el.onerror = () => rej(new Error("load " + name));
    document.head.appendChild(el);
  });
}
async function loadData(name) {
  if (LOCALFILE) return loadJs(name);          // file:// : fetch is blocked, use <script>
  try { const r = await fetch(`data/${name}.json`); if (!r.ok) throw 0; return await r.json(); }
  catch { return loadJs(name); }
}
async function getExam(id) {
  if (!CACHE[id]) CACHE[id] = await loadData(id);
  return CACHE[id];
}
const eraName = y => y >= 2019 ? "令和" : y >= 1989 ? "平成" : "昭和";
const needWarn = ex => ex.year <= 2019;

/* ---------- layout helpers ---------- */
function setTitle(t, back) { $("#title").textContent = t; $("#btnBack").hidden = !back; }
function mount(...nodes) { const a = $("#app"); a.replaceChildren(...nodes.flat(Infinity).filter(Boolean)); window.scrollTo(0, 0); }
function progress(ex) {
  const a = S.ans[ex.id] || {}; const vals = Object.values(a);
  return { done: vals.length, ok: vals.filter(x => x.ok).length };
}

/* ---------- tabs ---------- */
document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => { tab = b.dataset.tab; showTab(); }));
$("#btnBack").addEventListener("click", () => { if (Q) leaveQuiz(); });
function showTab() {
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  document.body.classList.remove("quiz"); clearInterval(timerId); $("#timer").hidden = true; Q = null;
  ({ years: viewYears, drill: viewDrill, review: viewReview, stats: viewStats })[tab]();
}

/* ---------- 연도별 ---------- */
function viewYears() {
  setTitle("宅建 기출 풀이");
  const groups = { 令和: [], 平成: [], 昭和: [] };
  [...INDEX].sort((a, b) => b.year - a.year || b.id.localeCompare(a.id)).forEach(ex => groups[eraName(ex.year)].push(ex));
  const nodes = [h("div", { class: "note" }, "2026년 10월 시험(令和8年度)까지 수록. 2019년 이전 문제는 법 개정(민법 등)으로 현행법과 다를 수 있어요. 정답은 공식 발표 기준이고, 해설은 平成20年(2008) 이후 문제에만 있습니다(AI 작성, 일부는 조문·공식 자료 대조 완료).")];
  for (const [era, list] of Object.entries(groups)) {
    if (!list.length) continue;
    nodes.push(h("h2", {}, era + "（" + list.length + "회분）"));
    for (const ex of list) {
      const p = progress(ex);
      nodes.push(h("div", { class: "card exam" },
        h("div", { class: "row" },
          h("div", { class: "grow" },
            h("div", { class: "name" }, ex.label, ex.text ? h("span", { class: "badge" }, "텍스트") : null, needWarn(ex) ? h("span", { class: "badge warn" }, "법개정 주의") : null),
            h("div", { class: "meta" }, `${ex.year}년 · 50문제` + (ex.passLine ? ` · 합격선 ${ex.passLine}점` : "") + (p.done ? ` · 정답 ${p.ok}/${p.done}` : "")),
            h("div", { class: "bar" }, h("i", { style: `width:${p.done * 2}%` }))),
          h("div", { class: "btns" },
            h("button", { class: "btn sm", onclick: () => startExam(ex.id) }, "모의"),
            h("button", { class: "btn sm sec", onclick: () => startPractice(ex.id) }, p.done && p.done < 50 ? "이어서" : "연습")))));
    }
  }
  mount(nodes);
}
async function startPractice(id) {
  const ex = await getExam(id); const a = S.ans[id] || {};
  let first = ex.questions.findIndex(q => !a[q.no]); if (first < 0) first = 0;
  beginQuiz({ title: ex.label, mode: "practice", items: ex.questions.map(q => ({ id, no: q.no })), i: first, examId: id });
}
async function startExam(id) {
  const ex = await getExam(id);
  beginQuiz({ title: ex.label + " 모의시험", mode: "exam", items: ex.questions.map(q => ({ id, no: q.no })), i: 0, examId: id, limit: 120 * 60, sel: {} });
}

/* ---------- 분야별 ---------- */
const drill = { cats: new Set(CATS.slice(0, 4)), range: "recent5", n: 20, only: "all" };
function viewDrill() {
  setTitle("분야별 연습");
  const chip = (label, on, fn) => h("button", { class: "chip" + (on ? " on" : ""), onclick: fn }, label);
  const ranges = { recent3: "최근 3년", recent5: "최근 5년", reiwa: "令和 전체", h20: "平成20년~(전체)" };
  const nodes = [
    h("label", { class: "f" }, "분야 (복수 선택)"),
    h("div", { class: "chips" }, CATS.map(c => chip(CAT_KO[c] || c, drill.cats.has(c), () => { drill.cats.has(c) ? drill.cats.delete(c) : drill.cats.add(c); viewDrill(); }))),
    h("label", { class: "f" }, "출제 연도"),
    h("div", { class: "chips" }, Object.entries(ranges).map(([k, v]) => chip(v, drill.range === k, () => { drill.range = k; viewDrill(); }))),
    h("label", { class: "f" }, "문제 수"),
    h("div", { class: "chips" }, [10, 20, 30, 50].map(n => chip(n + "문제", drill.n === n, () => { drill.n = n; viewDrill(); }))),
    h("label", { class: "f" }, "대상"),
    h("div", { class: "chips" }, [["all", "전체"], ["new", "안 푼 문제 우선"], ["wrong", "틀린 문제만"]].map(([k, v]) => chip(v, drill.only === k, () => { drill.only = k; viewDrill(); }))),
    h("p", {}, h("button", { class: "btn", onclick: startDrill }, "시작")),
    h("div", { class: "note" }, "분야 구분은 平成20년도(2008) 이후의 문항 번호 기준(1-14 권리관계 / 15-22 법령상 제한 / 23-25 세금·기타 / 26-45 택건업법 / 46-50 기타)입니다. 연도별로 약간 다를 수 있어요."),
  ];
  mount(nodes);
}
function pickYears() {
  const l = INDEX.filter(e => e.year >= 2008);
  if (drill.range === "recent3") return l.filter(e => e.year >= 2024).map(e => e.id);
  if (drill.range === "recent5") return l.filter(e => e.year >= 2022).map(e => e.id);
  if (drill.range === "reiwa") return l.filter(e => e.year >= 2019).map(e => e.id);
  return l.map(e => e.id);
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
async function startDrill() {
  if (!drill.cats.size) return alert("분야를 하나 이상 선택하세요.");
  const ids = pickYears(); let pool = [];
  for (const id of ids) { const ex = await getExam(id); for (const q of ex.questions) if (drill.cats.has(q.cat)) pool.push({ id, no: q.no }); }
  if (drill.only === "wrong") pool = pool.filter(x => { const a = (S.ans[x.id] || {})[x.no]; return a && !a.ok; });
  if (drill.only === "new") { const nw = shuffle(pool.filter(x => !(S.ans[x.id] || {})[x.no])); const old = shuffle(pool.filter(x => (S.ans[x.id] || {})[x.no])); pool = [...nw, ...old].slice(0, drill.n); }
  else pool = shuffle(pool).slice(0, drill.n);
  if (!pool.length) return alert("조건에 맞는 문제가 없어요.");
  beginQuiz({ title: "분야별 연습", mode: "practice", items: pool, i: 0 });
}

/* ---------- 복습 ---------- */
function viewReview() {
  setTitle("복습");
  const wrong = []; for (const [id, a] of Object.entries(S.ans)) for (const [no, r] of Object.entries(a)) if (!r.ok) wrong.push({ id, no: +no });
  const marks = Object.keys(S.marks).map(k => { const [id, no] = k.split(":"); return { id, no: +no }; });
  const card = (t, items, color) => h("div", { class: "card" }, h("div", { class: "row" },
    h("div", { class: "grow" }, h("div", { class: "name" }, t), h("div", { class: "meta" }, items.length + "문제")),
    h("button", { class: "btn sm", disabled: !items.length, onclick: () => beginQuiz({ title: t, mode: "practice", items: shuffle([...items]), i: 0, review: false }) }, "풀기")));
  mount(card("오답 노트 (마지막에 틀린 문제)", wrong), card("★ 북마크", marks),
    !wrong.length && !marks.length ? h("div", { class: "empty" }, "문제를 풀면 틀린 문제와 북마크가 여기에 모여요.") : null);
}

/* ---------- 기록 ---------- */
function viewStats() {
  setTitle("학습 기록");
  const byCat = {}; let tot = 0, ok = 0;
  const exById = Object.fromEntries(INDEX.map(e => [e.id, e]));
  const catOf = (id, no) => { const ex = CACHE[id]; return ex ? ex.questions[no - 1].cat : null; };
  for (const [id, a] of Object.entries(S.ans)) for (const [no, r] of Object.entries(a)) {
    tot++; if (r.ok) ok++;
    const c = r.cat || catOf(id, +no); if (c) { (byCat[c] ||= { n: 0, ok: 0 }); byCat[c].n++; if (r.ok) byCat[c].ok++; }
  }
  const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";
  const nodes = [
    h("div", { class: "card score" }, h("div", { class: "meta" }, "전체 정답률"), h("div", { class: "big" }, pct(ok, tot)), h("div", { class: "meta" }, `${ok} / ${tot} 문제`)),
    h("h2", {}, "분야별 정답률"),
    h("div", { class: "card" }, h("table", { class: "st" }, h("tr", {}, h("th", {}, "분야"), h("th", {}, "푼 문제"), h("th", {}, "정답률")),
      CATS.map(c => { const v = byCat[c] || { n: 0, ok: 0 }; return h("tr", {}, h("td", {}, CAT_KO[c] || c), h("td", {}, v.n), h("td", {}, pct(v.ok, v.n))); }))),
    h("h2", {}, "모의시험 기록"),
    S.hist.length ? S.hist.slice(-15).reverse().map(x => h("div", { class: "card row" }, h("div", { class: "grow" }, h("div", { class: "name" }, x.title), h("div", { class: "meta" }, new Date(x.ts).toLocaleString("ko-KR") + " · " + Math.round(x.sec / 60) + "분")),
      h("div", { style: "font-weight:800;color:var(--" + (x.pass === false ? "ng" : x.pass ? "ok" : "ink") + ")" }, `${x.score}/${x.total}`))) : h("div", { class: "empty" }, "아직 모의시험 기록이 없어요."),
    h("h2", {}, "데이터"),
    h("div", { class: "btns" },
      h("button", { class: "btn sec sm", onclick: exportData }, "백업 내보내기"),
      h("label", { class: "btn sec sm" }, "가져오기", h("input", { type: "file", accept: "application/json", hidden: true, onchange: importData })),
      h("button", { class: "btn sec sm", onclick: () => { if (confirm("모든 풀이 기록을 지울까요?")) { S = { ans: {}, marks: {}, hist: [] }; save(); viewStats(); } } }, "기록 초기화")),
  ];
  mount(nodes);
}
function exportData() {
  const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })), download: "takken-backup.json" }); a.click();
}
function importData(e) {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { try { S = Object.assign({ ans: {}, marks: {}, hist: [] }, JSON.parse(t)); save(); viewStats(); } catch { alert("파일을 읽을 수 없어요."); } });
}

/* ---------- 퀴즈 ---------- */
async function beginQuiz(sess) {
  const ids = [...new Set(sess.items.map(x => x.id))];
  await Promise.all(ids.map(getExam));
  Q = Object.assign({ sel: {}, start: Date.now(), done: false }, sess);
  document.body.classList.add("quiz"); setTitle(Q.title, true);
  if (Q.limit) {
    const tick = () => {
      const left = Math.max(0, Q.limit - Math.floor((Date.now() - Q.start) / 1000));
      $("#timer").hidden = false; $("#timer").textContent = String(left / 60 | 0).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
      if (!left && !Q.done) { clearInterval(timerId); finishExam(true); }
    };
    clearInterval(timerId); tick(); timerId = setInterval(tick, 1000);
  } else { $("#timer").hidden = true; clearInterval(timerId); }
  renderQ();
}
function leaveQuiz() {
  if (Q && Q.mode === "exam" && !Q.done && !confirm("모의시험을 중단할까요? (이 시도는 저장되지 않아요)")) return;
  showTab();
}
const curItem = () => Q.items[Q.i];
const curQ = () => { const it = curItem(); return { ex: CACHE[it.id], q: CACHE[it.id].questions[it.no - 1] }; };
function recorded(it) { return (S.ans[it.id] || {})[it.no]; }

function renderQ() {
  const it = curItem(), { ex, q } = curQ(); const k = keyOf(it.id, it.no);
  const examMode = Q.mode === "exam" && !Q.done;
  const answered = Q.mode === "exam" ? Q.done : !!(Q.session && Q.session[k]);
  const sel = Q.mode === "exam" ? Q.sel[k] : (Q.session && Q.session[k] ? Q.session[k].s : undefined);
  const showImg = (Q.showImg && Q.showImg[k]) || !q.stem;
  const textChoices = q.stem && q.choices && q.choices.every(Boolean);

  const choices = h(textChoices ? "div" : "div", { class: textChoices ? "choices" : "numchoices" },
    [1, 2, 3, 4].map(n => {
      let cls = "choice";
      if (answered) { if (q.answer.includes(n)) cls += " ok"; else if (sel === n) cls += " ng"; }
      else if (sel === n) cls += " sel";
      return h("button", { class: cls, disabled: answered, onclick: () => choose(n) }, h("b", {}, n), textChoices ? q.choices[n - 1] : null);
    }));
  const marked = !!S.marks[k];
  const head = h("div", { class: "qhead" },
    h("span", { class: "no" }, `問${it.no}`), h("span", {}, `${Q.i + 1} / ${Q.items.length}`),
    Q.examId ? null : h("span", {}, "· " + ex.label),
    q.cat ? h("span", { class: "badge" }, CAT_KO[q.cat] || q.cat) : null,
    h("button", { class: "star" + (marked ? " on" : ""), "aria-label": "북마크", onclick: () => { marked ? delete S.marks[k] : S.marks[k] = 1; save(); renderQ(); } }, "★"));
  const body = h("div", { class: "qbox" },
    q.stem && !showImg ? h("div", { class: "qtext" }, h("div", { class: "stem" }, q.stem)) : q.images.map(src => h("img", { class: "qimg", src, alt: `問${it.no}`, loading: "lazy", onclick: () => zoomImg(src) })),
  );
  const tg = q.stem ? h("button", { class: "toggle", onclick: () => { (Q.showImg ||= {})[k] = !showImg; renderQ(); } }, showImg ? "텍스트로 보기" : "원본 이미지로 보기 (도표·그림 확인)") : null;
  const ansTxt = a => a.length === 4 ? "전원 정답 처리 (공식)" : a.join(" 또는 ");
  const res = answered ? h("div", { class: "result " + (okAns(q, sel) ? "ok" : "ng") },
    (sel == null ? "무응답 · " : okAns(q, sel) ? "정답! " : `오답 (내 답: ${sel}) · `) + "정답: " + ansTxt(q.answer) + (q.answer.length > 1 ? " ※복수 정답" : "")) : null;
  const last = Q.i === Q.items.length - 1;
  const nav = h("div", { class: "nav" },
    h("button", { class: "btn sec", disabled: Q.i === 0, onclick: () => go(-1) }, "‹ 이전"),
    h("button", { class: "btn sec", onclick: openPalette }, "목록"),
    examMode && last ? h("button", { class: "btn", onclick: () => confirmFinish() }, "제출") : h("button", { class: "btn", onclick: () => last ? showSummary() : go(1) }, last ? "결과 보기" : "다음 ›"));
  mount(head, body, tg, choices, res, answered ? explBox(q) : null, nav);
  window.scrollTo(0, 0);
}
function explBox(q) {
  const e = q.exp;
  if (!e) return h("div", { class: "note" }, "이 문제에는 해설이 없어요. (해설은 平成20년도~令和8년도 문제에만 수록)");
  const li = (t) => {
    const m = /^(정답[^:：]*)[:：]\s*(.*)$/.exec(t) || null;
    if (m) return h("li", { class: "ans" }, h("b", {}, m[1] + ": "), m[2]);
    const c = /^([1-4])\s*([○×])\s*[:：]?\s*(.*)$/.exec(t);
    if (c) return h("li", { class: c[2] === "○" ? "tr" : "fa" }, h("b", {}, c[1] + " " + c[2] + " "), c[3]);
    return h("li", {}, t);
  };
  return h("div", { class: "expl" },
    h("div", { class: "eh" }, "해설", e.v ? h("span", { class: "badge" }, "자료 대조 완료") : null, e.t ? h("span", {}, e.t) : null),
    h("ul", {}, e.x.map(li)),
    e.n ? h("div", { class: "en" }, "※ " + e.n) : null,
    e.src && e.src.length ? h("div", { class: "es" }, h("b", {}, "근거 자료: "), e.src.map((u, i) => h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, "[" + (i + 1) + "] " + (new URL(u).hostname.replace(/^www\./, ""))))) : null,
    h("div", { class: "ed" }, e.v ? "AI가 작성한 해설을 조문·공식 자료와 대조해 수정했습니다. 그래도 오류가 남아 있을 수 있어요. 시험 직전에는 반드시 원문으로 확인하세요." : "AI가 작성한 해설이며 공식 해설이 아닙니다. 오류가 있을 수 있으니 중요한 내용은 법령·교재로 확인하세요."));
}
function choose(n) {
  const it = curItem(), { q } = curQ(), k = keyOf(it.id, it.no);
  if (Q.mode === "exam") { Q.sel[k] = Q.sel[k] === n ? undefined : n; return renderQ(); }
  const ok = okAns(q, n);
  (Q.session ||= {})[k] = { s: n, ok };
  const cat = q.cat; (S.ans[it.id] ||= {})[it.no] = { s: n, ok, t: Date.now(), cat }; save(); renderQ();
}
function zoomImg(src) {
  const z = h("div", { id: "zoom" }, h("button", { onclick: () => z.remove() }, "닫기"), h("img", { src }));
  document.body.append(z);
}
function go(d) { Q.i = Math.min(Q.items.length - 1, Math.max(0, Q.i + d)); renderQ(); }
function openPalette() {
  const sh = $("#sheet"); const cells = Q.items.map((it, i) => {
    const k = keyOf(it.id, it.no); const q = CACHE[it.id].questions[it.no - 1];
    let cls = "";
    if (Q.mode === "exam" && !Q.done) cls = Q.sel[k] != null ? "a" : "";
    else if (Q.mode === "exam") cls = Q.sel[k] != null && okAns(q, Q.sel[k]) ? "c" : "w";
    else { const r = Q.session && Q.session[k]; cls = r ? (r.ok ? "c" : "w") : ""; }
    if (i === Q.i) cls += " cur"; if (S.marks[k]) cls += " m";
    return h("button", { class: cls, onclick: () => { Q.i = i; sh.hidden = true; renderQ(); } }, Q.examId ? it.no : i + 1);
  });
  sh.replaceChildren(h("div", { class: "in" }, h("div", { class: "row" }, h("b", { class: "grow" }, "문제 목록"), h("button", { class: "btn sec sm", onclick: () => sh.hidden = true }, "닫기")), h("div", { class: "grid", style: "margin-top:10px" }, cells)));
  sh.hidden = false; sh.onclick = e => { if (e.target === sh) sh.hidden = true; };
}
function confirmFinish() {
  const un = Q.items.filter(it => Q.sel[keyOf(it.id, it.no)] == null).length;
  if (confirm(un ? `풀지 않은 문제가 ${un}개 있어요. 제출할까요?` : "제출할까요?")) finishExam(false);
}
function finishExam() {
  clearInterval(timerId); Q.done = true; $("#timer").hidden = true;
  let score = 0;
  for (const it of Q.items) {
    const q = CACHE[it.id].questions[it.no - 1], k = keyOf(it.id, it.no), s = Q.sel[k];
    const ok = s != null && okAns(q, s); if (ok) score++;
    if (s != null) (S.ans[it.id] ||= {})[it.no] = { s, ok, t: Date.now(), cat: q.cat };
    else (S.ans[it.id] ||= {})[it.no] = { s: null, ok: false, t: Date.now(), cat: q.cat };
  }
  const ex = CACHE[Q.examId]; const pass = ex.passLine ? score >= ex.passLine : null;
  S.hist.push({ title: Q.title, ts: Date.now(), score, total: Q.items.length, pass, sec: Math.floor((Date.now() - Q.start) / 1000) }); save();
  Q.result = { score, pass, line: ex.passLine }; showSummary();
}
function showSummary() {
  if (Q.mode === "exam") {
    const r = Q.result;
    mount(h("div", { class: "card score" }, h("div", { class: "meta" }, Q.title), h("div", { class: "big " + (r.pass === false ? "ng" : r.pass ? "ok" : "") }, `${r.score} / ${Q.items.length}`),
      h("div", { class: "meta" }, r.line ? (r.pass ? `합격선(${r.line}점) 통과` : `합격선 ${r.line}점 · ${r.line - r.score}점 부족`) : "이 회차의 합격선 데이터 없음")),
      h("div", { class: "btns" }, h("button", { class: "btn", onclick: () => { Q.i = Q.items.findIndex(it => !okAns(CACHE[it.id].questions[it.no - 1], Q.sel[keyOf(it.id, it.no)])); if (Q.i < 0) Q.i = 0; renderQ(); } }, "틀린 문제 확인"),
        h("button", { class: "btn sec", onclick: openPalette }, "전체 보기"), h("button", { class: "btn sec", onclick: showTab }, "닫기")));
  } else {
    const rs = Q.items.map(it => (Q.session || {})[keyOf(it.id, it.no)]); const done = rs.filter(Boolean).length, ok = rs.filter(r => r && r.ok).length;
    mount(h("div", { class: "card score" }, h("div", { class: "meta" }, Q.title), h("div", { class: "big" }, `${ok} / ${Q.items.length}`), h("div", { class: "meta" }, `푼 문제 ${done}개 · 정답률 ${done ? Math.round(ok / done * 100) : 0}%`)),
      h("div", { class: "btns" }, h("button", { class: "btn", onclick: () => { Q.i = 0; renderQ(); } }, "처음부터 보기"), h("button", { class: "btn sec", onclick: showTab }, "닫기")));
  }
}
document.addEventListener("keydown", e => {
  if (!Q || Q.done && Q.mode === "exam" && false) return;
  if (e.key >= "1" && e.key <= "4") { const b = document.querySelectorAll(".choice")[+e.key - 1]; if (b && !b.disabled) b.click(); }
  else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
});

/* ---------- boot ---------- */
(async function () {
  try { INDEX = await loadData("index"); }
  catch (e) { mount(h("div", { class: "empty" }, "데이터를 불러올 수 없어요. 폴더 전체(data, img 포함)를 그대로 복사했는지 확인하세요.")); return; }
  showTab();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => { });
})();
