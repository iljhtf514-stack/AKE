import Icon from './Icon.jsx';
import { nav } from '../lib/router.js';
import { useApp } from '../lib/state.js';
import { unreadTotal } from '../lib/orders.js';

// 손님 하단 바(12/09 준희): 피드 · 만들기 · [가운데 큰 지도] · 마이 케이크 · 내 계정.
// 지도(/c)가 앱의 홈이라 가운데 큰 동그라미로 올렸고, '저장'은 탭에서 빼서 화면 머리 오른쪽 위 하트(SavedButton)로 옮겼다.
const goMap = () => { const here = location.hash.replace(/^#/, '').split('?')[0]; if (here !== '/c') nav('/c', { replace: true }); };

export default function TabBar({ tabs, current, center = false }) {
  const btn = (t) => {
    const on = current === t.path;
    return (
      <button key={t.path} className={on ? 'on' : ''} data-coach={t.coach} onClick={() => {
        // 같은 주소면 그대로 두고, 피드처럼 이 탭 아래 다른 화면이면 탭의 첫 화면으로 돌아간다
        const here = location.hash.replace(/^#/, '').split('?')[0];
        if (here !== t.path) nav(t.path, { replace: true });
      }} aria-label={t.label}>
        <Icon n={t.icon} fill={on && t.fillOn !== false} />
        {t.label}
        {t.badge ? <span className="badge">{t.badge}</span> : null}
      </button>
    );
  };
  return (
    <nav className={`tabbar${tabs.length >= 5 ? ' five' : ''}${center ? ' withplus' : ''}`}>
      {center ? [...tabs.slice(0, 2).map(btn), <button key="map" className={`tabplus tabmap${current === '/c' ? ' on' : ''}`} onClick={goMap} aria-label="지도에서 케이크 가게 찾기"><span><Icon n="map" /></span>지도</button>, ...tabs.slice(2).map(btn)] : tabs.map(btn)}
    </nav>
  );
}
// 고객 하단 탭 4개 + 가운데 지도. 사장님 탭(OWNER_TABS)과는 따로다.
// 피드 = 가까운 가게 사진, 만들기 = AI로 케이크 만들고 견적 받기, 마이 케이크 = 주문·대화, 내 계정 = 마이
export const CUSTOMER_TABS = [
  { path: '/c/feed', icon: 'grid', label: '피드', fillOn: false },
  { path: '/c/make', icon: 'sparkle', label: '만들기', fillOn: false },
  { path: '/c/orders', icon: 'cake', label: '마이 케이크', fillOn: false },
  { path: '/c/my', icon: 'user', label: '내 계정' },
];
export const OWNER_TABS = [
  { path: '/o', icon: 'home', label: '오늘' },
  { path: '/o/orders', icon: 'chat', label: '주문·대화' },
  { path: '/o/sales', icon: 'chart', label: '매출·장부', fillOn: false },
  { path: '/o/shop', icon: 'store', label: '내 가게', fillOn: false },
];
// 탭바 (새 소식이 있는 주문 수를 숫자로 표시)
export function CustomerTabBar({ current }) {
  const st = useApp();
  const n = unreadTotal(st, 'c');
  return <TabBar tabs={CUSTOMER_TABS.map((t) => (t.path === '/c/orders' ? { ...t, badge: n } : t))} current={current} center />;
}
export function OwnerTabBar({ current }) {
  const st = useApp();
  const n = unreadTotal(st, 'o');
  return <TabBar tabs={OWNER_TABS.map((t) => (t.path === '/o/orders' ? { ...t, badge: n } : t))} current={current} />;
}

// 저장(관심) 버튼: 화면 머리 오른쪽 위. 사진·가게의 하트를 누르면 하트가 이 버튼으로 날아 들어온다(lib/fly.js).
export function SavedButton() {
  const st = useApp();
  const likes = (st.likes || []).length, n = likes + (st.favs || []).length;
  return (
    <button className="savedbtn" data-saved-target="1" onClick={() => nav(likes ? '/c/saved?tab=photo' : '/c/saved')} aria-label={`저장한 사진과 가게${n ? ` ${n}개` : ''}`}>
      <Icon n="heart" fill={n > 0} />{n > 0 && <i>{n > 99 ? '99+' : n}</i>}
    </button>
  );
}
