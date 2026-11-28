// 픽업 달력 (11/29 준희 추가)
// 주문서 '픽업' 날짜 칩 옆의 [달력으로 보기] 버튼을 누르면 한 달 달력이 펼쳐진다.
// 날짜마다 가능 / 휴무 / 마감 / 성수기를 한눈에 보고, 가능한 날을 누르면 바로 픽업 날짜로 들어간다.
// 판단 기준은 날짜 칩과 똑같이 lib/stores.js 의 dayStatus (휴무일 · 마감 규칙 · 하루 최대 주문 수 · 성수기)를 쓴다.
import { useState } from 'react';
import Icon from './Icon.jsx';
import { dayStatus } from '../lib/stores.js';
import { today, addDays, ymd, DOW } from '../lib/util.js';

const RANGE = 60; // 오늘부터 60일까지 보여 준다

// 스타일은 src/styles.css 맨 아래 '픽업 달력' 부분에 있음 (버튼이 달력보다 먼저 보이므로 공통 CSS에 둠)

export default function PickupCalendar({ store, orders = [], value, onPick }) {
  const t0 = today();
  const last = addDays(t0, RANGE - 1);
  // 처음 펼칠 달: 고른 날짜가 있으면 그 달, 없으면 픽업 가능한 첫날이 있는 달 (월말에 빈 달이 먼저 뜨지 않게)
  const firstOk = () => { for (let i = 0; i < RANGE; i++) { const d = addDays(t0, i); if (dayStatus(store, ymd(d), orders).ok) return d; } return t0; };
  const base = value ? new Date(value + 'T00:00:00') : firstOk();
  const [[y, m], setYm] = useState([base.getFullYear(), base.getMonth()]);
  const firstDow = new Date(y, m, 1).getDay();
  const n = new Date(y, m + 1, 0).getDate();
  const cells = Array(firstDow).fill(null);
  let okCount = 0;
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, m, d);
    const key = ymd(dt);
    const inRange = dt >= t0 && dt <= last;
    const ds = inRange ? dayStatus(store, key, orders) : { ok: false, code: dt < t0 ? 'past' : 'far' };
    if (ds.ok) okCount++;
    cells.push({ d, key, ds, today: +dt === +t0 });
  }
  const canPrev = y > t0.getFullYear() || m > t0.getMonth();
  const canNext = y < last.getFullYear() || m < last.getMonth();
  const move = (k) => { const x = new Date(y, m + k, 1); setYm([x.getFullYear(), x.getMonth()]); };
  const label = ({ ds }) => {
    if (ds.ok) return ds.peak ? '성수기' : ds.left != null && ds.left <= 3 ? `${ds.left}자리` : '가능';
    if (ds.code === 'closed') return '휴무';
    if (ds.code === 'full') return '마감';
    if (ds.code === 'paused') return '쉼';
    return '';
  };
  const cls = (c) => {
    const { ds } = c;
    const k = ds.ok ? (ds.peak ? 'peak' : 'ok') : ds.code === 'closed' ? 'closed' : ds.code === 'full' ? 'full' : 'dim';
    return `pcal-d ${k} ${c.key === value ? 'on' : ''} ${c.today ? 'today' : ''}`;
  };
  const sel = value ? new Date(value + 'T00:00:00') : null;
  return (
    <div className="pcal fadeup">
      <div className="pcal-hd">
        <button type="button" className="pcal-nav" disabled={!canPrev} onClick={() => move(-1)} aria-label="이전 달"><Icon n="back" size="sm" /></button>
        <div style={{ textAlign: 'center' }}><b>{y}년 {m + 1}월</b><small>픽업 가능한 날 {okCount}일</small></div>
        <button type="button" className="pcal-nav" disabled={!canNext} onClick={() => move(1)} aria-label="다음 달"><Icon n="right" size="sm" /></button>
      </div>
      <div className="pcal-grid">
        {DOW.map((w, i) => <div key={w} className={`pcal-dow ${i === 0 ? 'sun' : ''}`}>{w}</div>)}
        {cells.map((c, i) => c ? (
          <button key={c.key} type="button" className={cls(c)} disabled={!c.ds.ok} title={c.ds.reason || ''} onClick={() => onPick(c.key)}>
            <b>{c.d}</b><em>{label(c)}</em>
          </button>
        ) : <span key={'e' + i} />)}
      </div>
      <div className="pcal-lg">
        <span><i style={{ background: 'var(--okbg)', borderColor: '#cfe9da' }} />가능</span>
        <span><i style={{ background: 'var(--pink50)', borderColor: 'var(--pink200)' }} />성수기</span>
        <span><i style={{ background: '#fff' }} />휴무·마감</span>
        <span><i style={{ background: 'var(--candle)', borderRadius: '50%', borderColor: 'var(--candle)' }} />오늘</span>
      </div>
      <div className="pcal-sum">{sel ? <>고른 날짜 <b>{sel.getMonth() + 1}월 {sel.getDate()}일 ({DOW[sel.getDay()]})</b> · 아래에서 시간을 골라 주세요</> : '초록색 날짜를 누르면 픽업 날짜로 들어가요'}</div>
    </div>
  );
}
