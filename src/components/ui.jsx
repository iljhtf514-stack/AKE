import { cloneElement, isValidElement, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { Candle } from './Logo.jsx';
import { back, openSheetHistory, closeSheetHistory } from '../lib/router.js';
import { cakeSVG } from '../lib/cake.js';
import { STATUS } from '../lib/orders.js';

// ── 알림(토스트) ──
let toasts = [];
const tsubs = new Set();
const tget = () => toasts;
export function toast(msg, ms = 2400) {
  const id = Math.random();
  toasts = [{ id, msg }]; // 한 번에 하나만 (여러 개가 쌓여 화면을 가리지 않게) — 새 알림이 앞의 것을 바꾼다
  tsubs.forEach((f) => f());
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); tsubs.forEach((f) => f()); }, ms);
}
export function Toasts() {
  const list = useSyncExternalStore((f) => { tsubs.add(f); return () => tsubs.delete(f); }, tget);
  // 화면을 옮기면 앞 화면의 알림은 지운다 (다른 화면 제목 위에 계속 떠 있지 않게)
  useEffect(() => { const f = () => { if (toasts.length) { toasts = []; tsubs.forEach((g) => g()); } }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return <div className="toast-wrap">{list.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}</div>;
}

export function Header({ title, onBack, fallback = '/', right, clear }) {
  return (
    <div className={`hdr ${clear ? 'clear' : ''}`}>
      <button className="ib" onClick={onBack || (() => back(fallback))} aria-label="뒤로"><Icon n="back" /></button>
      <h1>{title}</h1>
      {right}
    </div>
  );
}

export const Toggle = ({ on, onChange, label }) => (
  <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
);
export const Seg = ({ value, onChange, items, className = '' }) => (
  <div className={`seg ${className}`}>{items.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>
);
export function Stepper({ value, onChange, min = 0, max = 99, step = 1, fmt = (v) => v }) {
  return (
    <span className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - step))} aria-label="줄이기"><Icon n="minus" size="sm" /></button>
      <span>{fmt(value)}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + step))} aria-label="늘리기"><Icon n="plus" size="sm" /></button>
    </span>
  );
}
export function Field({ label, hint, children }) {
  // 칸이 하나(input·select·textarea)면 라벨과 이어 준다 (화면 읽기 · 라벨 눌러 칸 고르기)
  const id = useId();
  const one = isValidElement(children) && ['input', 'select', 'textarea'].includes(children.type) && !children.props.id;
  return <div className="field">{label && <label htmlFor={one ? id : undefined}>{label}</label>}{one ? cloneElement(children, { id }) : children}{hint && <div className="hint">{hint}</div>}</div>;
}
export function PriceInput({ value, onChange, placeholder = '0', label = '금액(원)' }) {
  return (
    <span className="w">
      <input className="inp" inputMode="numeric" aria-label={label} value={value == null ? '' : Number(value).toLocaleString('ko-KR')} placeholder={placeholder}
        onChange={(e) => { const d = e.target.value.replace(/[^\d]/g, ''); onChange(d === '' ? null : Math.min(9999999, +d)); }} />
    </span>
  );
}

// ── 아래에서 올라오는 창 ──
export function Sheet({ open, onClose, title, children, footer, height }) {
  const hid = useRef(null);
  const [dy, setDy] = useState(0);
  const start = useRef(null);
  const closing = useRef(false);
  const closeRef = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    // 키보드·화면 읽기: 창이 열리면 포커스를 창 안으로, 닫히면 원래 자리로
    const prevFocus = document.activeElement;
    const ft = setTimeout(() => { if (box.current && !box.current.contains(document.activeElement)) box.current.focus({ preventScroll: true }); }, 40);
    closing.current = false;
    hid.current = openSheetHistory();
    // 뒤로가기로 '이 창'의 기록이 빠졌을 때만 닫는다 (창이 겹쳐 열려도 위에 있는 것부터 닫힘)
    const onPop = () => { if (!closing.current && (history.state?.sheet || 0) < hid.current) { closing.current = true; onClose?.(); } };
    window.addEventListener('popstate', onPop);
    // 키보드: Esc 로 맨 위 창만 닫는다
    const onKey = (e) => { if (e.key === 'Escape' && (history.state?.sheet || 0) === hid.current) { e.stopPropagation(); closeRef.current?.(); } };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      clearTimeout(ft);
      if (prevFocus && prevFocus.isConnected && prevFocus !== document.body) { try { prevFocus.focus({ preventScroll: true }); } catch { /* */ } }
      // 바깥에서 닫았을 때(버튼으로 고르고 닫힘 등) 남은 기록을 정리해 '헛도는 뒤로가기'를 없앤다
      if (!closing.current && history.state?.sheet === hid.current) { closing.current = true; history.back(); }
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { if (closing.current) return; closing.current = true; closeSheetHistory(hid.current); onClose?.(); };
  closeRef.current = close;
  return (
    <>
      <div className="backdrop" onClick={close} />
      <div className="sheet" ref={box} tabIndex={-1} style={{ transform: dy ? `translateY(${dy}px)` : undefined, height }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab"
          onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (start.current != null) setDy(Math.max(0, e.clientY - start.current)); }}
          onPointerUp={() => { if (dy > 90) close(); setDy(0); start.current = null; }}><i /></div>
        {title && <div className="sh-h"><h2>{title}</h2><button className="ib" onClick={close} aria-label="닫기" style={{ width: 36, height: 36, display: 'grid', placeItems: 'center', color: 'var(--faint)' }}><Icon n="close" /></button></div>}
        <div className="sh-b">{children}</div>
        {footer && <div className="sh-f">{footer}</div>}
      </div>
    </>
  );
}
// 시트 안에서 다른 화면으로 갈 때: 시트 기록을 지우고 이동
export function leaveSheet(go) { setTimeout(go, 0); }
// 다른 시트 안에서 열어도 핸드폰 화면 전체 위에 뜨게 (AI 사진 창 · 그림판)
export const Portal = ({ children }) => createPortal(children, document.querySelector('.phone') || document.body);
// 전체 화면 덮개(검색 등)도 휴대폰 '뒤로' 버튼으로 닫히게. 돌려주는 함수로 닫는다.
export function useBackClose(onClose) {
  const hid = useRef(null);
  const closing = useRef(false);
  const cb = useRef(onClose); cb.current = onClose;
  useEffect(() => {
    closing.current = false;
    hid.current = openSheetHistory();
    const onPop = () => { if (!closing.current && (history.state?.sheet || 0) < hid.current) { closing.current = true; cb.current?.(); } };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!closing.current && history.state?.sheet === hid.current) { closing.current = true; history.back(); }
    };
  }, []);
  return () => { if (closing.current) return; closing.current = true; closeSheetHistory(hid.current); cb.current?.(); };
}

