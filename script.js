// Show the measured pixel height of each div, and keep it updated
// when the viewport changes (resize, mobile address bar show/hide, rotation).

const units = document.querySelectorAll('.unit');

units.forEach((el) => {
  const size = document.createElement('span');
  size.className = 'size';
  el.appendChild(size);
});

function updateSizes() {
  units.forEach((el) => {
    const height = Math.round(el.getBoundingClientRect().height);
    el.querySelector('.size').textContent = `${height}px`;
  });
}

updateSizes();
window.addEventListener('resize', updateSizes);
window.visualViewport?.addEventListener('resize', updateSizes);
window.addEventListener('orientationchange', updateSizes);
