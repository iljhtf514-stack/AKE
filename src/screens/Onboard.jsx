// 처음 화면(design/orbit): 로그인 → 취향 고르기 → 앱
// 로그인 화면 위쪽으로 가게 이름과 케이크 사진 카드가 떠오르고, 취향 화면은 케이크 종류를 동그란 사진 세 장 묶음으로 고른다.
// 서버 계정은 아직 없다. 이름·번호는 이 기기(localStorage)에만 저장하고 주문서에 자동으로 채운다.
import { useEffect, useMemo, useState } from 'react';
import { nav } from '../lib/router.js';
import { setState, useApp } from '../lib/state.js';
import { getStores, pinPrice } from '../lib/stores.js';
import { mainPhoto } from '../lib/shopPhotos.js';
import { Sheet, toast } from '../components/ui.jsx';
import { Candle, Logo } from '../components/Logo.jsx';
import Icon from '../components/Icon.jsx';
import { TASTES, tasteImg, tasteNames } from '../data/taste.js';

// 떠오르는 카드 자리: [왼쪽 %, 기울기, 크기, 시작 시점(한 바퀴 중 어디서 시작하는지 0~1)]
// 걸리는 시간을 같게 두고 시작 시점만 1/8씩 어긋나게 해서, 언제 봐도 위아래로 고르게 떠 있다
// (걸리는 시간은 orbit.css 의 --dur. '움직임 줄이기'를 켠 기기에서는 더 천천히 뜬다)
const LANES = [[3, -7, 1, 0], [58, 6, 0.94, 0.5], [31, -3, 1.04, 0.25], [64, 8, 0.9, 0.75], [8, 5, 0.92, 0.625], [44, -6, 0.98, 0.125], [67, -4, 0.88, 0.375], [20, 7, 0.9, 0.875]];

const afterLogin = (st) => (st.taste ? '/c' : '/taste');

export function Login() {
  const st = useApp();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(st.auth?.name || st.me?.name || '');
  const [phone, setPhone] = useState(st.auth?.phone || st.me?.phone || '');
  const [leaving, setLeaving] = useState(false);
  // 사진이 있는 수원 가게 가운데 여덟 곳 (가게 이름 · 대표 케이크 사진 · 구 · 1호 시작가)
  const cards = useMemo(() => {
    const list = getStores(st).filter((s) => !s.hidden && s.no != null && mainPhoto(s)).sort((a, b) => a.no - b.no);
    const step = Math.max(1, Math.floor(list.length / LANES.length));
    return LANES.map((_, i) => list[(i * step + 3) % Math.max(1, list.length)]).filter(Boolean);
  }, [st.partners, st.shop, st.found]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (path) => { setLeaving(true); setTimeout(() => nav(path, { replace: true }), 320); };
  const login = () => {
    const n = name.trim(), p = phone.trim();
    if (!n) { toast('이름을 적어 주세요'); return; }
    setState((s) => ({ ...s, auth: { name: n, phone: p, at: new Date().toISOString() }, me: { name: n, phone: p || s.me?.phone || '' }, role: 'customer', seenGuide: true }));
    setOpen(false);
    setTimeout(() => go(afterLogin(st)), 60);
  };
  const guest = () => { setState({ role: 'customer', seenGuide: true }); go(afterLogin(st)); };
  const cont = () => { if (st.role === 'owner') go(st.shop ? '/o' : '/o/setup'); else { setState({ role: 'customer', seenGuide: true }); go(afterLogin(st)); } };
  const owner = () => { setState({ role: 'owner' }); go(st.shop ? '/o' : '/o/setup'); };
  const logout = () => { setState({ auth: null }); toast('로그아웃했어요'); };
  return (
    <div className={`ob login screen fade ${leaving ? 'leaving' : ''}`}>
      <div className="ob-rise" aria-hidden="true">
        {cards.map((s, i) => {
          const [x, r, k, f] = LANES[i];
          const p = mainPhoto(s);
          return (
            <div key={s.id} className="ob-card" style={{ left: `${x}%`, '--r': `${r}deg`, '--k': k, '--f': f }}>
              <span className="ph"><img src={p.thumb} alt="" decoding="async" /></span>
              <b>{s.name}</b>
              <small>{[s.gu, pinPrice(s)].filter(Boolean).join(' · ')}</small>
            </div>
          );
        })}
      </div>
      <div className="ob-mark" aria-hidden="true"><Candle h={44} /></div>
      <div className="ob-copy">
        <Logo h={30} />
        {st.auth ? <h1>{st.auth.name}님,<br />다시 만나 반가워요</h1> : <h1>내 취향 케이크,<br />우리 동네에서</h1>}
        <p>가게를 찾고, 주문서 한 장으로 주문까지 끝내요.</p>
      </div>
      <div className="ob-btns">
        {st.auth ? (<>
          <button className="ob-btn white" onClick={cont}>계속하기</button>
          <button className="ob-btn glass" onClick={logout}>다른 이름으로 로그인</button>
        </>) : (<>
          <button className="ob-btn white" onClick={() => setOpen(true)}><Icon n="user" size="sm" />로그인하고 시작하기</button>
          <button className="ob-btn glass" onClick={guest}>로그인 없이 둘러보기</button>
        </>)}
        <button className="ob-link" onClick={owner}>케이크 가게 사장님이신가요? <b>가게 관리로 들어가기</b></button>
        <div className="ob-legal"><a href="#/privacy">개인정보처리방침</a> · <a href="#/terms">이용약관</a></div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="로그인">
        <div className="ob-form">
          <div className="field"><label htmlFor="ob-name">이름</label><input id="ob-name" className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 김지민" maxLength={12} autoComplete="name" /></div>
          <div className="field"><label htmlFor="ob-phone">휴대폰 번호 <span className="hint">(선택)</span></label><input id="ob-phone" className="inp" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d-]/g, ''))} placeholder="010-0000-0000" inputMode="tel" maxLength={13} autoComplete="tel" onKeyDown={(e) => { if (e.key === 'Enter') login(); }} /></div>
          <p className="ob-note">아직 서버 계정은 없어요. 이름과 번호는 이 기기에만 저장되고, 주문서를 쓸 때 자동으로 들어가요.</p>
          <button className="btn pri block" onClick={login}>로그인</button>
        </div>
      </Sheet>
    </div>
  );
}

