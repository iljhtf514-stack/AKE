// 견적 요청 (feature/quote): 숨고처럼 조건을 적으면 비슷한 근처 가게를 고르고, 가짜 견적을 받아 본다.
import { useMemo, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { HomeButton } from '../../components/Logo.jsx';
import { CustomerTabBar } from '../../components/TabBar.jsx';
import { useApp, setState } from '../../lib/state.js';
import { nav } from '../../lib/router.js';
import { getStores, distKm, fmtKm, headlinePrice, keywordsOf } from '../../lib/stores.js';
import { photosOf } from '../../lib/shopPhotos.js';
import { range } from '../../lib/util.js';

const TYPES = [['lettering', '레터링'], ['character', '캐릭터'], ['flower', '플라워'], ['photo', '포토'], ['rice', '떡케이크'], ['custom', '기타']];
const SIZES = [['mini', '미니'], ['h1', '1호'], ['h2', '2호'], ['h3', '3호']];
const OCCASIONS = ['생일', '기념일', '졸업·입학', '돌잔치', '답례', '기타'];
const BUDGETS = [[30000, 39999, '3만원대'], [40000, 49999, '4만원대'], [50000, 59999, '5만원대'], [60000, 120000, '6만원 이상']];
const TYPE_NAME = Object.fromEntries(TYPES);

function Screen({ title, children, tab = '/c/my' }) {
  return (
    <div className="screen fade">
      <div className="apphdr">
        <HomeButton />
        <button className="ib" onClick={() => history.length > 1 ? history.back() : nav('/c/feed')} aria-label="뒤로"><Icon n="back" /></button>
        <h1>{title}</h1>
      </div>
      {children}
      <CustomerTabBar current={tab} />
    </div>
  );
}

function overlap(lo, hi, a, b) {
  if (lo == null || a == null) return false;
  const top = hi == null ? lo : hi;
  const bot = b == null ? a : b;
  return lo <= bot && a <= top;
}

export function matchQuote(stores, req, loc) {
  return stores.filter((s) => s.lat != null && !s.hidden).map((s) => {
    const d = distKm(loc, s);
    const styles = s.styles || [];
    const typeName = TYPE_NAME[req.type] || '커스텀';
    const typeHit = req.type === 'custom' ? styles.length > 0 : styles.includes(req.type);
    const tags = [...new Set([...keywordsOf(s, 6), ...String(s.tags || '').split(/[,，·]/).map((t) => t.trim()).filter(Boolean)])];
    const tagHit = tags.some((t) => t.includes(typeName) || (req.occasion && t.includes(req.occasion)));
    const photos = photosOf(s).filter((p) => p.cake);
    const hp = headlinePrice(s);
    const priceHit = !!(hp && overlap(hp.lo, hp.hi, req.budgetLo, req.budgetHi));
    const near = Math.exp(-d / 3);
    const score = (typeHit ? 0.45 : 0.05) + (tagHit ? 0.12 : 0) + Math.min(photos.length, 8) * 0.015 + (priceHit ? 0.2 : 0) + 0.18 * near;
    const why = [];
    if (typeHit) why.push(`${typeName} 카테고리`);
    if (tagHit) why.push(`태그 ${tags.find((t) => t.includes(typeName) || t.includes(req.occasion))}`);
    if (photos.length) why.push(`포트폴리오 ${photos.length}장`);
    if (priceHit) why.push(`${req.budgetName} 예산`);
    else if (hp) why.push(`가격 ${range(hp.lo, hp.hi, true)}`);
    why.push(fmtKm(d));
    return { s, d, hp, score, why };
  }).filter((r) => r.score >= 0.25).sort((a, b) => b.score - a.score || a.d - b.d).slice(0, 12);
}

function mockReplies(rows, req) {
  const lines = ['문구까지 포함해 이 금액에 가능해요.', '장식은 간단하게 하면 이 가격이에요.', '그날 오후에 픽업할 수 있어요.'];
  const when = ['요청한 날 가능', '전날까지 주문하면 가능', '오후 3시 이후 픽업'];
  return rows.slice(0, 3).map((r, i) => {
    const mid = req.budgetLo + (req.budgetHi - req.budgetLo) * (0.35 + i * 0.2);
    return {
      id: `qr-${req.id}-${r.s.id}`,
      storeId: r.s.id,
      storeName: r.s.name,
      price: Math.round(mid / 1000) * 1000,
      message: lines[i % lines.length],
      pickup: when[i % when.length],
      at: new Date().toISOString(),
    };
  });
}

export function QuoteForm() {
  const st = useApp();
  const [type, setType] = useState('lettering');
  const [size, setSize] = useState('h1');
  const [occasion, setOccasion] = useState('생일');
  const [budget, setBudget] = useState(1);
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState('');
  const [bLo, bHi, bName] = BUDGETS[budget];
  const submit = () => {
    if (!date) return;
    const req = {
      id: `q-${Date.now()}`, type, size, occasion, budgetLo: bLo, budgetHi: bHi, budgetName: bName,
      date, notes: notes.trim(), photo, at: new Date().toISOString(),
    };
    setState((s) => ({ ...s, quoteDraft: req, quotes: [req, ...(s.quotes || [])].slice(0, 20) }));
    nav('/c/quote/match');
  };
  return (
    <Screen title="견적 요청">
      <div className="scroll pad with-tab">
        <p className="small muted" style={{ marginTop: 0 }}>원하는 케이크를 적으면, 작품이 비슷한 근처 가게에 견적을 물어봐요.</p>
        <div className="lbl">케이크 종류</div>
        <div className="chips wrap">{TYPES.map(([id, name]) => <button key={id} className={`chip ${type === id ? 'on' : ''}`} onClick={() => setType(id)}>{name}</button>)}</div>
        <div className="lbl">크기</div>
        <div className="chips wrap">{SIZES.map(([id, name]) => <button key={id} className={`chip ${size === id ? 'on' : ''}`} onClick={() => setSize(id)}>{name}</button>)}</div>
        <div className="lbl">기념일</div>
        <div className="chips wrap">{OCCASIONS.map((name) => <button key={name} className={`chip ${occasion === name ? 'on' : ''}`} onClick={() => setOccasion(name)}>{name}</button>)}</div>
        <div className="lbl">예산</div>
        <div className="chips wrap">{BUDGETS.map((b, i) => <button key={b[2]} className={`chip ${budget === i ? 'on' : ''}`} onClick={() => setBudget(i)}>{b[2]}</button>)}</div>
        <div className="lbl">픽업 날짜</div>
        <input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="lbl">참고 사진 (선택)</div>
        {photo ? <img src={photo} alt="" className="qref" /> : null}
        <label className="btn line sm">{photo ? '사진 바꾸기' : '사진 넣기'}<input type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => setPhoto(String(r.result || ''));
          r.readAsDataURL(f);
        }} /></label>
        <div className="lbl">요청 메모</div>
        <textarea className="inp" style={{ minHeight: 88, paddingTop: 12 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="문구, 색, 빼고 싶은 재료" />
        <button className="btn pri block" style={{ marginTop: 16 }} disabled={!date} onClick={submit}>{date ? '맞는 가게 보기' : '픽업 날짜를 골라 주세요'}</button>
        {(st.quoteInbox || []).length > 0 && <button className="btn line block" style={{ marginTop: 8 }} onClick={() => nav('/c/quote/inbox')}>받은 견적 {(st.quoteInbox || []).length}건</button>}
      </div>
    </Screen>
  );
}

export function QuoteMatch() {
  const st = useApp();
  const req = st.quoteDraft;
  const stores = getStores(st);
  const rows = useMemo(() => (req ? matchQuote(stores, req, st.loc) : []), [req, stores.length, st.loc.lat, st.loc.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!req) return <Screen title="견적 요청"><div className="scroll pad with-tab"><button className="btn pri" onClick={() => nav('/c/quote')}>견적 조건 적기</button></div></Screen>;
  const send = () => {
    const replies = mockReplies(rows, req);
    setState((s) => ({ ...s, quoteInbox: [...replies, ...(s.quoteInbox || [])].slice(0, 30) }));
    nav('/c/quote/inbox');
  };
  return (
    <Screen title="맞는 가게">
      <div className="scroll pad with-tab">
        <p className="small muted" style={{ marginTop: 0 }}>{TYPE_NAME[req.type]} · {SIZES.find((x) => x[0] === req.size)?.[1]} · {req.occasion} · {req.budgetName} · {req.date}</p>
        {rows.length === 0 && <p>조건에 가까운 가게가 없어요. 예산을 넓혀 보세요.</p>}
        {rows.map((r) => (
          <button key={r.s.id} className="qmatch" onClick={() => nav(`/store/${r.s.id}`)}>
            <b>{r.s.name}</b>
            <span className="sg-pr">{r.hp ? range(r.hp.lo, r.hp.hi, true) : '가격 정보 없음'}</span>
            <small>{r.why.join(' · ')}</small>
          </button>
        ))}
        {rows.length > 0 && <button className="btn pri block" style={{ marginTop: 8 }} onClick={send}>가까운 {Math.min(3, rows.length)}곳에 견적 받기</button>}
      </div>
    </Screen>
  );
}

export function QuoteInbox() {
  const st = useApp();
  const list = st.quoteInbox || [];
  return (
    <Screen title="받은 견적">
      <div className="scroll pad with-tab">
        {list.length === 0 && <p className="small muted">아직 온 견적이 없어요. 조건을 적고 가게에 보내 보세요.</p>}
        {list.map((r) => (
          <div key={r.id} className="qmatch">
            <button className="kmlink" onClick={() => nav(`/store/${r.storeId}`)}>{r.storeName}</button>
            <b className="qprice">{range(r.price, r.price, true)}</b>
            <p>{r.message}</p>
            <small>픽업 {r.pickup}</small>
          </div>
        ))}
        <button className="btn line block" onClick={() => nav('/c/quote')}>새 견적 요청</button>
      </div>
    </Screen>
  );
}
