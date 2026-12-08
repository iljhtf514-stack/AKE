// 취향 고르기(첫 화면 다음) — 케이크 종류 8가지. 사진은 앱 관심 탭 예시 사진(public/gallery)에서 세 장씩.
// 종류마다 앱 안의 실제 데이터와 이어진다:
//   filter: 지도 홈의 가게 조건(lib/stores.js FILTERS id) — 있으면 '가게 보기'
//   cat: 가게 실제 사진 둘러보기(/c/browse?cat=…, data/cakeCats.json 분류) — filter 가 없으면 '사진 보기'
//   styles: 추천 순서에서 살짝 앞으로 올릴 가게 스타일 · glow: 사진 뒤에 번지는 빛 색
const BASE = import.meta.env.BASE_URL;
export const tasteImg = (id) => `${BASE}gallery/s/${id}.webp`;

export const TASTES = [
  { id: 'character', ko: '캐릭터', en: 'Characters', pics: ['c-bear-sky', 'c-frog-mint', 'c-bear-3d'], filter: 'character', cat: 'character', styles: ['character', '3d'], glow: '#FFE38A' },
  { id: 'lettering', ko: '레터링', en: 'Letterings', pics: ['ko-pink-heart-love', 'en-mint-hbd', 'ko-white-birthday'], filter: 'lettering', cat: 'letter', styles: ['lettering'], glow: '#FFC1D2' },
  { id: 'flower', ko: '플라워', en: 'Flowers', pics: ['f-carnation', 'f-hydrangea', 'f-rose-crescent'], filter: 'flower', cat: 'flower', styles: ['flower'], glow: '#D9C2FF' },
  { id: 'rice', ko: '떡케이크', en: 'Rice cakes', pics: ['r-pink-rice', 'r-white-beanpaste', 'f-beanpaste-bouquet'], filter: 'rice', cat: null, styles: ['rice'], glow: '#FFD9B8' },
  { id: 'doodle', ko: '그림·이모티콘', en: 'Drawings', pics: ['c-doodle-white', 'c-chick-yellow', 'c-bunny-white'], filter: null, cat: 'emoji', styles: ['character'], glow: '#BDEBD8' },
  { id: 'pet', ko: '반려동물·인물', en: 'Pets & faces', pics: ['c-puppy-white', 'o-photo-puppy', 'c-cat-pink'], filter: null, cat: 'person', styles: ['character', 'photo'], glow: '#F6C7A6' },
  { id: 'heart', ko: '하트·모양', en: 'Hearts & shapes', pics: ['v-red-heart', 'h-heartdots-pink', 'v-butter-heart'], filter: null, cat: 'shape', styles: ['3d'], glow: '#FFB3BF' },
  { id: 'tiered', ko: '2단·파티', en: 'Tiered & party', pics: ['o-tiered', 'o-candles', 'o-number-one'], filter: null, cat: 'shape', styles: ['tiered'], glow: '#BFD8FF' },
];
export const tasteOf = (id) => TASTES.find((t) => t.id === id);
// 고른 취향이 좋아할 가게 스타일 (추천 순서에만 쓴다. 가게를 빼지는 않는다)
export const tasteStyles = (ids) => [...new Set((ids || []).flatMap((id) => tasteOf(id)?.styles || []))];
export const tasteNames = (ids) => (ids || []).map((id) => tasteOf(id)?.ko).filter(Boolean);