// 취향 고르기: 케이크 종류마다 동그란 사진 세 장 묶음. 여러 개 고를 수 있고, 끝나면 고른 사진이 고리로 모였다가 앱으로 들어간다.
export function Taste() {
  const st = useApp();
  const [sel, setSel] = useState(st.taste || []);
  const [done, setDone] = useState(false);
  const toggle = (id) => setSel((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const enter = () => nav('/c', { replace: true });
  const again = st.taste != null; // 앱 안에서 '바꾸기'로 다시 들어온 경우
  const finish = (ids) => {
    setState({ taste: ids, role: 'customer', seenGuide: true });
    if (!ids.length) { enter(); return; }
    setDone(true);
  };
  const skip = () => { if (again) enter(); else finish([]); };
  useEffect(() => { if (!done) return undefined; const t = setTimeout(enter, 2300); return () => clearTimeout(t); }, [done]);
  const ring = useMemo(() => {
    const pics = sel.flatMap((id) => TASTES.find((t) => t.id === id)?.pics || []);
    const per = sel.length > 4 ? 2 : 3; // 많이 고르면 종류마다 두 장씩
    const use = sel.length > 4 ? sel.flatMap((id) => (TASTES.find((t) => t.id === id)?.pics || []).slice(0, per)) : pics;
    return use.slice(0, 12);
  }, [sel]);
  const who = st.auth?.name;
  return (
    <div className="ob taste screen fade">
      <div className="tz-head">
        <span className="tz-step">취향 고르기</span>
        <h1>어떤 케이크를 좋아하세요?</h1>
        <p>고른 취향에 맞는 가게부터 보여 드려요. 여러 개 골라도 돼요.</p>
      </div>
      <div className="tz-scroll">
        <div className="tz-grid">
          {TASTES.map((t, i) => {
            const on = sel.includes(t.id);
            return (
              <button key={t.id} className={`tz ${on ? 'on' : ''}`} style={{ '--glow': t.glow, '--d': `${-(i * 0.7)}s` }} onClick={() => toggle(t.id)} aria-pressed={on} aria-label={`${t.ko} ${on ? '고름' : '고르기'}`}>
                <span className="tri">
                  {t.pics.map((p, k) => <img key={p} className={`c${k}`} src={tasteImg(p)} alt="" loading={i < 4 ? 'eager' : 'lazy'} decoding="async" />)}
                  <i className="ck"><Icon n="check" size="sm" /></i>
                </span>
                <b>{t.ko}</b>
                <small>{t.en}</small>
              </button>
            );
          })}
        </div>
      </div>
      <div className="tz-bar">
        <button className="btn pri block" disabled={!sel.length} onClick={() => finish(sel)}>{sel.length ? `${sel.length}개 골랐어요 · 시작하기` : '좋아하는 케이크를 골라 주세요'}</button>
        <button className="tz-skip" onClick={skip}>{again ? '그대로 둘게요' : '나중에 고를게요'}</button>
      </div>
      {done && (
        <div className="tz-done" onClick={enter} role="button" aria-label="앱으로 들어가기">
          <div className="tz-ring" style={{ '--n': ring.length }}>
            {ring.map((p, i) => <img key={p} src={tasteImg(p)} alt="" style={{ '--i': i }} />)}
          </div>
          <div className="tz-sum">
            <b>{who ? `${who}님의 취향` : '내 취향'}</b>
            <p>{tasteNames(sel).join(' · ')}<br />케이크를 잘하는 가게부터 보여 드릴게요.</p>
          </div>
        </div>
      )}
    </div>
  );
}
