'use strict';
/* 기록 저장하고 불러오기 — 모든 기록을 파일 하나로 만들고, 다른 기기에서 그 파일을 읽어 더합니다.
   예시 기록은 파일에 넣지 않습니다. 불러올 때는 이미 있는 기록을 지우거나 덮어쓰지 않습니다. */

const SAVED_AT = 'cat-health.savedAt';
const savedAt = () => { try { return localStorage.getItem(SAVED_AT); } catch { return null; } };
const realLogs = () => S.logs.filter((x) => !x.sample);
const countText = (n) => [[n.logs, '기록', '건'], [n.visits, '병원 방문', '번'], [n.plans, '예방 일정', '개'], [n.photos, '사진', '장']].filter((x) => x[0]).map((x) => `${x[1]} ${x[0]}${x[2]}`).join(', ');
const eul = (t) => t + (/[개리]$/.test(t) ? '를' : '을');

function pageBackup() {
  const at = savedAt(), n = S.photos.length;
  page.innerHTML = `
    <section class="card"><h2>1. 파일로 저장하기</h2>
      <p>${eul([`고양이 ${S.cats.length}마리`, countText({ logs: realLogs().length, visits: S.visits.length, plans: S.plans.length })].filter(Boolean).join(', '))} 파일 하나에 담습니다.</p>
      ${n ? `<label class="check"><input type="checkbox" id="withPhotos" checked><span>사진 ${n}장도 함께 담기</span></label>` : ''}
      <button class="btn primary wide" data-export="1">파일로 저장</button>
      <p class="muted small gap">${at ? `마지막 저장: ${dayLabel(at)}` : '아직 저장한 적이 없습니다.'} 예시 기록은 담지 않습니다.</p></section>
    <section class="card"><h2>2. 저장한 파일 불러오기</h2>
      <p>다른 기기에서 저장한 파일을 고르면 여기에 더합니다. 지금 있는 기록은 지워지지 않고, 같은 기록은 두 번 들어가지 않습니다.</p>
      <button class="btn wide" data-import="1">파일 고르기</button>
      <input type="file" id="backupFile" hidden></section>
    <p class="muted small">컴퓨터에서 휴대폰으로 옮기려면, 저장한 파일을 내 카카오톡이나 메일로 보낸 뒤 휴대폰에서 이 화면을 열어 고르세요. 파일에는 병원 이름과 사진이 들어 있으니 다른 사람에게는 보내지 마세요.</p>`;
}

const toDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
async function exportAll() {
  const photos = $('#withPhotos')?.checked ? S.photos : [];
  if (photos.length) toast('파일을 만들고 있습니다');
  const head = JSON.stringify({ app: 'cat-health', version: 1, savedAt: Date.now(), cats: S.cats, logs: realLogs(), visits: S.visits, plans: S.plans });
  const bits = [head.slice(0, -1), ',"photos":['];
  for (const [i, p] of photos.entries()) bits.push((i ? ',' : '') + JSON.stringify({ ...p, full: await toDataUrl(p.full), thumb: await toDataUrl(p.thumb) }));
  bits.push(']}');
  const file = new File(bits, `고양이건강수첩-${today()}.json`, { type: 'application/json' });
  let shared = false;
  // 휴대폰에서는 '공유' 창을 열어 파일 앱·카카오톡 등에 바로 보낼 수 있게 합니다. 안 되면 내려받습니다.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); shared = true; } catch (err) { if (err.name === 'AbortError') return toast('저장하지 않았습니다'); }
  }
  if (!shared) {
    const a = document.createElement('a'), url = URL.createObjectURL(file);
    a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  try { localStorage.setItem(SAVED_AT, today()); } catch { /* 날짜를 못 적어도 파일은 만들어졌습니다 */ }
  await render();
  toast(shared ? '파일을 보냈습니다' : '파일을 만들었습니다. 내려받은 파일을 확인하세요', 'ok');
}

