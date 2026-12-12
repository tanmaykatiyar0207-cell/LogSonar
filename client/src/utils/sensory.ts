let sharedAudioCtx: AudioContext | null = null;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function playSoftWaterDrop(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();

    // Gentle upward water droplet "bloop"
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function spawnRippleAndBubbles(x: number, y: number): void {
  const layer = document.getElementById('water-fx-layer');
  if (!layer) return;

  // Primary outer ripple
  const ripple = document.createElement('span');
  ripple.className = 'water-ripple';
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  layer.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 900);

  // Secondary concentric ripple
  const innerRipple = document.createElement('span');
  innerRipple.className = 'water-ripple-inner';
  innerRipple.style.left = `${x}px`;
  innerRipple.style.top = `${y}px`;
  layer.appendChild(innerRipple);
  window.setTimeout(() => innerRipple.remove(), 1020);

  // 5 glossy rising micro-bubbles
  for (let i = 0; i < 5; i++) {
    const bubble = document.createElement('span');
    bubble.className = 'click-bubble';
    const offsetX = (i - 2) * 14 + (Math.random() * 10 - 5);
    const size = 7 + ((i * 3) % 9);
    const drift = (i % 2 === 0 ? 1 : -1) * (6 + i * 2);
    bubble.style.left = `${x + offsetX}px`;
    bubble.style.top = `${y - 4}px`;
    bubble.style.width = `${size}px`;
    bubble.style.height = `${size}px`;
    bubble.style.setProperty('--drift-x', `${drift}px`);
    bubble.style.animationDelay = `${i * 40}ms`;
    layer.appendChild(bubble);
    window.setTimeout(() => bubble.remove(), 1150);
  }
}

export function triggerWaterFeedback(
  clientX: number,
  clientY: number,
  effectsEnabled: boolean,
  withAudioAndHaptics: boolean = true
): void {
  if (!effectsEnabled) return;

  if (withAudioAndHaptics) {
    playSoftWaterDrop();
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate(10);
      }
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  }

  if (!prefersReducedMotion() && clientX > 0 && clientY > 0) {
    spawnRippleAndBubbles(clientX, clientY);
  }
}
