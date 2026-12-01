import Icon from './Icon.jsx';
import { nav } from '../lib/router.js';
import { useApp } from '../lib/state.js';
import { unreadTotal } from '../lib/orders.js';

export default function TabBar({ tabs, current }) {
  return (
    <nav className={`tabbar${tabs.length >= 5 ? ' five' : ''}`}>
      {tabs.map((t) => {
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
      })}
    </nav>
  );
}
// 고객 하단 탭 5개. 사장님 탭(OWNER_TABS)과는 따로다.
// 홈 = 지도, 저장 = 하트한 가게·사진, 내 주변 = 예전 관심 › 내 근처, 마이 케이크 = 주문·대화, 내 계정 = 마이
export const CUSTOMER_TABS = [
  { path: '/c', icon: 'home', label: '홈', fillOn: false },
  { path: '/c/saved', icon: 'heart', label: '저장', coach: 'tab-saved' },
  { path: '/c/near', icon: 'pin', label: '내 주변', fillOn: false },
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
  return <TabBar tabs={CUSTOMER_TABS.map((t) => (t.path === '/c/orders' ? { ...t, badge: n } : t))} current={current} />;
}
export function OwnerTabBar({ current }) {
  const st = useApp();
  const n = unreadTotal(st, 'o');
  return <TabBar tabs={OWNER_TABS.map((t) => (t.path === '/o/orders' ? { ...t, badge: n } : t))} current={current} />;
}
