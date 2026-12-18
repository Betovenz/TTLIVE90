(() => {
  const STORAGE_KEY = 'ttlive90_ui_lang';

  const DICT = {
    'แผงควบคุมฉาก': 'Scene Control Panel',
    'กำลังเชื่อมต่อ…': 'Connecting…',
    'ใส่ใน TikTok LIVE Studio': 'OBS / TikTok LIVE Studio URL',
    'ก๊อป': 'Copy',
    'โหมดไลฟ์ในตัว (Offscreen · ไม่ต้องเปิด LIVE Studio)': 'Built-in Offscreen Stream (No LIVE Studio Required)',
    'เข้าสู่ระบบ TikTok': 'Sign in to TikTok',
    'ออกจากระบบ': 'Sign Out',
    'ยังไม่ได้เข้าสู่ระบบ': 'Not signed in',
    'ชื่อไลฟ์': 'Stream Title',
    '🔴 เริ่มไลฟ์สด (Offscreen)': '🔴 Go Live (Offscreen)',
    '⏹ หยุดไลฟ์': '⏹ Stop Live',
    'พร้อมใช้งาน': 'Ready',
    'ต่อไลฟ์ TikTok ของคุณ': 'Connect to Your TikTok Live',
    'เชื่อมต่อ': 'Connect',
    'ตัดการเชื่อมต่อ': 'Disconnect',
    'ยังไม่ได้เชื่อมต่อ': 'Disconnected',
    'คอมเมนต์สดจากไลฟ์': 'Live Stream Comments',
    'ยังไม่มีข้อมูลจากไลฟ์': 'No live events yet',
    'ขนาดฉากบนจอ': 'Scene Resolution',
    'กว้าง': 'Width',
    'สูง': 'Height',
    'เต็มหน้าต่าง (อัตโนมัติ)': 'Fit Window (Auto)',
    'ธีม': 'Theme',
    'ตั้งฉากนี้เป็นค่าเริ่มต้น': 'Set as Default Scene',
    'ดูตัวอย่างทุกธีม': 'Preview All Themes',
    'จำนวน Top ที่ได้ขึ้นเวที K-POP': 'Top Supporters on K-POP Stage',
    'ระดับเสียงในไลฟ์': 'Stream Audio Levels',
    '🗣 เสียง AI': '🗣 AI Voice',
    '🎵 เสียงเพลง': '🎵 Background Music',
    'ให้ AI พูดเข้าไลฟ์': 'Speak via AI on Stream',
    'ส่งให้ AI อ่าน': 'Send to AI Voice',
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
    '▶ เล่น': '▶ Play',
    'วน': 'Loop',
    'ทั้งหมด': 'All',
    'เพลงเดียว': 'Single',
    'สุ่ม': 'Shuffle',
    'เพิ่มไฟล์เพลง': 'Add Audio Files',
    '▶ เล่นจากลิงก์': '▶ Play URL',
    'ดาวน์โหลดจาก YouTube': 'Download from YouTube',
    'แบบตัวละคร': 'Avatar Style',
    'ดูตัวอย่างทุกแบบ': 'Preview All Avatars',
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
    'เพิ่มคนดูทดสอบ': 'Add Test Viewers',
    'จำนวน': 'Count',
    'เพิ่มคนดู': 'Add Viewers',
    'ล้างคนดูทั้งหมด': 'Clear All Viewers',
    'ล้างกระทงที่ค้างในแม่น้ำ': 'Clear Krathongs in River',
  };

  const origText = new WeakMap();
  let lang = localStorage.getItem(STORAGE_KEY) === 'th' ? 'th' : 'en';

  function translateTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const tag = node.parentElement?.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') continue;
      if (!origText.has(node)) origText.set(node, node.nodeValue);
      const raw = origText.get(node);
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (lang === 'en' && DICT[trimmed]) {
        node.nodeValue = raw.replace(trimmed, DICT[trimmed]);
      } else if (lang === 'th') {
        node.nodeValue = raw;
      }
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
  });
})();
