// Plays the live's background music on the page chosen as sound output (same setting as the
// read-aloud voice), and lowers it while the voice is speaking.
//   MusicPlayer.create({ role, muted, send, voiceState })
//   player.setMusic(status)   from 'hello' / 'music' messages
//   player.setOutput(output)  'scene' | 'control', from the voice settings
(() => {
  const DUCK = 0.3; // music volume while a line is being read

  function create({ role, muted = false, send, voiceState }) {
    const audio = new Audio();
    audio.preload = 'auto';
    let st = null, output = 'scene', seq = -1, level = 0;
    const state = { blocked: false };
    const active = () => !muted && output === role;

    function apply() {
      if (!st || !active()) { audio.pause(); return; }
      const tr = st.tracks[st.current];
      if (!tr) { audio.pause(); return; }
      if (st.seq !== seq) {
        seq = st.seq;
        audio.src = tr.src || `/music/${encodeURIComponent(tr.file)}`;
      }
      if (st.playing) {
        if (window.SceneAudio) window.SceneAudio.attachElement(audio);
        audio.play().then(() => { state.blocked = false; }).catch(() => { state.blocked = true; });
      } else audio.pause();
    }

    audio.addEventListener('ended', () => send({ cmd: 'music', action: 'ended', seq }));
    // A file that cannot be played: skip to the next one instead of going silent.
    audio.addEventListener('error', () => { if (st && st.playing && active()) send({ cmd: 'music', action: 'ended', seq }); });

    // Smooth volume, ducked while the voice speaks.
    setInterval(() => {
      const target = st ? st.volume * (voiceState && voiceState.speaking ? DUCK : 1) : 0;
      level += (target - level) * 0.25;
      audio.volume = Math.min(1, Math.max(0, level));
    }, 50);

    // Browsers allow sound only after a click; retry on the first one.
    const unlock = () => { if (state.blocked) apply(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    return {
      state,
      audio,
      setMusic(s) { st = s; apply(); },
      setOutput(o) { if (o !== output) { output = o; seq = -1; apply(); } },
    };
  }

  window.MusicPlayer = { create };
})();
