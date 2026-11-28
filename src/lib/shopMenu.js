// 가게별 메뉴 설정 (11/29 준희 추가)
// · 시트 맛: 사장님이 맛마다 켜고 끄기 + 없는 맛은 직접 추가 (menu.flavorOff, menu.customFlavors, 가격은 menu.flavors[id])
// · 문구 글자 수 상한: 사이즈마다 가게가 정함 (menu.textLimit) · 없으면 기본값(catalog SIZES.limit)
// · 문구 위치: 케이크 윗면 / 케이크 판 위 / 옆면 / 아래 띠 / 층 사이 / 토퍼 중 가게가 켜 둔 곳만 손님이 고름 (menu.textPos, 값 = 추가금, null = 안 함)
import { FLAVORS, RICE_FLAVORS, sizeOf } from '../data/catalog.js';

export const TEXT_POS = [
  { id: 'top', name: '케이크 윗면', def: 0 },
  { id: 'plate', name: '케이크 판 위', def: 0 },
  { id: 'side', name: '케이크 옆면', def: null },
  { id: 'bottom', name: '케이크 아래 띠', def: null },
  { id: 'between', name: '케이크 층 사이', def: null },
  { id: 'topper', name: '꽂는 토퍼', def: null },
];
export const DEFAULT_TEXT_POS = Object.fromEntries(TEXT_POS.map((p) => [p.id, p.def]));
export const textPosName = (id) => TEXT_POS.find((p) => p.id === id)?.name || '케이크 윗면';

export function flavorsOf(store, rice) {
  const m = store?.menu;
  const off = m?.flavorOff || {};
  const base = (rice ? RICE_FLAVORS : FLAVORS).filter((f) => !off[f.id]);
  const custom = (m?.customFlavors || []).map((c) => { const p = m.flavors?.[c.id] || 0; return { id: c.id, name: c.name, add: [p, p], custom: true }; });
  const list = [...base, ...custom];
  return list.length ? list : (rice ? RICE_FLAVORS : FLAVORS).slice(0, 1);
}
export const textLimitOf = (store, size) => store?.menu?.textLimit?.[size] ?? sizeOf(size).limit;
export function textPosOf(store) {
  const tp = store?.menu?.textPos || DEFAULT_TEXT_POS;
  return TEXT_POS.filter((p) => tp[p.id] != null).map((p) => ({ ...p, add: tp[p.id] || 0 }));
}
