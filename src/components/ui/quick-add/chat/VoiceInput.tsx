'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Keyboard, Mic, Square, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { needsKeyboardDictation } from './voiceSupport';
import useSWR from 'swr';
import { encodeWave, sampleRate, voiceSeconds } from '@/lib/voiceWave';
import { hapticSelect } from '@/lib/haptics';
import { playRecording } from '@/lib/catchSounds';
import s from './chat.module.css';

type BrowserDictation = {
  lang: string;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onspeechstart?: () => void;
  onspeechend?: () => void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: (event: { error: string }) => void;
};
type DictationConstructor = new () => BrowserDictation;

function browserDictation() {
  const browser = window as Window & {
    SpeechRecognition?: DictationConstructor;
    webkitSpeechRecognition?: DictationConstructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

async function transcribe(chunks: Blob[], signal: AbortSignal) {
  const audio = new Blob(chunks);
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await decoder.decodeAudioData(await audio.arrayBuffer());
  const samples = buffer.getChannelData(0);
  if (samples.length < sampleRate / 2 || !samples.some((v) => Math.abs(v) > 0.003))
    throw new Error('I couldn’t hear anything. Try speaking a little closer.');
  const response = await fetch('/api/chat/transcribe', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'audio/wav' },
    body: encodeWave(samples),
  });
  if (response.status === 429) throw new Error('Voice limit reached. You can still type your task.');
  if (response.status === 422) throw new Error('I couldn’t hear any words. Try again.');
  if (!response.ok) throw new Error('I couldn’t catch that. Try again or type your goal.');
  return (await response.json()).text as string;
}

type Session = {
  controller: AbortController;
  stop?: () => void;
  cancel?: () => void;
  stopMeter?: () => void;
  send: boolean;
  clock?: ReturnType<typeof setInterval>;
  limit?: ReturnType<typeof setTimeout>;
};

// Read the recording locally. Never route the mic to the speakers or open a second stream.
function followVoice(stream: MediaStream, paint: (level: number) => void) {
  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    source?.disconnect();
    void context?.close().catch(() => {});
  };
  try {
    context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    let woken = -Infinity;
    const wake = (now: number) => {
      if (!context || context.state === 'running' || now - woken < 400) return;
      woken = now;
      void context.resume().catch(() => {});
    };
    wake(performance.now());
    const samples = new Float32Array(analyser.fftSize);
    let level = 0;
    let previous = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - previous < 30) return;
      previous = now;
      wake(now);
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
      const rms = Math.sqrt(energy / samples.length);
      const target = Math.min(1, Math.sqrt(Math.max(0, rms - 0.009) * 9));
      // Fast attack for syllables, softer release between words.
      level += (target - level) * (target > level ? 0.8 : 0.28);
      paint(level);
    };
    frame = requestAnimationFrame(tick);
    return stop;
  } catch {
    // A WebView may allow recording without supporting live audio analysis.
    stop();
  }
}

function dispose(session: Session | null) {
  if (!session) return;
  session.controller.abort();
  clearInterval(session.clock);
  clearTimeout(session.limit);
  session.stopMeter?.();
  session.cancel?.();
}

type VoiceProps = {
  inline: boolean;
  disabled: boolean;
  active: boolean;
  onActive: (value: boolean) => void;
  onText: (text: string, send: boolean) => void;
  onError: (message: string) => void;
};

export function VoiceInput({ onKeyboard, ...props }: VoiceProps & { onKeyboard: () => void }) {
  // Avoid even mounting the recorder on older iOS builds. This covers both
  // getUserMedia and the SpeechRecognition fallback.
  if (typeof window !== 'undefined' && needsKeyboardDictation(
    Capacitor.getPlatform(), navigator.userAgent,
    (window as Window & { __frogressVoiceReady?: boolean }).__frogressVoiceReady,
  )) {
    return (
      <button
        type="button"
        className={s.primary}
        disabled={props.disabled}
        aria-label="Use iPhone keyboard dictation"
        onClick={onKeyboard}
      >
        <Keyboard size={21} />
      </button>
    );
  }
  return <Recorder {...props} />;
}

