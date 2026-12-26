'use strict';
/* 고양이 건강 기록 앱 — 서버 없이 이 기기의 브라우저 안(IndexedDB)에만 저장합니다.
   logs: 매일 기록 / cats: 고양이 / visits: 병원 방문 / photos: 사진 / plans: 예방 일정 */

const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ymd = (d) => d.toLocaleDateString('sv-SE');
const today = () => ymd(new Date());
const hm = (t) => new Date(t).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
const parts = (key) => key.split('-').map(Number);
function dayLabel(key) {
  const [y, m, d] = parts(key);
  return `${y === new Date().getFullYear() ? '' : y + '년 '}${m}월 ${d}일 (${WEEKDAY[new Date(y, m - 1, d).getDay()]})`;
}
const utc = (key) => { const [y, m, d] = parts(key); return Date.UTC(y, m - 1, d); };
const daysFrom = (key) => Math.round((utc(today()) - utc(key)) / 864e5); // 지난 날은 +, 앞날은 -
const agoText = (n) => (n === 0 ? '오늘' : n > 0 ? `${n}일 전` : `${-n}일 뒤`);

/* 종류: tap 은 누르면 바로 저장, num 은 숫자 입력, pick 은 고르기 */
const KINDS = {
  pee: { name: '소변', how: 'tap', unit: '회' },
  poo: { name: '대변', how: 'tap', unit: '회' },
  food: { name: '밥', how: 'num', unit: 'g', min: 1, max: 500, step: 1, quick: [20, 30, 40, 50] },
  water: { name: '물', how: 'num', unit: 'ml', min: 1, max: 1000, step: 1, quick: [50, 100, 150, 200] },
  weight: { name: '체중', how: 'num', unit: 'kg', min: 0.1, max: 20, step: 0.01, quick: [] },
  symptom: { name: '증상', how: 'pick', options: ['구토', '설사', '기침·재채기', '밥을 안 먹음', '기운 없음', '소변을 힘들어함', '눈곱', '콧물'] },
};
const COATS = { black: '검정', gray: '회색', cheese: '치즈', white: '하양', brown: '갈색', cream: '크림', calico: '삼색이',
  russian: '러시안블루', bengal: '벵갈', siam: '샴', fold: '스코티시폴드', forest: '노르웨이숲', ash: '아메리칸숏헤어', abys: '아비시니안', mau: '이집션마우', angora: '터키시앙고라', persian: '페르시안' };
const BREED_AT = 7; // COATS 의 앞 일곱은 털색, 그 뒤는 품종입니다.
const REASONS = ['정기검진', '예방접종', '아파서', '치료·수술', '기타'];
const FIRST_CAT = 'cat-1';

/* ---------------- 저장소 ---------------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('cat-health', 4);
    r.onupgradeneeded = (e) => {
      const db = r.result;
      if (e.oldVersion < 1) {
        const o = db.createObjectStore('logs', { keyPath: 'id' });
        // 저장소를 처음 만들 때 한 번만 예시를 넣습니다. 지운 예시는 다시 생기지 않습니다.
        SEED.logs.forEach(([ago, time, kind, value], i) => {
          const [h, m] = time.split(':').map(Number);
          const d = new Date(); d.setDate(d.getDate() - ago); d.setHours(h, m, 0, 0);
          o.add({ id: 'sample-' + i, kind, value, t: d.getTime(), sample: true });
        });
      }
      if (e.oldVersion < 2) {
        // 고양이가 한 마리뿐이던 때의 기록은 모두 첫 고양이의 것으로 옮깁니다.
        db.createObjectStore('cats', { keyPath: 'id' }).add({ id: FIRST_CAT, name: SEED.cat, coat: 'black', sex: '', birth: '', createdAt: 0 });
        db.createObjectStore('visits', { keyPath: 'id' });
        r.transaction.objectStore('logs').openCursor().onsuccess = (ev) => {
          const c = ev.target.result; if (!c) return;
          if (!c.value.cat) c.update({ ...c.value, cat: FIRST_CAT });
          c.continue();
        };
      }
      if (e.oldVersion < 3) db.createObjectStore('photos', { keyPath: 'id' });
      if (e.oldVersion < 4) db.createObjectStore('plans', { keyPath: 'id' });
    };
    r.onblocked = () => toast('이 앱이 열린 다른 탭을 모두 닫아 주세요', 'warn');
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
    r.onerror = () => rej(r.error);
  }));
  const run = async (stores, mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(stores, mode);
      const r = fn(t);
      t.oncomplete = () => res(r && r.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  };
  return {
    all: (s) => run(s, 'readonly', (t) => t.objectStore(s).getAll()),
    put: (s, v) => run(s, 'readwrite', (t) => t.objectStore(s).put(v)),
    del: (s, k) => run(s, 'readwrite', (t) => t.objectStore(s).delete(k)),
    // 고양이와 그 고양이의 기록을 한 번에 지웁니다. 중간에 실패하면 아무것도 지우지 않습니다.
    delCat: (id, owned) => run(['cats', ...Object.keys(owned)], 'readwrite', (t) => {
      for (const [store, list] of Object.entries(owned)) list.forEach((x) => t.objectStore(store).delete(x.id));
      t.objectStore('cats').delete(id);
    }),
    delLogs: (ids) => run('logs', 'readwrite', (t) => { ids.forEach((id) => t.objectStore('logs').delete(id)); }),
    // 불러온 파일을 한 번에 더합니다.
    merge: (add, oldLogs) => run(Object.keys(add), 'readwrite', (t) => {
      oldLogs.forEach((id) => t.objectStore('logs').delete(id));
      for (const [store, list] of Object.entries(add)) list.forEach((x) => t.objectStore(store).put(x));
    }),
  };
})();
const pref = {
  get: () => { try { return localStorage.getItem('cat-health.current'); } catch { return null; } },
  set: (v) => { try { localStorage.setItem('cat-health.current', v); } catch { /* 저장이 막혀도 앱은 계속 씁니다 */ } },
};

/* ---------------- 공통 화면 ---------------- */
const app = $('#app');
let toastTimer;
function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 2800);
}
const guard = (fn) => async (e) => {
  try { await fn(e); } catch (err) { console.error(err); toast('저장소 문제로 처리하지 못했습니다: ' + (err?.message || err), 'warn'); }
};

