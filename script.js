(() => {
  const stage = document.getElementById('stage');
  const envelopeTrigger = document.getElementById('envelopeTrigger');
  const envelope = document.getElementById('envelope');
  const waxSeal = document.getElementById('waxSeal');
  const letterPaper = document.getElementById('letterPaper');
  const foldBtn = document.getElementById('foldBtn');
  const shimmerLayer = document.getElementById('shimmerLayer');

  // Reply elements
  const replyToggleBtn = document.getElementById('replyToggleBtn');
  const replyForm = document.getElementById('replyForm');
  const replyAuthor = document.getElementById('replyAuthor');
  const replyMessage = document.getElementById('replyMessage');
  const replyCancelBtn = document.getElementById('replyCancelBtn');
  const replySubmitBtn = document.getElementById('replySubmitBtn');
  const replyStatus = document.getElementById('replyStatus');
  const repliesBlock = document.getElementById('repliesBlock');
  const repliesList = document.getElementById('repliesList');

  const apiBaseUrl = (window.LETTER_CONFIG?.apiBaseUrl || '').replace(/\/+$/, '');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let timers = [];
  let state = 'closed'; // 'closed' | 'opening' | 'open' | 'closing'
  let hasLoggedOpen = false;
  let hasLoadedReplies = false;

  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }

  function schedule(fn, ms) {
    const id = window.setTimeout(fn, prefersReducedMotion.matches ? Math.min(ms, 40) : ms);
    timers.push(id);
  }

  // =========================================================================
  // Open Tracking & Replies
  // =========================================================================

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

  function formatReplyDate(timestamp) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(timestamp));
    } catch {
      return '';
    }
  }

  function createReplyCard(reply) {
    const item = document.createElement('li');
    item.className = 'reply-card';

    const msg = document.createElement('p');
    msg.className = 'reply-card__message';
    msg.textContent = reply.message;

    const meta = document.createElement('div');
    meta.className = 'reply-card__meta';

    const author = document.createElement('span');
    author.className = 'reply-card__author';
    author.textContent = `— ${reply.authorName || 'Daniel'}`;

    const date = document.createElement('time');
    date.className = 'reply-card__date';
    if (reply.createdAt) {
      date.dateTime = new Date(reply.createdAt).toISOString();
      date.textContent = formatReplyDate(reply.createdAt);
    }

    meta.append(author, date);
    item.append(msg, meta);
    return item;
  }

  function renderReplies(replies) {
    if (!repliesBlock || !repliesList) return;
    repliesList.innerHTML = '';

    if (!Array.isArray(replies) || replies.length === 0) {
      repliesBlock.hidden = true;
      return;
    }

    replies.forEach((reply) => {
      repliesList.appendChild(createReplyCard(reply));
    });
    repliesBlock.hidden = false;
  }

  async function loadReplies() {
    if (hasLoadedReplies || !apiBaseUrl) return;
    hasLoadedReplies = true;

    try {
      const res = await fetch(`${apiBaseUrl}/api/replies`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const data = await res.json();
      renderReplies(data.replies);
    } catch {
      // Allow retry later if network/backend wasn't ready
      hasLoadedReplies = false;
    }
  }

  function setReplyStatus(text, tone = '') {
    if (!replyStatus) return;
    replyStatus.textContent = text;
    replyStatus.classList.remove('is-error', 'is-success');
    if (tone) {
      replyStatus.classList.add(tone);
    }
  }

  function setReplyFormVisible(visible) {
    if (!replyForm || !replyToggleBtn) return;
    replyForm.hidden = !visible;
    replyToggleBtn.setAttribute('aria-expanded', String(visible));
    if (visible) {
      setReplyStatus('');
      replyMessage?.focus();
    }
  }

  if (replyToggleBtn && replyForm) {
    replyToggleBtn.addEventListener('click', () => {
      setReplyFormVisible(replyForm.hidden);
    });
  }

  if (replyCancelBtn) {
    replyCancelBtn.addEventListener('click', () => {
      setReplyFormVisible(false);
    });
  }

  if (replyForm) {
    replyForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!apiBaseUrl) {
        setReplyStatus('Unable to send right now — please try again later.', 'is-error');
        return;
      }

      const message = (replyMessage?.value || '').trim();
      const authorName = (replyAuthor?.value || 'Daniel').trim() || 'Daniel';

      if (!message) {
        setReplyStatus('Please write a short note before sending.', 'is-error');
        replyMessage?.focus();
        return;
      }

      if (replySubmitBtn) replySubmitBtn.disabled = true;
      setReplyStatus('Sending your note...');

      try {
        const res = await fetch(`${apiBaseUrl}/api/replies`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ authorName, message }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not save your note right now.');
        }

        if (data.reply && repliesList && repliesBlock) {
          repliesList.appendChild(createReplyCard(data.reply));
          repliesBlock.hidden = false;
        }

        if (replyMessage) replyMessage.value = '';
        setReplyStatus('Your note has been tucked away safely.', 'is-success');

        window.setTimeout(() => {
          setReplyFormVisible(false);
        }, 1400);
      } catch (err) {
        const msg =
          err instanceof Error && err.message !== 'Failed to fetch'
            ? err.message
            : 'Could not reach the letterbox right now — please try again in a moment.';
        setReplyStatus(msg, 'is-error');
      } finally {
        if (replySubmitBtn) replySubmitBtn.disabled = false;
      }
    });
  }

  // =========================================================================
  // Envelope Unfolding Choreography
  // =========================================================================

  function spawnSealShimmer() {
    if (prefersReducedMotion.matches || !waxSeal || !shimmerLayer) return;

    const rect = waxSeal.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const count = 16;

    for (let i = 0; i < count; i += 1) {
      const mote = document.createElement('span');
      mote.className = 'shimmer-mote';

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const distance = 36 + Math.random() * 72;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - 18;
      const size = 3 + Math.random() * 4;
      const dur = 850 + Math.random() * 450;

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

    // Quietly log the open & load any existing replies in the background
    logEnvelopeOpen();
    loadReplies();

    // Step 1: Release the wax seal with a subtle warm shimmer
    envelope.classList.add('is-unsealed');
    spawnSealShimmer();

    // Step 2: Unfold the top flap 180deg
    schedule(() => {
      envelope.classList.add('is-flap-open');
    }, 180);

    // Step 3: Move opened flap behind pocket and slide the tucked letter up
    schedule(() => {
      envelope.classList.add('is-flap-behind');
      envelope.classList.add('is-slip-rising');
    }, 520);

    // Step 4: Full letter emerges and expands from inside the envelope
    schedule(() => {
      letterPaper.setAttribute('aria-hidden', 'false');
      letterPaper.classList.add('is-rising');
    }, 840);

    // Step 5: Letter unfolds completely into view
    schedule(() => {
      letterPaper.classList.remove('is-rising');
      letterPaper.classList.add('is-unfolded');
      state = 'open';
      stage.dataset.state = 'open';
    }, 1160);
  }

  function closeEnvelope() {
    if (state !== 'open') return;
    clearTimers();
    setReplyFormVisible(false);
    state = 'closing';
    stage.dataset.state = 'closing';
    envelopeTrigger.setAttribute('aria-expanded', 'false');

    // Step 1: Gently tuck the letter back down
    letterPaper.classList.remove('is-unfolded');
    letterPaper.classList.add('is-rising');

    schedule(() => {
      letterPaper.classList.remove('is-rising');
      letterPaper.setAttribute('aria-hidden', 'true');
      envelope.classList.remove('is-slip-rising');
    }, 360);

    // Step 2: Fold the top flap closed
    schedule(() => {
      envelope.classList.remove('is-flap-behind');
      envelope.classList.remove('is-flap-open');
    }, 680);

    // Step 3: Re-apply the wax seal
    schedule(() => {
      envelope.classList.remove('is-unsealed');
      state = 'closed';
      stage.dataset.state = 'closed';
      envelopeTrigger.focus({ preventScroll: true });
    }, 1220);
  }

  // Tap / click & keyboard interaction on the envelope
  envelopeTrigger.addEventListener('click', openEnvelope);
  envelopeTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEnvelope();
    }
  });

  // Fold & close button + Escape shortcut
  foldBtn.addEventListener('click', closeEnvelope);
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || state !== 'open') return;
    if (replyForm && !replyForm.hidden) {
      setReplyFormVisible(false);
      return;
    }
    closeEnvelope();
  });

  // Subtle tactile tilt while hovering over the resting closed envelope
  envelopeTrigger.addEventListener('pointermove', (event) => {
    if (state !== 'closed' || event.pointerType !== 'mouse' || prefersReducedMotion.matches) {
      return;
    }

    const rect = envelopeTrigger.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;

    const tiltY = (relX * 7).toFixed(2);
    const tiltX = (-relY * 6).toFixed(2);

    envelope.style.setProperty('--tilt-x', `${tiltX}deg`);
    envelope.style.setProperty('--tilt-y', `${tiltY}deg`);
  });

  envelopeTrigger.addEventListener('pointerleave', () => {
    envelope.style.setProperty('--tilt-x', '0deg');
    envelope.style.setProperty('--tilt-y', '0deg');
  });
})();
