import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { paidTranscription, ProviderRejected } from '@/lib/aiBudget';
import { maxWaveSize, waveDuration } from '@/lib/voiceWave';

export const dynamic = 'force-dynamic';

function respond(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function groqKey() {
  if (process.env.AI_PAID_DISABLED === '1') return undefined;
  return process.env.GROQ_API_KEY?.trim() || process.env.GROQ?.trim();
}

export async function GET() {
  try {
    await requireUserId();
  } catch {
    return respond({ error: 'Unauthorized' }, 401);
  }
  return respond({ available: !!groqKey() });
}

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return respond({ error: 'Unauthorized' }, 401);
  }
  const key = groqKey();
  if (!key) return respond({ error: 'Voice service unavailable' }, 503);
  if (!req.body || req.headers.get('content-type') !== 'audio/wav')
    return respond({ error: 'Expected WAV audio' }, 415);

  if (Number(req.headers.get('content-length')) > maxWaveSize)
    return respond({ error: 'Recording too long' }, 413);
  const reader = req.body.getReader();
  const bytes = new Uint8Array(maxWaveSize);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > maxWaveSize) {
      await reader.cancel();
      return respond({ error: 'Recording too long' }, 413);
    }
    bytes.set(value, length);
    length += value.length;
  }
  const wave = bytes.subarray(0, length);
  const seconds = waveDuration(wave);
  if (!seconds) return respond({ error: 'Invalid or too short recording' }, 400);
  const result = await paidTranscription(userId, seconds, async () => {
    const body = new FormData();
    body.set('model', 'whisper-large-v3-turbo');
    body.set('file', new Blob([wave], { type: 'audio/wav' }), 'voice.wav');
    body.set('response_format', 'verbose_json');
    body.set('temperature', '0');
    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body,
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    });
    if ([400, 401, 403, 413, 415, 429].includes(response.status))
      throw new ProviderRejected();
    if (!response.ok) throw new Error('Transcription unavailable');
    const data = await response.json();
    if (data.segments?.length && data.segments.every((s: { no_speech_prob: number }) => s.no_speech_prob > 0.7))
      return '';
    return typeof data.text === 'string' ? data.text.trim() : '';
  });
  if (!result.ok) {
    if (result.reason === 'rate' || result.reason === 'limit')
      return NextResponse.json({ error: result.reason }, {
        status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' },
      });
    return respond({ error: result.reason }, 503);
  }
  if (!result.value) return respond({ error: 'No speech detected' }, 422);
  return respond({ text: result.value });
}