const icon = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const TABS = [
  ['', '홈', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'],
  ['log', '기록', 'M5 19l1-4L16 5l3 3L9 18zM13 8l3 3'],
  ['visit', '병원', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  ['care', '돌봄', 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z'],
];
app.innerHTML = `
  <header class="top"><button class="nav" id="back" data-back="1">${icon('M15 5l-7 7 7 7')}<span>뒤로</span></button>
    <h1 id="title"></h1><span class="small" id="date"></span>
    <a class="nav" id="home" href="#/">${icon(TABS[0][2])}<span>홈</span></a></header>
  <main class="wrap tabbed" id="page"></main>
  <nav class="tabs" aria-label="메뉴">${TABS.map(([p, n, d]) => `<a href="#/${p}" data-tab="${p}">${icon(d)}<span>${n}</span></a>`).join('')}</nav>`;
const page = $('#page');

const avatar = (cat) => ART.avatar(cat.coat);

let S = { cats: [], logs: [], visits: [], photos: [], plans: [], cat: null }; // 화면을 그릴 때마다 저장소에서 새로 읽습니다.
async function load() {
  const [cats, logs, visits, photos, plans] = await Promise.all(['cats', 'logs', 'visits', 'photos', 'plans'].map((s) => DB.all(s)));
  cats.sort((a, b) => a.createdAt - b.createdAt);
  const cat = cats.find((c) => c.id === pref.get()) || cats[0];
  S = { cats, cat, logs, visits, photos, plans };
  if (ART.me(cat?.coat)) drawCare(); // 돌봄 정보의 그림도 고른 고양이와 같은 종류로
}
const myLogs = (id = S.cat.id) => S.logs.filter((x) => x.cat === id).sort((a, b) => b.t - a.t);
const myVisits = (id = S.cat.id) => S.visits.filter((x) => x.cat === id).sort((a, b) => b.date.localeCompare(a.date));
const nextVisit = (id) => myVisits(id).map((v) => v.next).filter((d) => d && d >= today()).sort()[0];

const catPicker = () => `<div class="cats" role="group" aria-label="고양이 고르기">${S.cats.map((c) =>
  `<button data-cat="${esc(c.id)}" class="${c.id === S.cat.id ? 'on' : ''}" aria-pressed="${c.id === S.cat.id}">${avatar(c)}<b>${esc(c.name)}</b></button>`).join('')}
  <a href="#/cats/new" class="add"><i>+</i><b>추가</b></a></div>`;

// 기다리는 고양이: 기록이 없는 자리와, 앱이 늦게 열릴 때 나옵니다. 털실 공만 돌아갑니다.
const waiting = (msg, sub = '') => `<div class="waiting">${ART.yarnCat()}
  <b>${msg}</b>${sub ? `<p class="muted">${sub}</p>` : ''}</div>`;

/* ---------------- 홈: 메뉴 카드 ---------------- */
function lastVisitText(id) {
  const v = myVisits(id)[0];
  return v ? `${agoText(daysFrom(v.date))} 방문` : '방문 기록 없음';
}
function pageHome() {
  const logs = myLogs(), n = logs.filter((x) => ymd(new Date(x.t)) === today()).length;
  const next = nextVisit(S.cat.id);
  const menu = [
    ['log', '기록하기', n ? `오늘 ${n}건` : '오늘 기록 없음', 'siam'],
    ['visit', '병원 방문', next ? `다음 ${agoText(daysFrom(next))}` : lastVisitText(S.cat.id), 'gray'],
    ['history', '지난 기록', `모두 ${logs.length}건 · 체중 그래프`, 'patch'],
    ['cats', '우리 고양이', `${S.cats.length}마리 · 이름 바꾸기`, 'white'],
    ['photos', '고양이 사진첩', myPhotos().length ? `${S.cat.name} 사진 ${myPhotos().length}장` : '첫 사진을 넣어 보세요', 'black', 'calico'],
    ['care/food', '돌봄 정보', '건강식 · 백신 · 손질', 'orange'],
    ['care/illness', '질병', '아플 때 보이는 신호', 'cow'],
    ['care/mood', '감정 표현', '몸짓과 표정 읽기', 'tabby'],
    ['care/know', '고양이 이해', '체형 · 품종 · 장난감', 'tuxedo'],
  ];
  page.innerHTML = `<div class="hero">${ART.hello()}</div>
    <section class="card pick"><h2>누구를 볼까요?</h2>${catPicker()}
      <a class="btn wide" href="#/cats/${esc(S.cat.id)}">${esc(S.cat.name)} 이름·정보 바꾸기</a></section>
    ${dueCard()}
    <nav class="menu" aria-label="전체 메뉴">${menu.map(([h, t, s, ...arts]) =>
      `<a href="#/${h}" class="${arts.length > 1 ? 'both' : ''}">${arts.map(ART.hangTop).join('')}<b>${t}</b><small>${esc(s)}</small>${arts.map(ART.hangBottom).join('')}</a>`).join('')}</nav>
    <a class="btn wide" href="#/backup">기록 저장하고 불러오기</a>`;
}

/* ---------------- 기록 ---------------- */
const valueText = (x) => (KINDS[x.kind].how === 'tap' ? '' : x.value + (KINDS[x.kind].unit || ''));
const logList = (list) => `<ul class="list">${list.map((x) => `
  <li class="log"><span class="time">${hm(x.t)}</span>
    <span class="what"><b>${KINDS[x.kind].name}</b> ${esc(valueText(x))}${x.sample ? ' <span class="tag">예시</span>' : ''}</span>
    <button class="del" data-del="${esc(x.id)}" aria-label="${hm(x.t)} ${KINDS[x.kind].name} 기록 지우기">지우기</button></li>`).join('')}</ul>`;

function pageLog() {
  const list = myLogs().filter((x) => ymd(new Date(x.t)) === today());
  page.innerHTML = `${catPicker()}
    <section class="card"><h2>${esc(S.cat.name)}, 지금 기록하기</h2>
      <div class="kinds">${Object.entries(KINDS).map(([k, v]) =>
        `<button class="btn" data-kind="${k}">${ART.kind[k]}${v.name}<small>${v.how === 'tap' ? '누르면 저장' : v.how === 'num' ? v.unit + ' 입력' : '골라서 저장'}</small></button>`).join('')}</div>
      <div id="panel"></div></section>
    <section class="card day"><h2 class="dayHead">오늘 기록 <span class="muted small">${list.length}건</span></h2>
      ${list.length ? logList(list) : waiting(`${esc(S.cat.name)}의 오늘 기록을 기다리고 있어요`, '위 버튼을 눌러 보세요.')}</section>
    <a class="btn wide" href="#/history">지난 기록 보기</a>`;
  openKind = null;
}
function pageHistory() {
  const byDay = new Map();
  for (const x of myLogs()) { const k = ymd(new Date(x.t)); byDay.set(k, [...(byDay.get(k) || []), x]); }
  const fake = myLogs().filter((x) => x.sample).length;
  page.innerHTML = catPicker() + (fake ? `<section class="card"><p>지어낸 예시 기록 ${fake}건이 섞여 있습니다.</p>
    <button class="btn wide" data-delsamples="1">예시 기록 한 번에 지우기</button></section>` : '') + weightCard() + ([...byDay].map(([day, list]) => `
    <section class="card day"><h2 class="dayHead">${day === today() ? '오늘 · ' : ''}${dayLabel(day)} <span class="muted small">${list.length}건</span></h2>${logList(list)}</section>`).join('')
    || `<section class="card">${waiting(`${esc(S.cat.name)}의 첫 기록을 기다리고 있어요`)}<a class="btn primary wide" href="#/log">기록하러 가기</a></section>`)
    + `<p class="muted small">${fake ? "'예시' 표시가 붙은 기록은 지어낸 자료입니다. " : ''}모든 기록은 이 기기의 브라우저 안에만 저장됩니다.</p>`;
}

let openKind = null;
function openPanel(kind) {
  openKind = openKind === kind ? null : kind;
  for (const b of page.querySelectorAll('[data-kind]')) b.classList.toggle('primary', b.dataset.kind === openKind);
  const p = $('#panel'), k = KINDS[openKind];
  if (!k) { p.innerHTML = ''; return; }
  if (k.how === 'pick') {
    p.innerHTML = `<div class="btns">${k.options.map((o) => `<button class="btn" data-value="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    return;
  }
  p.innerHTML = `${k.quick.length ? `<div class="quick">${k.quick.map((n) => `<button class="btn" data-value="${n}">${n}${k.unit}</button>`).join('')}</div>` : ''}
    <form class="numRow" data-form="num" novalidate><label for="num">${k.name}(${k.unit})</label>
      <input id="num" type="number" inputmode="decimal" step="${k.step}" min="${k.min}" max="${k.max}" autocomplete="off">
      <button class="btn primary">저장</button></form>`;
  $('#num').focus();
}
async function saveLog(kind, value) {
  const k = KINDS[kind];
  if (k.how === 'num' && !(value >= k.min && value <= k.max)) return toast(`${k.name}은 ${k.min}~${k.max}${k.unit} 사이로 넣어 주세요`, 'warn');
  const x = { id: uid(), cat: S.cat.id, kind, value, t: Date.now() };
  await DB.put('logs', x);
  await render();
  toast([S.cat.name + ':', k.name, valueText(x), '저장했습니다'].filter(Boolean).join(' '), 'ok');
}

/* ---------------- 병원 방문 ---------------- */
function pageVisit() {
  const list = myVisits(), last = list[0], next = nextVisit(S.cat.id), n = last ? daysFrom(last.date) : null;
  page.innerHTML = `${catPicker()}
    ${last ? '' : `<section class="card">${waiting('다녀온 날을 알려 주세요', `${esc(S.cat.name)}의 병원 방문 기록이 아직 없습니다.`)}</section>`}
    <section class="card last" ${last ? '' : 'hidden'}>${ART.deco('sad')}<h2>${esc(S.cat.name)}의 마지막 병원 방문</h2>
      <p class="bigText">${last ? agoText(n) : '기록 없음'}</p>
      <p>${last ? `${dayLabel(last.date)} · ${esc(last.reason)}` : '최근에 다녀온 날을 넣어 두세요.'}</p>
      ${n > 365 ? '<p class="need">1년이 넘었습니다. 건강검진은 적어도 1년에 한 번 권합니다.</p>' : ''}
      ${next ? `<p><b>다음 예정</b> ${dayLabel(next)} · ${agoText(daysFrom(next))}</p>` : ''}
    </section>
    <a class="btn primary wide" href="#/visit/new">병원 방문 추가</a>
    <a class="btn wide" href="#/report">병원에 보낼 상태 글</a>
    <a class="btn wide" href="#/plan">백신·심장사상충 약 일정</a>
    ${list.length ? `<section class="card day visits"><h2 class="dayHead">방문 기록 <span class="muted small">${list.length}번</span></h2><ul class="list">${list.map((v) => `
      <li><a class="row" href="#/visit/${esc(v.id)}"><span><b>${dayLabel(v.date)} · ${esc(v.reason)}</b>
        <small>${esc([v.hospital, v.memo].filter(Boolean).join(' · ') || '메모 없음')}</small></span><span class="chev">›</span></a></li>`).join('')}</ul></section>` : ''}`;
}
function formVisit(id) {
  const v = S.visits.find((x) => x.id === id) || { date: today(), reason: REASONS[0], hospital: S.visits.filter((x) => x.hospital).sort((a, b) => b.date.localeCompare(a.date))[0]?.hospital || '', memo: '', next: '' };
  const cat = S.cats.find((c) => c.id === v.cat) || S.cat;
  page.innerHTML = `<form class="card form" data-form="visit" data-id="${esc(v.id || '')}" data-cat-id="${esc(cat.id)}" novalidate>
    <h2>${esc(cat.name)}의 병원 방문</h2>
    <label>다녀온 날<input id="vDate" type="date" max="${today()}" value="${esc(v.date)}"></label>
    <fieldset><legend>이유</legend>${REASONS.map((r, i) => `<label class="opt"><input type="radio" name="reason" id="r${i}" value="${r}" ${r === v.reason ? 'checked' : ''}><span>${r}</span></label>`).join('')}</fieldset>
    <label>병원 이름 (선택)<input id="vHosp" maxlength="40" value="${esc(v.hospital)}" autocomplete="off"></label>
    <label>메모 (선택)<textarea id="vMemo" rows="3" maxlength="500" placeholder="진단, 약, 맞은 백신 등">${esc(v.memo)}</textarea></label>
    <label>다음 방문 예정일 (선택)<input id="vNext" type="date" value="${esc(v.next)}"></label>
    <button class="btn primary wide">저장</button>
    <a class="btn wide" href="#/visit">취소</a>
    ${v.id ? `<button type="button" class="btn ghost wide" data-delvisit="${esc(v.id)}">이 방문 기록 지우기</button>` : ''}</form>`;
}
async function saveVisit(f) {
  const date = $('#vDate').value, next = $('#vNext').value;
  if (!date || date > today()) return toast('다녀온 날을 오늘까지의 날짜로 골라 주세요', 'warn');
  if (next && next <= date) return toast('다음 예정일은 다녀온 날보다 뒤여야 합니다', 'warn');
  await DB.put('visits', { id: f.dataset.id || uid(), cat: f.dataset.catId, date, next, reason: $('[name=reason]:checked').value, hospital: $('#vHosp').value.trim(), memo: $('#vMemo').value.trim() });
  location.hash = '#/visit';
  toast('병원 방문을 저장했습니다', 'ok');
}

/* ---------------- 예방 일정 ---------------- */
// 주기는 처음 채워 주는 값일 뿐이고, 다음 날짜는 직접 고칠 수 있습니다.
const PLANS = {
  combo: { name: '종합백신', every: '12m' },
  rabies: { name: '광견병 백신', every: '12m' },
  heartworm: { name: '심장사상충 약', every: '1m' },
  checkup: { name: '건강검진', every: '12m' },
};
const EVERY = { '3w': '3주마다', '4w': '4주마다', '1m': '한 달마다', '3m': '3개월마다', '6m': '6개월마다', '12m': '1년마다', '36m': '3년마다' };
const SOON = 14; // 며칠 앞부터 첫 화면에 알릴지
function addEvery(key, every) {
  const [y, m, d] = parts(key), n = parseInt(every, 10);
  if (every.endsWith('w')) return ymd(new Date(y, m - 1, d + n * 7));
  const last = new Date(y, m - 1 + n + 1, 0).getDate(); // 1월 31일의 한 달 뒤는 2월 마지막 날
  return ymd(new Date(y, m - 1 + n, Math.min(d, last)));
}
const planOf = (kind, id = S.cat.id) => S.plans.find((p) => p.cat === id && p.kind === kind);
const dueText = (key) => { const n = daysFrom(key); return n > 0 ? `${n}일 지남` : n === 0 ? '오늘' : `${-n}일 뒤`; };
// 모든 고양이의 다음 일정. 병원 예정일은 가장 최근 방문에 적어 둔 것만 봅니다.
function dueList() {
  const list = S.cats.flatMap((c) => {
    const v = myVisits(c.id)[0];
    return [...Object.keys(PLANS).map((k) => planOf(k, c.id)).filter(Boolean).map((p) => ({ cat: c, name: PLANS[p.kind].name, next: p.next, to: '#/plan' })),
      ...(v?.next ? [{ cat: c, name: '병원 방문', next: v.next, to: '#/visit' }] : [])];
  });
  return list.sort((a, b) => a.next.localeCompare(b.next));
}
function dueCard() {
  const all = dueList(), soon = all.filter((x) => daysFrom(x.next) >= -SOON), first = all[0];
  return `<section class="card due"><h2>다가오는 일</h2>
    ${soon.length ? `<ul class="list">${soon.map((x) => `<li><button class="row" data-goto="${x.to}" data-who="${esc(x.cat.id)}"><span><b>${esc(x.cat.name)} · ${x.name}</b><small>${dayLabel(x.next)}</small></span>
      <em class="${daysFrom(x.next) > 0 ? 'late' : ''}">${dueText(x.next)}</em></button></li>`).join('')}</ul>`
    : `<p>${first ? `${SOON}일 안에 할 일이 없습니다. 다음은 ${esc(first.cat.name)} ${first.name}, ${dayLabel(first.next)}입니다.` : '백신과 심장사상충 약 날짜를 넣어 두면 여기서 알려 드려요.'}</p>`}
    <a class="btn wide" href="#/plan">${esc(S.cat.name)} 예방 일정 ${S.plans.some((p) => p.cat === S.cat.id) ? '보기' : '넣기'}</a></section>`;
}
function pagePlan() {
  page.innerHTML = `${catPicker()}
    ${Object.entries(PLANS).map(([k, v]) => { const p = planOf(k); return `<section class="card plan"><div class="dayHead"><h2>${v.name}</h2>${p ? `<em class="${daysFrom(p.next) > 0 ? 'late' : ''}">${dueText(p.next)}</em>` : ''}</div>
      <p>${p ? `<b>다음</b> ${dayLabel(p.next)}<br><span class="muted">${p.last ? `마지막 ${dayLabel(p.last)} · ` : ''}${EVERY[p.every]}</span>` : '<span class="muted">아직 날짜가 없습니다.</span>'}</p>
      <div class="btns">${p ? `<button class="btn primary" data-done="${k}">오늘 했어요</button><a class="btn" href="#/plan/${k}">날짜 바꾸기</a>` : `<a class="btn primary" href="#/plan/${k}">날짜 넣기</a>`}</div></section>`; }).join('')}
    <p class="muted small">첫 화면에서 ${SOON}일 전부터 알려 드립니다. 앱을 열었을 때만 보입니다. 실제 간격은 다니는 동물병원에서 정한 대로 맞춰 주세요.</p>`;
}
function formPlan(kind) {
  if (!Object.hasOwn(PLANS, kind)) return pagePlan();
  const p = planOf(kind) || { last: '', every: PLANS[kind].every, next: '' };
  page.innerHTML = `<form class="card form" data-form="plan" data-kindof="${kind}" data-cat-id="${esc(S.cat.id)}" novalidate>
    <h2>${esc(S.cat.name)}의 ${PLANS[kind].name}</h2>
    <label>마지막으로 한 날 (모르면 비워 두세요)<input id="nLast" type="date" max="${today()}" value="${esc(p.last)}"></label>
    <label>얼마마다<select id="nEvery">${Object.entries(EVERY).map(([k, n]) => `<option value="${k}" ${k === p.every ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>다음 날짜 (병원에서 정한 날로 고쳐도 됩니다)<input id="nNext" type="date" value="${esc(p.next)}"></label>
    <button class="btn primary wide">저장</button>
    <a class="btn wide" href="#/plan">취소</a>
    ${p.next ? `<button type="button" class="btn ghost wide" data-delplan="${esc(p.id)}">이 일정 지우기</button>` : ''}</form>`;
}
async function savePlan(f) {
  const last = $('#nLast').value, next = $('#nNext').value, kind = f.dataset.kindof, cat = f.dataset.catId;
  if (last > today()) return toast('마지막으로 한 날을 오늘까지의 날짜로 골라 주세요', 'warn');
  if (!next) return toast('다음 날짜를 넣어 주세요', 'warn');
  if (last && next <= last) return toast('다음 날짜는 마지막으로 한 날보다 뒤여야 합니다', 'warn');
  await DB.put('plans', { id: `${cat}:${kind}`, cat, kind, last, every: $('#nEvery').value, next });
  location.hash = '#/plan';
  toast(`${PLANS[kind].name} 일정을 저장했습니다`, 'ok');
}
async function donePlan(kind) {
  const p = planOf(kind), next = addEvery(today(), p.every);
  if (!confirm(`${S.cat.name}의 ${PLANS[kind].name}, 오늘 한 것으로 적을까요?\n다음 날짜는 ${dayLabel(next)}이 됩니다.`)) return;
  await DB.put('plans', { ...p, last: today(), next });
  await render(); toast(`적었습니다. 다음은 ${dayLabel(next)}입니다`, 'ok');
}

/* ---------------- 사진첩 ---------------- */
// 저장소의 사진을 화면에 띄울 임시 주소. 화면을 새로 그릴 때마다 앞의 것은 버립니다.
let urls = [];
const urlOf = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const myPhotos = (id = S.cat.id) => S.photos.filter((x) => x.cat === id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
function pagePhotos() {
  const list = myPhotos(), byMonth = new Map();
  for (const x of list) { const k = x.date.slice(0, 7); byMonth.set(k, [...(byMonth.get(k) || []), x]); }
  page.innerHTML = `${catPicker()}
    <button class="btn primary wide" data-addphoto="1">사진 추가</button>
    <input type="file" id="files" accept="image/*" multiple hidden>
    ${[...byMonth].map(([m, xs]) => `<section class="card day"><h2 class="dayHead">${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월 <span class="muted small">${xs.length}장</span></h2>
      <div class="album">${xs.map((x) => `<a href="#/photos/${esc(x.id)}"><img src="${urlOf(x.thumb)}" alt="${esc([dayLabel(x.date), x.memo].filter(Boolean).join(' '))}"></a>`).join('')}</div></section>`).join('')
      || `<section class="card">${waiting(`${esc(S.cat.name)}의 첫 사진을 기다리고 있어요`, '여러 장을 한 번에 고를 수 있습니다.')}</section>`}
    <p class="muted small">사진은 줄여서 이 기기의 브라우저 안에만 저장합니다. 원본 사진은 지우지 말고 따로 보관하세요.</p>`;
}
function formPhoto(id) {
  const x = S.photos.find((p) => p.id === id);
  if (!x) return pagePhotos();
  const list = myPhotos(x.cat), i = list.indexOf(x), cat = S.cats.find((c) => c.id === x.cat), src = urlOf(x.full);
  const go = (p, text) => (p ? `<a class="btn" href="#/photos/${esc(p.id)}">${text}</a>` : `<span class="btn off">${text}</span>`);
  page.innerHTML = `<form class="card form" data-form="photo" data-id="${esc(x.id)}" novalidate>
    <h2 class="dayHead">${esc(cat.name)}의 사진 <span class="muted small">${i + 1} / ${list.length}</span></h2>
    <img class="photo" src="${src}" alt="${esc([dayLabel(x.date), x.memo].filter(Boolean).join(' '))}">
    <div class="btns">${go(list[i - 1], '이전 사진')}${go(list[i + 1], '다음 사진')}</div>
    <label>찍은 날<input id="pDate" type="date" max="${today()}" value="${esc(x.date)}"></label>
    <label>메모 (선택)<input id="pMemo" maxlength="100" value="${esc(x.memo)}" placeholder="예: 창가에서 낮잠" autocomplete="off"></label>
    <button class="btn primary wide">저장</button>
    <a class="btn wide" href="${src}" download="${esc(cat.name)}-${esc(x.date)}.jpg">컴퓨터에 내려받기</a>
    <button type="button" class="btn ghost wide" data-delphoto="${esc(x.id)}">이 사진 지우기</button></form>`;
}
// 찍은 날: 사진 안에 적힌 날짜를 먼저 찾고, 없으면 파일 날짜를 씁니다.
async function photoDate(file) {
  const head = new TextDecoder('latin1').decode(await file.slice(0, 131072).arrayBuffer());
  const found = [...head.matchAll(/((?:19|20)\d\d):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01]) \d\d:\d\d:\d\d/g)].map((m) => `${m[1]}-${m[2]}-${m[3]}`).filter((d) => d <= today()).sort()[0];
  const own = ymd(new Date(file.lastModified));
  return found || (own <= today() ? own : today());
}
function shrink(bmp, scale) {
  const c = document.createElement('canvas'), k = Math.min(1, scale);
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('사진을 줄이지 못했습니다'))), 'image/jpeg', 0.86));
}
let adding = false;
async function addPhotos(files) {
  if (adding || !files.length) return;
  adding = true;
  const cat = S.cat; let ok = 0; const bad = [];
  try {
    for (const f of files) {
      toast(`사진을 넣는 중입니다 ${ok + bad.length + 1} / ${files.length}`);
      let bmp;
      try { bmp = await createImageBitmap(f); } catch { bad.push(f.name); continue; } // 크롬이 열지 못하는 파일
      const full = await shrink(bmp, 1600 / Math.max(bmp.width, bmp.height)), thumb = await shrink(bmp, 400 / Math.min(bmp.width, bmp.height));
      bmp.close();
      await DB.put('photos', { id: uid(), cat: cat.id, date: await photoDate(f), memo: '', full, thumb, createdAt: Date.now() });
      ok++;
    }
  } finally {
    adding = false;
    if (here() === '#/photos') await render();
  }
  if (bad.length) toast(`${ok}장을 넣었습니다. 열 수 없는 파일 ${bad.length}개: ${bad.slice(0, 2).join(', ')}${bad.length > 2 ? ' 등' : ''}. JPG나 PNG로 바꿔서 넣어 주세요`, 'warn');
  else toast(`${cat.name} 사진 ${ok}장을 넣었습니다`, 'ok');
}
async function savePhoto(f) {
  const date = $('#pDate').value;
  if (!date || date > today()) return toast('찍은 날을 오늘까지의 날짜로 골라 주세요', 'warn');
  await DB.put('photos', { ...S.photos.find((x) => x.id === f.dataset.id), date, memo: $('#pMemo').value.trim() });
  location.hash = '#/photos';
  toast('사진 정보를 저장했습니다', 'ok');
}

/* ---------------- 우리 고양이 ---------------- */
function ageText(b) {
  if (!b) return '';
  const [y, m, d] = parts(b), n = new Date();
  const mon = (n.getFullYear() - y) * 12 + n.getMonth() + 1 - m - (n.getDate() < d ? 1 : 0);
  return mon < 12 ? `${mon}개월` : `${Math.floor(mon / 12)}살`;
}
function pageCats() {
  page.innerHTML = `<ul class="catList">${S.cats.map((c) => `<li class="card"><a href="#/cats/${esc(c.id)}">${avatar(c)}
      <span><b>${esc(c.name)}</b><small>${esc([c.sex, ageText(c.birth)].filter(Boolean).join(' · ') || '성별·생일을 넣어 보세요')}</small>
      <small>기록 ${myLogs(c.id).length}건 · 병원 ${lastVisitText(c.id)}</small></span><em>수정</em></a></li>`).join('')}</ul>
    <a class="btn primary wide" href="#/cats/new">고양이 추가</a>`;
}
function formCat(id) {
  const c = S.cats.find((x) => x.id === id) || { name: '', coat: 'black', sex: '', birth: '' };
  page.innerHTML = `<form class="card form" data-form="cat" data-id="${esc(c.id || '')}" novalidate>
    <h2>${c.id ? esc(c.name) + ' 정보' : '새 고양이'}</h2>
    <label>이름<input id="cName" maxlength="12" value="${esc(c.name)}" placeholder="예: 보리" autocomplete="off"></label>
    ${[['털색', 0, BREED_AT], ['품종 (품종묘라면 여기서)', BREED_AT]].map(([t, a, b]) => `<fieldset class="coats"><legend>${t}</legend>${Object.entries(COATS).slice(a, b).map(([k, n]) => `<label class="opt"><input type="radio" name="coat" id="coat-${k}" value="${k}" ${k === c.coat ? 'checked' : ''}><span>${avatar({ coat: k })}${n}</span></label>`).join('')}</fieldset>`).join('')}
    <p class="muted small">털색이나 품종 가운데 하나만 고르세요. 돌봄 정보의 고양이 그림도 같은 모습으로 바뀝니다.</p>
    <fieldset><legend>성별</legend>${[['', '모름'], ['수컷', '수컷'], ['암컷', '암컷']].map(([v, n], i) => `<label class="opt"><input type="radio" name="sex" id="s${i}" value="${v}" ${v === c.sex ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    <label>생일 (선택)<input id="cBirth" type="date" max="${today()}" value="${esc(c.birth)}"></label>
    <button class="btn primary wide">저장</button>
    <a class="btn wide" href="#/cats">취소</a>
    ${c.id && S.cats.length > 1 ? `<button type="button" class="btn ghost wide" data-delcat="${esc(c.id)}">이 고양이 지우기</button>` : ''}</form>`;
}
async function saveCat(f) {
  const name = $('#cName').value.trim(), birth = $('#cBirth').value, old = S.cats.find((c) => c.id === f.dataset.id);
  if (!name) { $('#cName').focus(); return toast('이름을 넣어 주세요', 'warn'); }
  if (S.cats.some((c) => c.name === name && c !== old)) return toast('같은 이름의 고양이가 있습니다', 'warn');
  if (birth > today()) return toast('생일을 오늘까지의 날짜로 골라 주세요', 'warn');
  const c = { createdAt: Date.now(), ...old, id: old?.id || uid(), name, birth, coat: $('[name=coat]:checked').value, sex: $('[name=sex]:checked').value };
  await DB.put('cats', c);
  if (!old) pref.set(c.id); // 새로 넣은 고양이를 바로 고릅니다.
  location.hash = '#/'; // 첫 화면에서 바뀐 이름을 바로 확인합니다.
  toast(`${name} 저장했습니다`, 'ok');
}

/* ---------------- 돌봄 정보 ---------------- */
function pageCare(topic) {
  if (!Object.hasOwn(CARE, topic || '')) topic = 'food';
  const c = CARE[topic];
  page.innerHTML = `<div class="topics">${Object.entries(CARE).map(([k, v]) => `<a class="btn ${k === topic ? 'primary' : ''}" href="#/care/${k}" ${k === topic ? 'aria-current="page"' : ''}>${v.name}</a>`).join('')}</div>
    <div id="care">${c.lead ? `<section class="card lead">${ART.pose(c.lead[0])}<p>${c.lead[1]}</p></section>` : ''}${c.blocks.map(([title, rows]) => `
      <section class="card"><h2>${title}</h2>${rows.html || `<dl class="care">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`}</section>`).join('')}
      <section class="card"><h2>출처</h2>${c.src.map(([n, u]) => `<a class="src" href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</section>${updateCard()}</div>
    <p class="muted small">일반적인 안내이며 진단이 아닙니다. 접종과 식단은 다니는 동물병원에서 정하세요.</p>`;
}

/* ---------------- 돌봄 자료 업데이트 ---------------- */
// 버튼을 누르면 '업데이트/update.py' 가 뒤에서 돌고, 진행 상황을 update-status.js 에 적습니다. 여기서는 그 파일을 읽기만 합니다.
const STALE = 180; // 이 날수가 지나면 다시 확인하라고 알립니다.
const ON_PC = location.protocol === 'file:'; // 컴퓨터에서 파일로 열었을 때만 업데이트 프로그램을 부를 수 있습니다.
let upd = { on: false, since: 0, timer: 0 };
function updateCard() {
  const n = daysFrom(CARE_INFO.checked), old = n >= STALE;
  return `<section class="card update"><h2>최신 자료로 업데이트</h2>
    <p><b>마지막 확인</b> ${dayLabel(CARE_INFO.checked)} · ${agoText(n)}</p>
    ${ON_PC ? `<p class="${old ? 'need' : 'muted'}">${old ? '6개월이 지났습니다. 다시 확인할 때가 됐어요.' : '6개월마다 한 번이면 충분합니다.'}</p>
    <a class="btn primary wide" id="updGo" href="catcare-update:start" data-update="1" ${upd.on ? 'hidden' : ''}>업데이트하기</a>
    <div id="updBox" role="status">${upd.on ? working(upd.msg) : ''}</div>` : '<p class="muted">새 내용이 올라오면 인터넷에 연결된 채로 앱을 열 때 자동으로 바뀝니다.</p>'}
    <details><summary>최근 바뀐 내용</summary>${CARE_INFO.news.map(([d, xs]) => `<p><b>${dayLabel(d)}</b></p><ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</details></section>`;
}
const working = (msg = '시작하고 있어요') => waiting(esc(msg), '몇 분 걸립니다. 다른 화면을 보셔도 되고, 끝나면 알려 드려요.');
const readStatus = () => new Promise((res) => {
  const s = document.createElement('script');
  s.onload = s.onerror = () => { s.remove(); res(window.UPDATE_STATUS); };
  s.src = 'update-status.js?t=' + Date.now(); document.head.append(s);
});
function showUpdate(html, on) {
  upd.on = on;
  if ($('#updBox')) { $('#updBox').innerHTML = html; $('#updGo').hidden = on; }
}
function watchUpdate(since) {
  clearTimeout(upd.timer); upd.since = since;
  const look = async () => {
    const s = await readStatus(), fresh = s && s.at >= since;
    if (fresh && s.state === 'done') {
      try { sessionStorage.setItem('cat-health.updated', s.msg); } catch { /* 알림만 빠집니다 */ }
      upd.on = false;
      if (!$('form')) return location.reload(); // 적던 것이 있으면 새로 열지 않습니다.
      return toast(s.msg + '. F5를 누르면 보입니다', 'ok');
    }
    if (fresh && s.state === 'error') { showUpdate(`<p class="need">${esc(s.msg)}</p>`, false); return toast(s.msg, 'warn'); }
    const waited = Date.now() - since;
    if (!fresh && waited > 25000) return showUpdate('<p class="need">시작되지 않았습니다. 버튼을 다시 누르고, 크롬이 물으면 <b>열기</b>를 눌러 주세요.</p>', false);
    if (waited > 20 * 60000) return showUpdate('<p class="need">너무 오래 걸립니다. 컴퓨터가 꺼졌다 켜졌다면 다시 눌러 주세요.</p>', false);
    if (fresh && s.msg !== upd.msg) { upd.msg = s.msg; showUpdate(working(s.msg), true); }
    upd.timer = setTimeout(look, 3000);
  };
  upd.timer = setTimeout(look, 1500);
}
function startUpdate() {
  if (upd.on) return;
  upd.msg = undefined; showUpdate(working(), true); watchUpdate(Date.now() - 1000);
}
// 앱을 새로 열었을 때: 방금 끝난 업데이트를 알리고, 아직 하는 중이면 이어서 지켜봅니다.
async function resumeUpdate() {
  let msg; try { msg = sessionStorage.getItem('cat-health.updated'); sessionStorage.removeItem('cat-health.updated'); } catch { /* 없어도 됩니다 */ }
  if (msg) toast(msg, 'ok');
  const s = await readStatus();
  if (s?.state === 'running' && Date.now() - s.at < 20 * 60000) { upd.msg = s.msg; showUpdate(working(s.msg), true); watchUpdate(s.at); }
}

/* ---------------- 이동 ---------------- */
// 지나온 화면. 입력 화면은 남기지 않아서, 저장한 뒤 '뒤로'를 눌러도 입력 화면으로 되돌아가지 않습니다.
let trail = [];
const here = () => location.hash || '#/';
const isForm = (h) => /^#\/(visit|cats|photos|plan)\/./.test(h);
function remember(h) {
  if (trail.at(-1) === h) return;
  if (isForm(trail.at(-1) || '')) trail.pop();
  if (trail.at(-1) === h) return;
  if (trail.at(-2) === h) trail.pop();
  else trail.push(h);
  if (h === '#/') trail = [h];
}
function goBack() {
  const h = here();
  location.hash = trail.length > 1 ? trail.at(-2) : isForm(h) ? h.split('/').slice(0, 2).join('/') : '#/';
}
let shown = null, turn = 0;
async function render() {
  const mine = ++turn;
  const slow = setTimeout(() => { if (!page.innerHTML) page.innerHTML = waiting('불러오는 중이에요'); }, 400);
  try { await load(); } finally { clearTimeout(slow); }
  if (mine !== turn) return; // 그사이 다른 화면으로 옮겼으면 그리지 않습니다.
  const [, name = '', sub] = location.hash.split('/');
  const title = { log: '기록하기', history: '지난 기록', visit: '병원 방문', cats: '우리 고양이', photos: '고양이 사진첩', plan: '예방 일정', care: '돌봄 정보', backup: '기록 옮기기', report: '병원에 보낼 글' }[name];
  $('#title').textContent = title || '고양이 건강 수첩';
  $('#date').textContent = dayLabel(today());
  remember(here());
  $('#back').hidden = $('#home').hidden = !title;
  $('#date').hidden = !!title;
  const tab = name === 'history' ? 'log' : name === 'plan' || name === 'report' ? 'visit' : ['cats', 'photos', 'backup'].includes(name) ? '' : title ? name : '';
  for (const a of app.querySelectorAll('[data-tab]')) { const on = a.dataset.tab === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  const old = urls; urls = [];
  if (name === 'log') pageLog();
  else if (name === 'history') pageHistory();
  else if (name === 'visit') sub ? formVisit(sub) : pageVisit();
  else if (name === 'cats') sub ? formCat(sub) : pageCats();
  else if (name === 'plan') sub ? formPlan(sub) : pagePlan();
  else if (name === 'photos') sub ? formPhoto(sub) : pagePhotos();
  else if (name === 'care') pageCare(sub);
  else if (name === 'backup') pageBackup();
  else if (name === 'report') pageReport();
  else pageHome();
  old.forEach((u) => URL.revokeObjectURL(u));
  if (shown !== location.hash) { shown = location.hash; window.scrollTo(0, 0); }
}
window.addEventListener('hashchange', guard(render));

app.addEventListener('click', guard(async (e) => {
  const dot = e.target.closest('[data-ill]');
  if (dot) {
    const li = $('#ill-' + dot.dataset.ill);
    app.querySelectorAll('.ills .here').forEach((x) => x.classList.remove('here'));
    li.classList.add('here'); li.scrollIntoView({ block: 'center' });
    return;
  }
  if (e.target.closest('#chart')) return pointAt(e);
  const sms = e.target.closest('[data-sms]');
  if (sms) { saveTel(); sms.href = smsLink(); return; } // 주소만 채우면 링크가 문자 앱을 엽니다.
  if (e.target.closest('[data-update]')) return startUpdate();
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.back) goBack();
  else if (d.cat) { pref.set(d.cat); await render(); }
  else if (d.goto) { pref.set(d.who); location.hash = d.goto; }
  else if (d.done) await donePlan(d.done);
  else if (d.addphoto) $('#files').click();
  else if (d.export) { b.disabled = true; try { await exportAll(); } finally { b.disabled = false; } }
  else if (d.share) await shareReport();
  else if (d.copy) await copyReport();
  else if (d.import) $('#backupFile').click();
  else if (d.delsamples) {
    const ids = myLogs().filter((x) => x.sample).map((x) => x.id);
    if (!confirm(`예시 기록 ${ids.length}건을 모두 지울까요?\n직접 적은 기록은 그대로 남습니다.`)) return;
    await DB.delLogs(ids); await render(); toast(`예시 기록 ${ids.length}건을 지웠습니다`, 'ok');
  }
  else if (d.kind) KINDS[d.kind].how === 'tap' ? await saveLog(d.kind, 1) : openPanel(d.kind);
  else if (d.value) await saveLog(openKind, KINDS[openKind].how === 'num' ? Number(d.value) : d.value);
  else if (d.del) {
    if (!confirm('이 기록을 지울까요?')) return;
    await DB.del('logs', d.del); await render(); toast('기록을 지웠습니다');
  } else if (d.delvisit) {
    if (!confirm('이 병원 방문 기록을 지울까요?')) return;
    await DB.del('visits', d.delvisit); location.hash = '#/visit'; toast('방문 기록을 지웠습니다');
  } else if (d.delplan) {
    if (!confirm('이 일정을 지울까요?')) return;
    await DB.del('plans', d.delplan); location.hash = '#/plan'; toast('일정을 지웠습니다');
  } else if (d.delphoto) {
    if (!confirm('이 사진을 사진첩에서 지울까요? 컴퓨터에 있는 원본은 그대로 남습니다.')) return;
    await DB.del('photos', d.delphoto); location.hash = '#/photos'; toast('사진을 지웠습니다');
  } else if (d.delcat) {
    const c = S.cats.find((x) => x.id === d.delcat), logs = myLogs(c.id), visits = myVisits(c.id), photos = myPhotos(c.id);
    if (!confirm(`${c.name}을(를) 지울까요?\n기록 ${logs.length}건, 병원 방문 ${visits.length}번, 사진 ${photos.length}장, 예방 일정도 함께 지워지고, 되돌릴 수 없습니다.`)) return;
    await DB.delCat(c.id, { logs, visits, photos, plans: S.plans.filter((p) => p.cat === c.id) }); location.hash = '#/cats'; toast(`${c.name} 정보를 지웠습니다`);
  }
}));
app.addEventListener('submit', guard(async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.form === 'num') await saveLog(openKind, Number($('#num').value));
  else if (f.dataset.form === 'visit') await saveVisit(f);
  else if (f.dataset.form === 'cat') await saveCat(f);
  else if (f.dataset.form === 'photo') await savePhoto(f);
  else if (f.dataset.form === 'plan') await savePlan(f);
}));
app.addEventListener('change', guard(async (e) => {
  if (/^n(Last|Every)$/.test(e.target.id) && $('#nLast').value) $('#nNext').value = addEvery($('#nLast').value, $('#nEvery').value);
  if (e.target.name === 'days') return changeDays(e.target);
  if (e.target.id === 'rTel') return saveTel();
  if (e.target.id === 'backupFile') { const f = e.target.files[0]; e.target.value = ''; if (f) await importFile(f); return; }
  if (e.target.id !== 'files') return;
  const files = [...e.target.files]; e.target.value = ''; // 같은 사진을 다시 골라도 반응하도록 비웁니다.
  await addPhotos(files);
}));
app.addEventListener('input', (e) => { if (e.target.id === 'rText') fitText(); });
app.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointAt(e); });
// 켜 둔 채 날짜가 바뀌어도 '오늘'이 맞도록 다시 그립니다. 입력 중인 화면은 건드리지 않습니다.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('form')) guard(render)(); });
guard(render)();
if (ON_PC) resumeUpdate();
else {
  // 인터넷 주소로 열었을 때: 다음부터는 인터넷 없이도 열리게 하고, 기록이 저절로 지워지지 않게 부탁합니다.
  navigator.serviceWorker?.register('sw.js').catch((err) => console.error(err));
  navigator.storage?.persist?.().catch(() => {});
}
