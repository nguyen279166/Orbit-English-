import './style.css';
import { completionSchema, studySchema } from '@orbit/contracts';
import { mountStudyLab } from './study-lab.js';
import './workstation.css';
const loadOutputStudio = () => import('./output-studio.js');

const icons = {
  orbit: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-31 12 12)"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  log: '<path d="M4 19V5m0 14h16M9 15v-4m5 4V8m5 7V4"/>',
  listen: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
  speak: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/>',
  write: '<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  up: '<path d="M6 18 18 6M8 6h10v10"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (id, size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`;

const packs = [
  {topic:'A SMALL HABIT', title:'Small habits, big changes', audio:'A few months ago, I decided to improve my English by listening to a podcast every morning. At first, I tried to listen for half an hour, but I kept skipping days. So I made the habit smaller. Now I listen for five minutes while I make coffee. Some mornings I carry on for longer, but five minutes is enough. The biggest change is that I no longer have to decide when to practise. Making coffee is my reminder.', listen:'Why did the speaker switch to five minutes? What reminds them to practise?', speak:'Describe a small habit you would like to start. When would you do it, and what could remind you?', write:'Write 4–6 sentences about a habit you tried to build. Explain what helped or what got in the way.'},
  {topic:'A WEEKEND PLAN', title:'The unexpected detour', audio:'Last Saturday, my friend and I planned to visit a museum across town. When we arrived at the station, we found out that our train had been cancelled. Instead of waiting an hour, we rented bikes and followed the river. We never made it to the museum, but we found a tiny cafe with live music. I had been looking forward to seeing the exhibition, yet the detour turned out to be my favourite part of the weekend.', listen:'Why did they change their plans? What did they find instead?', speak:'Describe a time when your plans changed unexpectedly. Did the change make your day better or worse?', write:'Write a short message to a friend about a weekend plan that changed. Explain what happened and how you felt.'},
  {topic:'DIGITAL LIFE', title:'Making room for focus', audio:'I used to keep my phone next to my laptop while I worked. Even when it was silent, I would pick it up whenever a task got difficult. Last week I started leaving it in another room until lunch. I still get distracted sometimes, but reaching for my phone takes more effort now. I thought I needed more discipline, when really I just needed to change what was within reach.', listen:'How did the speaker change their workspace? Why did that help?', speak:'What distracts you most when you study? Explain one change you could make to stay focused.', write:'Write 4–6 sentences giving advice to a friend who checks their phone too often while studying.'},
];
const tracks = [
  {id:'listen', name:'Listening', sub:'Nghe bắt ý chính', desc:'Nghe một đoạn ngắn, bắt ý rồi kiểm tra với transcript.', time:10, color:'mint'},
  {id:'speak', name:'Speaking', sub:'Tập nói thành câu', desc:'Nói về một chủ đề quen thuộc, không cần bấm giờ như đi thi.', time:5, color:'violet'},
  {id:'write', name:'Writing', sub:'Viết một đoạn ngắn', desc:'Tự diễn đạt ý của bạn bằng vài câu tiếng Anh.', time:10, color:'orange'},
];
const STORAGE = 'orbit-english-v1';
let state = { entries:{}, drafts:{} };
try { state = JSON.parse(localStorage.getItem(STORAGE)) ?? state; } catch { /* storage may be disabled */ }
const persist = () => { try { localStorage.setItem(STORAGE, JSON.stringify(state)); return true; } catch { return false; } };
const calendar = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
const dateKey = d => {
  const parts = Object.fromEntries(calendar.formatToParts(d).map(({type,value}) => [type,value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const dateLabel = key => new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium'}).format(new Date(`${key}T12:00:00`));
const legacyEntries = state.entries;
let entries = {};
let ready = false;
let today = dateKey(new Date());
const packFor = date => packs[Math.floor(Date.parse(`${date}T00:00:00Z`)/86400000)%packs.length];

document.querySelector('#app').innerHTML = `
  <aside class="rail">
    <a class="brand" href="#deck"><span class="brand-icon">${icon('orbit',24)}</span><span>ORBIT<span class="brand-accent">.</span><small>ENGLISH LAB</small></span></a>
    <div class="nav-label">WORKSPACE</div>
    <nav aria-label="Không gian học"><a href="#deck" data-nav="deck">Flight Deck</a><a href="#library" data-nav="library">Thư viện</a><a href="#review" data-nav="review">Ôn thẻ</a><a href="#studio" data-nav="studio">Studio</a><a href="#video" data-nav="video">Video Lab</a><a href="#log" data-nav="log">Nhật ký học</a></nav>
    <span class="level">● LOCAL WORKSPACE</span>
  </aside>
  <main>
    <div class="content" id="deck">
      <div class="deck-layout"><section class="featured panel" aria-labelledby="featured-title">
        <div class="feature-strip"><span>01 / NHIỆM VỤ KẾ TIẾP</span><span id="featured-meta">ĐANG TẢI</span></div>
        <h1 id="featured-title">Học gì hôm nay?</h1>
        <p id="featured-copy" role="status">Đang tải bài học từ thư viện…</p>
        <div class="feature-actions"><a class="primary" id="featured-link" href="#library">Mở thư viện ${icon('arrow',16)}</a><a class="secondary" href="#review" id="due-link">Xem hàng đợi thẻ</a></div>
        <div class="feature-strip feature-bottom"><span>LUYỆN NÓI · VIẾT</span><a href="#studio">Mở Studio ↗</a></div>
      </section><section class="hero" aria-label="Bộ điều khiển phiên học">
        <div id="orbit" class="orbit" aria-hidden="true"></div>
        <div class="orbit-tag" aria-hidden="true"><span>✦</span> KÉO ĐỂ XOAY</div>
        <div class="hero-copy"><div class="eyebrow"><span class="dash"></span> 02 / SESSION DECK</div>
        <h2>Phiên luyện</h2><p>Nghe · Nói · Viết</p>
        <button class="primary" id="launch">Bắt đầu nhiệm vụ ${icon('arrow')}</button></div>
        <div class="corner" aria-hidden="true">FIG 01 / ORBITAL STUDY</div>
      </section></div>
      <div class="connection" hidden><span id="connection-status" role="status"></span><button class="secondary" id="retry">Kết nối lại</button><button class="secondary" id="import" hidden>Nhập tiến độ cũ</button></div>
      <section class="missions" aria-labelledby="mission-heading">
        <div class="section-head"><div><div class="eyebrow muted">01 / DAILY TRAINING</div><h2 id="mission-heading">Nhiệm vụ hôm nay</h2></div><span class="topic" id="topic"></span></div>
        <div class="cards">${tracks.map((t,i)=>`<button class="card ${t.color}" data-track="${t.id}"><span class="card-top"><span class="track-icon">${icon(t.id,22)}</span><span class="card-number">0${i+1} <span class="card-link">${icon('up',16)}</span></span></span><strong>${t.name}</strong><span class="card-sub">${t.sub}</span><span class="card-desc">${t.desc}</span><span class="card-bottom"><span>${t.time} PHÚT</span><span data-status="${t.id}"></span></span></button>`).join('')}</div>
      </section>
      <section class="panel progress" id="progress" aria-labelledby="progress-heading"><div><div class="eyebrow muted">02 / FLIGHT RECORD</div><h2 id="progress-heading">Tiến độ của bạn</h2></div><div id="daily"></div></section>
    </div>
    <div class="content" id="library" hidden></div><div class="content" id="review" hidden></div><div class="content" id="studio" hidden></div><div class="content" id="video" hidden></div>
    <div class="content" id="log" hidden><section class="panel log"><div class="eyebrow muted">02 / FLIGHT RECORD</div><h1>Nhật ký học</h1><p id="review-activity" role="status"></p><div id="history"></div><a class="back" href="#deck">← Về Flight Deck</a></section></div>
    <footer>ORBIT ENGLISH <span>✦</span> SMALL STEPS, REAL PRACTICE</footer>
  </main>
  <dialog id="lesson" aria-labelledby="lesson-title"><div class="lesson-shell"><button class="close" aria-label="Đóng bài tập">${icon('x')}</button><div id="lesson-body"></div></div></dialog>`;

const lesson = document.querySelector('#lesson');
const lessonBody = document.querySelector('#lesson-body');
const speech = window.speechSynthesis;
let opened = null;
let utterance;

function sync() {
  document.querySelector('#topic').innerHTML = `<i></i> ${packFor(today).topic}`;
  const done = entries[today] ?? {};
  tracks.forEach(t => {
    document.querySelector(`[data-status=${t.id}]`).innerHTML = done[t.id] ? `${icon('check',14)} ĐÃ XONG` : '';
  });
  const count = tracks.filter(t => done[t.id]).length;
  document.querySelector('#launch').innerHTML = `${count === 3 ? 'Xem lại nhiệm vụ' : count ? 'Tiếp tục nhiệm vụ' : 'Bắt đầu nhiệm vụ'} ${icon('arrow')}`;
  document.querySelector('#daily').innerHTML = ready ? `<span class="daily-label"><strong>${count} / 3</strong> nhiệm vụ hôm nay</span><progress value="${count}" max="3" aria-label="Nhiệm vụ hôm nay"></progress>` : '<span class="daily-label">Chưa kết nối nhật ký.</span>';
  const days = Object.keys(entries).sort().reverse();
  document.querySelector('#history').innerHTML = days.length ? days.map(day => {
    const complete = tracks.filter(t => entries[day][t.id]);
    return `<div class="history-row"><strong>${dateLabel(day)}</strong><span>${complete.map(t=>t.name).join(' · ')}</span><span>${complete.length}/3</span></div>`;
  }).join('') : ready ? '<p>Chưa có nhiệm vụ nào được ghi lại. Hoàn thành một bài để bắt đầu nhật ký nhé.</p>' : '<p>Chưa kết nối nhật ký. Về Flight Deck để thử lại.</p>';
}

const statusBar = document.querySelector('.connection');
const connectionStatus = document.querySelector('#connection-status');
const retry = document.querySelector('#retry');
const importButton = document.querySelector('#import');

async function studyRequest(input) {
  const response = await fetch(input ? '/api/v1/study/completions' : '/api/v1/study', {
    signal: AbortSignal.timeout(8000),
    ...(input && {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(input)}),
  });
  if (!response.ok) throw new Error(`Study API: ${response.status}`);
  return studySchema.parse(await response.json());
}

function pendingImport() {
  return Object.entries(legacyEntries ?? {}).flatMap(([studyDate, values]) => tracks.flatMap(({id: track}) => {
    if (values?.[track] !== true || entries[studyDate]?.[track] || studyDate > today) return [];
    const result = completionSchema.safeParse({studyDate, track});
    return result.success ? [result.data] : [];
  }));
}

function acceptStudy(data) {
  ready = true;
  ({today, entries} = data);
  const pending = pendingImport().length > 0;
  statusBar.hidden = !pending;
  retry.hidden = true;
  importButton.hidden = !pending;
  connectionStatus.textContent = pending ? 'Tìm thấy tiến độ từ bản demo trên trình duyệt này.' : '';
  sync();
}

async function refreshStudy() {
  statusBar.hidden = false;
  retry.hidden = true;
  connectionStatus.textContent = 'Đang kết nối nhật ký…';
  try { acceptStudy(await studyRequest()); }
  catch {
    retry.hidden = false;
    connectionStatus.textContent = 'Chưa kết nối được nhật ký. Bạn vẫn có thể luyện tập và lưu bản nháp.';
  }
}

retry.addEventListener('click', refreshStudy);
importButton.addEventListener('click', async () => {
  importButton.disabled = true;
  try {
    for (const item of pendingImport()) acceptStudy(await studyRequest(item));
  } catch {
    connectionStatus.textContent = 'Chưa nhập hết tiến độ. Thử lại sẽ không tạo bản ghi trùng.';
  } finally { importButton.disabled = false; }
});

let disposeLab;
let routeVersion = 0;
let featuredLesson;
async function refreshDeck() {
  const get = async path => {
    const response = await fetch(`/api/v1/${path}`, {signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Không tải được dữ liệu');
    return response.json();
  };
  await Promise.allSettled([
    get('lessons').then(({lessons}) => {
      const item = lessons[0];
      featuredLesson = item;
      document.querySelector('#featured-title').textContent = item?.title ?? 'Chưa có bài học';
      document.querySelector('#featured-meta').textContent = item?.level ?? 'THƯ VIỆN';
      document.querySelector('#featured-copy').textContent = item ? `${item.topic} · Nghe đoạn ngắn, kiểm tra ý chính rồi lưu cụm từ bạn muốn dùng lại.` : 'Thư viện hiện chưa có nội dung.';
      document.querySelector('#featured-link').firstChild.textContent = item ? 'Mở bài học ' : 'Mở thư viện ';
      document.querySelector('#featured-link').hash = item ? `library/${encodeURIComponent(item.slug)}` : 'library';
    }).catch(() => {
      document.querySelector('#featured-meta').textContent = 'THƯ VIỆN';
      document.querySelector('#featured-copy').textContent = 'Chưa tải được bài học. Mở thư viện để thử lại.';
    }),
    get('cards/due').then(({dueCount}) => {
      document.querySelector('#due-link').textContent = `Ôn thẻ · ${dueCount} đến hạn`;
    }).catch(() => { document.querySelector('#due-link').textContent = 'Xem hàng đợi thẻ'; }),
  ]);
}
async function refreshReviewActivity() {
  const label = document.querySelector('#review-activity');
  label.textContent = 'Đang tải số lượt ôn…';
  try {
    const response = await fetch('/api/v1/cards/activity', { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Activity unavailable');
    const {reviewed} = await response.json();
    label.textContent = `Hôm nay: ${Number(reviewed)} lượt ôn thẻ.`;
  } catch { label.textContent = 'Chưa tải được số lượt ôn thẻ.'; }
}
function route() {
  const visit = ++routeVersion;
  const views = ['deck','library','review','studio','video','log'];
  const [hash, lessonSlug] = location.hash.slice(1).split('/');
  const target = views.includes(hash) ? hash : 'deck';
  let preferredLesson;
  try { if (target === 'library' && lessonSlug) preferredLesson = decodeURIComponent(lessonSlug); }
  catch { /* A malformed deep link opens the default lesson. */ }
  if (typeof disposeLab === 'function') disposeLab();
  disposeLab = undefined;
  views.forEach(id => {
    document.getElementById(id).hidden = id !== target;
    const link = document.querySelector(`[data-nav=${id}]`);
    if (id === target) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (target === 'library' || target === 'review') disposeLab = mountStudyLab(document.getElementById(target), target, refreshStudy, preferredLesson);
  if (target === 'deck') void refreshDeck();
  if (target === 'video') {
    const host = document.getElementById(target);
    host.textContent = 'Đang mở Video Lab…';
    void import('./video-lab.js').then(({mountVideoLab}) => {
      if (visit === routeVersion) disposeLab = mountVideoLab(host, refreshStudy);
    }).catch(() => { if (visit === routeVersion) host.textContent = 'Chưa mở được Video Lab. Thử tải lại trang.'; });
  }
  if (target === 'studio') {
    const host = document.getElementById(target);
    host.textContent = 'Đang mở Studio…';
    void loadOutputStudio().then(({mountOutputStudio}) => {
      if (visit === routeVersion) disposeLab = mountOutputStudio(host);
    }).catch(() => { if (visit === routeVersion) host.textContent = 'Chưa mở được Studio. Thử tải lại trang.'; });
  }
  if (target === 'log') void refreshReviewActivity();
  window.scrollTo(0,0);
}

function open(t) {
  opened = t;
  const lessonDay = today;
  const drill = packFor(lessonDay);
  const pack = t.id === 'listen' && featuredLesson
    ? {title:featuredLesson.title, listen:featuredLesson.question, audio:featuredLesson.transcript}
    : drill;
  const saved = entries[lessonDay]?.[t.id];
  lessonBody.innerHTML = `<div class="eyebrow muted">${t.name.toUpperCase()} / ${t.time} PHÚT</div><h2 id="lesson-title"></h2><p class="prompt" lang="en"></p>
    ${t.id === 'listen' ? `<p>Nghe trước, trả lời bằng lời của bạn rồi mở transcript để đối chiếu.</p><div class="audio"><button class="secondary" id="play">▷ Phát audio</button><button class="secondary" id="stop" hidden>Dừng</button><span id="audio-status" role="status">Giọng đọc thiết bị (dự phòng)</span></div><details><summary>Mở transcript</summary><p id="modal-transcript" lang="en"></p></details>` : ''}
    ${t.id === 'speak' ? '<p>Nói thành tiếng trong 30–60 giây. Nếu bị bí, thử mở đầu bằng “I’d like to…” và thêm một ví dụ. Bài này không thu âm hay chấm điểm.</p>' : ''}
    ${t.id === 'write' ? '<p>Đọc lại một lượt để kiểm tra thì của động từ và cách nối ý. Bản nháp được lưu trên trình duyệt này.</p><label for="draft">Bản nháp của bạn</label><textarea id="draft" lang="en" rows="6" placeholder="Start with what happened…"></textarea>' : ''}
    <div class="lesson-end"><span id="lesson-status" role="status">${saved ? 'Đã ghi vào nhật ký hôm nay.' : ''}</span><button class="primary" id="complete">${saved ? 'Đóng bài' : 'Đánh dấu đã học'} ${icon('check',17)}</button></div>`;
  lessonBody.querySelector('#lesson-title').textContent = pack.title;
  lessonBody.querySelector('.prompt').textContent = pack[t.id];
  if (t.id === 'listen') lessonBody.querySelector('#modal-transcript').textContent = pack.audio;
  const draft = document.querySelector('#draft');
  if (draft) {
    draft.value = state.drafts[lessonDay] ?? '';
    draft.addEventListener('input', () => {
      state.drafts[lessonDay] = draft.value;
      document.querySelector('#lesson-status').textContent = persist() ? 'Đã lưu bản nháp.' : 'Không thể lưu bản nháp trên trình duyệt.';
    });
  }
  const play = document.querySelector('#play');
  if (play) {
    const stop = document.querySelector('#stop');
    const status = document.querySelector('#audio-status');
    play.disabled = !speech;
    if (!speech) status.textContent = 'Trình duyệt không hỗ trợ giọng đọc. Bạn vẫn có thể mở transcript.';
    const idle = message => { play.disabled = false; stop.hidden = true; status.textContent = message; };
    play.addEventListener('click', () => {
      utterance = new SpeechSynthesisUtterance(pack.audio);
      utterance.lang = 'en-US'; utterance.rate = .89;
      const voices = speech.getVoices().filter(v => /^en\b/i.test(v.lang) && v.localService);
      utterance.voice = voices.find(v => v.lang === 'en-US') ?? voices[0] ?? null;
      utterance.onend = () => idle('Đã phát xong.');
      utterance.onerror = () => idle('Không phát được. Bạn có thể mở transcript.');
      play.disabled = false; stop.hidden = false; status.textContent = 'Đang phát…';
      speech.cancel(); speech.speak(utterance);
    });
    stop.addEventListener('click', () => { if (utterance) utterance.onend = utterance.onerror = null; speech.cancel(); idle('Đã dừng.'); });
  }
  const completeButton = document.querySelector('#complete');
  const lessonStatus = document.querySelector('#lesson-status');
  completeButton.addEventListener('click', async () => {
    if (!saved) {
      if (draft && !draft.value.trim()) { draft.focus(); lessonStatus.textContent = 'Viết vài câu trước khi đánh dấu đã học nhé.'; return; }
      completeButton.disabled = true;
      lessonStatus.textContent = 'Đang lưu…';
      try { acceptStudy(await studyRequest({studyDate: lessonDay, track: t.id})); }
      catch { lessonStatus.textContent = 'Chưa xác nhận đã lưu. Bạn có thể bấm thử lại.'; return; }
      finally { completeButton.disabled = false; }
    }
    if (!lesson.contains(completeButton) || !lesson.open) return;
    lesson.close();
  });
  lesson.showModal();
}

document.querySelector('.close').addEventListener('click', () => lesson.close());
lesson.addEventListener('close', () => { if (opened?.id === 'listen' && speech) { if (utterance) utterance.onend = utterance.onerror = null; speech.cancel(); } opened = null; });
async function startLesson(track) {
  if (dateKey(new Date()) !== today) {
    today = dateKey(new Date());
    sync();
    await refreshStudy();
  }
  if (!lesson.open) open(track ?? tracks.find(t => !entries[today]?.[t.id]) ?? tracks[0]);
}
document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => void startLesson(tracks.find(t => t.id === button.dataset.track))));
document.querySelector('#launch').addEventListener('click', () => void startLesson());
window.addEventListener('hashchange',route);
sync(); route();
const orbit = document.querySelector('#orbit');
void import('./orbit.js').then(({mountOrbit}) => mountOrbit(orbit)).catch(() => orbit.classList.add('orbit-fallback'));
void refreshStudy();
