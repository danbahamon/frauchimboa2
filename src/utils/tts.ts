let muted = false;

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isTtsMuted(): boolean {
  return muted;
}

export function setTtsMuted(value: boolean): void {
  muted = value;
  if (muted) {
    stopSpeaking();
  }
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

function pickGermanVoice(): SpeechSynthesisVoice | null {
  if (!isTtsSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === 'de-de') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('de')) ??
    null
  );
}

export function speakGerman(text: string, rate = 0.95): void {
  if (muted || !isTtsSupported()) return;
  const cleaned = text.replace(/_+/g, ' ... ').trim();
  if (!cleaned) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'de-DE';
    utterance.rate = rate;
    const voice = pickGermanVoice();
    if (voice) {
      utterance.voice = voice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore browser autoplay/speech errors
  }
}
