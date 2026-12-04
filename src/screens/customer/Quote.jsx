// 케이크 견적 받기 (숨고처럼) — AI로 만든 케이크 사진으로 가게들에 견적 요청
//  ① 요청서: 크기 → 픽업 날짜·시간 → 받을 곳 → 맛·예산 → 더 전할 말 (한 화면에 한 질문)
//  ② 보내는 모션 → ③ 받은 견적 (비슷한 작품이 많은 가게 순 · 하나씩 도착) → ④ 가게 견적 자세히 → 이 견적으로 주문
// 입점 전 가게는 '예상 견적'(가게 공개 가격 + 고른 옵션), 이 기기 사장님 가게가 직접 보내면 '사장님 견적'.
// 받은 견적 화면은 검토용으로 세 가지 모양을 둔다 (localStorage 'ake:qv' = a 카드 · b 사진 넘기기 · c 비교 목록). 고른 뒤 나머지는 지운다.
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Header, Sheet, Empty, toast } from '../../components/ui.jsx';
import { QuoteSendMotion } from '../../components/CakeMotion.jsx';
import { AiOrb } from '../../components/AiOrb.jsx';
import { useApp, setState } from '../../lib/state.js';
import { nav, queryOf } from '../../lib/router.js';
import { SIZES, FLAVORS, sizeOf } from '../../data/catalog.js';
import { won, ymd, today, addDays, parseYmd, DOW, range } from '../../lib/util.js';
import { fmtKm } from '../../lib/stores.js';
import { basisText } from '../../lib/price.js';
import { cakeWant, matchShops, newQuoteReq, chooseQuote, tryOwnerQuote, quoteById, reqTitle, AREAS, BUDGETS_Q, TIMES_Q, MEMO_CHIPS } from '../../lib/quotes.js';

export const quoteVer = (path = '') => queryOf(path).get('v') || (() => { try { return localStorage.getItem('ake:qv') || 'a'; } catch { return 'a'; } })();
const md = (d) => { const x = parseYmd(d); return `${x.getMonth() + 1}/${x.getDate()}(${DOW[x.getDay()]})`; };
const sizeLine = (id) => { const z = sizeOf(id); return `${z.name} · ${z.cm}cm`; };
// 사장님 견적(직접 보냄) · 예상 견적(가게 공개 가격으로 계산) · 평균가(가격 미공개 → 수원 평균)
const kindName = (q) => (q.kind === 'owner' ? '사장님 견적' : q.basis === 'bench' ? '평균가' : '예상 견적');
const kindKey = (q) => (q.kind === 'owner' ? 'owner' : q.basis === 'bench' ? 'bench' : 'est');

// 요청서 맨 위에 늘 보이는 '내 케이크'
function CakeChip({ src, title, sub }) {
  return (
    <div className="qn-cake">
      <img src={src} alt="AI로 만든 케이크" />
      <div className="grow"><small>AI로 만든 케이크</small><b>{title}</b>{sub && <span>{sub}</span>}</div>
    </div>
  );
}

