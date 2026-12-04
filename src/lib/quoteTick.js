// 견적이 하나씩 도착하게 하는 시계 (앱 첫 화면에서 켠다 · 가벼운 모듈이라 상태와 알림만 쓴다)
// 요청서를 보낼 때 가게마다 '도착 시각(arriveAt)'을 정해 두고, 그 시각이 지나면 '도착'으로 바꾼다.
// 앱을 닫았다 열어도 시각으로 계산하므로 그대로 이어진다.
import { getState, setState } from './state.js';
import { notify } from './notify.js';

const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
let timer = null;

function tick() {
  const s = getState();
  const now = Date.now();
  const due = [];
  for (const r of s.quoteReqs || []) {
    for (const q of r.shops || []) if (q.state === 'wait' && q.kind === 'est' && q.arriveAt && q.arriveAt <= now) due.push([r.id, q.id]);
  }
  if (!due.length) return;
  const hit = (rid, qid) => due.some(([a, b]) => a === rid && b === qid);
  let changed = [];
  setState((x) => ({
    ...x,
    quoteReqs: (x.quoteReqs || []).map((r) => {
      if (!due.some(([a]) => a === r.id)) return r;
      const shops = r.shops.map((q) => (hit(r.id, q.id) ? { ...q, state: q.decline ? 'declined' : 'arrived' } : q));
      changed.push({ ...r, shops });
      return { ...r, shops };
    }),
  }));
  // 알림은 요청마다 첫 견적과 마지막 견적에만 (하나씩 다 울리면 시끄럽다)
  for (const r of changed) {
    const got = r.shops.filter((q) => q.state === 'arrived' && q.kind === 'est');
    const left = r.shops.filter((q) => q.state === 'wait' && q.kind === 'est').length;
    const link = `/c/quote/${r.id}`;
    const first = got.length > 0 && !r.notified1;
    if (first && left > 0) notify('c', 'status', '예상 견적이 도착하고 있어요', `${got[0].name} ${won(got[0].price)}`, link);
    if (left === 0 && !r.notifiedAll) {
      const low = got.length ? Math.min(...got.map((q) => q.price)) : null;
      notify('c', 'status', `예상 견적 ${got.length}개가 모두 도착했어요`, low ? `가장 낮은 금액 ${won(low)}` : '', link);
    }
    if (first || left === 0) setState((x) => ({ ...x, quoteReqs: x.quoteReqs.map((y) => (y.id === r.id ? { ...y, notified1: y.notified1 || first, notifiedAll: y.notifiedAll || left === 0 } : y)) }));
  }
}

export function startQuoteTicker() {
  if (timer) return;
  timer = setInterval(tick, 500);
  tick();
}
