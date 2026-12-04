// 케이크가 만들어지는 모션 (토스에서 무언가 만들어질 때처럼) — AI 케이크 사진을 기다리는 동안
//  A 쌓기: 접시 → 시트 → 크림 → 시트 → 크림 흘러내림 → 딸기 → 초가 통통 튀며 쌓이고, 다 쌓이면 다른 색으로 다시
//  B 채우기: 회색 케이크가 아래부터 색으로 차오르고 둘레 링과 큰 숫자(%)가 함께 오른다
//  C 단계: 토스 심사 화면처럼 할 일 목록이 하나씩 체크된다
// 검토용으로 버전을 고를 수 있게 둔다 (localStorage 'ake:mv' = a|b|c). 고른 뒤 나머지는 지운다.
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { AiOrb, OrbWait } from './AiOrb.jsx';

export const motionVer = () => { try { return localStorage.getItem('ake:mv') || 'a'; } catch { return 'a'; } };
const LINES = ['시트를 굽고 있어요', '크림을 바르고 있어요', '레터링을 쓰고 있어요', '장식을 올리고 있어요', '사진으로 담고 있어요'];
const FROST = [['#F7B9C5', '#FBD3DB', '#EE9AAC'], ['#BFE3D0', '#D9F0E3', '#9DD0B6'], ['#D9C8F0', '#E9DEF7', '#BFA8E3'], ['#F6D48F', '#FBE6B8', '#EDBE63']];

// 시간이 갈수록 천천히 오르는 진행률 (끝나면 100)
function useProgress(done, tau = 9) {
  const [p, setP] = useState(0);
  const t0 = useRef(performance.now());
  useEffect(() => {
    let raf;
    const step = () => { const t = (performance.now() - t0.current) / 1000; setP((x) => (done ? Math.min(100, x + 6) : Math.max(x, 93 * (1 - Math.exp(-t / tau))))); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [done, tau]);
  return p;
}
// 아래 글씨: 만드는 단계를 돌아가며 보여 준다 (실제 상태 글씨는 그 아래 작게)
function useLine(every = 2300) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => x + 1), every); return () => clearInterval(t); }, [every]);
  return { text: LINES[i % LINES.length], key: i };
}
const clean = (s) => String(s || '').replace(/…$/, '');

// 2.5D 케이크 한 층: 옆면 + 윗면 타원
const Band = ({ y, h, side, top }) => (<><path d={`M44 ${y}v${h}a76 14 0 0 0 152 0v-${h}Z`} fill={side} /><ellipse cx="120" cy={y} rx="76" ry="14" fill={top} /></>);
const DRIPS = [[58, 130, 9], [80, 135, 15], [104, 138, 8], [130, 138, 17], [156, 135, 10], [180, 129, 13]];
const BERRY = 'M0-9C7-9 10-3 8 3C6 8 2 11 0 12C-2 11-6 8-8 3C-10-3-7-9 0-9Z';
const STAR = 'M0-8C1 -2 2-1 8 0C2 1 1 2 0 8C-1 2-2 1-8 0C-2-1-1-2 0-8Z';