// ── 케이크 그림 ──
export function CakeView({ o, fancy = false, bg = true, className, style }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const key = JSON.stringify(o);
  const html = useMemo(() => cakeSVG(o, { uid, fancy, bg }), [key, fancy, bg, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={`cakev ${className || ''}`} style={style} dangerouslySetInnerHTML={{ __html: html }} />;
}

// 상태 꼬리표 (iAKE v2): 손님 = 가게에 전달됨(회색) · 결제 완료·제작 중(분홍) / 사장님 = 새 요청(분홍) · 확정·제작·픽업 대기(초록) · 완료(회색)
const C_TAG = { requested: ['가게에 전달됨', 'mute'], confirmed: ['주문 확정', 'pink'], making: ['제작 중', 'pink'], ready: ['픽업 대기', 'pink'], done: ['픽업 완료', 'mute'], declined: ['가게가 거절했어요', 'mute'] };
const O_TAG = { requested: ['새 요청', 'newreq'], change: ['고객 답 대기', 'warn'], proof: ['시안 확인 중', 'warn'], confirmed: ['주문 확정', 'pink'], making: ['제작 중', 'pink'], ready: ['픽업 대기', 'pink'], done: ['픽업 완료', 'mute'], declined: ['거절함', 'mute'] };
export function StatusTag({ status, owner, paid }) {
  const s = STATUS[status] || { name: status, tone: 'mute' };
  let [name, tone] = (owner ? O_TAG : C_TAG)[status] || [s.name, s.tone];
  if (!owner && paid && ['confirmed', 'proof', 'making'].includes(status)) [name, tone] = ['결제 완료 · 제작 중', 'pink'];
  return <span className={`tag ${tone}`}>{name}</span>;
}
export function Stars({ n = 5, size = 14 }) {
  return <span style={{ display: 'inline-flex', gap: 1, color: 'var(--candle)' }}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} n="star" fill={i <= n} style={{ width: size, height: size, fill: i <= n ? 'var(--candle)' : 'none', stroke: 'var(--candle)' }} />)}</span>;
}
// 빈 화면 안내: icon 은 Icon 이름 (없으면 로고의 생일초)
export function Empty({ icon, children }) {
  return <div className="empty"><div className="big">{icon ? <Icon n={icon} /> : <Candle h={40} />}</div>{children}</div>;
}

export function QR({ text, size = 140 }) {
  // QR 그리는 도구는 화면에 실제로 보일 때만 불러온다 (휴대폰에서 숨겨진 데스크톱 안내의 QR 때문에 첫 화면이 무거워지지 않게)
  const ref = useRef(null);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    if (!ref.current || ref.current.offsetParent === null) return undefined;
    let live = true;
    import('qrcode-generator').then(({ default: qrcode }) => {
      if (!live) return;
      const q = qrcode(0, 'M'); q.addData(text); q.make();
      setSvg(q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
    }).catch(() => {});
    return () => { live = false; };
  }, [text]);
  return <div ref={ref} style={{ width: size, height: size }} role="img" aria-label="QR 코드" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Loading({ text = '불러오는 중…' }) {
  return <div className="col" style={{ alignItems: 'center', padding: 30, gap: 12 }}><div className="loader" /><div className="small muted">{text}</div></div>;
}

// 파일 고르기 버튼 (사진)
export function PhotoPick({ onPick, children, className = 'btn sec', capture = false, label }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => ref.current?.click()}>{children}</button>
      <input ref={ref} type="file" accept="image/*" {...(capture ? { capture: 'environment' } : {})} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
    </>
  );
}
