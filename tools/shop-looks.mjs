// 가게 케이크 사진의 '모양 정보'(크림 색 · 주요 색 · 화려함 · 디자인 추측)를 미리 계산해 src/data/shopLooks.json 으로 저장
// 견적 받기에서 손님이 AI로 만든 케이크와 가게 작품 사진이 얼마나 비슷한지 비교할 때 쓴다 (lib/quotes.js).
// 계산은 앱과 같은 함수(lib/image.js analyzeImage)를 브라우저에서 그대로 돌린다.
// 사용: npx vite --port 4520 (다른 창) → node tools/shop-looks.mjs [http://localhost:4520]
import fs from 'node:fs';
import { launch } from './shoot.mjs';

const BASE = process.argv[2] || 'http://localhost:4520';
const photos = JSON.parse(fs.readFileSync(new URL('../src/data/shopPhotos.json', import.meta.url), 'utf8'));
const list = [];
for (const [no, d] of Object.entries(photos)) for (const p of d.photos) if (/케이크/.test(p.k)) list.push([no, p.n]);

const b = await launch();
const page = await b.newPage();
await page.goto(`${BASE}/robots.txt`);
const out = await page.evaluate(async (list) => {
  const m = await import('/src/lib/image.js');
  const res = {};
  for (const [no, n] of list) {
    try {
      const img = await m.loadDataURL(`/shops/${no}/s${n}.jpg`);
      const a = m.analyzeImage(img);
      (res[no] ||= []).push([n, a.cream, a.colorful, a.design, a.palette.slice(0, 3).map((p) => `${p.hex.slice(1)}:${p.pct}`).join(',')]);
    } catch { /* 사진을 못 읽으면 건너뜀 */ }
  }
  return res;
}, list);
await b.close();
fs.writeFileSync(new URL('../src/data/shopLooks.json', import.meta.url), JSON.stringify({ note: 'tools/shop-looks.mjs 로 만든 가게 케이크 사진 모양 정보 [사진번호, 크림색, 화려함, 디자인 추측, 주요색:비율]', shops: out }));
console.log('shops', Object.keys(out).length, 'photos', Object.values(out).reduce((a, x) => a + x.length, 0));