/* 파일에서 읽은 것은 아는 칸만, 맞는 모양일 때만 받습니다. */
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const isId = (v) => typeof v === 'string' && /^[\w:-]{1,80}$/.test(v);
const isJpeg = (v) => typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);
const CLEAN = {
  cats: (x) => str(x.name, 12).trim() && { id: x.id, name: str(x.name, 12).trim(), coat: Object.hasOwn(COATS, x.coat) ? x.coat : 'black', sex: ['수컷', '암컷'].includes(x.sex) ? x.sex : '', birth: isDay(x.birth) ? x.birth : '', createdAt: Number(x.createdAt) || 0 },
  logs: (x) => {
    if (x.sample || !Object.hasOwn(KINDS, x.kind) || !Number.isFinite(x.t) || x.t <= 0 || x.t > 8e15) return null;
    const k = KINDS[x.kind], ok = k.how === 'num' ? Number.isFinite(x.value) && x.value >= k.min && x.value <= k.max : k.how === 'pick' ? str(x.value, 40) : true;
    return ok ? { id: x.id, cat: x.cat, kind: x.kind, value: k.how === 'num' ? x.value : k.how === 'pick' ? str(x.value, 40) : 1, t: x.t } : null;
  },
  visits: (x) => isDay(x.date) && { id: x.id, cat: x.cat, date: x.date, next: isDay(x.next) ? x.next : '', reason: REASONS.includes(x.reason) ? x.reason : '기타', hospital: str(x.hospital, 40), memo: str(x.memo, 500) },
  plans: (x) => Object.hasOwn(PLANS, x.kind) && Object.hasOwn(EVERY, x.every) && isDay(x.next) && { id: x.id, cat: x.cat, kind: x.kind, last: isDay(x.last) ? x.last : '', every: x.every, next: x.next },
  photos: (x) => isDay(x.date) && isJpeg(x.full) && isJpeg(x.thumb) && { id: x.id, cat: x.cat, date: x.date, memo: str(x.memo, 100), full: x.full, thumb: x.thumb, createdAt: Number(x.createdAt) || 0 },
};
function readBackup(text) {
  let d; try { d = JSON.parse(text); } catch { return null; }
  if (d?.app !== 'cat-health' || !Array.isArray(d.cats)) return null;
  const out = { skipped: 0 };
  for (const [store, clean] of Object.entries(CLEAN)) {
    const all = Array.isArray(d[store]) ? d[store] : [];
    out[store] = all.map((x) => (x && isId(x.id) && clean(x)) || null).filter(Boolean);
    out.skipped += all.length - out[store].length;
  }
  return out.cats.length ? out : null;
}

const OWNED = ['logs', 'visits', 'plans', 'photos'];
// 파일 속 고양이가 이 기기의 누구인지 찾습니다: 같은 기록이 있는 고양이 → 같은 번호 → 같은 이름 → 아직 쓰지 않은 예시 고양이 자리
function matchCats(d) {
  const to = new Map(), used = new Set(), fresh = [];
  const own = new Map(OWNED.filter((s) => s !== 'plans').flatMap((s) => S[s]).filter((x) => !x.sample).map((x) => [x.id, x.cat]));
  const take = (c, id) => { if (!id || used.has(id) || !S.cats.some((x) => x.id === id)) return false; to.set(c.id, id); used.add(id); return true; };
  const left = d.cats.filter((c) => {
    const same = [...d.logs, ...d.visits, ...d.photos].find((x) => x.cat === c.id && own.has(x.id));
    return !(take(c, same && own.get(same.id)) || (c.id !== FIRST_CAT && take(c, c.id)) || take(c, S.cats.find((x) => x.name === c.name)?.id));
  });
  const blank = S.cats.find((c) => c.id === FIRST_CAT && c.name === SEED.cat && !used.has(c.id) && ![...realLogs(), ...S.visits, ...S.plans, ...S.photos].some((x) => x.cat === c.id));
  let spare = blank;
  for (const c of left) {
    if (spare) { to.set(c.id, spare.id); used.add(spare.id); spare = null; continue; }
    const id = S.cats.some((x) => x.id === c.id) ? uid() : c.id;
    to.set(c.id, id); fresh.push(id);
  }
  return { to, fresh, blank: blank && used.has(blank.id) ? blank : null };
}
async function importFile(file) {
  const d = readBackup(await file.text());
  if (!d) return toast('이 앱에서 저장한 파일이 아닙니다', 'warn');
  await load();
  const { to, fresh, blank } = matchCats(d), add = { cats: [], logs: [], visits: [], plans: [], photos: [] };
  for (const c of d.cats) {
    const id = to.get(c.id), old = S.cats.find((x) => x.id === id);
    if (fresh.includes(id)) add.cats.push({ ...c, id });
    else if (blank && id === blank.id) add.cats.push({ ...c, id, createdAt: old.createdAt });
    else if ((!old.sex && c.sex) || (!old.birth && c.birth)) add.cats.push({ ...old, sex: old.sex || c.sex, birth: old.birth || c.birth });
  }
  for (const s of OWNED) {
    const have = new Set(S[s].map((x) => x.id));
    for (const x of d[s]) {
      if (!to.has(x.cat)) { d.skipped++; continue; }
      const cat = to.get(x.cat), y = { ...x, cat, id: s === 'plans' ? `${cat}:${x.kind}` : x.id };
      if (have.has(y.id)) continue;
      have.add(y.id); add[s].push(y);
    }
  }
  const n = Object.fromEntries(OWNED.map((s) => [s, add[s].length])), what = countText(n), samples = blank ? S.logs.filter((x) => x.sample && x.cat === blank.id) : [];
  const bad = d.skipped ? `\n읽을 수 없는 것 ${d.skipped}개는 빼고 넣습니다.` : '';
  if (!what && !add.cats.length) return toast(d.skipped ? `새로 넣을 것이 없습니다. 읽을 수 없는 것이 ${d.skipped}개 있습니다` : '이미 모두 들어 있습니다', d.skipped ? 'warn' : 'ok');
  if (!confirm(`${d.cats.map((c) => c.name).join(', ')}의 파일입니다.\n${what ? `${eul(what)} 새로 넣을까요?` : '고양이 정보를 넣을까요?'}${samples.length ? `\n예시 고양이 ${blank.name}와 예시 기록은 지워집니다.` : ''}${bad}`)) return;
  if (add.photos.length) toast('사진을 넣는 중입니다');
  for (const p of add.photos) for (const k of ['full', 'thumb']) p[k] = await dataUrlBlob(p[k]);
  await DB.merge(add, samples.map((x) => x.id)); // 한 번에 넣습니다. 중간에 실패하면 아무것도 바뀌지 않습니다.
  pref.set(to.get(d.cats[0].id));
  location.hash = '#/';
  await render();
  toast(what ? `${eul(what)} 넣었습니다` : '고양이 정보를 넣었습니다', 'ok');
}
function dataUrlBlob(url) {
  const raw = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
  return new Blob([a], { type: 'image/jpeg' });
}

