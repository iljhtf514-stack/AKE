// 사진(캡처)으로 주문 모으기 (11/29 준희 추가)
// 카톡·인스타 DM으로 받은 주문 대화를 캡처한 사진 여러 장 → 주문 1건 + 주문서 요약
// 1) 글자 읽기: 설정에 Claude 키가 있으면 AI가 사진을 직접 읽고, 없으면 기기 안에서 무료 글자 인식(Tesseract.js)
// 2) 칸 나누기: 사장님이 보낸 '1.성함 2.날짜…' 양식에 손님이 번호로 답한 줄을 먼저 읽고, 남은 칸은 카톡 붙여넣기 규칙(parseKakaoOrder)
// 3) 요약: 사장님이 말한 금액 · 입금 여부 · 다시 확인할 것(대화에 날짜가 다르게 또 나옴 등)
// 못 읽은 칸은 비워 두고 화면에서 '확인 필요'로 보여 준다. 추측해서 채우지 않는다.
import { parseKakaoOrder, KAKAO_NEED } from './kakaoOrder.js';
import { ruleParseOrder, askClaude } from './ai.js';
import { today, ymd, DOW } from './util.js';
import { SIZES, SHAPES, FLAVORS, RICE_FLAVORS, CREAMS } from '../data/catalog.js';
import { readPayload, CARD_W, CARD_H, CARD_PHOTO } from './orderCard.js';
import { textPosName } from './shopMenu.js';

const p2 = (n) => String(n).padStart(2, '0');

// ── 사진 줄이기 (저장용은 작게, 글자 읽기용은 크게) ──
export async function shrink(src, w = 480, q = 0.78) {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 읽지 못했어요')); i.src = url; });
    const s = Math.min(1, w / im.naturalWidth);
    const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { if (typeof src !== 'string') URL.revokeObjectURL(url); }
}

// ── 무료 글자 인식 (인터넷에서 한 번 받아 쓰는 도구) ──
let TS = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!TS) TS = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload = () => res(window.Tesseract);
    s.onerror = () => { TS = null; rej(new Error('글자 인식 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); };
    document.head.appendChild(s);
  });
  return TS;
}
export async function ocrImages(urls, onStep) {
  onStep?.('글자 읽을 준비 중… (처음 한 번은 10초쯤 걸려요)');
  const T = await loadTesseract();
  const w = await T.createWorker(['kor', 'eng']);
  const out = [];
  try {
    for (let i = 0; i < urls.length; i++) {
      onStep?.(`사진 ${i + 1}/${urls.length} 글자 읽는 중…`);
      const r = await w.recognize(urls[i]);
      out.push(r.data.text || '');
    }
  } finally { await w.terminate(); }
  return out;
}