function CakeSVG({ c = FROST[0], className = '' }) {
  return (
    <svg viewBox="0 0 240 240" className={`cm-svg ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="cmsp" x1="0" x2="1"><stop offset="0" stopColor="#EFC48D" /><stop offset=".45" stopColor="#F8DDB2" /><stop offset="1" stopColor="#E7B57A" /></linearGradient>
      </defs>
      <g className="cake">
        <ellipse className="p sh" cx="120" cy="200" rx="84" ry="9" fill="rgba(60,30,40,.10)" />
        <g className="p plate"><ellipse cx="120" cy="190" rx="96" ry="17" fill="#fff" stroke="#EFE4E7" strokeWidth="1.5" /><ellipse cx="120" cy="188" rx="80" ry="11" fill="#FBF6F7" /></g>
        <g className="p l1"><Band y={158} h={24} side="url(#cmsp)" top="#F8DEB5" /></g>
        <g className="p c1"><Band y={150} h={8} side="#FFF7F0" top="#FFFBF7" /></g>
        <g className="p l2"><Band y={127} h={23} side="url(#cmsp)" top="#F8DEB5" /></g>
        <g className="p fr"><Band y={113} h={14} side={c[0]} top={c[1]} /><ellipse cx="98" cy="108" rx="26" ry="4" fill="#fff" opacity=".45" /></g>
        {DRIPS.map(([x, y, h], i) => <path key={i} className={`p dr d${i}`} d={`M${x - 6} ${y - 6}v${h}a6 6 0 0 0 12 0v-${h}Z`} fill={c[0]} />)}
        {[[90, 108], [120, 102], [150, 108]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className={`p sb b${i}`}><path d={BERRY} fill="#E4475E" /><path d="M-3-1h.1M3 1h.1M0 5h.1M-4 5h.1M4-4h.1" stroke="#FFE6A8" strokeWidth="1.6" strokeLinecap="round" /><path d="M-6-9 0-6 6-9 3-12 0-10-3-12Z" fill="#5FA35A" /></g>
          </g>
        ))}
        <g className="p cd"><rect x="116" y="62" width="8" height="38" rx="3" fill="#fff" stroke="#F0C4CF" /><path d="M116 70l8-4M116 79l8-4M116 88l8-4M116 97l8-4" stroke={c[2]} strokeWidth="2.4" /></g>
        <g className="fl"><path d="M120 44c5 6 7 10 7 13a7 7 0 0 1-14 0c0-3 2-7 7-13Z" fill="#FFB547" /><path d="M120 51c2 3 3 5 3 6a3 3 0 0 1-6 0c0-1 1-3 3-6Z" fill="#FFE68A" /></g>
      </g>
      {[[38, 74, 1], [204, 62, 0.8], [212, 140, 0.65], [26, 150, 0.7], [178, 26, 0.55]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path className={`sp s${i}`} d={STAR} fill={i % 2 ? '#F4A2AE' : '#FFC85C'} /></g>
      ))}
    </svg>
  );
}

// A 쌓기 — 다 쌓이면 잠깐 머물렀다가 색을 바꿔 다시 쌓는다
function MotionA({ done }) {
  const [n, setN] = useState(0);
  const [leave, setLeave] = useState(false);
  useEffect(() => {
    if (done) { setLeave(false); return undefined; }
    const a = setTimeout(() => setLeave(true), 5400);
    const b = setTimeout(() => { setLeave(false); setN((x) => x + 1); }, 5850);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [n, done]);
  return <div className={`cm-a ${leave ? 'leave' : ''}`}><CakeSVG key={n} c={FROST[n % FROST.length]} /></div>;
}

// B 채우기 — 아래부터 색이 차오르는 케이크 + 둘레 링
function MotionB({ done }) {
  const p = useProgress(done, 10);
  const [t, setT] = useState(0);
  useEffect(() => { let raf; const f = (ts) => { setT(ts / 1000); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, []);
  const top = 205 - (205 - 40) * (p / 100); // 물결 높이 (아래 205 → 위 40)
  let wave = `M0 ${top}`;
  for (let x = 0; x <= 240; x += 12) wave += ` L${x} ${(top + Math.sin(x / 19 + t * 4) * 4).toFixed(1)}`;
  wave += ' L240 240 L0 240 Z';
  const C = 2 * Math.PI * 112;
  return (
    <div className="cm-b">
      <svg viewBox="0 0 240 240" className="cm-ring" aria-hidden="true">
        <circle cx="120" cy="120" r="112" fill="none" stroke="var(--cm-track, #F1E6E9)" strokeWidth="7" />
        <circle cx="120" cy="120" r="112" fill="none" stroke="var(--pri, #C23A55)" strokeWidth="7" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p / 100)} transform="rotate(-90 120 120)" />
      </svg>
      <div className="cm-b-in">
        <CakeSVG className="ghost" />
        <div className="cm-b-fill" style={{ clipPath: `path('${wave}')` }}><CakeSVG className="still" /></div>
      </div>
      <div className="cm-pct"><b>{Math.round(p)}</b><span>%</span></div>
    </div>
  );
}

// C 단계 — 할 일이 하나씩 체크된다
const STEPS_C = ['원하는 내용 정리하기', '시트와 크림 고르기', '레터링·그림 그리기', '장식 올리기', '사진으로 담기'];
const AT_C = [0.7, 2.4, 5.2, 9];
function MotionC({ done, status }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (done) { setI(STEPS_C.length); return undefined; }
    const ts = AT_C.map((s, k) => setTimeout(() => setI((x) => Math.max(x, k + 1)), s * 1000));
    return () => ts.forEach(clearTimeout);
  }, [done]);
  return (
    <div className="cm-c">
      <ol className="cm-steps">
        {STEPS_C.map((s, k) => (
          <li key={s} className={k < i ? 'ok' : k === i ? 'now' : ''}>
            <i>{k < i ? <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg> : null}</i>
            <span>{s}{k === i && status ? <small>{clean(status)}</small> : null}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// 화면 전체를 덮는 모션 (AI 만들기 · 미리보기 공용)
export function CakeMotion({ variant = motionVer(), status = '', done = false, title = '케이크를 만들고 있어요', doneTitle = '케이크가 완성됐어요' }) {
  const line = useLine();
  const p = useProgress(done, 9);
  if (variant === 'c') return (
    <div className={`cmo v-c ${done ? 'done' : ''}`} role="status" aria-live="polite">
      <div className={`cm-c-ic ${done ? 'ok' : ''}`}><CakeSVG className="still" />{done && <span className="cmo-check"><Icon n="check" /></span>}</div>
      <h2 key={done ? 'd' : 't'} className="cm-c-t">{done ? doneTitle : title}</h2>
      <p className="cmo-line">{done ? '잠시 후 결과를 보여 드릴게요' : 'AI가 사진을 그리고 있어요 · 보통 20초쯤 걸려요'}</p>
      <MotionC done={done} status={status} />
    </div>
  );
  return (
    <div className={`cmo v-${variant} ${done ? 'done' : ''}`} role="status" aria-live="polite">
      <div className="cmo-art">
        {variant === 'b' ? <MotionB done={done} /> : <MotionA done={done} />}
        {done && <span className="cmo-check"><Icon n="check" /></span>}
      </div>
      <div className="cmo-txt">
        <h2 key={done ? 'd' : 't'}>{done ? doneTitle : title}</h2>
        <p key={done ? 'd' : line.key} className="cmo-line">{done ? '잠시 후 결과를 보여 드릴게요' : line.text}</p>
        {!done && status && <small className="cmo-status">{clean(status)}</small>}
      </div>
      {variant === 'a' && <div className="cmo-bar"><i style={{ width: `${p}%` }} /></div>}
    </div>
  );
}

// 견적 요청을 보내는 모션: 가운데 내 케이크에서 비슷한 가게들로 요청서가 퍼져 나간다
export function QuoteSendMotion({ src, shops = [], onDone }) {
  const list = shops.slice(0, 7);
  const [k, setK] = useState(0);
  useEffect(() => {
    const ts = list.map((_, i) => setTimeout(() => setK(i + 1), 650 + i * 260));
    const end = setTimeout(() => onDone?.(), 650 + list.length * 260 + 1100);
    return () => { ts.forEach(clearTimeout); clearTimeout(end); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const all = k >= list.length;
  return (
    <div className="cmo qsend" role="status" aria-live="polite">
      <div className="qs-art">
        <span className="qs-wave w1" /><span className="qs-wave w2" /><span className="qs-wave w3" />
        <svg className="qs-lines" viewBox="0 0 300 300" aria-hidden="true">
          {list.map((_, i) => { const a = (i / list.length) * Math.PI * 2 - Math.PI / 2; return <line key={i} className={i < k ? 'on' : ''} x1="150" y1="150" x2={150 + Math.cos(a) * 118} y2={150 + Math.sin(a) * 118} />; })}
        </svg>
        <span className="qs-me"><img src={src} alt="" /></span>
        {list.map((q, i) => {
          const a = (i / list.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <span key={q.id} className={`qs-shop ${i < k ? 'on' : ''}`} style={{ left: `${50 + Math.cos(a) * 39.5}%`, top: `${50 + Math.sin(a) * 39.5}%` }}>
              {q.main || q.photos?.[0] ? <img src={q.main || q.photos[0]} alt="" /> : <Icon n="store" />}
              <i><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></i>
            </span>
          );
        })}
      </div>
      <div className="cmo-txt">
        <h2 key={all ? 'all' : 'go'}>{all ? `가게 ${list.length}곳에 요청서를 보냈어요` : '비슷한 케이크를 만든 가게를 찾고 있어요'}</h2>
        <p className="cmo-line">{all ? '견적이 도착하는 대로 보여 드릴게요' : `${list[Math.max(0, k - 1)]?.name || '가게'}에 보내는 중`}</p>
      </div>
    </div>
  );
}

// 검토용 미리보기: #/dev/motion/a · b · c (상태 글씨가 바뀌다가 7.5초 뒤에 완성)
export function MotionPreview({ params }) {
  const [done, setDone] = useState(false);
  const [status, setStatus] = useState('준비하는 중…');
  useEffect(() => {
    const a = setTimeout(() => setStatus('나노바나나 Pro로 그리는 중…'), 2600);
    const b = setTimeout(() => setDone(true), 7500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return <div className="screen"><CakeMotion variant={params.v} status={status} done={done} /></div>;
}

// 검토용: thinking orbs 9가지 상태와 앱 안에서 쓰는 자리 (#/dev/orbs · #/dev/orbs-owner)
const ORB_USE = [
  ['searching', '찾기 · 보기', 'AI 찾기 사진 분석 · iAKE AI 가게 정보 찾기 · 사장님 사진·가격표 읽기'],
  ['composing', '글 쓰기', 'iAKE AI 답 쓰기 · 사장님 가게 소개 AI로 쓰기'],
  ['solving', '계산 · 나누기', '견적 계산 중 · AI 해석 · 카톡 주문 칸 나누기'],
  ['shaping', '그리기', 'AI 실사 사진 만들기'],
  ['working', '만들기', '내가 만든 사진 · 만드는 중인 칸'],
  ['breathing', '줄 서서 기다리기', '무료 대기열에서 기다리는 중'],
  ['listening', '답 기다리기', '견적: 사장님 답을 기다리는 가게'],
  ['connecting', '연결 확인', '설정: AI·지도 키 연결 확인'],
  ['weaving', '(안 씀)', ''],
];
export function OrbPreview() {
  return (
    <div className="screen"><div className="scroll pad" style={{ paddingBottom: 40 }}>
      <h2 className="qn-q" style={{ marginTop: 8 }}>thinking orbs · 9가지</h2>
      <div className="orbcat">{ORB_USE.map(([s, nm, use]) => (
        <div key={s} className={use ? '' : 'off'}><AiOrb state={s} size={64} /><b>{nm}</b><small>{s}</small>{use && <span>{use}</span>}</div>
      ))}</div>
      <div className="qn-lbl">버튼 안 작은 구슬</div>
      <div className="col" style={{ gap: 8 }}>
        <button className="btn dark sm"><AiOrb state="connecting" size={20} dark color="#ffffff" />확인 중</button>
        <button className="btn pri sm"><AiOrb state="solving" size={20} dark color="#ffffff" />해석 중</button>
        <button className="btn sec sm"><AiOrb state="searching" size={20} />가격표를 읽는 중</button>
      </div>
      <div className="qn-lbl">기다리는 칸</div>
      <div className="card"><OrbWait state="searching" text="AI가 사진을 보고 있어요" sub="비슷한 케이크를 만드는 가게를 찾을게요" /></div>
    </div></div>
  );
}