// ① 요청서
const STEPS = ['size', 'when', 'where', 'taste', 'memo'];
export function QuoteNew() {
  const st = useApp();
  const d = st.aiDraft;
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [a, setA] = useState(() => ({ size: d?.opts?.size || 'h1', date: ymd(addDays(today(), 3)), time: '14:00', km: 5, flavor: 'vanilla', budget: null, memo: '' }));
  const [sending, setSending] = useState(null);
  const set = (p) => setA((x) => ({ ...x, ...p }));
  const want = useMemo(() => (d ? cakeWant(d) : null), [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => (want ? Object.fromEntries(AREAS.map(([km]) => [km, matchShops(st, want, { ...st.loc, km }).length])) : {}), [want, st.loc.lat, st.loc.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today(), i + 1)), []);
  if (!d) return <div className="screen"><Header title="견적 받기" fallback="/c/make" /><Empty icon="sparkle">견적을 받을 케이크 사진이 없어요.<br />AI로 케이크를 먼저 만들어 주세요.<div style={{ marginTop: 14 }}><button className="btn pri sm" onClick={() => nav('/c/make', { replace: true })}>케이크 만들러 가기</button></div></Empty></div>;
  const n = Math.min(7, counts[a.km] || 0);
  const go = (k) => { setDir(k > step ? 1 : -1); setStep(k); document.querySelector('.qn .scroll')?.scrollTo(0, 0); };
  const next = async () => {
    if (step < STEPS.length - 1) { go(step + 1); return; }
    if (!n) { toast('이 범위에는 맞는 가게가 없어요. 받을 곳을 넓혀 주세요'); go(2); return; }
    try { setSending(await newQuoteReq(d, a)); } catch (e) { toast(e.message || '요청서를 만들지 못했어요'); }
  };
  const title = d.text ? `“${d.text}”` : `${want.catName} 케이크`;
  const sz = sizeOf(a.size);
  return (
    <div className="screen qn">
      <div className="hdr qn-hdr">
        <button className="ib" onClick={() => (step ? go(step - 1) : history.length > 1 ? history.back() : nav('/c/make/result'))} aria-label="뒤로"><Icon n="back" /></button>
        <div className="qn-prog" aria-hidden="true"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        <span className="qn-cnt">{step + 1}/{STEPS.length}</span>
      </div>
      <div className="scroll qn-body">
        <CakeChip src={d.src} title={title} sub={`${want.catName} · 비슷한 가게에 견적을 받아요`} />
        <div key={step} className={`qn-step ${dir > 0 ? 'fwd' : 'bwd'}`}>
          {STEPS[step] === 'size' && (<>
            <h2 className="qn-q">어떤 크기로 만들까요?</h2>
            <p className="qn-sub">AI로 만들 때 고른 크기를 먼저 골라 뒀어요.</p>
            <div className="qn-opts">
              {SIZES.map((z) => (
                <button key={z.id} className={`qn-opt ${a.size === z.id ? 'on' : ''}`} onClick={() => set({ size: z.id })}>
                  <span className="grow"><b>{z.name}</b><small>지름 {z.cm}cm · {z.serves}</small></span><i className="rd" />
                </button>
              ))}
            </div>
          </>)}
          {STEPS[step] === 'when' && (<>
            <h2 className="qn-q">언제 받으실 건가요?</h2>
            <p className="qn-sub">대부분의 가게는 2~3일 전에 주문을 받아요.</p>
            <div className="qn-days">
              {days.map((x) => { const k = ymd(x); return (
                <button key={k} className={`qn-day ${a.date === k ? 'on' : ''} ${x.getDay() === 0 ? 'sun' : ''}`} onClick={() => set({ date: k })}>
                  <small>{k === ymd(days[0]) ? '내일' : DOW[x.getDay()]}</small><b>{x.getDate()}</b><em>{x.getDate() === 1 || k === ymd(days[0]) ? `${x.getMonth() + 1}월` : ''}</em>
                </button>
              ); })}
            </div>
            <div className="qn-lbl">픽업 시간</div>
            <div className="qn-times">{TIMES_Q.map((t) => <button key={t} className={`chip ${a.time === t ? 'on' : ''}`} onClick={() => set({ time: t })}>{t}</button>)}</div>
          </>)}
          {STEPS[step] === 'where' && (<>
            <h2 className="qn-q">어디서 받으실 건가요?</h2>
            <p className="qn-sub">고른 범위 안에서 내 케이크와 작품 사진이 가장 닮은 가게에 보내요.</p>
            <div className="qn-loc"><span className="ic"><Icon n="pin" /></span><span className="grow"><b>{st.loc.label}</b><small>지금 위치 기준 · 지도 홈에서 바꿀 수 있어요</small></span></div>
            <div className="qn-opts">
              {AREAS.map(([km, nm]) => (
                <button key={km} className={`qn-opt ${a.km === km ? 'on' : ''}`} onClick={() => set({ km })}>
                  <span className="grow"><b>{nm}</b><small>{counts[km] ? `케이크 가게 ${counts[km]}곳 · 그중 비슷한 ${Math.min(7, counts[km])}곳에 보내요` : '맞는 가게가 없어요'}</small></span><i className="rd" />
                </button>
              ))}
            </div>
          </>)}
          {STEPS[step] === 'taste' && (<>
            <h2 className="qn-q">맛과 예산을 알려 주세요</h2>
            <p className="qn-sub">가게마다 고를 수 있는 맛은 조금씩 달라요.</p>
            <div className="qn-lbl">시트 맛</div>
            <div className="chips wrap">{FLAVORS.map((f) => <button key={f.id} className={`chip ${a.flavor === f.id ? 'on' : ''}`} onClick={() => set({ flavor: f.id })}>{f.name}</button>)}</div>
            <div className="qn-lbl">예산</div>
            <div className="chips wrap">{BUDGETS_Q.map(([b, nm]) => <button key={nm} className={`chip ${String(a.budget) === String(b) ? 'on' : ''}`} onClick={() => set({ budget: b })}>{nm}</button>)}</div>
          </>)}
          {STEPS[step] === 'memo' && (<>
            <h2 className="qn-q">사장님께 더 전할 말이 있나요?</h2>
            <p className="qn-sub">없으면 비워 둬도 돼요.</p>
            <div className="chips wrap" style={{ marginBottom: 10 }}>{MEMO_CHIPS.map((c) => <button key={c} className="chip sm" onClick={() => set({ memo: a.memo.includes(c) ? a.memo : (a.memo ? `${a.memo}, ${c}` : c) })}>+ {c}</button>)}</div>
            <textarea className="inp" rows={3} maxLength={120} value={a.memo} onChange={(e) => set({ memo: e.target.value })} placeholder="예: 글씨는 진한 초코색으로 해 주세요" />
            <div className="qn-lbl">요청서 확인</div>
            <div className="qsum">
              {[['크기', `${sz.name} · ${sz.cm}cm`, 0], ['픽업', `${md(a.date)} ${a.time}`, 1], ['받을 곳', `${st.loc.label} · ${AREAS.find((x) => x[0] === a.km)?.[1]}`, 2], ['맛 · 예산', `${FLAVORS.find((f) => f.id === a.flavor)?.name} · ${BUDGETS_Q.find((b) => String(b[0]) === String(a.budget))?.[1]}`, 3]].map(([k, v, i]) => (
                <button key={k} onClick={() => go(i)}><span>{k}</span><b>{v}</b><Icon n="right" size="sm" /></button>
              ))}
              {d.text && <div><span>레터링</span><b>“{d.text}”</b></div>}
            </div>
          </>)}
        </div>
      </div>
      <div className="stickybar qn-bar">
        <button className="btn pri block" onClick={next}>{step < STEPS.length - 1 ? '다음' : n ? `비슷한 가게 ${n}곳에 견적 요청하기` : '받을 곳을 넓혀 주세요'}</button>
      </div>
      {sending && <QuoteSendMotion src={sending.src} shops={sending.shops} onDone={() => nav(`/c/quote/${sending.id}`, { replace: true })} />}
    </div>
  );
}

