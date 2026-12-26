'use strict';
/* 앱에 쓰는 고양이 그림. 모두 이 앱을 위해 새로 그린 SVG 입니다: 굵은 선, 흰 바탕, 핑크 없음. */
const ART = (() => {
  const svg = (w, h, body, label = '') => `<svg viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`;
  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const shape = (d, c) => `<path d="${d}" fill="${c}"/>`;

  // 메뉴 카드에 매달린 고양이: hangTop 은 카드 윗선 위(y=50 이 선), hangBottom 은 카드 아랫선 밑(y=0 이 선)
  const O = '#2b2422';
  const HANG = {
    siam: { c: '#e6d6bd', ear: '#6b4f3f', paw: '#6b4f3f', tail: '#6b4f3f', mask: '<ellipse cx="50" cy="37" rx="19" ry="12" fill="#6b4f3f"/>', ink: '#fff' },
    patch: { c: '#fffaf0', ear: '#8a6243', tail: '#8a6243', mask: '<path d="M10 0H46Q46 24 30 26Q18 27 10 24z" fill="#8a6243"/>', eyes: 'sleep' },
    gray: { c: '#aab4bd', paw: '#fff', mask: '<ellipse cx="50" cy="43" rx="15" ry="10" fill="#fff"/><path d="M44 14v8M50 13v9M56 14v8" stroke="#7d8891" stroke-width="3" stroke-linecap="round"/>' },
    white: { c: '#fff', eyes: 'open' },
    orange: { c: '#fff', ear: '#f0a24a', tail: '#f0a24a', mask: '<path d="M10 0H43Q43 22 30 24Q18 25 10 22zM90 0H57Q57 22 70 24Q82 25 90 22z" fill="#f0a24a"/>', eyes: 'wow', spot: '#f0a24a' },
    cow: { c: '#fff', tail: '#fff', mask: '<path d="M92 0H52Q54 24 70 27Q84 29 92 25z" fill="#3a3432"/>', spot: '#3a3432' },
    tabby: { c: '#f3c078', mask: '<path d="M44 14v8M50 13v9M56 14v8M15 28h8M15 35h7M85 28h-8M85 35h-7" stroke="#d2863a" stroke-width="3" stroke-linecap="round"/>', stripe: '#d2863a', eyes: 'wink' },
    tuxedo: { c: '#3a3432', paw: '#fff', tail: '#3a3432', mask: '<path d="M50 24Q56 32 66 38Q66 52 50 52Q34 52 34 38Q44 32 50 24z" fill="#fff"/>', ink: '#fff', mouthInk: O },
    black: { c: '#3a3432', ink: '#fff', eyes: 'open' },
    calico: { c: '#fff', tail: '#f0a24a', mask: '<path d="M10 0H43Q43 22 30 24Q18 25 10 22z" fill="#f0a24a"/><path d="M92 0H56Q57 24 70 27Q84 29 92 25z" fill="#3a3432"/>', spot: '#3a3432' },
  };
  const HEADP = 'M21 50Q13 40 17 27L20 9Q22 5 27 8L37 15Q50 12 63 15L73 8Q78 5 80 9L83 27Q87 40 79 50';
  function hangTop(k) {
    const { c, ear = '#e2bd8c', paw = c, mask = '', eyes = 'happy', ink = O, mouthInk = ink } = HANG[k];
    const st = (d, col, w = 2.6) => line(d, w, col);
    const face = {
      happy: st('M33 35Q37 29 41 35M59 35Q63 29 67 35', ink),
      sleep: st('M33 33Q37 38 41 33M59 33Q63 38 67 33', ink),
      wow: st('M33 30l7 3.500l-7 3.500M67 30l-7 3.500l7 3.500', ink),
      wink: `${st('M59 35Q63 29 67 35', ink)}<circle cx="37" cy="33" r="3.4" fill="${ink}"/><circle cx="36" cy="31.800" r="1.200" fill="#fff"/>`,
      open: `<circle cx="37" cy="33" r="3.4" fill="${ink}"/><circle cx="63" cy="33" r="3.4" fill="${ink}"/><circle cx="36" cy="31.800" r="1.200" fill="#fff"/><circle cx="62" cy="31.800" r="1.200" fill="#fff"/>`,
    }[eyes];
    const mouth = eyes === 'wow' ? `<path d="M46 38h8q0 7-4 7t-4-7z" fill="#c8553d" stroke="${O}" stroke-width="2" stroke-linejoin="round"/>` : st('M45 38Q47.500 42 50 38Q52.500 42 55 38', mouthInk, 2.2);
    const p = (x) => `<rect x="${x}" y="42" width="17" height="15" rx="7.500" fill="${paw}" stroke="${O}" stroke-width="3"/>${line(`M${x + 6} 52v4M${x + 11} 52v4`, 1.6, paw === '#6b4f3f' ? '#e6d6bd' : O)}`;
    return `<svg class="hangTop" viewBox="0 0 100 60" aria-hidden="true"><clipPath id="h-${k}"><path d="${HEADP}z"/></clipPath>
      <path d="${HEADP}z" fill="${c}"/><g clip-path="url(#h-${k})">${mask}</g>${shape('M23 14L23 23L32 17zM77 14L77 23L68 17z', ear === '#e2bd8c' ? ear : '#e2bd8c')}
      ${st('M23 37h6M24 42l5-1M77 37h-6M76 42l-5-1', ink === '#fff' && k === 'siam' ? O : ink, 1.8)}${face}${mouth}${line(HEADP, 3.2, O)}${p(14)}${p(69)}</svg>`;
  }
  function hangBottom(k) {
    const { c, paw = c, tail = c, spot, stripe } = HANG[k], T = 'M38 6Q28 22 17 17Q8 12 13 5', B = 'M33 -3V20Q33 37 41 37Q49 37 49 24V21H55V24Q55 37 63 37Q71 37 71 20V-3';
    return `<svg class="hangBottom" viewBox="0 0 100 42" aria-hidden="true">${line(T, 12, O)}${line(T, 6.4, tail)}<clipPath id="b-${k}"><path d="${B}z"/></clipPath>
      <path d="${B}z" fill="${c}"/><g clip-path="url(#b-${k})">${paw === c ? '' : `<path d="M30 27H74V40H30z" fill="${paw}"/>`}${spot ? `<ellipse cx="70" cy="9" rx="9" ry="9" fill="${spot}"/>` : ''}${stripe ? line('M31 8h7M31 15h7M73 8h-7M73 15h-7', 3, stripe) : ''}</g>${line(B, 3.2, O)}</svg>`;
  }

  /* ---------------- 털색 ---------------- */
  const BROW = (col) => `<path d="M44 12v10M50 11v11M56 12v10M13 28h9M14 36h8M87 28h-9M86 36h-8" stroke="${col}" stroke-width="3.4" stroke-linecap="round"/>`;
  const MUZZLE = '<ellipse cx="50" cy="45" rx="16" ry="12" fill="#fff"/>';
  const COAT = {
    black: { c: '#3a3432', ink: '#fff' },
    gray: { c: '#aab4bd', mask: MUZZLE + BROW('#7d8891'), mark: 'stripe', col: '#7d8891' },
    cheese: { c: '#f3c078', mask: BROW('#d2863a'), mark: 'stripe', col: '#d2863a' },
    white: { c: '#fff' },
    brown: { c: '#b58a66', mask: BROW('#7d5638'), mark: 'stripe', col: '#7d5638' },
    cream: { c: '#f3e3c3' },
    calico: { c: '#fff', mask: '<path d="M5 0H43Q43 22 30 25Q18 27 5 24z" fill="#f0a24a"/><path d="M95 0H56Q57 24 71 28Q84 30 95 26z" fill="#3a3432"/>', mark: 'calico', tail: '#f0a24a' },
    russian: { c: '#93a0ad', iris: '#7fb34e' },
    bengal: { c: '#e0a055', mask: BROW('#6b4526'), mark: 'spot', col: '#6b4526', iris: '#8fb84a' },
    siam: { c: '#ede0c8', mask: '<ellipse cx="50" cy="40" rx="24" ry="17" fill="#6b4f3f"/><path d="M10 0H34L22 24L10 24zM90 0H66L78 24L90 24z" fill="#6b4f3f"/>', ink: '#fff', whisk: '#2b2422', tail: '#6b4f3f', iris: '#6db3e6', feet: '#6b4f3f' },
    fold: { c: '#eab676', ears: 'fold', mask: MUZZLE, iris: '#e5b52e' },
    forest: { c: '#b9b2a8', mask: MUZZLE + BROW('#6f675e'), mark: 'stripe', col: '#6f675e', long: true, iris: '#8fb84a' },
    ash: { c: '#d3d7da', mask: BROW('#5d646b'), mark: 'stripe', col: '#5d646b', iris: '#7fb34e' },
    abys: { c: '#d58f52', iris: '#e5b52e' },
    mau: { c: '#e3dccb', mask: BROW('#665c50'), mark: 'spot', col: '#665c50', iris: '#a5c24a' },
    angora: { c: '#fff', iris: '#6db3e6' },
    persian: { c: '#f0d3a4', long: true, iris: '#e08a35', mask: MUZZLE },
  };

  /* ---------------- 머리 ---------------- */
  // 좌표는 메뉴 고양이와 같습니다(가운데 50,38). ears: up·side·back·fold / eyes: happy·sleep·open·wide·half·slit
  const CHIN = 'Q64 62 50 62Q36 62 24 54';
  const EARS = {
    up: [`M24 54Q13 40 17 27L20 9Q22 5 27 8L37 15Q50 12 63 15L73 8Q78 5 80 9L83 27Q87 40 76 54${CHIN}z`, 'M23 14L23 23L32 17zM77 14L77 23L68 17z'],
    side: [`M24 54Q13 42 18 29L3 21Q0 17 5 16L30 16Q50 11 70 16L95 16Q100 17 97 21L82 29Q87 42 76 54${CHIN}z`, 'M9 19L19 24L26 19zM91 19L81 24L74 19z'],
    back: [`M24 54Q14 43 19 33L5 34Q1 32 5 29L26 19Q50 9 74 19L95 29Q99 32 95 34L81 33Q86 43 76 54${CHIN}z`, ''],
    fold: [`M24 54Q13 40 18 27Q13 13 27 14Q34 14 38 16Q50 13 62 16Q66 14 73 14Q87 13 82 27Q87 40 76 54${CHIN}z`, ''],
  };
  let seq = 0; // 같은 화면에 여러 번 그려도 겹치지 않는 번호
  function head(x, y, s, coat, { r = 0, ears, eyes = 'open', hiss = false } = {}) {
    const k = COAT[coat], ink = k.ink || O, id = 'c' + seq++, [d, inner] = EARS[ears || k.ears || 'up'];
    const st = (p, w = 2.6) => line(p, w, ink);
    const two = (f) => f(36) + f(64);
    const shine = (cx, n = 1.5) => `<circle cx="${cx - 1.6}" cy="${33 - n}" r="${n}" fill="#fff"/>`;
    const dark = ink === '#fff';
    const eye = {
      happy: () => two((c) => st(`M${c - 4.500} 36Q${c} 29 ${c + 4.500} 36`)),
      sleep: () => two((c) => st(`M${c - 4.500} 33Q${c} 39 ${c + 4.500} 33`)),
      open: () => two((c) => (k.iris ? `<circle cx="${c}" cy="34" r="5.4" fill="${k.iris}" stroke="${O}" stroke-width="2"/><circle cx="${c}" cy="34" r="2.6" fill="${O}"/>` : `<circle cx="${c}" cy="34" r="3.8" fill="${ink}"/>`) + (dark && !k.iris ? '' : shine(c, 1.3))),
      wide: () => two((c) => `<circle cx="${c}" cy="34" r="6.4" fill="${dark ? '#fff' : O}"/>${dark ? `<circle cx="${c}" cy="34" r="4.4" fill="${O}"/>` : ''}${shine(c, 2.2)}`),
      half: () => two((c) => `<path d="M${c - 5} 33h10a5 5 0 0 1-10 0z" fill="${ink}"/>${st(`M${c - 6} 33h12`, 2.4)}`),
      slit: () => two((c) => `<circle cx="${c}" cy="35" r="5.6" fill="#ffe08a" stroke="${O}" stroke-width="2"/><ellipse cx="${c}" cy="35" rx="1.3" ry="4" fill="${O}"/>`) + st('M28 25l12 4M72 25l-12 4', 2.8),
    }[eyes]();
    const mouth = hiss ? `<path d="M42 44h16q0 11-8 11t-8-11z" fill="#c8553d" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/><path d="M45 45l2 4 2-4zM51 45l2 4 2-4z" fill="#fff"/>` : line('M44 43Q47 48 50 43Q53 48 56 43', 2.4, dark ? ink : O);
    return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -38)"><clipPath id="${id}"><path d="${d}"/></clipPath>
      ${shape(d, k.c)}<g clip-path="url(#${id})">${k.mask || ''}</g>${shape(inner, '#e2bd8c')}
      ${(ears || k.ears) === 'fold' ? line('M24 27Q30 28 36 17M76 27Q70 28 64 17', 2.6, O) : ''}
      ${line('M20 41l7 1M22 48l6-1M80 41l-7 1M78 48l-6-1', 2, k.whisk || ink)}${eye}${mouth}${line(d, 2.1 / s, O)}</g>`;
  }

  /* ---------------- 몸 ---------------- */
  // 부분들을 굵은 검은색으로 먼저, 그 위에 털색으로 다시 그려서 바깥선만 남깁니다. [경로, 선 굵기(없으면 면), 색]
  const LW = 4.6;
  // 발끝 색이 다른 고양이(샴)는 다리를 그 색으로, 무늬(tick)는 몸통 안쪽에만 보이게 오려서 그립니다.
  function body(parts, coat, extra = '') {
    const c = COAT[coat].c, feet = COAT[coat].feet, id = 'c' + seq++;
    if (feet) parts = parts.map(([d, w, col]) => [d, w, col || (w === 7.5 ? feet : col)]);
    if (extra.includes('#CLIP')) extra = `<clipPath id="${id}">${parts.filter((p) => !p[1]).map(([d]) => `<path d="${d}"/>`).join('')}</clipPath>` + extra.replaceAll('#CLIP', '#' + id);
    return parts.map(([d, w]) => (w ? line(d, w + LW, O) : `<path d="${d}" fill="${O}" stroke="${O}" stroke-width="${LW}" stroke-linejoin="round"/>`)).join('')
      + parts.map(([d, w, col]) => (w ? line(d, w, col || c) : shape(d, col || c))).join('') + extra;
  }
  const tail = (d, coat) => [d, 6.500, COAT[coat].tail];
  let ME = 'cheese'; // 감정 표현과 질병 그림의 주인공: 지금 고른 고양이의 종류를 따라갑니다(me).
  const me = (coat) => { const k = COAT[coat] ? coat : 'black', changed = k !== ME; ME = k; return changed; };
  const oval = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const clip = (inner) => `<g clip-path="url(#CLIP)">${inner}</g>`;
  // 몸 무늬: 줄무늬는 그대로, 점박이는 같은 자리에 점, 삼색이는 양쪽 끝에 주황과 검정 얼룩, 무늬 없는 고양이는 비워 둡니다.
  function tick(d) {
    const { mark, col } = COAT[ME], at = [...d.matchAll(/M([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    if (mark === 'stripe') return line(d, 2.8, col);
    if (mark === 'spot') return clip(at.map(([x, y]) => oval(x, y + 1, 2.4, 1.8, col) + oval(x + 4, y + 7, 2.4, 1.8, col)).join(''));
    if (mark === 'calico') { const [a, b] = [at[0], at[at.length - 1]]; return clip(oval(a[0] - 3, a[1] + 3, 10, 9, '#f0a24a') + oval(b[0] + 9, b[1] + 3, 10, 10, '#3a3432')); }
    return '';
  }
  const patch = (d) => (COAT[ME].mark === 'calico' ? tick(d) : ''); // 줄무늬가 없는 자세에도 삼색이 얼룩은 넣습니다.
  const T = '#2b2422';
  const legs = (xs, y = 62) => xs.map((x) => [`M${x} ${y}V85`, 7.500]);
  const stand = (t, h, legParts = legs([40, 52, 74, 85])) => body([tail(t, ME), ...legParts, ['M32 55Q32 43 46 43H80Q93 43 92 56Q91 69 78 69H46Q32 69 32 55z']], ME, tick('M50 45v6M58 45v7M66 45v6')) + h;
  const sit = (t, h) => body([tail(t, ME), ['M41 87Q36 62 50 48H70Q84 62 79 87z']], ME, line('M54 76V86M66 76V86', 2, COAT[ME].ink ? '#8b8480' : O) + tick('M43 66h6M43 73h5M77 66h-6M77 73h-5')) + h;
  const arch = (tailPart, h) => body([tailPart, ...legs([36, 47, 76, 87], 58), ['M31 62Q32 30 60 29Q86 31 91 60L80 67Q60 47 42 67z']], ME, tick('M50 33l2 6M60 31v7M70 33l-2 6')) + h;
  const hd = (x, y, o) => head(x, y, 0.56, ME, o);

  const POSE = {
    interest: () => stand('M34 50Q18 54 13 38', hd(95, 40, { r: 16, eyes: 'wide' })),
    friend: () => stand('M36 50Q28 36 29 20Q30 11 38 14', hd(95, 40, { eyes: 'happy' })),
    alert: () => sit('M77 82Q96 86 98 74', hd(60, 36, { eyes: 'wide' })),
    relax: () => body([tail('M24 76Q8 78 10 62', ME), ['M44 84H26M76 85H98', 7.500], ['M20 78Q20 62 44 62H84Q96 64 92 79Q88 87 70 86H34Q20 87 20 78z']], ME, tick('M44 64v6M53 64v7M62 64v6')) + hd(95, 64, { eyes: 'half' }),
    mine: () => `<rect x="107" y="10" width="9" height="80" rx="2" fill="#cfa468" stroke="${T}" stroke-width="2.4"/>` + stand('M35 50Q18 44 21 26Q23 18 31 21', hd(90, 40, { r: 18, eyes: 'happy' })),
    blink: () => sit('M77 82Q98 82 94 64', hd(60, 36, { eyes: 'sleep', r: -6 })),
    careful: () => stand('M34 52Q20 52 10 45', hd(95, 40, { eyes: 'open' }), [...legs([40, 52, 74]), ['M86 60L98 68L95 77', 7.500]]),
    trust: () => body([tail('M24 78Q8 76 10 60', ME), ['M37 66L31 52M49 64L47 50M71 64L73 50M81 66L87 54', 7.500], ['M20 78Q22 62 50 62H80Q96 64 94 78Q90 87 70 87H36Q20 87 20 78z']], ME, patch('M32 76M74 80') + `<ellipse cx="58" cy="69" rx="21" ry="5" fill="#fff"/>`) + hd(97, 71, { r: 165, eyes: 'happy' }),
    play: () => `<rect x="94" y="8" width="15" height="81" rx="2" fill="#f1e3c4" stroke="${T}" stroke-width="2.4"/>${line('M95 19h13M95 29h13M95 39h13M95 49h13M95 59h13M95 69h13M95 79h13', 1.8, '#cfa468')}` + body([tail('M38 82Q18 86 15 70', ME), ['M62 48L91 30M66 55L91 43', 7.500], ['M42 85H56', 7.500], ['M32 84Q28 62 52 42L70 48Q68 74 54 86z']], ME, tick('M37 64l6 2M40 57l6 3')) + hd(56, 32, { r: -6, eyes: 'wide' }),
    worry: () => body([['M24 86Q22 58 54 56Q88 56 92 86z'], ['M30 84Q58 90 74 84', 6]], ME, line('M30 80Q56 85 74 80', 2, COAT[ME].ink ? '#8b8480' : O) + tick('M40 60l3 6M50 57l2 7')) + hd(80, 64, { ears: 'side', eyes: 'open' }),
    uneasy: () => body([tail('M35 62Q22 64 20 80', ME), ...legs([42, 54, 74, 85], 72), ['M32 64Q34 52 50 53H78Q92 56 90 67Q86 76 76 75H46Q33 76 32 64z']], ME, tick('M50 55v5M58 55v6M66 55v5')) + hd(89, 58, { ears: 'back', eyes: 'wide' }),
    annoyed: () => sit('M77 82Q96 84 102 68', hd(60, 36, { ears: 'side', eyes: 'slit' })) + line('M110 80Q115 72 111 62M92 62Q92 55 98 51', 2.4, T),
    scared: () => arch(tail('M35 54Q18 58 20 78', ME), hd(89, 54, { ears: 'back', eyes: 'wide' })),
    terror: () => arch(['M34 54L22 48L24 42L15 38L19 31L9 26L15 20L8 10L20 13L25 6L29 17L36 18L34 27L41 31L38 38L44 46z'], hd(89, 54, { ears: 'back', eyes: 'wide', hiss: true })),
    focus: () => body([tail('M78 62Q96 50 88 32Q84 22 94 21', ME), ['M28 87Q26 58 60 56Q94 58 92 87z'], ['M46 86H50M70 86H74', 7.500]], ME, patch('M36 72M78 68')) + hd(60, 64, { eyes: 'wide' }),
    hunt: () => body([tail('M28 68Q16 64 7 74', ME), ['M36 76L28 85H38M80 78L98 85', 7.500], ['M24 74Q26 58 44 62L80 66Q93 70 89 78Q80 84 60 81H36Q24 82 24 74z']], ME, tick('M42 63v6M50 64v6M58 65v5')) + hd(95, 64, { eyes: 'wide' }),
    sad: () => sit('M77 84Q92 88 98 80', hd(60, 36, { ears: 'side', eyes: 'open', r: -5 })),
  };
  const ground = '<path d="M5 90H115" stroke="#d5d5d5" stroke-width="2.4" stroke-linecap="round"/>';
  const pose = (k) => svg(120, 96, ground + POSE[k]());
  const deco = (k) => `<svg class="deco" viewBox="0 9 120 80" aria-hidden="true">${POSE[k]()}</svg>`;
  const face = (o) => svg(60, 50, head(30, 26, o.ears ? 0.54 : 0.68, ME, o));
  const avatar = (coat) => svg(60, 50, head(30, 26, 0.68, COAT[coat] ? coat : 'black'));

  /* ---------------- 품종 ---------------- */
  function breed(name) {
    const k = COAT[name], id = 'c' + seq++, long = k.long;
    const B = long ? 'M34 94Q24 74 36 58L46 50H66L76 58Q88 74 78 94z' : 'M38 94Q32 72 46 52H66Q80 72 74 94z';
    const marks = {
      stripe: line('M34 68h10M34 77h9M34 86h9M78 68h-10M78 77h-9M78 86h-9', 3.2, k.col),
      spot: [[44, 66], [68, 66], [42, 77], [70, 77], [56, 70], [49, 84], [63, 84]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2.2" fill="${k.col}"/>`).join(''),
      calico: '<ellipse cx="38" cy="70" rx="11" ry="10" fill="#f0a24a"/><ellipse cx="76" cy="82" rx="11" ry="12" fill="#3a3432"/>',
    }[k.mark] || '';
    return svg(112, 100, body([['M72 88Q98 88 94 64Q92 54 99 50', long ? 12 : 7, k.tail], [B]], name,
      `<clipPath id="${id}"><path d="${B}"/></clipPath><g clip-path="url(#${id})">${marks}${k.feet ? `<path d="M30 87H84V96H30z" fill="${k.feet}"/>` : ''}</g>${line('M51 84V93M61 84V93', 2, O)}${long ? line('M42 60l5 6 5-4 4 6 4-6 5 4 5-6', 2.2, O) : ''}`) + head(56, 34, 0.82, name));
  }

  /* ---------------- 위에서 본 체형: w 는 배, waist 는 허리 너비 ---------------- */
  const top = (w, waist) => svg(120, 60, body([['M26 30Q12 30 7 19', 5, COAT[ME].tail], [`M22 30Q24 ${30 - w * 0.8} 42 ${30 - w}Q56 ${30 - waist} 70 ${30 - Math.min(w, 15)}Q84 20 90 30Q84 40 70 ${30 + Math.min(w, 15)}Q56 ${30 + waist} 42 ${30 + w}Q24 ${30 + w * 0.8} 22 30z`]], ME, tick('M38 26v8M48 26v8M58 26v8'))
    + body([['M86 24L85 10L98 18zM86 36L85 50L98 42z'], ['M82 30C82 20 88 16 96 16C106 16 112 23 112 30C112 37 106 44 96 44C88 44 82 40 82 30z']], ME));

  /* ---------------- 질병 지도: 번호는 아래 설명과 같습니다 ---------------- */
  const DOTS = [[1, 106, 44], [2, 238, 160], [3, 160, 166], [4, 141, 197], [5, 184, 214], [6, 84, 238], [7, 216, 100]];
  const organ = (d, c) => `<path d="${d}" fill="${c}" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>`;
  const mapMark = () => ({
    stripe: () => line('M92 186h9M89 204h10M228 186h-9M231 204h-10', 7, COAT[ME].col),
    spot: () => [[98, 180], [94, 206], [102, 158], [222, 158], [226, 184], [228, 208]].map(([x, y]) => oval(x, y, 6, 4.5, COAT[ME].col)).join(''),
    calico: () => clip(oval(94, 178, 30, 34, '#f0a24a') + oval(230, 210, 32, 40, '#3a3432')),
  }[COAT[ME].mark] || (() => ''))();
  const bodyMap = () => svg(320, 290, '<path d="M14 276H306" stroke="#d5d5d5" stroke-width="4" stroke-linecap="round"/>'
    + body([['M222 252Q284 254 272 206Q266 182 282 172', 18, COAT[ME].tail], ['M90 272Q62 184 122 124H198Q258 184 230 272z']], ME, mapMark())
    + `<ellipse cx="160" cy="202" rx="52" ry="60" fill="#fffaf0" stroke="${O}" stroke-width="3"/>`
    + organ('M160 186C140 171 142 154 153 155Q159 156 160 162Q161 156 167 155C178 154 180 171 160 186z', '#d9604a')
    + organ('M124 203Q128 193 146 197Q160 201 170 195Q177 195 173 202Q160 211 144 208Q127 211 124 203z', '#f0b64f')
    + organ('M140 219Q127 219 129 233Q131 246 143 241Q138 231 144 223zM180 219Q193 219 191 233Q189 246 177 241Q182 231 176 223z', '#b98356')
    + line('M144 233Q156 237 156 254M176 233Q164 237 164 254', 3, '#b98356')
    + head(160, 78, 1.75, ME, { eyes: 'open' })
    + DOTS.map(([n, x, y]) => `<g class="dot" data-ill="${n}"><circle cx="${x}" cy="${y}" r="20" fill="transparent"/><circle cx="${x}" cy="${y}" r="12" fill="#2f4a3e" stroke="#fff" stroke-width="2.4"/><text x="${x}" y="${y + 5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">${n}</text></g>`).join(''), '고양이 몸에서 병이 생기는 곳을 번호로 표시한 그림');

  /* ---------------- 장난감 · 기록 버튼 ---------------- */
  const ol = (inner, w = 2.6) => `<g stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
  const toy = {
    laser: svg(110, 80, line('M58 42L23 65', 2, '#e0604c') + ol('<path d="M62 30L86 8L98 20L74 43z" fill="#f0b64f"/><path d="M62 30L74 43L66 48L57 39z" fill="#aab4bd"/>') + '<circle cx="21" cy="66" r="5" fill="#e0604c"/>'),
    mouse: svg(110, 80, ol(`<path d="M32 56Q14 60 12 40" fill="none"/><path d="M30 62Q30 34 60 34Q84 38 96 58Q92 64 80 64H34z" fill="#aab4bd"/><circle cx="66" cy="34" r="9" fill="#e2bd8c"/>`) + `<circle cx="82" cy="50" r="2.8" fill="${O}"/><circle cx="96" cy="58" r="3" fill="${O}"/>`),
    tower: svg(110, 80, ol('<path d="M49 18h12v52H49z" fill="#f1e3c4"/><path d="M30 12h50v8H30zM22 41h42v8H22zM20 67h70v8H20z" fill="#cfa468"/><path d="M75 20V34" fill="none"/><circle cx="75" cy="38" r="4.5" fill="#6db3e6"/>')),
  };
  const kind = Object.fromEntries(Object.entries({
    pee: ol('<path d="M20 4Q32 19 32 26a12 12 0 0 1-24 0Q8 19 20 4z" fill="#ffd257"/>') + '<path d="M14 26a6 6 0 0 0 5 6" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
    poo: ol('<path d="M20 4q7 3 4 9 8 0 7 7 6 2 5 8-1 7-8 7H12q-7 0-8-7-1-6 5-8-1-6 5-8 6-2 6-8z" fill="#b98356"/>') + `<circle cx="15" cy="25" r="2" fill="${O}"/><circle cx="25" cy="25" r="2" fill="${O}"/>${line('M17 29.500q3 3 6 0', 2, O)}`,
    food: ol('<path d="M8 20q3-10 12-10t12 10z" fill="#b98356"/><path d="M4 20h32l-4 14H8z" fill="#f3c078"/>') + `<circle cx="20" cy="27" r="3" fill="#fff"/>`,
    water: '<path d="M9 6h22l-3 28H12z" fill="#fff"/><path d="M10.200 17q5-3 10 0t9.600 0L28 34H12z" fill="#8ccaf0"/>' + ol('<path d="M9 6h22l-3 28H12z" fill="none"/>'),
    weight: ol('<rect x="5" y="8" width="30" height="27" rx="8" fill="#a5dcc0"/><path d="M12 21a8 8 0 0 1 16 0z" fill="#fff"/>') + line('M20 20l3-4', 2.4, '#e0604c'),
    symptom: `<g transform="rotate(-38 20 20)">${ol('<rect x="3" y="13" width="34" height="14" rx="7" fill="#f0cf98"/><path d="M14 13v14M26 13v14" fill="none"/>')}<g fill="${O}"><circle cx="18" cy="18" r="1.200"/><circle cx="22" cy="18" r="1.200"/><circle cx="18" cy="22" r="1.200"/><circle cx="22" cy="22" r="1.200"/></g></g>`,
  }).map(([k, d]) => [k, svg(40, 40, d)]));

  /* ---------------- 첫 화면 · 기다리는 자리 ---------------- */
  // 검은 고양이 얼굴(가운데 100,72). eyes: hello(윙크) · look(오른쪽 아래를 봄)
  function catFace(eyes) {
    const F = '#3a3432', H = 'M50 116Q32 88 44 60L48 20Q51 11 60 17L82 35Q100 30 118 35L140 17Q149 11 152 20L156 60Q168 88 150 116';
    const eye = (x, dx, dy) => `<ellipse cx="${x}" cy="72" rx="11" ry="12" fill="#ffd257"/><ellipse cx="${x + dx}" cy="${72 + dy}" rx="6" ry="8.500" fill="${O}"/><circle cx="${x + dx - 2}" cy="${69 + dy}" r="2.600" fill="#fff"/>`;
    return `${shape(`${H}z`, F)}${shape('M56 27L55 47L72 38zM144 27L145 47L128 38z', '#e2bd8c')}
      ${eyes === 'hello' ? eye(74, 1, 0) + line('M115 75Q126 63 137 75', 4, '#fff') : eye(74, 4, 3) + eye(126, 4, 3)}
      ${shape('M95 86h10q1 0 0 2l-4 4q-1 1-2 0l-4-4q-1-2 0-2z', '#e2bd8c')}${line('M100 93Q94 101 88 95M100 93Q106 101 112 95', 3, '#fff')}
      ${line('M50 84l-20-4M50 92l-19 3M150 84l20-4M150 92l19 3', 2.4, '#8b8480')}${line(H, 4.4, O)}`;
  }
  const hello = () => svg(230, 132, `<clipPath id="helloArm"><path d="M0 0H230V119H0z"/></clipPath><g clip-path="url(#helloArm)">${line('M172 140Q194 116 192 78', 30, O)}${line('M172 140Q194 116 192 78', 21.6, '#3a3432')}</g>
      <ellipse cx="192" cy="75" rx="6.500" ry="5.500" fill="#e2bd8c"/><circle cx="184" cy="66" r="2.600" fill="#e2bd8c"/><circle cx="192" cy="63.500" r="2.600" fill="#e2bd8c"/><circle cx="200" cy="66" r="2.600" fill="#e2bd8c"/>
      ${line('M212 58q7 7 5 17M220 50q10 10 7 27', 3, '#b9b2a8')}${catFace('hello')}
      <rect x="44" y="104" width="36" height="25" rx="12.500" fill="#3a3432" stroke="${O}" stroke-width="4.400"/>${line('M57 120v6M67 120v6', 2.6, '#8b8480')}`);
  // 앱 아이콘에 쓰는 얼굴
  const logo = () => svg(200, 140, `${shape('M50 110V116Q100 136 150 116V110z', '#3a3432')}${line('M50 116Q100 136 150 116', 4.4, O)}${catFace('hello')}`);
  // 털실 공만 천천히 돌아갑니다(.spin)
  const yarnCat = () => svg(250, 200, `${line('M44 172Q8 176 14 144Q18 130 28 138', 17, O)}${line('M44 172Q8 176 14 144Q18 130 28 138', 9, '#3a3432')}
      <path d="M36 184Q26 104 92 100Q164 100 160 184z" fill="#3a3432" stroke="${O}" stroke-width="4.400" stroke-linejoin="round"/>
      <g transform="translate(6 2)">${catFace('look')}</g>
      <rect x="66" y="166" width="32" height="22" rx="11" fill="#3a3432" stroke="${O}" stroke-width="4"/><rect x="106" y="166" width="32" height="22" rx="11" fill="#3a3432" stroke="${O}" stroke-width="4"/>
      ${line('M78 180v5M86 180v5M118 180v5M126 180v5', 2.4, '#8b8480')}${line('M150 189Q170 196 204 188', 3.4, '#4f8fbf')}
      <g transform="translate(208 162)"><g class="spin"><circle r="26" fill="#8ccaf0" stroke="${O}" stroke-width="4"/>${line('M-20-9Q0-24 19-11M-23 2Q0-14 23 1M-9 21Q-22 4-12-18M3 23Q-10 4 0-22M15 17Q4 2 13-17', 2.8, '#4f8fbf')}</g></g>`);

  return { me, hello, logo, yarnCat, hangTop, hangBottom, avatar, face, pose, deco, breed, top, bodyMap, toy, kind };
})();
