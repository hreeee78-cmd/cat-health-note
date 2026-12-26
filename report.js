'use strict';
/* 병원에 보낼 상태 글 — 적어 둔 기록을 모아 글로 씁니다. 저절로 보내지 않고, 문자 앱을 글이 적힌 채로 열어 줄 뿐입니다.
   예시 기록은 넣지 않습니다. 적지 않은 것은 '없었다'가 아니라 '적지 않음'으로 씁니다. */

const TEL = 'cat-health.hospitalTel';
const savedTel = () => { try { return localStorage.getItem(TEL) || ''; } catch { return ''; } };
const TOUCH = matchMedia('(pointer: coarse)').matches;
const DAYS = [3, 7, 30];
const md = (key) => { const [, m, d] = parts(key); return `${m}/${d}`; };
const dayBack = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

function reportText(days) {
  const c = S.cat, from = dayBack(days - 1), now = today(), day = (x) => ymd(new Date(x.t));
  const all = myLogs().filter((x) => !x.sample).reverse(), list = all.filter((x) => day(x) >= from && day(x) <= now);
  const line = [`[${c.name} 상태] ${[c.sex, ageText(c.birth)].filter(Boolean).join(', ')}`.trim(), `최근 ${days}일 (${md(from)}~${md(now)})`, ''];

  const sym = new Map();
  for (const x of list.filter((l) => l.kind === 'symptom')) sym.set(x.value, [...(sym.get(x.value) || []), day(x)]);
  line.push('증상: ' + ([...sym].map(([name, ds]) => {
    const u = [...new Set(ds)];
    return `${name} ${ds.length}번 (${u.slice(-5).map(md).join(', ')}${u.length > 5 ? ' 등' : ''})`;
  }).join(', ') || '적어 둔 것 없음'));

  // 오늘은 아직 끝나지 않았으니 평균에서 빼고 따로 적습니다.
  const unit = { food: 'g', water: 'ml', pee: '번', poo: '번' }, sum = (xs, k) => xs.reduce((a, x) => a + (KINDS[k].how === 'tap' ? 1 : x.value), 0);
  const tdy = [], none = [];
  for (const k of ['food', 'water', 'pee', 'poo']) {
    const mine = list.filter((x) => x.kind === k), past = mine.filter((x) => day(x) < now), nowOnes = mine.filter((x) => day(x) === now), n = new Set(past.map(day)).size;
    if (n) { const avg = sum(past, k) / n; line.push(`${KINDS[k].name}: ${unit[k] === '번' ? `모두 ${sum(past, k)}번, 적은 날 하루 ${Number(avg.toFixed(1))}번` : `하루 평균 ${Math.round(avg)}${unit[k]}`} (어제까지 ${days - 1}일 중 ${n}일 기록)`); }
    if (nowOnes.length) tdy.push(`${KINDS[k].name} ${Number(sum(nowOnes, k).toFixed(1))}${unit[k]}`);
    if (!mine.length) none.push(KINDS[k].name);
  }
  if (tdy.length) line.push(`오늘 지금까지: ${tdy.join(', ')}`);
  if (none.length) line.push(`기록을 적지 않음: ${none.join(', ')}`);

  const w = all.filter((x) => x.kind === 'weight'), last = w.at(-1), prev = w.at(-2);
  if (last) {
    const diff = prev ? Number((last.value - prev.value).toFixed(2)) : 0;
    line.push(`체중: ${kg(last.value)}kg (${dayText(day(last))}${prev ? `, 지난번 ${dayText(day(prev))}${diff ? `보다 ${kg(Math.abs(diff))}kg ${diff > 0 ? '늘었음' : '줄었음'}` : '과 같음'}` : ''})`);
  }
  const v = myVisits()[0];
  if (v) line.push(`마지막 병원 방문: ${dayText(v.date)} ${v.reason}`);
  return line.join('\n');
}
// 올해가 아니면 연도까지 적습니다.
const dayText = (key) => (key.slice(0, 4) === today().slice(0, 4) ? '' : `${key.slice(0, 4)}/`) + md(key);

let reportDays = 7, reportMade = '';
function pageReport() {
  reportMade = reportText(reportDays);
  page.innerHTML = `${catPicker()}
    <form class="card form" data-form="report" novalidate>
      <fieldset><legend>며칠 동안의 기록을 넣을까요?</legend>${DAYS.map((n) => `<label class="opt"><input type="radio" name="days" value="${n}" ${n === reportDays ? 'checked' : ''}><span>${n}일</span></label>`).join('')}</fieldset>
      <label>보낼 글 (고쳐도 됩니다)<textarea id="rText" rows="12">${esc(reportMade)}</textarea></label>
      <label>궁금한 점 (선택)<textarea id="rAsk" rows="2" maxlength="300" placeholder="예: 어제부터 밥을 잘 안 먹어요"></textarea></label>
      ${TOUCH ? `<label>병원 문자 번호 (선택)<input id="rTel" type="tel" maxlength="20" value="${esc(savedTel())}" placeholder="비워 두면 문자 앱에서 고릅니다" autocomplete="off"></label>
      <a class="btn primary wide" href="sms:" data-sms="1">문자로 보내기</a>
      ${navigator.share ? '<button type="button" class="btn wide" data-share="1">카카오톡 등으로 보내기</button>' : ''}` : ''}
      <button type="button" class="btn ${TOUCH ? '' : 'primary '}wide" data-copy="1">글 복사하기</button></form>
    <p class="muted small">${TOUCH ? '문자 앱이 열리면 읽어 보고 직접 보내기를 누르세요. 번호는 이 기기에만 저장됩니다. 일반 전화번호는 문자를 못 받을 수 있으니 병원에 먼저 물어보세요.' : '복사한 글을 카카오톡이나 메일에 붙여 넣으세요. 휴대폰에서 열면 문자로 바로 보낼 수 있습니다.'}</p>
    <p class="need reportCall">숨쉬기 힘들어하거나 소변을 못 보는 등 급할 때는 글을 보내지 말고 바로 병원에 전화하세요.</p>`;
  fitText();
}
// 글이 잘려 보이지 않게 칸을 글 길이에 맞춥니다.
function fitText() { const t = $('#rText'); t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; }
const fullReport = () => [$('#rText').value.trim(), $('#rAsk').value.trim() && `궁금한 점: ${$('#rAsk').value.trim()}`].filter(Boolean).join('\n\n');
function smsLink() {
  const tel = $('#rTel').value.replace(/[^\d+]/g, ''), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return `sms:${tel}${ios ? '&' : '?'}body=${encodeURIComponent(fullReport())}`; // 아이폰과 안드로이드는 글을 붙이는 기호가 다릅니다.
}
function saveTel() { try { localStorage.setItem(TEL, $('#rTel').value.trim()); } catch { /* 번호를 못 적어도 보낼 수 있습니다 */ } }
async function shareReport() {
  try { await navigator.share({ text: fullReport() }); } catch (err) { if (err.name !== 'AbortError') await copyReport(); }
}
async function copyReport() {
  const text = fullReport();
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast('복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요', 'warn');
  }
  toast('글을 복사했습니다', 'ok');
}
function changeDays(input) {
  if ($('#rText').value !== reportMade && !confirm('고친 글이 새로 바뀝니다. 바꿀까요?')) { $(`[name=days][value="${reportDays}"]`).checked = true; return; }
  reportDays = Number(input.value);
  $('#rText').value = reportMade = reportText(reportDays);
  fitText();
}
