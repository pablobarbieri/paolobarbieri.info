(() => {
  const random = document.getElementById('symbol');
  random.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    random.setPointerCapture(event.pointerId);
    random.classList.add('pressed');
  });
  const release = () => random.classList.remove('pressed');
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    random.addEventListener(name, release);
  }
  window.addEventListener('blur', release);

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
