// Shared Web Audio mixer for the scene: routes both background music (<audio>) and
// AI voice (PCM AudioContext) into a single MediaStreamDestination so Electron's
// offscreen streamer can mux them into the RTMP live stream.
(() => {
  let ctx = null;
  let master = null;
  let dest = null;
  const attached = new WeakSet();
  const isStreamMode = new URLSearchParams(location.search).has('stream');

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      // In ?stream=1 (offscreen RTMP broadcast), keep local speakers silent so multiple
      // concurrent lives don't play over each other on the host machine.
      if (!isStreamMode) master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return { ctx, master, dest };
  }

  function attachElement(el) {
    if (!el || attached.has(el)) return;
    const { ctx: c, master: m } = ensure();
    try {
      const src = c.createMediaElementSource(el);
      src.connect(m);
      attached.add(el);
    } catch { /* element already routed */ }
  }

  function connectNode(node) {
    if (!node) return;
    const { master: m } = ensure();
    try { node.connect(m); } catch { /* ignore */ }
  }

  function getMediaStream() {
    return ensure().dest.stream;
  }

  window.SceneAudio = { ensure, attachElement, connectNode, getMediaStream, isStreamMode };
})();
