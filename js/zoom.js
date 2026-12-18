(() => {
  const random = document.getElementById('symbol');
  const HOLD_MS = 400;
  const TOUCH_SLOP = 5;
  const MOUSE_SLOP = 5;
  let position = null;
  let gesture = null;
  let allowClick = false;

  function place(x, y) {
    const { width, height } = random.getBoundingClientRect();
    const clamp = (center, size, limit) =>
      Math.max(size / 2, Math.min(center, limit - size / 2));
    position = {
      x: clamp(x, width, document.documentElement.clientWidth),
      y: clamp(y, height, window.innerHeight)
    };
    random.style.left = position.x + 'px';
    random.style.top = position.y + 'px';
  }

  function begin(kind, id, point) {
    const rect = random.getBoundingClientRect();
    allowClick = false;
    gesture = {
      kind, id, phase: 'pending', startY: window.scrollY,
      left: point.clientX, top: point.clientY,
      x: rect.left + rect.width / 2, y: rect.top + rect.height / 2
    };
    random.classList.add('pressed');
  }

  function finish(tap = false) {
    if (!gesture) return;
    clearTimeout(gesture.timer);
    allowClick = tap && gesture.phase === 'pending';
    gesture = null;
    random.classList.remove('pressed', 'dragging');
  }

  function distance(point) {
    return Math.hypot(point.clientX - gesture.left, point.clientY - gesture.top);
  }

  function drag(point) {
    gesture.phase = 'dragging';
    random.classList.add('dragging');
    place(gesture.x + point.clientX - gesture.left, gesture.y + point.clientY - gesture.top);
  }

  // A swipe belongs to the page for the whole gesture. Only a stationary
  // hold can claim touch movement, before native scrolling starts.
  random.addEventListener('touchstart', event => {
    if (gesture || event.touches.length !== 1) return finish();
    const point = event.touches[0];
    begin('touch', point.identifier, point);
    gesture.timer = setTimeout(() => {
      if (window.scrollY !== gesture.startY) return finish();
      gesture.phase = 'armed';
      random.classList.add('dragging');
    }, HOLD_MS);
  }, { passive: true });

  document.addEventListener('touchstart', event => {
    if (gesture && event.touches.length > 1) finish();
  }, { passive: true, capture: true });

  random.addEventListener('touchmove', event => {
    if (gesture?.kind !== 'touch') return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.identifier !== gesture.id ||
        !event.cancelable || window.scrollY !== gesture.startY) return finish();
    if (gesture.phase === 'pending') {
      if (distance(point) >= TOUCH_SLOP) finish();
      return;
    }
    event.preventDefault();
    if (gesture.phase === 'dragging' || distance(point) >= TOUCH_SLOP) drag(point);
  }, { passive: false });

  random.addEventListener('touchend', event => {
    if (gesture?.kind !== 'touch') return;
    const point = event.changedTouches[0];
    const tap = gesture.phase === 'pending' && point.identifier === gesture.id &&
      distance(point) < TOUCH_SLOP && window.scrollY === gesture.startY;
    if (!tap && event.cancelable) event.preventDefault();
    finish(tap);
  }, { passive: false });
  random.addEventListener('touchcancel', () => finish());
  random.addEventListener('contextmenu', event => {
    if (gesture?.kind === 'touch') event.preventDefault();
  });

  // Mouse dragging has no delay. Never handle a touch a second time.
  random.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || gesture || !event.isPrimary || event.button !== 0) return;
    begin('pointer', event.pointerId, event);
    random.setPointerCapture(event.pointerId);
  });
  function pointerMove(event) {
    if (gesture?.kind !== 'pointer' || gesture.id !== event.pointerId) return;
    if (gesture.phase === 'dragging' || distance(event) >= MOUSE_SLOP) drag(event);
  }
  random.addEventListener('pointermove', pointerMove);
  random.addEventListener('pointerup', event => {
    if (gesture?.kind !== 'pointer' || gesture.id !== event.pointerId) return;
    pointerMove(event);
    finish(true);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    random.addEventListener(name, event => {
      if (gesture?.kind === 'pointer' && gesture.id === event.pointerId) finish();
    });
  }

  window.addEventListener('scroll', () => {
    if (gesture && window.scrollY !== gesture.startY) finish();
  }, { passive: true });
  window.addEventListener('blur', () => finish());
  window.addEventListener('resize', () => {
    if (position) place(position.x, position.y);
  });
  random.addEventListener('click', event => {
    // A native click can follow a drag. Only allow a confirmed tap or keyboard activation.
    if (!allowClick && event.detail !== 0) {
      event.preventDefault();
      return;
    }
    allowClick = false;
    fillGallery();
  });

  const gallery = document.getElementById('gallery');
  const dialog = document.getElementById('zoom');
  const image = dialog.querySelector('img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let thumb, closing = false;

  function animateZoom(out) {
    const start = getComputedStyle(image).transform;
    image.getAnimations().forEach(animation => animation.cancel());
    const from = thumb.getBoundingClientRect();
    const to = image.getBoundingClientRect();
    const dx = from.left - to.left + (from.width - to.width) / 2;
    const dy = from.top - to.top + (from.height - to.height) / 2;
    const small = 'translate(' + dx + 'px,' + dy + 'px) scale(' + from.width / to.width + ')';
    return image.animate({
      transform: out ? [start, small] : [small, 'none']
    }, {
      duration: reduced.matches ? 0 : (out ? 310 : 420),
      easing: 'cubic-bezier(.22,.75,.22,1)',
      fill: 'forwards'
    });
  }

  gallery.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || dialog.open) return;
    thumb = button.querySelector('img');
    if (!thumb.naturalWidth) return;
    image.src = thumb.currentSrc || thumb.src;
    image.style.setProperty('--ratio', thumb.naturalWidth / thumb.naturalHeight);
    dialog.showModal();
    thumb.style.visibility = 'hidden';
    dialog.getBoundingClientRect();
    dialog.classList.remove('fade');
    animateZoom(false);
  });

  function closeZoom() {
    if (!dialog.open || closing) return;
    closing = true;
    dialog.classList.add('fade');
    const animation = animateZoom(true);
    animation.onfinish = () => {
      animation.cancel();
      thumb.style.visibility = '';
      dialog.close();
      image.removeAttribute('src');
      closing = false;
    };
  }
  dialog.addEventListener('click', closeZoom);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeZoom();
  });
})();