/* ---------------- 체중 그래프 ---------------- */
// 진짜 기록이 하나라도 있으면 예시 체중은 그리지 않습니다.
const kg = (v) => String(Number(v.toFixed(2)));
const weighText = (x) => `${dayLabel(ymd(new Date(x.t)))} ${kg(x.value)}kg`;
function weights() {
  const all = myLogs().filter((x) => x.kind === 'weight').reverse(), real = all.filter((x) => !x.sample);
  return real.length ? real : all;
}
function weightCard() {
  const w = weights();
  if (!w.length) return '';
  const last = w.at(-1), prev = w.at(-2), diff = prev ? Number((last.value - prev.value).toFixed(2)) : 0;
  return `<section class="card weight"><h2 class="dayHead">체중 변화 <span class="muted small">${last.sample ? '예시' : `${w.length}번 쟀음`}</span></h2>
    <p class="bigText">${kg(last.value)}kg</p>
    <p>${!prev ? '한 번 더 재면 변화를 선으로 보여 드려요.' : diff ? `지난번보다 ${kg(Math.abs(diff))}kg ${diff > 0 ? '늘었습니다' : '줄었습니다'}.` : '지난번과 같습니다.'}</p>
    ${prev ? weightChart(w) : ''}</section>`;
}
function weightChart(w) {
  const W = 360, H = 170, L = 40, R = 14, T = 12, B = 28, v = w.map((x) => x.value), lo0 = Math.min(...v), hi0 = Math.max(...v);
  const step = [0.1, 0.2, 0.5, 1, 2, 5].find((s) => Math.max(hi0 - lo0, 0.4) / s <= 4) || 5;
  const lo = Math.floor(lo0 / step + 1e-9) * step; let hi = Math.ceil(hi0 / step - 1e-9) * step;
  while (hi - lo < step * 1.99) hi += step;
  const t0 = w[0].t, span = w.at(-1).t - t0 || 1;
  const X = (t) => L + 8 + ((t - t0) / span) * (W - L - R - 8), Y = (n) => T + (1 - (n - lo) / (hi - lo)) * (H - T - B);
  const pts = w.map((x) => [X(x.t).toFixed(1), Y(x.value).toFixed(1)]), md = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const grid = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const oneDay = md(t0) === md(w.at(-1).t) && span < 864e5;
  return `<svg class="chart" id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="체중 그래프. 처음 ${weighText(w[0])}, 마지막 ${weighText(w.at(-1))}">
      ${grid.map((n) => `<path class="grid" d="M${L} ${Y(n).toFixed(1)}H${W - R}"/><text x="${L - 8}" y="${(Y(n) + 4.5).toFixed(1)}" text-anchor="end">${kg(n)}</text>`).join('')}
      <polyline points="${pts.map((p) => p.join()).join(' ')}"/>
      ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" data-i="${i}" class="${i === pts.length - 1 ? 'on' : ''}"/>`).join('')}
      <text x="${pts[0][0]}" y="${H - 6}" text-anchor="${oneDay ? 'start' : 'middle'}">${md(t0)}</text>${oneDay ? '' : `<text x="${W - R}" y="${H - 6}" text-anchor="end">${md(w.at(-1).t)}</text>`}</svg>
    <p class="muted small" id="chartSay" aria-live="polite">${weighText(w.at(-1))} · 점을 눌러 보세요</p>`;
}
function pointAt(e) {
  const svg = e.target.closest?.('#chart'); if (!svg) return;
  const box = svg.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * 360, y = ((e.clientY - box.top) / box.height) * 170;
  const far = (c) => Math.hypot(c.getAttribute('cx') - x, (c.getAttribute('cy') - y) / 3), dots = [...svg.querySelectorAll('circle')];
  const hit = dots.reduce((a, b) => (far(b) < far(a) ? b : a));
  dots.forEach((c) => c.classList.toggle('on', c === hit));
  $('#chartSay').textContent = weighText(weights()[hit.dataset.i]);
}