// ── 에이크 주문 카드 (손님이 보낸 카드 사진의 QR에 주문 내용이 그대로 들어 있음) ──
let JQ = null;
function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!JQ) JQ = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
    s.onload = () => res(window.jsQR);
    s.onerror = () => { JQ = null; rej(new Error('QR 읽기 도구를 불러오지 못했어요')); };
    document.head.appendChild(s);
  });
  return JQ;
}
const imgOf = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 읽지 못했어요')); i.src = src; });
export async function findCard(urls) {
  let jsQR;
  try { jsQR = await loadJsQR(); } catch { return null; }
  for (let i = 0; i < urls.length; i++) {
    try {
      const im = await imgOf(urls[i]);
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      // 카드 QR은 오른쪽 아래 → 그 부분만 먼저 크게 보고, 안 되면 사진 전체
      const tries = [[c.width * 0.4, c.height * 0.5, c.width * 0.6, c.height * 0.5], [0, 0, c.width, c.height]];
      for (const [sx, sy, sw, sh] of tries) {
        const d = x.getImageData(Math.floor(sx), Math.floor(sy), Math.floor(sw), Math.floor(sh));
        const r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
        const p = r?.data && readPayload(r.data);
        if (p) return { p, index: i, w: im.naturalWidth, h: im.naturalHeight };
      }
    } catch { /* 다음 사진 */ }
  }
  return null;
}
export function cardToResult(card, shopId) {
  const { p, index } = card;
  const o = p.o || {};
  const f = { name: p.c?.n || '', phone: p.c?.p || '', date: o.date || '', time: o.time || '', size: o.size || '', flavor: o.flavor || '', cream: o.cream || '', text: o.noText ? '' : o.text || '', plateText: o.plateText || '', candles: o.candles || '', allergy: o.allergy || '', request: o.request || '' };
  const notes = [o.flavorName && `맛 ${o.flavorName}`, o.textPos && o.textPos !== 'top' && `문구 위치 ${textPosName(o.textPos)}`, o.pickName && `디자인 ${o.pickName}`].filter(Boolean);
  const checks = shopId && p.s && p.s !== shopId ? [`이 카드는 ‘${p.sn}’ 앞으로 만든 주문이에요. 우리 가게 가격으로 다시 확인해 주세요`] : [];
  const x = { notes, checks, shape: o.shape || null, price: p.e?.[0] || null, channel: '에이크 주문 카드', design: index, card: { index, o, id: p.id } };
  const miss = KAKAO_NEED.filter((k) => !f[k] && !(k === 'text' && (f.plateText || o.noText)) && k !== 'cream');
  return { f, x, miss };
}
// 카드 사진에서 디자인 사진 자리만 잘라 오기 (카드와 같은 비율이면)
export async function cardPhoto(src) {
  const im = await imgOf(src);
  const s = im.naturalWidth / CARD_W;
  if (Math.abs(im.naturalHeight / s - CARD_H) > 40) return null; // 카드 모양이 아니면 (캡처 등) 자르지 않음
  const P = CARD_PHOTO;
  const c = document.createElement('canvas'); c.width = Math.round(Math.min(480, P.w * s)); c.height = Math.round(c.width * P.h / P.w);
  c.getContext('2d').drawImage(im, P.x * s, P.y * s, P.w * s, P.h * s, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

// ── 글 → 주문 칸 ──
const PHONE = /(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/;
const QUOTE = /["'“”‘’「『]([^"'“”‘’」』]{1,40})["'“”‘’」』]/;
const NUM = /^\s*(\d{1,2}(?:\s*[,~]\s*\d{1,2})*)\s*[.)]\s*(.+)$/;
const ASK = /선택|기재|확인\s*후|입력|적어|알려|개수|유무|\?|\(.*\/.*\)|^(성함|이름|연락처|성함\s*\/\s*연락처|픽업\s*날짜|날짜|시간|사이즈|맛|크림|문구|초)$/; // 사장님 양식(질문) 줄
const fmtPhone = (m) => `${m[1]}-${m[2]}-${m[3]}`;

function dateIn(a) {
  let m;
  const t0 = today();
  if ((m = a.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일?/)) || (m = a.match(/(?<![\d:])(\d{1,2})\s*[/.]\s*(\d{1,2})(?![\d:])/))) {
    const mo = +m[1], d = +m[2];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    // 캡처는 지난 주문일 수도 있어서, 30일 넘게 지난 날짜만 내년으로 본다
    const dt = new Date(t0.getFullYear(), mo - 1, d);
    if ((t0 - dt) / 864e5 > 30) dt.setFullYear(dt.getFullYear() + 1);
    return ymd(dt);
  }
  return null;
}
function timeIn(a) {
  let m;
  if ((m = a.match(/(\d{1,2})\s*:\s*(\d{2})/))) return { t: `${p2(+m[1])}:${m[2]}` };
  if ((m = a.match(/(오전|오후|아침|저녁|밤)?\s*(\d{1,2})\s*시\s*(반|(\d{2})\s*분?|(\d)\s*분)?/))) {
    let h = +m[2];
    const min = m[3] === '반' ? 30 : m[4] ? Math.min(59, +m[4]) : m[5] ? +m[5] : 0;
    let guess = false;
    if ((m[1] === '오후' || m[1] === '저녁' || m[1] === '밤') && h < 12) h += 12;
    else if (!m[1] && h >= 1 && h < 9) { h += 12; guess = true; } // 케이크 픽업은 보통 낮·저녁
    if (h > 23) return null;
    return { t: `${p2(h)}:${p2(min)}`, guess };
  }
  return null;
}
function priceIn(all) {
  const vals = [];
  for (const m of all.matchAll(/(\d{1,3}(?:,\d{3})+|\d{4,6})\s*원/g)) vals.push(+m[1].replace(/,/g, ''));
  for (const m of all.matchAll(/(\d{1,2})\s*만\s*(?:(\d)\s*천)?\s*원/g)) vals.push(+m[1] * 10000 + (m[2] ? +m[2] * 1000 : 0));
  const big = vals.filter((v) => v >= 10000 && v <= 500000);
  return big.length ? big[big.length - 1] : null; // 대화에서 마지막으로 말한 케이크 금액
}

export function parseShots(texts) {
  const all = texts.join('\n');
  const lines = all.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const f = {}; const x = { notes: [], checks: [] };
  // 1) 번호로 답한 줄 (손님이 사장님 양식에 맞춰 쓴 답)
  for (const l of lines) {
    const m = l.match(NUM);
    if (!m) continue;
    const a = m[2].trim();
    if (ASK.test(a) || a.length > 60) continue;
    take(a);
  }
  function take(a) {
    {
    const ph = a.match(PHONE);
    if (ph) {
      f.phone = f.phone || fmtPhone(ph);
      const nm = a.replace(ph[0], ' ').match(/([가-힣]{2,4})/);
      if (nm && !f.name && !/성함|이름|연락/.test(nm[1])) f.name = nm[1];
      return;
    }
    const d = dateIn(a), tm = timeIn(a);
    if (d || (tm && /시|:/.test(a) && !/호/.test(a))) { if (d && !f.date) f.date = d; if (tm && !f.time) { f.time = tm.t; if (tm.guess) x.checks.push(`'${a.match(/\d{1,2}\s*시[^/]*/)?.[0].trim() || tm.t}'을 오후 ${+tm.t.slice(0, 2) - 12}:${tm.t.slice(3)}로 봤어요`); } return; }
    const q = a.match(QUOTE);
    if (q) { if (/판|보드|하판/.test(a)) f.plateText = q[1].trim(); else if (!f.text) f.text = q[1].trim(); if (/판\s*위/.test(a)) x.letterOnPlate = true; return; }
    if (/^동의|동의합니다|동의해요/.test(a) && a.length < 14) { x.agree = true; return; }
    const g = ruleParseOrder(a).got;
    if (/[1-3]\s*호|미니|도시락/.test(a)) {
      if (g.size) f.size = g.size;
      if (g.shape) x.shape = g.shape;
      const desc = a.replace(/[1-3]\s*호|미니|도시락/g, '').trim();
      if (desc) x.designText = desc;
      return;
    }
    if (/맛|시트/.test(a)) { f.flavor = g.flavor || (/기본|바닐라|생크림/.test(a) ? 'vanilla' : f.flavor); x.flavorText = a; return; }
    if (/크림/.test(a)) { x.creamType = /치즈/.test(a) ? '크림치즈' : /생크림/.test(a) ? '생크림' : a; if (g.cream) f.cream = g.cream; return; }
    if (/초|캔들/.test(a)) { f.candles = a; return; }
    if (/알레르기|알러지/.test(a)) { f.allergy = /없/.test(a) ? '없음' : a; return; }
    }
  }
  // 2) 남은 칸은 카톡 붙여넣기 규칙으로 (번호 답이 없던 대화)
  const r = parseKakaoOrder(lines.filter((l) => !ASK.test(l)).join('\n'));
  for (const k of ['name', 'phone', 'date', 'time', 'size', 'flavor', 'candles', 'allergy']) if (!f[k] && r.f[k]) f[k] = r.f[k];
  // 문구: 가게 인사말 속 따옴표('가게이름' 입니다)는 문구로 치지 않는다. 손님이 '판 위에' 쓴다고 했으면 케이크 위 문구는 비운다.
  const greet = (q) => { const i = all.indexOf(q); return i >= 0 && /^["'“”‘’]?\s*(입니다|이에요|예요)/.test(all.slice(i + q.length, i + q.length + 8)); };
  if (!f.plateText && r.f.plateText && !greet(r.f.plateText)) f.plateText = r.f.plateText;
  if (!f.text && !x.letterOnPlate && r.f.text && r.f.text !== f.plateText && !greet(r.f.text)) f.text = r.f.text;
  if (!x.shape && r.shape) x.shape = r.shape;
  // 3) 금액 · 입금 · 받은 곳
  const price = priceIn(all);
  if (price) x.price = price;
  // 글자 인식이 '송금'을 '속금'처럼 잘못 읽는 일이 있어 비슷한 글자도 받는다
  x.paid = /[송속솜숭]\s*금\s*(했|햇|완료|드렸)|[입잉]\s*금\s*(했|햇|완료|드렸)|이\s*체\s*(했|햇|완료|드렸)/.test(all);
  x.depositAsked = /입금\s*하시|입금\s*부탁|계좌|예약금/.test(all);
  x.channel = /채널\s*추가|톡\s*주시면|카카오톡|카톡/.test(all) ? '카톡 채널' : /instagram|인스타|DM|팔로우|게시물/i.test(all) ? '인스타 DM' : '대화 캡처';
  if (/instagram|인스타|게시물|팔로우/i.test(all) && x.channel === '카톡 채널') x.notes.push('손님이 인스타 게시물 사진을 디자인 참고로 보냄');
  // 4) 다시 확인할 것: 대화에 다른 날짜가 또 나오면 (예: 손님 27일 ↔ 사장님 '28일 맞으신가요?')
  if (f.date) {
    const day = +f.date.slice(8);
    for (const l of lines) {
      const m = l.match(/(\d{1,2})\s*일\s*(?:맞|이\s*맞|로\s*(?:변경|바꿔|해)|인가|이죠|이요|요\s*\?)/);
      if (m && +m[1] !== day && +m[1] <= 31) { x.checks.push(`대화에 ${m[1]}일도 나와요 ‘${l.slice(0, 24)}’ · 픽업 날짜 다시 확인`); break; }
    }
  }
  if (x.letterOnPlate && !f.text) x.notes.push('레터링은 케이크 위가 아니라 판에');
  if (x.creamType) x.notes.push(`겉면 크림 ${x.creamType}`);
  if (x.designText) x.notes.push(`모양 ${x.designText}`);
  if (x.agree) x.notes.push('공지·취소 규정 동의함');
  const miss = KAKAO_NEED.filter((k) => !f[k] && !(k === 'text' && f.plateText) && k !== 'cream');
  return { f, x, miss };
}

// ── AI로 읽기 (설정에 Claude 키가 있을 때) ──
const ids = (l) => l.map((v) => v.id);
const SHOT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['name', 'phone', 'date', 'time', 'size', 'shape', 'flavor', 'cream', 'cream_type', 'design_text', 'text', 'plate_text', 'candles', 'allergy', 'request', 'price', 'paid', 'channel', 'design_photo_index', 'checks'],
  properties: {
    name: { type: 'string' }, phone: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' },
    size: { type: 'string', enum: [...ids(SIZES), 'none'] },
    shape: { type: 'string', enum: [...ids(SHAPES), 'none'] },
    flavor: { type: 'string', enum: [...ids(FLAVORS), ...ids(RICE_FLAVORS), 'none'] },
    cream: { type: 'string', enum: [...ids(CREAMS), 'none'] },
    cream_type: { type: 'string' }, design_text: { type: 'string' },
    text: { type: 'string' }, plate_text: { type: 'string' }, candles: { type: 'string' }, allergy: { type: 'string' }, request: { type: 'string' },
    price: { type: 'integer' }, paid: { type: 'boolean' }, channel: { type: 'string' },
    design_photo_index: { type: 'integer' },
    checks: { type: 'array', items: { type: 'string' } },
  },
};
export async function aiReadShots(key, dataURLs) {
  const t = today();
  const img = (u) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: u.slice(u.indexOf(',') + 1) } });
  const r = await askClaude({
    key, effort: 'medium', schema: SHOT_SCHEMA,
    system: `너는 케이크 가게 사장님의 주문 정리 도우미야. 사진은 손님과 나눈 카톡·인스타 DM 대화 캡처들이야(순서대로). 대화 전체를 읽고 주문 1건으로 정리해. 오늘은 ${ymd(t)} (${DOW[t.getDay()]}요일). 날짜 YYYY-MM-DD, 시간 HH:MM(24시간, '4시 30분'처럼 오전·오후가 없으면 케이크 픽업이니 오후로). 사장님이 보낸 번호 양식에 손님이 번호로 답했으면 그 답을 우선해. text는 케이크 윗면 문구, plate_text는 케이크 판(보드)에 쓰는 문구. price는 사장님이 확정해 말한 케이크 금액(원, 없으면 0). paid는 손님이 입금·송금했다고 말했으면 true. channel은 '카톡 채널' '인스타 DM' 같은 받은 곳. design_photo_index는 손님이 디자인 참고로 보낸 케이크 사진이 가장 잘 보이는 사진의 번호(0부터, 없으면 -1). checks는 사장님이 다시 확인해야 할 것(대화에 날짜가 두 번 다르게 나옴, 금액 미정 등)을 짧은 한국어로. 대화에 없는 칸은 빈 문자열 또는 'none'. 추측하지 마.`,
    content: [...dataURLs.map(img), { type: 'text', text: '이 대화 캡처들을 주문서로 정리해 주세요.' }],
  });
  const v = (s) => (s && s !== 'none' ? s : '');
  const f = { name: v(r.name), phone: v(r.phone), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '', time: /^\d{2}:\d{2}$/.test(r.time) ? r.time : '', size: v(r.size), flavor: v(r.flavor), cream: v(r.cream), text: v(r.text), plateText: v(r.plate_text), candles: v(r.candles), allergy: v(r.allergy), request: v(r.request) };
  const x = { notes: [], checks: r.checks || [], shape: v(r.shape), price: r.price || null, paid: !!r.paid, channel: v(r.channel) || '대화 캡처', design: r.design_photo_index };
  if (r.cream_type) x.notes.push(`겉면 크림 ${r.cream_type}`);
  if (r.design_text) x.notes.push(`모양 ${r.design_text}`);
  const miss = KAKAO_NEED.filter((k) => !f[k] && !(k === 'text' && f.plateText) && k !== 'cream');
  return { f, x, miss };
}

