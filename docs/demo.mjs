/* global document, matchMedia, IntersectionObserver */
const video = document.querySelector('video');
const buttons = document.querySelectorAll('.choices button');
const captions = [
  document.querySelector('figcaption').textContent,
  '“Give this a modern dark theme.”',
  '“Download this article as a Markdown file.”',
];

function selectDemo(index) {
  const choice = buttons[index];
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
  video.src = 'demo/' + choice.dataset.file + '.mp4';
  video.setAttribute('aria-label', choice.innerText);
  document.querySelector('figcaption').textContent = captions[index];
  video.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
}

buttons.forEach((button, index) => button.addEventListener('click', () => selectDemo(index)));
document.querySelector('.art').addEventListener('click', () => selectDemo(0));

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      if (!video.currentTime) video.play().catch(() => {});
      observer.disconnect();
    }
  }, { threshold: 0.5 });
  observer.observe(video);
}