function Recorder({ inline, disabled, active, onActive, onText, onError }: VoiceProps) {
  const { data, isLoading } = useSWR('/api/chat/transcribe', async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return { available: false };
    return (await response.json()) as { available: boolean };
  }, { dedupingInterval: 60_000, revalidateOnFocus: false, shouldRetryOnError: false });
  const current = useRef<Session | null>(null);
  const frog = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<'starting' | 'listening' | 'reading'>('starting');
  const [elapsed, setElapsed] = useState(0);
  const remote = !!data?.available && typeof MediaRecorder !== 'undefined' &&
    typeof OfflineAudioContext !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  useEffect(() => {
    const clear = () => {
      const session = current.current;
      current.current = null;
      dispose(session);
      if (session) onActive(false);
    };
    const hide = () => { if (document.hidden) clear(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      clear();
    };
  }, [onActive]);

  function cancel() {
    const session = current.current;
    current.current = null;
    dispose(session);
    onActive(false);
  }
  function finish(session: Session, send: boolean) {
    if (current.current !== session || !session.stop) return;
    session.send = send;
    clearTimeout(session.limit);
    clearInterval(session.clock);
    session.stopMeter?.();
    session.stopMeter = undefined;
    setPhase('reading');
    playRecording(false);
    session.limit = setTimeout(() => {
      if (session !== current.current) return;
      cancel();
      onError('Voice took too long. Try again.');
    }, 20000);
    const stop = session.stop;
    session.stop = undefined;
    try {
      stop();
    } catch {
      cancel();
      onError('The microphone stopped. Please try again.');
    }
  }
  async function start() {
    if (current.current || disabled) return;
    const session: Session = { controller: new AbortController(), send: false };
    current.current = session;
    onError('');
    setElapsed(0);
    setPhase('starting');
    onActive(true);
    hapticSelect();
    playRecording(true);
    const fail = (message: string) => {
      if (session !== current.current) return;
      cancel();
      onError(message);
    };
    const complete = (text: string) => {
      if (session !== current.current) return;
      if (!text.trim()) return fail('I didn’t catch that. Try speaking again.');
      cancel();
      onText(text.trim(), session.send);
    };
    const animate = inline && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paint = (level: number) => {
      if (current.current !== session || !frog.current) return;
      const value = String(Math.round(level * 20) / 20);
      if (frog.current.style.getPropertyValue('--voice-level') !== value)
        frog.current.style.setProperty('--voice-level', value);
    };
    const denied = 'Allow microphone access in settings to record a task.';
    try {
      if (remote) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const release = () => stream.getTracks().forEach((track) => track.stop());
        if (session !== current.current) return release();
        session.cancel = release;
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => fail('Recording interrupted. Please try again.');
        recorder.onstop = () => {
          release();
          if (session !== current.current) return;
          if (session.stop) return fail('Recording interrupted. Please try again.');
          void transcribe(chunks, session.controller.signal).then(complete).catch((error) =>
            fail(error instanceof Error && error.name === 'Error' ? error.message : 'Couldn’t read this recording. Try again.'),
          );
        };
        session.stop = () => { if (recorder.state !== 'inactive') recorder.stop(); };
        recorder.start();
        if (animate) session.stopMeter = followVoice(stream, paint);
      } else {
        const Dictation = browserDictation();
        if (!Dictation) return fail('Voice input is unavailable here. Try keyboard dictation or type your task.');
        const recognition = new Dictation();
        recognition.lang = /^(he|iw)\b/i.test(navigator.language) ? 'he-IL' : 'en-US';
        recognition.continuous = true;
        let transcript = '';
        if (animate) {
          recognition.onspeechstart = () => paint(0.8);
          recognition.onspeechend = () => paint(0);
        }
        recognition.onresult = (event) => {
          transcript = Array.from(event.results, (result) => result[0].transcript).join(' ');
        };
        recognition.onerror = (event) => fail(event.error === 'not-allowed' ? denied : 'Dictation failed. Try again or type your task.');
        recognition.onend = () => complete(transcript);
        session.stop = () => recognition.stop();
        session.cancel = () => recognition.abort();
        recognition.start();
      }
      setPhase('listening');
      const started = Date.now();
      session.clock = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
      session.limit = setTimeout(() => finish(session, false), voiceSeconds * 1000);
    } catch (error) {
      fail(error instanceof Error && error.name === 'NotAllowedError' ? denied : 'Couldn’t start the microphone. Check your settings.');
    }
  }
  if (!active) return (
    <button
      type="button"
      className={s.primary}
      disabled={disabled || isLoading}
      data-waiting={(isLoading && !disabled) || undefined}
      aria-label={remote ? 'Record a voice message' : 'Dictate a task with your browser'}
      title={remote ? 'Record up to 30 seconds' : 'Use browser dictation'}
      onClick={start}
    >
      <Mic size={21} />
    </button>
  );
  return (
    <>
      <button type="button" onClick={cancel} aria-label="Cancel recording"><X size={20} /></button>
      <span className={s.voice} role="status">
        {phase === 'listening' ? (
          <>
            <i aria-hidden />
            {remote ? 'Recording' : 'Dictating'}
            <span role="timer">0:{String(elapsed).padStart(2, '0')}</span>
          </>
        ) : phase === 'starting' ? 'Starting mic…' : 'Writing that down…'}
      </span>
      {phase === 'listening' && (
        <>
          <button type="button" onClick={() => current.current && finish(current.current, false)}
            aria-label="Stop and review text" title="Stop and review text"><Square size={16} fill="currentColor" /></button>
          <button type="button" ref={frog} className={`${s.primary} ${s.speaking}`}
            onClick={() => current.current && finish(current.current, true)}
            aria-label="Send voice message" title="Send voice message">
            <span className={s.mouth} aria-hidden />
            <ArrowUp />
          </button>
        </>
      )}
    </>
  );
}