// ── 주문서 요약 (사장님이 한눈에) ──
export function shotSummary(f, x, n) {
  const md = (s) => { if (!s) return null; const [, m, d] = s.split('-').map(Number); const dt = new Date(+s.slice(0, 4), m - 1, d); return `${m}/${d}(${DOW[dt.getDay()]})`; };
  const size = SIZES.find((z) => z.id === f.size)?.name;
  const shape = x.shape && x.shape !== 'round' ? SHAPES.find((z) => z.id === x.shape)?.name : null;
  const fname = [...FLAVORS, ...RICE_FLAVORS].find((z) => z.id === f.flavor)?.name;
  const flavor = x.flavorText ? `${x.flavorText}${fname && !x.flavorText.includes(fname) ? ` (${fname})` : ''}` : fname;
  return [
    ['손님', [f.name, f.phone].filter(Boolean).join(' · ') || null],
    ['픽업', [md(f.date), f.time].filter(Boolean).join(' ') || null],
    ['케이크', [shape, size, flavor].filter(Boolean).join(' · ') || null],
    ['문구', f.text ? `“${f.text}”` : f.plateText ? '케이크 위 없음' : null],
    f.plateText && ['판 문구', `“${f.plateText}”`],
    ['금액', x.price ? `${x.price.toLocaleString('ko-KR')}원${x.paid ? ' · 입금 완료' : x.depositAsked ? ' · 입금 안내함' : ''}` : null],
    x.notes?.length && ['메모', x.notes.join(' · ')],
    ['받은 곳', x.card ? '에이크 주문 카드 (QR로 정확히 읽음)' : `${x.channel} 캡처 ${n}장`],
  ].filter(Boolean);
}
