// Reads facts aloud with the device's own voice. Nothing is recorded and nothing is sent by this page; some browsers use a voice of their maker's over the internet.
const synth = globalThis.speechSynthesis;

const many = (n, one) => `${n} ${one}${/^1$/.test(n) ? '' : 's'}`;
/** Short forms written out, the way they are said. */
export function spoken(s) {
  const N = '([\\d.,]+)\\s?', to = (re, f) => { s = s.replace(re, f); }; to(/\u00a0/g, ' '); to(/(^|[\s(])[−-](?=\d)/g, '$1minus '); to(/m\/s²/g, 'metres per second squared'); to(/km\/s\b/g, 'kilometres per second'); to(/km\/h\b/g, 'kilometres per hour'); to(/ × /g, ' by '); to(/\bkm\b/g, 'kilometres'); to(/°C/g, ' degrees Celsius'); to(/°/g, ' degrees');
  to(new RegExp(N + 'h\\b', 'g'), (_, n) => many(n, 'hour')); to(new RegExp(N + 'min\\b', 'g'), (_, n) => many(n, 'minute')); to(new RegExp(N + 's\\b', 'g'), (_, n) => many(n, 'second')); to(/(\d) m\b/g, '$1 metres'); return s.replace(/\s+/g, ' ').trim();
}
/** The English voice of this device: its own first choice, then a British or an Australian one. */
function voice() { const all = synth.getVoices().filter(v => /^en\b/i.test(v.lang.replace('_', '-'))), like = re => all.find(v => re.test(v.lang)); return all.find(v => v.default) ?? like(/GB/i) ?? like(/AU/i) ?? all[0] ?? null; }

export const reader = {
  able: !!synth && typeof SpeechSynthesisUtterance === 'function', turn: 0, onend: null,
  /** starts, ends: called when the voice begins and when it is done or stopped; fails: when this device has no voice. */
  read(lines, { starts, ends, fails }) {
    this.stop(); const turn = ++this.turn, parts = lines.flatMap(l => spoken(l).match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*\s*/g) ?? []).map(p => p.trim()).filter(Boolean); this.onend = ends; let begun = false;      // sentence by sentence: some browsers fall silent in the middle of anything longer than 15 seconds
    const say = i => {
      if (turn !== this.turn) return; if (i >= parts.length) { this.stop(); return; } const u = this.now = new SpeechSynthesisUtterance(parts[i]), v = voice(); if (v) u.voice = v; u.lang = v?.lang ?? 'en-GB'; u.rate = .96;
      u.onstart = () => { if (turn === this.turn && !begun) { begun = true; starts?.(); } }; u.onend = () => say(i + 1); u.onerror = e => { if (turn !== this.turn || e.error === 'interrupted' || e.error === 'canceled') return; this.stop(); fails?.(); }; synth.speak(u);
    };
    say(0); setTimeout(() => { if (turn === this.turn && !begun && !synth.speaking) { this.stop(); fails?.(); } }, 4000);
  },
  stop() { this.turn++; if (!this.able) return; synth.cancel(); this.now = null; const f = this.onend; this.onend = null; f?.(); },
};
if (reader.able) { synth.getVoices(); addEventListener('pagehide', () => reader.stop()); document.addEventListener('visibilitychange', () => { if (document.hidden) reader.stop(); }); }
