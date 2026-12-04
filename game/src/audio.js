// Sound, made in code: a few short WebAudio tones, no audio files and no
// network. The game plays fine with sound off; the first user gesture wakes
// the audio context, as browsers require.

let context = null;
let muted = false;

/** Create (or reuse) the audio context after a user gesture. */
export function ensureAudio() {
  if (!context) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) context = new AudioContext();
    } catch {
      context = null;
    }
  }
  if (context && context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

/** Toggle the mute; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Play one short tone: a frequency, a length and a quiet gain. */
function tone(frequency, seconds, gain, type) {
  if (muted || !context) return;
  try {
    const oscillator = context.createOscillator();
    const amp = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.value = frequency;
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
    oscillator.connect(amp);
    amp.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + seconds);
  } catch {
    // Sound is garnish; a failure here never stops the game.
  }
}

/** A soft blip when a scan locks on. */
export function playScanTick() {
  tone(880, 0.08, 0.05, 'sine');
}

/** A rising two-note chime when a discovery lands. */
export function playDiscovery() {
  tone(523.25, 0.16, 0.07, 'triangle');
  setTimeout(() => tone(783.99, 0.28, 0.07, 'triangle'), 110);
}

/** A low thud when the mission ends. */
export function playEnd() {
  tone(196, 0.5, 0.08, 'sawtooth');
}
