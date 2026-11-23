// Read a line aloud with the Gemini Live API (the same model as TestVoice). Live has its own
// quota, far above the 10 requests/day of the free TTS model. One short session per line:
// the model gets the text and is told to read it word for word, and we collect its audio.
import WebSocket from 'ws';

const URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const INSTRUCTION = [
  'คุณคือผู้ประกาศหญิงในไลฟ์สด หน้าที่เดียวคืออ่านข้อความที่ได้รับออกเสียงเป็นภาษาไทย',
  'อ่านตรงตามตัวอักษรทุกคำ ห้ามตอบกลับ ห้ามทักทาย ห้ามเติมหรือตัดคำ ห้ามแปล',
  'น้ำเสียงสดใส ร่าเริง เป็นกันเอง พูดกระชับ ไม่ลากเสียง',
].join(' ');

export function geminiLiveSpeak(text, { apiKey, model = 'gemini-3.1-flash-live-preview', voice = 'Kore', timeoutMs = 20000 }) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(URL, { headers: { 'x-goog-api-key': apiKey } });
    const chunks = [];
    let rate = 24000;
    let said = '';
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('Gemini Live ตอบช้าเกินไป')); }, timeoutMs);
    const end = (fn) => { clearTimeout(timer); try { ws.close(); } catch { /* already closed */ } fn(); };

    ws.on('open', () => {
      ws.send(JSON.stringify({
        setup: {
          model: `models/${model}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            temperature: 0.3,
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode: 'th-TH' },
          },
          systemInstruction: { parts: [{ text: INSTRUCTION }] },
          outputAudioTranscription: {},
        },
      }));
    });

    ws.on('message', (raw) => {
      let m;
      try { m = JSON.parse(raw.toString()); } catch { return; }
      if (m.setupComplete) {
        ws.send(JSON.stringify({ realtimeInput: { text: `อ่านข้อความนี้: ${text}` } }));
        return;
      }
      const sc = m.serverContent;
      if (!sc) return;
      for (const p of sc.modelTurn?.parts || []) {
        if (p.inlineData?.data) {
          chunks.push(Buffer.from(p.inlineData.data, 'base64'));
          const r = /rate=(\d+)/.exec(p.inlineData.mimeType || '');
          if (r) rate = Number(r[1]);
        }
      }
      if (sc.outputTranscription?.text) said += sc.outputTranscription.text;
      if (sc.turnComplete) {
        end(() => {
          const pcm = Buffer.concat(chunks);
          if (!pcm.length) reject(new Error('Gemini Live ไม่ส่งเสียงกลับมา'));
          else resolve({ pcm16: pcm.toString('base64'), rate, said });
        });
      }
    });

    ws.on('unexpected-response', (req, res) => end(() => reject(new Error(`${res.statusCode} เชื่อมต่อ Gemini Live ไม่ได้`))));
    ws.on('close', (code, reason) => {
      if (code !== 1000 && code !== 1005) end(() => reject(new Error(`${code === 1011 ? 429 : code} ${reason.toString().slice(0, 140)}`)));
    });
    ws.on('error', (e) => end(() => reject(e)));
  });
}
