// 주문이 들어온 곳 (11/29 준희 추가): 카톡 · 인스타 · 에이크 · 문자 · 전화를 작은 로고로 + 대화 링크가 있으면 눌러서 바로 열기
// 주문 목록(사장님 주문·대화)과 종이 주문서 '받은 곳'에 쓴다.
import Icon from './Icon.jsx';

export const VIA = {
  kakao: { name: '카톡', icon: 'chat' },
  insta: { name: '인스타', icon: 'insta' },
  ake: { name: '에이크', icon: null },
  sms: { name: '문자', icon: 'chat' },
  phone: { name: '전화', icon: 'phone' },
  etc: { name: '기타', icon: 'dots' },
};
export const VIA_IDS = ['kakao', 'insta', 'ake', 'sms', 'phone', 'etc'];
// 예전 주문은 via가 없으니 들어온 방법으로 짐작: 카톡 붙여넣기 → 카톡, 캡처 → 카톡, 그 밖(앱 주문서) → 에이크
export const viaOf = (o) => o?.via || (o?.src === 'kakao' || o?.src === 'photo' ? 'kakao' : 'ake');

export default function SrcBadge({ order, label = true }) {
  const id = viaOf(order);
  const v = VIA[id] || VIA.etc;
  const inner = (<>
    <i>{v.icon ? <Icon n={v.icon} size="sm" /> : <img loading="lazy" decoding="async" src="./brand/candle.webp" alt="" />}</i>
    {label && <span>{v.name}{order?.byCard ? ' 카드' : ''}</span>}
  </>);
  if (order?.viaLink) return <a className={`viab ${id}`} href={order.viaLink} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title={`${v.name} 대화 열기`}>{inner}<Icon n="ext" size="sm" /></a>;
  return <span className={`viab ${id}`} title={`${v.name}에서 받은 주문`}>{inner}</span>;
}
