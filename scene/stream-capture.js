// Runs only when ?stream=1 (inside Electron's hidden offscreen capture window).
// Video is captured natively by Electron's offscreen `paint` event at 1080x1920;
// this script captures SceneAudio (music + AI voice) into an audio-only WebM
// stream and sends chunks to /stream-in so FFmpeg muxes audio + video to RTMP.
(() => {
  const params = new URLSearchParams(location.search);
  if (!params.has('stream')) return;

  const streamId = params.get('id') || 'default';
  if (!window.SceneAudio) return;

  function startCapture() {
    const { ctx, master } = window.SceneAudio.ensure();

    // Silent keepalive oscillator so the audio track never goes dry when neither
    // music nor voice is playing (prevents FFmpeg RTMP muxer from stalling).
    const osc = ctx.createOscillator();
    const silent = ctx.createGain();
    silent.gain.value = 0.00001;
    osc.connect(silent);
    silent.connect(master);
    osc.start();

    const audioStream = window.SceneAudio.getMediaStream();
    const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm'];
    const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const ws = new WebSocket(`ws://${location.host}/stream-in?id=${encodeURIComponent(streamId)}`);
    ws.binaryType = 'arraybuffer';

    let recorder = null;
    ws.onopen = () => {
      recorder = new MediaRecorder(audioStream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 128_000,
      });
      recorder.ondataavailable = async (e) => {
        if (e.data && e.data.size > 0 && ws.readyState === 1) {
          ws.send(await e.data.arrayBuffer());
        }
      };
      recorder.start(100);
    };

    ws.onclose = () => {
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* ignore */ }
      }
    };
  }

  if (document.readyState === 'complete') setTimeout(startCapture, 300);
  else window.addEventListener('load', () => setTimeout(startCapture, 300));
})();