// ③ 받은 견적
const SORTS = [['sim', '비슷한 순'], ['price', '가격 낮은 순'], ['near', '가까운 순']];
const sorter = { sim: (a, b) => b.sim - a.sim, price: (a, b) => a.price - b.price, near: (a, b) => a.d - b.d };
const Av = ({ q, size = 48 }) => { const src = q.main || q.photos?.[0]; return <span className="qav" style={{ width: size, height: size }}>{src ? <img src={src} alt="" loading="lazy" /> : <Icon n="store" />}</span>; };
const Kind = ({ q }) => <span className={`qkind ${kindKey(q)}`}>{kindName(q)}</span>;

function SortChips({ sort, setSort }) {
  return <div className="qsort">{SORTS.map(([k, nm]) => <button key={k} className={`chip sm ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>{nm}</button>)}</div>;
}

// A 카드: 숨고처럼 가게 · 작품 사진 줄 · 금액
function ListA({ list, open, sort, setSort, chosen }) {
  return (<>
    <SortChips sort={sort} setSort={setSort} />
    {list.map((q) => (
      <button key={q.id} className={`qa ${chosen === q.id ? 'picked' : ''}`} onClick={() => open(q)}>
        <div className="qa-top">
          <Av q={q} />
          <span className="grow"><b>{q.name}</b><small>{fmtKm(q.d)} · {q.why[0] || q.gu}</small></span>
          <span className="qsim"><b>{q.sim}%</b><small>비슷해요</small></span>
        </div>
        {q.photos.length > 0 && <div className="qa-strip">{q.photos.slice(0, 4).map((p) => <img key={p} src={p} alt="" loading="lazy" />)}</div>}
        <div className="qa-bot"><Kind q={q} /><b>{won(q.price)}</b><Icon n="right" size="sm" /></div>
      </button>
    ))}
  </>);
}

// B 사진 넘기기: 가게 작품 사진을 크게, 내 케이크와 나란히
function ListB({ r, list, open, chosen }) {
  const [i, setI] = useState(0);
  const rail = useRef(null);
  const to = (k) => { const el = rail.current?.children[k]; if (el) rail.current.scrollTo({ left: el.offsetLeft - 16, behavior: 'smooth' }); };
  return (<>
    <div className="qb-rail" ref={rail} onScroll={(e) => { const w = e.currentTarget.firstElementChild?.offsetWidth || 1; setI(Math.round(e.currentTarget.scrollLeft / (w + 12))); }}>
      {list.map((q) => (
        <div key={q.id} className={`qb ${chosen === q.id ? 'picked' : ''}`}>
          <button className="qb-ph" onClick={() => open(q)}>
            {q.photos[0] ? <img src={q.photos[0]} alt={`${q.name} 작품`} loading="lazy" /> : <span className="qb-none"><Icon n="store" /></span>}
            <span className="qb-sim">비슷해요 {q.sim}%</span>
            <span className="qb-mine"><img src={r.src} alt="" /><small>내 케이크</small></span>
          </button>
          <div className="qb-body">
            <div className="row"><b className="grow">{q.name}</b><Kind q={q} /></div>
            <small>{fmtKm(q.d)} · {q.why[0] || q.gu}</small>
            <div className="qb-price">{won(q.price)}</div>
            <button className="btn pri block sm" onClick={() => open(q)}>견적 자세히 보기</button>
          </div>
        </div>
      ))}
    </div>
    {list.length > 1 && <div className="qb-dots">{list.map((q, k) => <i key={q.id} className={k === i ? 'on' : ''} />)}</div>}
    <div className="qb-list">
      {list.map((q, k) => <button key={q.id} className={k === i ? 'on' : ''} onClick={() => to(k)}><span className="grow">{q.name}</span><b>{won(q.price)}</b></button>)}
    </div>
  </>);
}

// C 비교 목록: 토스처럼 숫자를 크게, 비슷한 정도는 막대로
function ListC({ list, open, sort, setSort, chosen, waiting }) {
  const prices = list.map((q) => q.price);
  const best = [...list].sort(sorter.sim)[0];
  return (<>
    <h2 className="qc-title">{waiting ? `견적을 모으고 있어요` : `${list[0]?.kind === 'owner' && list.length === 1 ? '사장님 견적이' : `견적 ${list.length}개가`} 도착했어요`}</h2>
    {list.length > 0 && (
      <div className="qc-stats">
        <div><small>가장 낮은 금액</small><b>{won(Math.min(...prices))}</b></div>
        <div><small>평균</small><b>{won(Math.round(prices.reduce((x, y) => x + y, 0) / prices.length / 1000) * 1000)}</b></div>
        <div><small>가장 비슷한 곳</small><b>{best.sim}%</b></div>
      </div>
    )}
    <SortChips sort={sort} setSort={setSort} />
    <div className="qc-list">
      {list.map((q, k) => (
        <button key={q.id} className={`qc-row ${chosen === q.id ? 'picked' : ''}`} onClick={() => open(q)}>
          <span className="qc-rank">{k + 1}</span>
          <Av q={q} size={44} />
          <span className="grow qc-mid"><b>{q.name}</b><span className="qc-bar"><i style={{ width: `${q.sim}%` }} /></span><small>비슷해요 {q.sim}% · {fmtKm(q.d)}</small></span>
          <span className="qc-price"><b>{won(q.price)}</b><small>{kindName(q)}</small></span>
        </button>
      ))}
    </div>
  </>);
}

export function QuoteResults({ params, path }) {
  const st = useApp();
  const r = quoteById(st, params.id);
  const [sort, setSort] = useState('sim');
  const v = quoteVer(path);
  if (!r) return <div className="screen"><Header title="받은 견적" fallback="/c/orders" /><Empty icon="receipt">견적 요청을 찾을 수 없어요.<br />견적 요청은 이 기기에 최근 6개까지 남아요.</Empty></div>;
  const got = r.shops.filter((q) => q.state === 'arrived').sort(sorter[sort]);
  const wait = r.shops.filter((q) => q.state === 'wait');
  const no = r.shops.filter((q) => q.state === 'declined');
  const open = (q) => nav(`/c/quote/${r.id}/${encodeURIComponent(q.id)}`);
  const total = r.shops.length;
  const done = total - wait.length;
  const ListV = v === 'b' ? ListB : v === 'c' ? ListC : ListA;
  return (
    <div className={`screen qr qv-${v}`}>
      <Header title="받은 견적" fallback="/c/orders" />
      <div className="scroll" style={{ paddingBottom: 40 }}>
        <div className="qh">
          <img src={r.src} alt="" />
          <div className="grow">
            <b>{reqTitle(r)}</b>
            <small>{sizeLine(r.o.size)} · {md(r.o.date)} {r.o.time} 픽업</small>
            <small>{r.area.label} {r.area.km < 40 ? `${r.area.km}km 안` : '· 수원 전체'} · {r.budgetName}</small>
          </div>
        </div>
        <div className="qh-prog">
          <div className="seg">{r.shops.map((q) => <i key={q.id} className={q.state} />)}</div>
          <span>{wait.length ? `가게 ${total}곳 중 ${done}곳 답함` : `가게 ${total}곳 모두 답했어요`}</span>
        </div>
        {r.status === 'chosen' && (
          <button className="qchosen" onClick={() => nav(`/c/order/${r.orderId}`)}><Icon n="check" size="sm" /><span className="grow">{r.shops.find((q) => q.id === r.chosen)?.name}에 주문했어요</span><b>주문 보기 ›</b></button>
        )}
        <div className="qr-list">
          {got.length > 0 && <ListV r={r} list={got} open={open} sort={sort} setSort={setSort} chosen={r.chosen} waiting={wait.length > 0} />}
          {wait.map((q) => (
            <div key={q.id} className="qw">
              <Av q={q} size={40} />
              <span className="grow"><b>{q.name}</b><small className="qw-st">{q.kind === 'owner' ? <><AiOrb state="listening" size={20} />사장님 답을 기다리고 있어요</> : '가게 가격으로 견적을 계산하고 있어요'}</small></span>
              {q.kind === 'owner' ? <button className="btn xs line" onClick={() => { setState({ role: 'owner' }); nav(`/o/quote/${r.id}`); }}>사장님 화면</button> : <AiOrb state="solving" size={20} label="견적 계산 중" />}
            </div>
          ))}
          {no.length > 0 && (
            <div className="qx">
              <b>이번엔 어렵다고 한 가게 {no.length}곳</b>
              {no.map((q) => <div key={q.id}><span>{q.name}</span><small>{q.decline}</small></div>)}
            </div>
          )}
          <p className="qnote">‘예상 견적’은 아직 에이크에 입점하지 않은 가게의 공개 가격에 고른 옵션을 더해 계산한 금액이에요. 가격을 공개하지 않은 가게는 수원 평균으로 계산해 ‘평균가’로 적었어요. 실제 금액은 주문할 때 가게에서 정해요. 비슷한 정도는 가게 작품 사진의 색·크림·디자인과 가게 스타일로 계산했어요.</p>
        </div>
      </div>
    </div>
  );
}

// ④ 가게 견적 자세히 → 이 견적으로 주문
export function QuoteShop({ params }) {
  const st = useApp();
  const r = quoteById(st, params.id);
  const q = r?.shops.find((x) => x.id === params.shop);
  const [ask, setAsk] = useState(false);
  const [name, setName] = useState(st.me?.name || '');
  const [phone, setPhone] = useState(st.me?.phone || '');
  useEffect(() => { document.querySelector('.qd .scroll')?.scrollTo(0, 0); }, [params.shop]);
  if (!r || !q) return <div className="screen"><Header title="견적" fallback="/c/orders" /><Empty icon="receipt">견적을 찾을 수 없어요.</Empty></div>;
  const owner = q.kind === 'owner';
  const phoneOK = /^01\d-?\d{3,4}-?\d{4}$/.test(phone.trim());
  const order = () => {
    try { const o = chooseQuote(r.id, q.id, { name: name.trim(), phone: phone.trim() }); setAsk(false); nav(`/done/${o.id}`, { replace: true }); } catch (e) { toast(e.message || '주문하지 못했어요'); }
  };
  return (
    <div className="screen qd">
      <Header title={q.name} fallback={`/c/quote/${r.id}`} right={<span className={`qkind ${kindKey(q)}`} style={{ marginRight: 10 }}>{kindName(q)}</span>} />
      <div className="scroll" style={{ paddingBottom: 120 }}>
        <div className="qd-vs">
          <div className="qd-vsrow">
            <img src={r.src} alt="내가 만든 케이크" />
            {q.photos[0] ? <img src={q.photos[0]} alt={`${q.name} 작품`} /> : <span className="qb-none"><Icon n="store" /></span>}
            <span className="qd-sim"><b>{q.sim}%</b><small>비슷해요</small></span>
          </div>
          <div className="qd-vscap"><span>내 케이크 · AI</span><span>{q.name} 작품</span></div>
        </div>
        <div className="pad">
          <div className="qd-price">
            <small>{kindName(q)}</small>
            <b>{won(q.price)}</b>
            {!owner && q.hi > q.lo && <span>계산 범위 {range(q.lo, q.hi)}</span>}
          </div>
          {owner && q.msg && <div className="qd-msg"><b>사장님 메시지</b><p>{q.msg}</p>{q.pickup && <small>{q.pickup}</small>}</div>}
          <div className="qd-facts">
            <div><Icon n="calendar" size="sm" /><span>{md(r.o.date)} {r.o.time} 픽업</span></div>
            <div><Icon n="pin" size="sm" /><span>{q.gu ? `${q.gu} · ` : ''}{fmtKm(q.d)}</span><button className="linkbtn" onClick={() => nav(`/store/${encodeURIComponent(q.id)}`)}>가게 보기</button></div>
          </div>

          <div className="sec-t"><h3>왜 비슷한가요</h3></div>
          <div className="qd-why">{q.why.map((w) => <span key={w}><Icon n="check" size="sm" />{w}</span>)}</div>

          {q.photos.length > 1 && (<>
            <div className="sec-t"><h3>이 가게 작품</h3><span className="more">{q.photos.length}장</span></div>
            <div className="qd-grid">{q.photos.slice(0, 6).map((p) => <img key={p} src={p} alt="" loading="lazy" />)}</div>
            <p className="xs muted" style={{ marginTop: 6 }}>사진은 카카오맵 · 블로그에 올라온 이 가게 케이크예요.</p>
          </>)}

          <div className="sec-t"><h3>견적 내역</h3></div>
          <div className="qd-lines">
            {q.lines.map((l) => <div key={l.label}><span>{l.label}</span><b>{l.lo === l.hi ? won(l.lo) : `${won(l.lo)}~${won(l.hi)}`}</b></div>)}
            <div className="tot"><span>{owner ? '합계' : '합계 (예상)'}</span><b>{won(q.price)}</b></div>
          </div>
          {!owner && <div className="note" style={{ marginTop: 10 }}>{q.basis === 'bench' ? '이 가게는 가격을 공개하지 않아서 수원 가게 평균 가격으로 계산했어요.' : `${basisText(q.basis)}로 계산한 예상 견적이에요.`} 아직 에이크 입점 전인 가게라 실제 금액은 주문할 때 가게에서 정해요.</div>}
          {!owner && <button className="linkbtn" style={{ display: 'flex', margin: '12px auto 0' }} onClick={() => tryOwnerQuote(r.id, q.id)}><Icon n="swap" size="sm" />체험: 이 가게 사장님이 되어 견적 보내 보기</button>}
        </div>
      </div>
      <div className="stickybar">
        <button className="btn line" onClick={() => nav(`/c/ai/${encodeURIComponent(q.id)}`)}>물어보기</button>
        <button className="btn pri grow" disabled={r.status === 'chosen'} onClick={() => setAsk(true)}>{r.status === 'chosen' ? (r.chosen === q.id ? '이 견적으로 주문했어요' : '다른 가게에 주문했어요') : '이 견적으로 주문하기'}</button>
      </div>
      <Sheet open={ask} onClose={() => setAsk(false)} title="이 견적으로 주문할까요?"
        footer={<button className="btn pri block" disabled={!name.trim() || !phoneOK} onClick={order}>{!name.trim() ? '이름을 적어 주세요' : !phoneOK ? '연락처를 확인해 주세요' : `${won(q.price)}으로 주문서 보내기`}</button>}>
        <div className="qsum" style={{ marginTop: 0 }}>
          <div><span>가게</span><b>{q.name}</b></div>
          <div><span>{kindName(q)}</span><b>{won(q.price)}</b></div>
          <div><span>픽업</span><b>{md(r.o.date)} {r.o.time}</b></div>
          <div><span>크기</span><b>{sizeLine(r.o.size)}</b></div>
        </div>
        <div className="field" style={{ marginTop: 16 }}><label>이름</label><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="주문하는 분 이름" /></div>
        <div className="field"><label>연락처</label><input className="inp" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" /></div>
        <p className="xs muted">{q.partner || owner ? '주문서가 사장님께 바로 가요.' : '이 가게는 입점 전이라, 완성된 주문서를 가게 카톡·인스타로 보내 드려요.'}</p>
      </Sheet>
    </div>
  );
}
