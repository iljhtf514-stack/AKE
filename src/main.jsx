import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './design.css';
import './quote.css';
import './fresh.css'; // design/fresh 시안: 맨 마지막에 읽어 앞의 색·모양을 덮는다

// design/fresh 시안 색: 기본 초록, 주소에 ?skin=pink 를 붙이면 분홍 (?skin=green 으로 되돌림, 이 기기에 기억)
try {
  const q = new URLSearchParams(location.search).get('skin');
  if (q) localStorage.setItem('ake-skin', q === 'pink' ? 'pink' : 'green');
  document.documentElement.dataset.skin = localStorage.getItem('ake-skin') || 'green';
} catch { document.documentElement.dataset.skin = 'green'; }

createRoot(document.getElementById('root')).render(<App />);

// 홈 화면에 설치한 앱처럼 동작. 이미 워커가 있으면 새 배포가 켜지는 즉시 한 번 새로고침한다.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    const had = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => reg.update()).catch(() => {});
  });
}
