// Makes a card swipeable. opts: { right: {label, run}, left: {label, run} }
// Vertical scrolling still works (touch-action: pan-y on .swipe).
export function swipeable(card, opts) {
  card.classList.add('swipe');
  const bg = document.createElement('div'); bg.className = 'swipe-bg';
  const wrap = document.createElement('div'); wrap.className = 'swipe-wrap';
  let x0 = 0, y0 = 0, dx = 0, active = false, locked = null, id = null;
  const set = (x, anim) => { card.style.transition = anim ? 'transform .2s' : 'none'; card.style.transform = `translateX(${x}px)`; };
  card.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, textarea, select, audio')) return;
    active = true; locked = null; x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId;
  });
  card.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== id) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (locked === 'x') card.setPointerCapture(id);
    }
    if (locked !== 'x') return;
    dx = mx;
    if ((dx > 0 && !opts.right) || (dx < 0 && !opts.left)) dx = dx / 6;
    const side = dx > 0 ? opts.right : opts.left;
    bg.textContent = side ? side.label : '';
    bg.className = 'swipe-bg ' + (dx > 0 ? 'go-right' : 'go-left');
    bg.classList.toggle('armed', Math.abs(dx) > card.offsetWidth * 0.3);
    set(dx);
  });
  const end = () => {
    if (!active) return; active = false;
    const side = dx > 0 ? opts.right : opts.left;
    if (locked === 'x' && side && Math.abs(dx) > card.offsetWidth * 0.3) {
      set(Math.sign(dx) * card.offsetWidth * 1.1, true);
      card.dataset.swiped = '1';
      setTimeout(() => side.run(), 180);
    } else set(0, true);
    if (locked === 'x') { card.dataset.justSwiped = '1'; setTimeout(() => delete card.dataset.justSwiped, 50); }
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
  // Stop click firing after a swipe
  card.addEventListener('click', (e) => { if (card.dataset.justSwiped) { e.stopPropagation(); e.preventDefault(); } }, true);
  wrap.append(bg, card);
  return wrap;
}
