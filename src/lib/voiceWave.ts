export const voiceSeconds = 30;
export const sampleRate = 16000;
const headerSize = 44;
export const maxWaveSize = headerSize + voiceSeconds * sampleRate * 2;

function header(size: number) {
  const view = new DataView(new ArrayBuffer(headerSize));
  view.setUint32(0, 0x52494646); // RIFF
  view.setUint32(4, size - 8, true);
  view.setUint32(8, 0x57415645); // WAVE
  view.setUint32(12, 0x666d7420); // fmt
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // linear PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461); // data
  view.setUint32(40, size - headerSize, true);
  return new Uint8Array(view.buffer);
}

export function encodeWave(samples: Float32Array) {
  const count = Math.min(samples.length, sampleRate * voiceSeconds);
  const bytes = new Uint8Array(headerSize + 2 * count);
  bytes.set(header(bytes.length));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < count; i++) {
    const sample = Math.min(1, Math.max(-1, samples[i]));
    view.setInt16(headerSize + 2 * i, Math.round(sample * 32767), true);
  }
  return bytes;
}

// Accept only the canonical fixed-rate format so the server can determine
// duration and reserve the cost before uploading anything for transcription.
export function waveDuration(bytes: Uint8Array) {
  if (bytes.length > maxWaveSize || bytes.length % 2 || bytes.length < headerSize + sampleRate) return 0;
  if (!header(bytes.length).every((byte, i) => byte === bytes[i])) return 0;
  return (bytes.length - headerSize) / (sampleRate * 2);
}
