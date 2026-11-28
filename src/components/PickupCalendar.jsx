// 픽업 달력 (11/29 준희 추가)
// 주문서 '픽업' 날짜 칩 옆의 [달력으로 보기] 버튼을 누르면 한 달 달력이 펼쳐진다.
// 날짜마다 가능 / 휴무 / 마감 / 성수기를 한눈에 보고, 가능한 날을 누르면 바로 픽업 날짜로 들어간다.
// 판단 기준은 날짜 칩과 똑같이 lib/stores.js 의 dayStatus (휴무일 · 마감 규칙 · 하루 최대 주문 수 · 성수기)를 쓴다.
import { useState } from 'react';
import Icon from './Icon.jsx';
import { dayStatus } from '../lib/stores.js';
import { today, addDays, ymd, DOW } from '../lib/util.js';

const RANGE = 60; // 오늘부터 60일까지 보여 준다

const CSS = `
.pcal-btn { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; border: 1px solid var(--line2); background: #fff; font-size: 12.5px; font-weight: 600; color: var(--ink2); }
.pcal-btn.on { background: var(--acc-bg); border-color: #EFA9B6; color: var(--acc-ink); }
.pcal { margin-top: 10px; padding: 12px 10px 10px; border-radius: 16px; border: 1px solid var(--line2); background: #fff; box-shadow: var(--sh1); }
.pcal-hd { display: flex; align-items: center; justify-content: space-between; padding: 0 4px 8px; }
.pcal-hd b { font-size: 15px; }
.pcal-hd small { display: block; font-size: 11.5px; color: var(--mute); font-weight: 500; }
.pcal-nav { width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--line2); background: #fff; display: grid; place-items: center; color: var(--ink2); }
.pcal-nav:disabled { opacity: 0.3; }
.pcal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
.pcal-dow { text-align: center; font-size: 11.5px; color: var(--mute); padding-bottom: 2px; }
.pcal-dow.sun { color: var(--danger); }
.pcal-d { aspect-ratio: 1 / 1.05; border-radius: 10px; border: 1px solid transparent; background: transparent; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.15; padding: 0; position: relative; }
.pcal-d b { font-size: 14px; font-weight: 600; }
.pcal-d em { font-style: normal; font-size: 9.5px; color: var(--faint); }
.pcal-d.ok { background: var(--okbg); border-color: #cfe9da; }
.pcal-d.ok b, .pcal-d.ok em { color: var(--ok); }
.pcal-d.peak { background: var(--pink50); border-color: var(--pink200); }
.pcal-d.peak b, .pcal-d.peak em { color: var(--rose); }
.pcal-d.closed em, .pcal-d.full em { color: var(--mute); }
.pcal-d.full b, .pcal-d.closed b { color: var(--faint); text-decoration: line-through; }
.pcal-d.dim b { color: var(--faint); }
.pcal-d.today::after { content: ''; position: absolute; top: 4px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: var(--candle); }
.pcal-d.on { background: var(--acc-ink); border-color: var(--acc-ink); }
.pcal-d.on b, .pcal-d.on em { color: #fff; }
.pcal-lg { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; padding: 0 4px; font-size: 11.5px; color: var(--ink2); }
.pcal-lg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 4px; vertical-align: -1px; border: 1px solid var(--line2); }
.pcal-sum { margin-top: 8px; padding: 0 4px; font-size: 12.5px; color: var(--mute); }
.pcal-sum b { color: var(--ink); }
`;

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
      <style>{CSS}</style>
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
