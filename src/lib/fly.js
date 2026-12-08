// 하트를 누르면 채워진 하트가 오른쪽 위 '저장' 하트 버튼으로 날아 들어간다 (저장한 것이 어디 모이는지 보여 주기)
// 화면에 [data-saved-target] 이 보일 때만 날아가고, 없으면 제자리에서 톡 튀고 사라진다.
const HEART = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor"><path d="M12 20.6s-7.6-4.6-9.4-9.2C1.3 8 3.3 4.6 6.7 4.6c2 0 3.6 1 4.5 2.4l.8 1.2.8-1.2c.9-1.4 2.5-2.4 4.5-2.4 3.4 0 5.4 3.4 4.1 6.8-1.8 4.6-9.4 9.2-9.4 9.2z"/></svg>';

export function flyHeart(fromEl) {
  const phone = document.querySelector('.phone');
  if (!phone || !fromEl || !phone.animate) return;
  const target = [...document.querySelectorAll('[data-saved-target]')].find((e) => e.offsetParent !== null);
  const pr = phone.getBoundingClientRect(), a = fromEl.getBoundingClientRect();
  const size = 30;
  const dot = document.createElement('div');
  dot.className = 'flyheart';
  dot.innerHTML = HEART;
  dot.style.left = `${a.left + a.width / 2 - pr.left - size / 2}px`;
  dot.style.top = `${a.top + a.height / 2 - pr.top - size / 2}px`;
  phone.appendChild(dot);
  if (!target) {
    dot.animate([{ transform: 'scale(0.6)', opacity: 1 }, { transform: 'translateY(-16px) scale(1.6)', opacity: 1, offset: 0.5 }, { transform: 'translateY(-34px) scale(1.2)', opacity: 0 }], { duration: 560, easing: 'ease-out' }).onfinish = () => dot.remove();
    return;
  }
  const b = target.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = dot.animate([
    { transform: 'translate(0, 0) scale(0.6)', opacity: 1 },
    { transform: 'translate(0, -16px) scale(1.7)', opacity: 1, offset: 0.2 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.5 - 46}px) scale(1.25)`, opacity: 1, offset: 0.62 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.4)`, opacity: 0.9 },
  ], { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' });
  anim.onfinish = () => {
    dot.remove();
    target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump');
  };
}
