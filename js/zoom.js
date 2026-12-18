(() => {
  const random = document.getElementById('symbol');
  let press = null;
  let position = null;
  let ignoreClick = false;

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

  // Touch scrolling stays native unless a stationary hold starts a drag.
  let touch = null;
  let holdTimer;

  function stopTouch(cancelled) {
    if (!touch) return;
    clearTimeout(holdTimer);
    ignoreClick = cancelled || touch.dragging;
    touch = null;
    random.classList.remove('pressed', 'dragging');
  }

  random.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || press) {
      stopTouch(true);
      return;
    }
    const point = event.touches[0];
    const rect = random.getBoundingClientRect();
    ignoreClick = false;
    touch = {
      id: point.identifier, startX: point.clientX, startY: point.clientY,
      x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
      dragging: false
    };
    random.classList.add('pressed');
    holdTimer = setTimeout(() => {
      touch.dragging = true;
      random.classList.add('dragging');
    }, 250);
  }, { passive: true });

  random.addEventListener('touchmove', event => {
    if (!touch) return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.identifier !== touch.id || !event.cancelable) {
      stopTouch(true);
      return;
    }
    const dx = point.clientX - touch.startX;
    const dy = point.clientY - touch.startY;
    if (!touch.dragging) {
      if (Math.hypot(dx, dy) >= 6) stopTouch(true);
      return;
    }
    event.preventDefault();
    place(touch.x + dx, touch.y + dy);
  }, { passive: false });

  random.addEventListener('touchend', event => {
    if (!touch) return;
    const point = event.changedTouches[0];
    const moved = Math.hypot(point.clientX - touch.startX, point.clientY - touch.startY) >= 6;
    if ((moved || touch.dragging) && event.cancelable) event.preventDefault();
    stopTouch(moved);
  }, { passive: false });
  random.addEventListener('touchcancel', () => stopTouch(true));
  window.addEventListener('blur', () => stopTouch(true));
  random.addEventListener('contextmenu', event => {
    if (touch) event.preventDefault();
  });

  random.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || touch) return;
    if (press || !event.isPrimary || event.button !== 0) return;
    const rect = random.getBoundingClientRect();
    ignoreClick = false;
    press = {
      id: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      x: rect.left + rect.width / 2, y: rect.top + rect.height / 2
    };
    random.setPointerCapture(press.id);
    random.classList.add('pressed');
  });

  function move(event) {
    if (!press || event.pointerId !== press.id) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    // Allow a slight movement when tapping, with a mouse.
    if (!ignoreClick && Math.hypot(dx, dy) < 5) return;
    ignoreClick = true;
    random.classList.add('dragging');
    place(press.x + dx, press.y + dy);
  }

  function release(event) {
    if (!press || (event.type !== 'blur' && event.pointerId !== press.id)) return;
    if (event.type === 'pointerup') move(event);
    else ignoreClick = true;
    press = null;
    random.classList.remove('pressed', 'dragging');
  }

  random.addEventListener('pointermove', move);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    random.addEventListener(name, release);
  }
  window.addEventListener('blur', release);
  window.addEventListener('resize', () => {
    if (position) place(position.x, position.y);
  });
  random.addEventListener('click', event => {
    // Browsers can dispatch a click after a captured drag. Keep keyboard activation.
    if (ignoreClick && event.detail !== 0) {
      event.preventDefault();
      return;
    }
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
