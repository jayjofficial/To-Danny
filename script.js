(() => {
  const stage = document.getElementById('stage');
  const tableBg = document.getElementById('tableBg');
  const envelopeStage = document.querySelector('.envelope-stage');
  const envelopeTrigger = document.getElementById('envelopeTrigger');
  const envelope = document.getElementById('envelope');
  const waxSeal = document.getElementById('waxSeal');
  const letterStage = document.getElementById('letterStage');
  const letterPaper = document.getElementById('letterPaper');
  const foldBtn = document.getElementById('foldBtn');
  const shimmerLayer = document.getElementById('shimmerLayer');

  const apiBaseUrl = (window.LETTER_CONFIG?.apiBaseUrl || '').replace(/\/+$/, '');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let timers = [];
  let state = 'closed'; // 'closed' | 'opening' | 'open' | 'closing'
  let hasLoggedOpen = false;

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }

  function schedule(fn, ms) {
    const delay = prefersReducedMotion.matches ? Math.min(ms, 35) : ms;
    const id = window.setTimeout(fn, delay);
    timers.push(id);
  }

  function logEnvelopeOpen() {
    if (hasLoggedOpen || !apiBaseUrl) return;
    hasLoggedOpen = true;

    fetch(`${apiBaseUrl}/api/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referrer: document.referrer || undefined,
      }),
      keepalive: true,
    }).catch(() => {
      // Silently ignore network errors
    });
  }

  function spawnSealShimmer() {
    if (prefersReducedMotion.matches || !waxSeal || !shimmerLayer) return;

    const rect = waxSeal.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const count = 18;

    for (let i = 0; i < count; i += 1) {
      const mote = document.createElement('span');
      mote.className = 'shimmer-mote';

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const distance = 36 + Math.random() * 76;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - 18;
      const size = 3 + Math.random() * 4.2;
      const dur = 820 + Math.random() * 440;

      mote.style.left = `${originX}px`;
      mote.style.top = `${originY}px`;
      mote.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      mote.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      mote.style.setProperty('--size', `${size.toFixed(1)}px`);
      mote.style.setProperty('--dur', `${dur.toFixed(0)}ms`);

      shimmerLayer.appendChild(mote);
      window.setTimeout(() => mote.remove(), dur + 80);
    }
  }

  function openEnvelope() {
    if (state !== 'closed') return;
    clearTimers();
    state = 'opening';
    stage.dataset.state = 'opening';
    envelopeTrigger.setAttribute('aria-expanded', 'true');
    envelope.style.setProperty('--tilt-x', '0deg');
    envelope.style.setProperty('--tilt-y', '0deg');
    envelope.classList.remove('is-flap-closing');

    logEnvelopeOpen();

    // 1. Pick the envelope up off the sunlit oak table into reading view
    envelopeTrigger.classList.add('is-picked-up');
    tableBg?.classList.add('is-lifted');

    // 2. Release gold-accented crimson "J" wax seal once lifted in hand
    schedule(() => {
      envelope.classList.add('is-unsealed');
      spawnSealShimmer();
    }, 420);

    // 3. Swing top flap open with smooth 3D spring physics
    schedule(() => {
      envelope.classList.add('is-flap-open');
    }, 560);

    // 4. Move opened flap behind pocket at midpoint & slide folded packet up
    schedule(() => {
      envelope.classList.add('is-flap-behind');
      envelope.classList.add('is-slip-rising');
    }, 870);

    // 5. Bring folded tri-fold paper into reading position as envelope gently recedes
    schedule(() => {
      stage.dataset.state = 'unfolding';
      envelopeStage?.classList.add('is-receded');
      letterStage.classList.add('is-active');
      letterStage.setAttribute('aria-hidden', 'false');

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          letterPaper.classList.add('is-visible');
        });
      });
    }, 1220);

    // 6. Unfold Top third panel upward
    schedule(() => {
      letterPaper.classList.add('is-top-open');
    }, 1460);

    // 7. Unfold Bottom third panel downward
    schedule(() => {
      letterPaper.classList.add('is-bottom-open');
    }, 1740);

    // 8. Settle folds and reveal replay control
    schedule(() => {
      letterPaper.classList.add('is-settled');
      state = 'open';
      stage.dataset.state = 'open';
    }, 2440);
  }

  function closeEnvelope() {
    if (state !== 'open') return;
    clearTimers();
    state = 'closing';
    stage.dataset.state = 'closing';
    envelopeTrigger.setAttribute('aria-expanded', 'false');

    if (window.scrollY > 12) {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
      });
    }

    // 1. Fold Bottom third panel up first
    letterPaper.classList.remove('is-settled');
    letterPaper.classList.remove('is-bottom-open');

    // 2. Fold Top third panel back down over it
    schedule(() => {
      letterPaper.classList.remove('is-top-open');
    }, 240);

    // 3. Return folded packet toward the open envelope
    schedule(() => {
      letterPaper.classList.remove('is-visible');
      envelopeStage?.classList.remove('is-receded');
    }, 840);

    // 4. Tuck slip back inside pocket
    schedule(() => {
      letterStage.classList.remove('is-active');
      letterStage.setAttribute('aria-hidden', 'true');
      envelope.classList.remove('is-slip-rising');
    }, 1160);

    // 5. Swing top flap shut with reverse 3D physics
    schedule(() => {
      envelope.classList.remove('is-flap-behind');
      envelope.classList.remove('is-flap-open');
      envelope.classList.add('is-flap-closing');
    }, 1460);

    // 6. Re-press the crimson & gold "J" wax seal while still held up
    schedule(() => {
      envelope.classList.remove('is-flap-closing');
      envelope.classList.remove('is-unsealed');
    }, 2060);

    // 7. Gently set the sealed envelope back down onto the wooden table
    schedule(() => {
      envelopeTrigger.classList.remove('is-picked-up');
      tableBg?.classList.remove('is-lifted');
      state = 'closed';
      stage.dataset.state = 'closed';
      envelopeTrigger.focus({ preventScroll: true });
    }, 2380);
  }

  // Tap / click & keyboard triggers
  envelopeTrigger.addEventListener('click', openEnvelope);
  envelopeTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEnvelope();
    }
  });

  foldBtn.addEventListener('click', closeEnvelope);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state === 'open') {
      closeEnvelope();
    }
  });

  // Gentle tactile tilt on desktop mouse hover while closed
  envelopeTrigger.addEventListener('pointermove', (event) => {
    if (state !== 'closed' || event.pointerType !== 'mouse' || prefersReducedMotion.matches) {
      return;
    }

    const rect = envelopeTrigger.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;

    envelope.style.setProperty('--tilt-x', `${(-relY * 6).toFixed(2)}deg`);
    envelope.style.setProperty('--tilt-y', `${(relX * 7).toFixed(2)}deg`);
  });

  envelopeTrigger.addEventListener('pointerleave', () => {
    envelope.style.setProperty('--tilt-x', '0deg');
    envelope.style.setProperty('--tilt-y', '0deg');
  });
})();
