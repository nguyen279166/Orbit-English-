import './video-lab.css';

const maxBytes = 256 * 1024;
const rowsPerPage = 150;
const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const mounts = new WeakMap();

export function parseYouTubeLink(input) {
  const value = input.trim();
  if (!/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  let id;
  if (url.hostname === 'youtu.be') {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (youtubeHosts.has(url.hostname)) {
    if (url.pathname === '/watch' && url.searchParams.getAll('v').length === 1) id = url.searchParams.get('v');
    else id = /^\/(?:shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

const timestampSource = String.raw`(?:\d{1,6}:)?[0-5]?\d:[0-5]\d(?:[.,]\d{1,3})?`;
const timingLine = new RegExp(`^(${timestampSource})\\s+-->\\s+(${timestampSource})(?:\\s.*)?$`);
const inlineTime = new RegExp(`^\\[?(${timestampSource})\\]?(?:\\s+|$)(.*)$`);

function toSeconds(stamp) {
  return stamp.replace(',', '.').split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}

function cueText(text) {
  // Support common subtitle formatting without passing user text to an HTML parser.
  const entities = {'&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&lrm;': '\u200e', '&rlm;': '\u200f'};
  return text.replace(/<\/?(?:b|i|u|c|v|lang|ruby|rt)(?=[\s.>])[^>]*>/gi, '')
    .replace(/<\d[\d:.,]*>/g, '')
    .replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, tag => entities[tag])
    .replace(/\s+/g, ' ').trim();
}

// format: 'auto' for pasted text, or the subtitle file extension ('srt' / 'vtt').
// A null start means there is no timestamp; starts are otherwise in seconds.
export function parseTranscript(input, format = 'auto') {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const lines = text.split('\n');
  const vtt = format === 'vtt' || /^WEBVTT(?:\s|$)/.test(text);
  if (format === 'srt' || vtt || lines.some(line => timingLine.test(line.trim()))) {
    const rows = [];
    for (const block of text.split(/\n(?:[^\S\n]*\n)+/)) {
      const parts = block.split('\n');
      if (vtt && /^(?:WEBVTT(?:\s|$)|NOTE(?:\s|$)|STYLE\s*$|REGION\s*$)/.test(parts[0].trim())) continue;
      // SRT / WebVTT both allow a cue identifier on the line above the timing.
      const timingIndex = timingLine.test(parts[0].trim()) ? 0 : 1;
      const timing = timingLine.exec(parts[timingIndex]?.trim() ?? '');
      if (!timing) continue;
      const start = toSeconds(timing[1]);
      if (toSeconds(timing[2]) <= start) continue;
      const content = cueText(parts.slice(timingIndex + 1).join(' '));
      if (content) rows.push({start, text: content});
    }
    return rows;
  }

  const rows = [];
  let pendingStart = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const time = inlineTime.exec(trimmed);
    if (time) pendingStart = toSeconds(time[1]);
    const content = time ? time[2].trim() : trimmed;
    if (content) {
      rows.push({start: pendingStart, text: content});
      pendingStart = null;
    }
  }
  return rows;
}

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const pad = value => String(value).padStart(2, '0');
  return `${hours ? `${pad(hours)}:` : ''}${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
}

export function mountVideoLab(host, onStudyChanged) {
  mounts.get(host)?.();
  const lifetime = new AbortController();
  const {signal} = lifetime;
  const root = document.createElement('section');
  root.className = 'vl-lab';
  root.setAttribute('aria-label', 'Video Lab');
  // Only static copy goes into this template. User and server values never become HTML.
  root.innerHTML = `
    <header class="vl-head">
      <p class="vl-mark">ORBIT / TRẠM NGHE</p>
      <h1>Video Lab<span>.</span></h1>
      <p>Nghe theo video, đọc bản chép lời và lưu cụm từ ngay trong ngữ cảnh.</p>
    </header>
    <div class="vl-workspace">
      <section class="vl-panel" aria-label="Nguồn video">
        <h2><span>01</span> Nguồn video</h2>
        <form class="vl-form" data-video="link-form">
          <label class="vl-field">Liên kết YouTube
            <input data-video="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" required placeholder="https://www.youtube.com/watch?v=…">
          </label>
          <button class="vl-primary" type="submit">Mở video</button>
        </form>
        <p class="vl-help" data-video="link-note">Chấp nhận liên kết HTTPS dạng watch, Shorts, live và youtu.be.</p>
        <p class="vl-status" data-video="link-status" role="status"></p>
        <div class="vl-player" data-video="player">
          <div class="vl-placeholder"><span aria-hidden="true">▶</span><span>Chưa mở video</span></div>
        </div>
        <div class="vl-player-info">
          <p>Trình phát ưu tiên phụ đề tiếng Anh nếu có. Phụ đề trong video không tự chuyển thành bản chép lời.</p>
          <p data-video="fallback" hidden>Nếu video không phát trong trang, <a data-video="watch" target="_blank" rel="noopener noreferrer">mở trên YouTube (tab mới) ↗</a>.</p>
        </div>
      </section>
      <section class="vl-panel" aria-label="Bản chép lời">
        <h2><span>02</span> Bản chép lời</h2>
        <form data-video="paste-form">
          <label class="vl-field">Dán bản chép lời
            <textarea lang="en" rows="3" data-video="paste" maxlength="262144" placeholder="Văn bản thuần, SRT hoặc VTT"></textarea>
          </label>
          <div class="vl-import"><button type="submit">Nhập văn bản</button>
            <label class="vl-file">Hoặc chọn tệp SRT / VTT <input data-video="file" type="file" accept=".srt,.vtt"></label>
          </div>
        </form>
        <p class="vl-help">Tệp tối đa 256 KiB, chỉ đọc trên thiết bị này. Chỉ những thẻ bạn lưu mới được giữ lại, không lưu toàn bộ bản chép lời.</p>
        <p class="vl-status" data-video="import-status" role="status"></p>
        <div class="vl-transcript" data-video="transcript" hidden>
          <p class="vl-help">Chọn một mốc để mở lại trình phát tại đó. Bôi đen một cụm từ hoặc dùng cả dòng làm ngữ cảnh cho thẻ.</p>
          <button type="button" data-video="use-selection" disabled>Dùng cụm đã bôi đen</button>
          <ol data-video="rows" tabindex="0" aria-label="Các dòng bản chép lời"></ol>
          <button type="button" data-video="more" hidden>Hiện thêm dòng</button>
        </div>
        <p class="vl-empty" data-video="empty">Chưa có bản chép lời. Bạn có thể nhập trước cả khi mở video.</p>
      </section>
    </div>
    <section class="vl-panel vl-capture" aria-label="Thẻ từ vựng">
      <h2><span>03</span> Thẻ từ vựng</h2>
      <form data-video="card-form">
        <p class="vl-help" data-video="source">Mở video để gắn nguồn YouTube cho thẻ.</p>
        <fieldset data-video="card-fields">
          <div class="vl-card-pair">
            <label class="vl-field">Từ / cụm từ <input data-video="term" lang="en" type="text" required maxlength="120"></label>
            <label class="vl-field">Nghĩa <input data-video="meaning" type="text" required maxlength="240"></label>
          </div>
          <label class="vl-field">Câu trong bản chép lời <textarea data-video="sentence" lang="en" rows="2" required maxlength="800"></textarea></label>
          <button class="vl-primary" type="submit" data-video="save" disabled>Lưu thẻ</button>
        </fieldset>
        <p class="vl-status" data-video="save-status" role="status"></p>
      </form>
    </section>`;
  host.replaceChildren(root);

  const $ = name => root.querySelector(`[data-video="${name}"]`);
  const on = (node, event, fn) => node.addEventListener(event, fn, {signal});
  const report = (name, message, error = false) => {
    const status = $(name);
    status.textContent = message;
    status.classList.toggle('vl-error', error);
  };
  const fields = ['term', 'meaning', 'sentence'];
  let videoId = null;
  let player;
  let rows = [];
  let visibleRows = 0;
  let selected = null;
  let importVersion = 0;
  let saving = false;

  function openPlayer(start) {
    const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
    url.searchParams.set('cc_lang_pref', 'en');
    url.searchParams.set('cc_load_policy', '1');
    if (start !== undefined) url.searchParams.set('start', String(Math.floor(start)));
    if (!player) {
      player = document.createElement('iframe');
      player.title = 'Trình phát video YouTube';
      player.allowFullscreen = true;
      player.allow = 'encrypted-media; picture-in-picture';
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = url.href;
      $('player').replaceChildren(player);
    } else {
      player.src = url.href;
    }
  }

  function updateSave() { $('save').disabled = saving || !videoId || !rows.length; }

  function resetCard() {
    $('card-form').reset();
    report('save-status', '');
  }

  function resetSelection() {
    selected = null;
    $('use-selection').disabled = true;
  }

  function renderMore(moveFocus = false) {
    const first = visibleRows;
    const end = Math.min(first + rowsPerPage, rows.length);
    const fragment = document.createDocumentFragment();
    for (let index = first; index < end; index++) {
      const row = rows[index];
      const item = document.createElement('li');
      item.dataset.row = String(index);
      const time = document.createElement(row.start === null ? 'span' : 'button');
      time.className = 'vl-time';
      if (row.start === null) {
        time.textContent = '—';
        time.setAttribute('aria-hidden', 'true');
      } else {
        time.type = 'button';
        time.dataset.action = 'seek';
        time.textContent = formatTime(row.start);
        time.setAttribute('aria-label', `Mở video tại ${time.textContent}`);
      }
      const content = document.createElement('p');
      content.className = 'vl-cue';
      content.lang = 'en';
      content.textContent = row.text;
      const use = document.createElement('button');
      use.type = 'button';
      use.dataset.action = 'capture';
      use.className = 'vl-use';
      use.textContent = 'Dùng dòng';
      item.append(time, content, use);
      fragment.append(item);
    }
    $('rows').append(fragment);
    visibleRows = end;
    $('more').hidden = end >= rows.length;
    if (moveFocus && end > first) $('rows').children[first].querySelector('button').focus();
  }

  function setTranscript(next) {
    rows = next;
    visibleRows = 0;
    resetSelection();
    resetCard();
    $('rows').replaceChildren();
    $('transcript').hidden = !rows.length;
    $('empty').hidden = !!rows.length;
    renderMore();
    updateSave();
  }

  on($('link-form'), 'submit', event => {
    event.preventDefault();
    const id = parseYouTubeLink($('url').value);
    if (!id) {
      $('url').setAttribute('aria-invalid', 'true');
      report('link-status', 'Liên kết YouTube không hợp lệ. Hãy kiểm tra địa chỉ HTTPS và mã video.', true);
      return;
    }
    $('url').removeAttribute('aria-invalid');
    if (videoId && videoId !== id) {
      importVersion++;
      setTranscript([]);
      $('paste').value = '';
      report('import-status', 'Đã đổi video. Hãy nhập bản chép lời tương ứng với nguồn mới.');
    }
    videoId = id;
    const watchUrl = `https://www.youtube.com/watch?v=${id}`;
    $('watch').href = watchUrl;
    $('fallback').hidden = false;
    $('source').textContent = `Nguồn thẻ: YouTube / ${id} · video đang mở`;
    $('link-note').textContent = 'Mở video khác sẽ xóa bản chép lời và thẻ nháp hiện tại.';
    report('link-status', 'Đã gửi video tới trình phát YouTube.');
    openPlayer();
    updateSave();
  });
  on($('url'), 'input', () => {
    $('url').removeAttribute('aria-invalid');
    report('link-status', '');
  });

  function importText(text, format) {
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      report('import-status', 'Bản chép lời vượt quá 256 KiB.', true);
      return false;
    }
    const next = parseTranscript(text, format);
    if (!next.length) {
      report('import-status', 'Không tìm thấy dòng nào. Hãy kiểm tra văn bản hoặc mốc thời gian SRT/VTT.', true);
      return false;
    }
    setTranscript(next);
    report('import-status', `Đã nhập ${next.length.toLocaleString('vi-VN')} dòng.`);
    return true;
  }

  on($('paste-form'), 'submit', event => {
    event.preventDefault();
    importVersion++;
    if (importText($('paste').value, 'auto')) $('paste').value = '';
  });
  on($('file'), 'change', async () => {
    const file = $('file').files[0];
    $('file').value = '';
    if (!file) return;
    const version = ++importVersion;
    const format = /\.(srt|vtt)$/i.exec(file.name)?.[1].toLowerCase();
    if (!format || file.size > maxBytes) {
      report('import-status', 'Hãy chọn tệp .srt hoặc .vtt không quá 256 KiB.', true);
      return;
    }
    try {
      const text = await file.text();
      if (!signal.aborted && version === importVersion) importText(text, format);
    } catch {
      if (!signal.aborted && version === importVersion) report('import-status', 'Không đọc được tệp trên thiết bị.', true);
    }
  });

  function capture(row, term) {
    if (saving) return;
    $('term').value = term;
    $('meaning').value = '';
    $('sentence').value = row.text;
    const long = row.text.length > 800 || term.length > 120;
    report('save-status', long ? 'Hãy rút gọn cụm từ (120 ký tự) hoặc câu (800 ký tự) trước khi lưu.' : '', long);
    $(term ? 'meaning' : 'term').focus();
  }

  on($('rows'), 'click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const row = rows[Number(button.closest('[data-row]').dataset.row)];
    if (button.dataset.action === 'capture') capture(row, '');
    else if (videoId) {
      openPlayer(row.start);
      report('link-status', `Đã mở lại trình phát tại ${formatTime(row.start)}.`);
    } else report('link-status', 'Hãy mở video trước khi dùng mốc thời gian.', true);
  });
  on($('more'), 'click', () => renderMore(true));
  on(document, 'selectionchange', () => {
    const selection = document.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const cueOf = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.vl-cue');
    const cue = cueOf(range.startContainer);
    if (!cue || !$('rows').contains(cue)) return;
    const term = selection.toString().replace(/\s+/g, ' ').trim();
    if (!term || cueOf(range.endContainer) !== cue) return resetSelection();
    selected = {row: rows[Number(cue.closest('[data-row]').dataset.row)], term};
    $('use-selection').disabled = false;
  });
  on($('use-selection'), 'click', () => {
    if (selected && !saving) {
      capture(selected.row, selected.term);
      resetSelection();
    }
  });

  on($('card-form'), 'submit', async event => {
    event.preventDefault();
    if (saving || !videoId || !rows.length) return;
    const body = {videoId};
    for (const key of fields) {
      const field = $(key);
      const value = field.value.trim();
      if (!value || value.length > field.maxLength) {
        report('save-status', `Các trường không được để trống hoặc vượt giới hạn ký tự (${field.maxLength}).`, true);
        field.focus();
        return;
      }
      body[key] = value;
    }

    saving = true;
    importVersion++;
    $('card-fields').disabled = true;
    // Hold the working source and transcript stable until the write settles.
    const editingControls = [...root.querySelectorAll('form:not([data-video="card-form"]) :is(button, input, textarea)')];
    for (const control of editingControls) control.disabled = true;
    updateSave();
    report('save-status', 'Đang lưu thẻ…');
    try {
      const response = await fetch('/api/v1/video/cards', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      if (signal.aborted) return;
      if (!response.ok) {
        const message = response.status === 400 || response.status === 422
          ? 'Dữ liệu thẻ không hợp lệ. Hãy kiểm tra các trường rồi thử lại.'
          : response.status === 409 ? 'Thẻ này đã tồn tại. Hãy kiểm tra trong Ôn thẻ.'
            : 'Máy chủ chưa xác nhận lưu thẻ. Nội dung nhập vẫn còn.';
        report('save-status', message, true);
        return;
      }
      const {card} = await response.json();
      if (signal.aborted) return;
      if (typeof card?.id !== 'string' || card.videoId !== body.videoId) throw new Error('Unconfirmed video card');
      resetCard();
      report('save-status', 'Đã lưu thẻ cùng nguồn video. Bạn có thể xem thẻ trong Ôn thẻ.');
      void Promise.resolve().then(() => onStudyChanged?.()).catch(error => console.error('Could not refresh study progress', error));
    } catch {
      if (!signal.aborted) report('save-status', 'Không xác nhận được việc lưu thẻ. Hãy kiểm tra Ôn thẻ trước khi thử lại.', true);
    } finally {
      if (!signal.aborted) {
        saving = false;
        $('card-fields').disabled = false;
        for (const control of editingControls) control.disabled = false;
        updateSave();
      }
    }
  });

  function cleanup() {
    lifetime.abort();
    player?.remove();
    root.remove();
    rows = [];
    selected = null;
    if (mounts.get(host) === cleanup) mounts.delete(host);
  }

  mounts.set(host, cleanup);
  return cleanup;
}
