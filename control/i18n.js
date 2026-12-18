(() => {
  const STORAGE_KEY = 'ttlive90_ui_lang';

  const DICT = {
    'แผงควบคุมฉาก': 'Scene Control Panel',
    'กำลังเชื่อมต่อ…': 'Connecting…',
    'ใส่ใน TikTok LIVE Studio': 'OBS / TikTok LIVE Studio URL',
    'เพิ่มแหล่งภาพแบบ Link ขนาด 1080×1920 แล้วใส่': 'Add a 1080×1920 Link/Browser source and paste:',
    'ก๊อป': 'Copy',
    'โหมดไลฟ์ในตัว (Offscreen · ไม่ต้องเปิด LIVE Studio)': 'Built-in Offscreen Stream (No LIVE Studio Required)',
    'เข้าสู่ระบบ TikTok': 'Sign in to TikTok',
    'ออกจากระบบ': 'Sign Out',
    'ยังไม่ได้เข้าสู่ระบบ': 'Not signed in',
    'สร้างห้องอัตโนมัติ (จากบัญชี TikTok)': 'Auto-create room (from TikTok account)',
    'ใส่ RTMP เอง': 'Custom RTMP',
    'ชื่อไลฟ์': 'Stream Title',
    '🔴 เริ่มไลฟ์สด (Offscreen)': '🔴 Go Live (Offscreen)',
    '⏹ หยุดไลฟ์': '⏹ Stop Live',
    'พร้อมใช้งาน': 'Ready',
    'จับภาพฉาก 1080×1920 + เสียงเพลง + เสียง AI แบบซ่อนหน้าต่างยิงเข้า RTMP โดยตรง · แนะนำใช้เสียง Google Gemini หรือ Microsoft Azure เพื่อให้เสียงพากย์เข้าสตรีม': 'Captures the 1080×1920 scene + music + AI voice offscreen directly to RTMP. Google Gemini or Microsoft Azure voices are recommended.',
    'ต่อไลฟ์ TikTok ของคุณ': 'Connect to Your TikTok Live',
    'เชื่อมต่อ': 'Connect',
    'ตัดการเชื่อมต่อ': 'Disconnect',
    'ยังไม่ได้เชื่อมต่อ': 'Disconnected',
    'แสดงรูปโปรไฟล์ของคนดูในฉาก (ปิดได้ถ้าไม่อยากให้รูปคนดูขึ้นจอ)': 'Show viewer profile avatars in the scene (disable to hide avatars)',
    'คอมเมนต์สดจากไลฟ์': 'Live Stream Comments',
    'ยังไม่มีข้อมูลจากไลฟ์': 'No live events yet',
    'เปิดไลฟ์ในแอป TikTok หรือ LIVE Studio ก่อน แล้วค่อยกดเชื่อมต่อ · คอมเมนต์ หัวใจ ของขวัญ และคนเข้าห้อง จะขึ้นในฉากพร้อมรูปโปรไฟล์ · ใช้ร่วมกับผู้ชมจำลองได้ แต่ตอนไลฟ์จริงควรปิดผู้ชมจำลอง': 'Start your TikTok Live first, then click Connect. Comments, likes, gifts, and joins appear in the scene. Disable simulated viewers during real streams.',
    'ขนาดฉากบนจอ': 'Scene Resolution',
    'กว้าง': 'Width',
    'สูง': 'Height',
    'เต็มหน้าต่าง (อัตโนมัติ)': 'Fit Window (Auto)',
    'ธีม': 'Theme',
    'ตั้งฉากนี้เป็นค่าเริ่มต้น': 'Set as Default Scene',
    'ดูตัวอย่างทุกธีม': 'Preview All Themes',
    'เปลี่ยนได้ระหว่างไลฟ์ ฉากเปลี่ยนทันที คะแนนรอบนี้จะเริ่มใหม่ และคนดูต้องเลือกฝั่งใหม่ (คนดูและยอดทั้งไลฟ์ยังอยู่) ·': 'Switchable live: scene changes immediately, current round resets while total viewers and stream stats remain.',
    'จำนวน Top ที่ได้ขึ้นเวที K-POP': 'Top Supporters on K-POP Stage',
    'ระดับเสียงในไลฟ์': 'Stream Audio Levels',
    '🗣 เสียง AI': '🗣 AI Voice',
    '🎵 เสียงเพลง': '🎵 Background Music',
    'ปรับแยกกันได้ ฉากที่อยู่ใน LIVE Studio เปลี่ยนตามทันที · ตอน AI พูด เพลงจะเบาลงเหลือ 30% ของระดับที่ตั้งไว้ แล้วกลับขึ้นเอง': 'Adjustable independently in real time. Music automatically ducks to 30% while AI is speaking.',
    'ให้ AI พูดเข้าไลฟ์': 'Speak via AI on Stream',
    'ส่งให้ AI อ่าน': 'Send to AI Voice',
    'อ่านก่อนคิวอื่นทุกอย่าง (คอมเมนต์ ขอบคุณของขวัญ) · สูงสุด 200 ตัวอักษร': 'Prioritized ahead of comments and gift thank-yous (max 200 characters).',
    'เสียงอ่าน': 'Voice Engine',
    'ทดสอบเสียง': 'Test Voice',
    'ลำดับเสียง': 'Voice Priority',
    'อัตโนมัติ: Google → Microsoft → เครื่อง': 'Auto: Google → Microsoft → Local',
    'Microsoft → เครื่อง': 'Microsoft → Local',
    'เสียงในเครื่องเท่านั้น': 'Local System Voice Only',
    'เสียง Google': 'Google Voice',
    'เสียง Microsoft': 'Microsoft Voice',
    'เล่นเสียงที่': 'Audio Output',
    'ฉาก (LIVE Studio)': 'Scene (LIVE Studio)',
    'หน้านี้': 'This Panel',
    'ความเร็ว': 'Speed',
    'เพลงในไลฟ์': 'Stream Music Playlist',
    '▶ เล่น': '▶ Play',
    'วน': 'Loop',
    'ทั้งหมด': 'All',
    'เพลงเดียว': 'Single',
    'สุ่ม': 'Shuffle',
    'เพิ่มไฟล์เพลง': 'Add Audio Files',
    '▶ เล่นจากลิงก์': '▶ Play URL',
    'ดาวน์โหลดจาก YouTube': 'Download from YouTube',
    'สูงสุด 10 เพลง · ระหว่างเสียงอ่านพูด เพลงจะเบาลงเอง · เพลงเล่นที่เดียวกับเสียงอ่าน (ตั้งใน "เสียงอ่าน → เล่นเสียงที่") · ⚠ ใช้เฉพาะเพลงที่มีสิทธิ์ใช้ (เพลงตัวเอง, ฟรีลิขสิทธิ์, Creative Commons) เพลงติดลิขสิทธิ์อาจทำให้ TikTok ปิดเสียงหรือจำกัดไลฟ์ และการดาวน์โหลดจาก YouTube ต้องเป็นไปตามเงื่อนไขของ YouTube': 'Up to 10 tracks; music auto-ducks during AI speech. Use only royalty-free or licensed audio.',
    'แบบตัวละคร': 'Avatar Style',
    'ดูตัวอย่างทุกแบบ': 'Preview All Avatars',
    'เปลี่ยนได้ระหว่างไลฟ์ ตัวละครทุกตัวในฉากเปลี่ยนตามทันที ·': 'Switchable live: all scene avatars update immediately.',
    'ผู้ชมจำลอง': 'Simulated Viewers',
    'เริ่ม': 'Start',
    'ความคึกคัก': 'Activity Level',
    'ทดสอบเป็นคนดูเอง': 'Simulate Viewer Action',
    'ชื่อ': 'Name',
    'ส่ง': 'Send',
    'ทดสอบทุกขั้น (1 → 299)': 'Test All Tiers (1 → 299)',
    'ทดสอบมิเตอร์หัวใจเต็ม': 'Test Full Heart Meter',
    'เหรียญ': 'Coins',
    'ส่งของขวัญ': 'Send Gift',
    'ส่งของขวัญในนามคนดูสุ่มในฉาก (ไม่ใช่ชื่อด้านบน)': 'Send gift as a random viewer currently in the scene',
    'เพิ่มคนดูทดสอบ': 'Add Test Viewers',
    'จำนวน': 'Count',
    'เพิ่มคนดู': 'Add Viewers',
    'ล้างคนดูทั้งหมด': 'Clear All Viewers',
    'ล้างกระทงที่ค้างในแม่น้ำ': 'Clear Krathongs in River',
    'คนดูที่เพิ่มจะเดินเข้าฉาก ทักทาย และเลือกฝั่งแบบสุ่ม แต่จะไม่ส่งของขวัญเอง (ใช้ปุ่มด้านบนแบบ "ในนามคนดูสุ่ม") ในฉากมีได้สูงสุด 60 คน': 'Added viewers walk into the scene, greet, and pick teams randomly (max 60 viewers in scene).',
    'รอบเกม': 'Game Rounds',
    'ความยาวรอบแข่ง': 'Round Duration',
    'เปลี่ยนแล้วใช้กับรอบที่กำลังแข่งทันที (ถ้าเวลาเกินแล้ว รอบนี้จะจบใน 10 วินาที) · 30 วินาทีสุดท้ายของทุกรอบยังนับ ×2 · "ไม่มีรอบ" = แข่งยาวต่อเนื่อง ไม่มีเวลาและช่วงพัก กด "ข้ามไปช่วงถัดไป" เมื่ออยากประกาศผลแล้วเริ่มนับใหม่': 'Applies immediately to the active round. Last 30s scores 2×. "No Rounds" runs continuously until you click Next Phase.',
    'ข้ามไปช่วงถัดไป': 'Next Phase',
    'รีเซ็ตคะแนน': 'Reset Score',
    'ตัวอย่างฉาก': 'Scene Preview',
    'พักพรีวิว (ลดกระตุก)': 'Pause Preview (Save CPU)',
    'ตอนนี้:': 'Current:',
    'อ่าน': 'Read',
    '· ล่าสุดอ่านด้วย': '· Last read via',
  };

  const PH = {
    'ตั้งชื่อไลฟ์': 'Stream title',
    '@username ของคุณ': 'Your @username',
    'พิมพ์ข้อความ แล้วกด Enter หรือปุ่มส่ง': 'Type a message and press Enter or Send',
    'วางลิงก์ YouTube': 'Paste YouTube URL',
    'พิมพ์คอมเมนต์ แล้วกด Enter': 'Type a comment and press Enter',
    'ข้อความให้ AI พูด…': 'Text for AI to speak…',
  };

  const origText = new WeakMap();
  const origPh = new WeakMap();
  let lang = localStorage.getItem(STORAGE_KEY) === 'th' ? 'th' : 'en';
  let applying = false;

  function translateTree(root) {
    applying = true;
    try {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const tag = node.parentElement?.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
        if (!origText.has(node)) origText.set(node, node.nodeValue);
        const raw = origText.get(node);
        const trimmed = raw.trim();
        if (!trimmed) continue;
        if (lang === 'en') {
          if (DICT[trimmed]) {
            node.nodeValue = raw.replace(trimmed, DICT[trimmed]);
          } else if (trimmed.startsWith('· ล่าสุดอ่านด้วย ')) {
            node.nodeValue = raw.replace('· ล่าสุดอ่านด้วย ', '· Last read via ');
          }
        } else if (lang === 'th') {
          node.nodeValue = raw;
        }
      }
      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((el) => {
        if (!origPh.has(el)) origPh.set(el, el.getAttribute('placeholder') || '');
        const raw = origPh.get(el);
        el.setAttribute('placeholder', lang === 'en' && PH[raw] ? PH[raw] : raw);
      });
    } finally {
      applying = false;
    }
  }

  function applyLang(next) {
    lang = next === 'th' ? 'th' : 'en';
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    translateTree(document.body);
    const th = document.getElementById('ttlive-lang-th');
    const en = document.getElementById('ttlive-lang-en');
    if (th && en) {
      th.style.background = lang === 'th' ? '#ffb84d' : 'transparent';
      th.style.color = lang === 'th' ? '#1b1400' : '#a39fbd';
      en.style.background = lang === 'en' ? '#ffb84d' : 'transparent';
      en.style.color = lang === 'en' ? '#1b1400' : '#a39fbd';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const h1 = document.querySelector('h1');
    if (h1 && !document.getElementById('ttlive-lang-toggle')) {
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;';
      h1.parentNode.insertBefore(bar, h1);
      bar.appendChild(h1);
      const toggle = document.createElement('div');
      toggle.id = 'ttlive-lang-toggle';
      toggle.style.cssText = 'display:inline-flex;background:#141221;border:1px solid #34304d;border-radius:8px;padding:2px;gap:2px;';
      toggle.innerHTML =
        '<button type="button" id="ttlive-lang-th" style="border:none;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:600;">TH</button>' +
        '<button type="button" id="ttlive-lang-en" style="border:none;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:600;">ENG</button>';
      bar.appendChild(toggle);
      document.getElementById('ttlive-lang-th').addEventListener('click', () => applyLang('th'));
      document.getElementById('ttlive-lang-en').addEventListener('click', () => applyLang('en'));
    }
    applyLang(lang);
    new MutationObserver(() => {
      if (!applying && lang === 'en') translateTree(document.body);
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
