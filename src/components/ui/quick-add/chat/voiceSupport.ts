// A WebView can expose recording APIs even when using them would terminate
// the host app. Also recognize our iOS shell before the bridge is available.
export function needsKeyboardDictation(platform: string, userAgent: string, voiceReady?: boolean) {
  const iosShell = platform === 'ios' ||
    (userAgent.includes('FrogressApp') && /iPhone|iPad|iPod|Macintosh/i.test(userAgent));
  return iosShell && voiceReady !== true;
}
