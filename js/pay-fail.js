/* SONFORM Payment Failure Handler (Strict CSP compliant) */
(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const message = params.get('message');
  if (message) {
    document.getElementById('failMessage').textContent = message;
  }
  if (code) {
    const box = document.getElementById('failCodeBox');
    box.textContent = `오류 코드: ${code}`;
    box.style.display = 'inline-block';
  }
})();
