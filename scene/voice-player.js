// Plays read-aloud lines from the server, one at a time.
//   VoicePlayer.create({ role: 'scene' | 'control', muted })
//   player.setSettings(voiceStatus)   from 'hello' / 'voice' messages
//   player.onSpeak(msg)               from 'speak' messages
// Only the page chosen as output plays (scene by default); the scene preview inside the
// control page is muted so the sound never plays twice.
(() => {
  const MAX_QUEUE = 6;

  function create({ role, muted = false }) {
    let settings = { on: false, output: 'scene', rate: 1 };
    let queue = [];
    let playing = false;
    let ctx = null;
    let gain = null;
    let thaiVoice = null;
    const state = { blocked: false, speaking: '', noThai: false };

    // Last-resort voice: prefer Microsoft female Thai voices (Premwadee/Achara in Edge,
    // Pattara built into Windows), then any Thai voice.
    const PREFER = [/Premwadee/i, /Achara/i, /Pattara/i, /Microsoft/i];
    const pickThai = () => {
      const voices = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter((v) => /^th/i.test(v.lang));
      thaiVoice = null;
      for (const re of PREFER) { thaiVoice = voices.find((v) => re.test(v.name)); if (thaiVoice) break; }
      thaiVoice = thaiVoice || voices[0] || null;
    };
    if (window.speechSynthesis) {
      pickThai();
      speechSynthesis.onvoiceschanged = pickThai;
    }

    // Browsers only allow sound after a click on the page; the first click unlocks it.
    const unlock = () => {
      state.blocked = false;
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
      next();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    const active = () => !muted && settings.on && settings.output === role;

    function onSpeak(msg) {
      if (!active()) return;
      queue.push(msg);
      // Too much waiting: drop the least important, oldest first.
      while (queue.length > MAX_QUEUE) {
        let low = 0;
        queue.forEach((q, i) => { if (q.prio < queue[low].prio) low = i; });
        queue.splice(low, 1);
      }
      next();
    }

    function done() {
      playing = false;
      state.speaking = '';
      setTimeout(next, 250);
    }

    function next() {
      if (playing || !queue.length || !active()) return;
      queue.sort((a, b) => b.prio - a.prio);
      const msg = queue.shift();
      playing = true;
      state.speaking = msg.text;
      // Safety: never wait more than 20 s for a line to finish.
      const guard = setTimeout(done, 20000);
      const finish = () => { clearTimeout(guard); done(); };
      if (msg.audio) playPcm(msg.audio, finish);
      else speakText(msg.text, finish);
    }

    function speakText(text, finish) {
      if (!window.speechSynthesis) { finish(); return; }
      // Without a Thai voice the browser falls back to its default (usually a male English
      // voice) and reads Thai as gibberish. Stay silent instead; the control page explains why.
      if (!thaiVoice) pickThai();
      if (!thaiVoice) { state.noThai = true; finish(); return; }
      state.noThai = false;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'th-TH';
      u.voice = thaiVoice;
      u.rate = settings.rate || 1;
      u.volume = settings.volume ?? 1;
      u.onend = finish;
      u.onerror = (e) => {
        if (e.error === 'not-allowed') state.blocked = true;
        finish();
      };
      speechSynthesis.speak(u);
    }

    function playPcm(audio, finish) {
      try {
        if (!ctx) {
          if (window.SceneAudio) {
            ctx = window.SceneAudio.ensure().ctx;
            gain = ctx.createGain();
            window.SceneAudio.connectNode(gain);
          } else {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            gain = ctx.createGain();
            gain.connect(ctx.destination);
          }
        }
        gain.gain.value = settings.volume ?? 1;
        if (ctx.state === 'suspended') { ctx.resume(); state.blocked = ctx.state === 'suspended'; }
        const bytes = Uint8Array.from(atob(audio.pcm16), (c) => c.charCodeAt(0));
        const samples = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
        const buf = ctx.createBuffer(1, samples.length, audio.rate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < samples.length; i++) ch[i] = samples[i] / 32768;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(gain);
        src.onended = finish;
        src.start();
      } catch {
        finish();
      }
    }

    return {
      state,
      hasThaiVoice: () => !!thaiVoice,
      thaiVoiceName: () => (thaiVoice ? thaiVoice.name : ''),
      setSettings(s) {
        settings = s;
        if (gain) gain.gain.value = s.volume ?? 1;
        if (!active()) { queue = []; if (window.speechSynthesis) speechSynthesis.cancel(); }
      },
      onSpeak,
    };
  }

  window.VoicePlayer = { create };
})();
