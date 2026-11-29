import './output-studio.css';

const api = '/api/v1/output';
const maxBytes = 4 * 1024 * 1024;
const maxMs = 120_000;
const sessionKey = 'orbit:output:unsaved:v1';
const mounts = new WeakMap();
const dateFormat = new Intl.DateTimeFormat('vi-VN', {dateStyle: 'short', timeStyle: 'short'});

function timeLabel(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Không rõ thời điểm';
}

function readUnsaved() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    return typeof saved?.text === 'string' && (saved.version === null || Number.isInteger(saved.version))
      ? saved : null;
  } catch { return null; }
}

function make(tag, text, output) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (output) node.dataset.output = output;
  return node;
}

export function mountOutputStudio(host) {
  mounts.get(host)?.();
  const root = make('section', undefined, 'studio');
  root.className = 'os-studio';
  root.setAttribute('aria-label', 'Trạm luyện nói và viết');
  // Static instrument labels only; all user and API content is assigned as text or values.
  root.innerHTML = `
    <header class="os-header">
      <div><p class="os-tag">ORBIT / M03</p><h1>Trạm luyện đầu ra</h1></div>
      <span class="os-local">● LƯU CỤC BỘ · TỰ ĐÁNH GIÁ</span>
    </header>
    <div class="os-connection">
      <p role="status" data-output="load-status">Đang tải dữ liệu…</p>
      <button type="button" data-output="reload" hidden>Tải lại dữ liệu</button>
    </div>
    <section class="os-unit" aria-label="Luyện nói">
      <div class="os-unit-head"><h2><span>01 /</span> Bộ ghi âm</h2><span class="os-tag">MIC / 02:00 / 4 MiB</span></div>
      <p class="os-prompt" lang="en">Describe a tool you use often. Explain what it helps you do and give one concrete example.</p>
      <div class="os-transport" data-output="transport" data-mode="idle">
        <div class="os-clock"><span class="os-tag" data-output="record-state">SẴN SÀNG</span><time data-output="timer" aria-label="Thời gian đã trôi qua">00:00</time></div>
        <div class="os-signal"><span class="os-tag" data-output="signal-label">TÍN HIỆU · CHƯA BẬT MIC</span><meter data-output="signal" min="0" max="1" value="0" aria-label="Mức tín hiệu micrô"></meter></div>
        <div class="os-controls">
          <button type="button" class="os-rec" data-output="record">● Ghi âm</button>
          <button type="button" data-output="stop" disabled>■ Dừng</button>
          <button type="button" data-output="practice-timer">Chỉ dùng giờ</button>
        </div>
      </div>
      <p class="os-status" role="status" data-output="recording-status">Bạn có thể luyện nói bằng đồng hồ mà không cần bật micrô.</p>
      <div class="os-take" data-output="pending-recording" hidden>
        <audio controls preload="metadata" data-output="preview" aria-label="Nghe bản thu chưa lưu"></audio>
        <label class="os-label">Tên bản thu <input type="text" data-output="recording-label" placeholder="Ví dụ: My daily tools" maxlength="100"></label>
        <div class="os-controls">
          <button type="button" class="os-primary" data-output="save-recording">Lưu bản thu</button>
          <button type="button" data-output="discard-recording">Bỏ bản thu</button>
        </div>
      </div>
      <details class="os-library" open><summary>Bản thu đã lưu</summary>
        <ul data-output="recordings"></ul>
        <div class="os-playback" data-output="playback" hidden>
          <span data-output="playback-label"></span>
          <audio controls preload="metadata" data-output="player" aria-label="Nghe bản thu đã lưu"></audio>
          <button type="button" data-output="close-playback">Đóng trình nghe</button>
        </div>
      </details>
    </section>
    <section class="os-unit" aria-label="Luyện viết">
      <div class="os-unit-head"><h2><span>02 /</span> Bàn viết</h2><span class="os-tag">BẢN NHÁP / BẢN SỬA</span></div>
      <p class="os-prompt" lang="en">Write a short message recommending a tool to a classmate. Give a reason, an example and one limitation.</p>
      <div class="os-desk">
        <div class="os-editor">
          <label class="os-label">Bản nháp hiện tại<textarea data-output="draft" lang="en" spellcheck="true" rows="10" maxlength="12000" placeholder="Start writing here…"></textarea></label>
          <div class="os-editor-foot"><span class="os-tag" data-output="word-count">0 từ</span><p role="status" data-output="draft-status">Đang tải bản nháp…</p></div>
          <div class="os-controls">
            <button type="button" data-output="save-draft" disabled>Lưu nháp ngay</button>
            <button type="button" class="os-primary" data-output="save-revision" disabled>Lưu bản sửa</button>
          </div>
        </div>
        <div class="os-compare">
          <label class="os-label">Đối chiếu với bản đã lưu<select data-output="revisions"></select></label>
          <pre data-output="revision-text" lang="en" tabindex="0" aria-label="Nội dung bản sửa đã lưu"></pre>
          <p class="os-tag" data-output="comparison"></p>
          <p role="status" data-output="revision-status"></p>
        </div>
      </div>
      <section class="os-conflict" data-output="conflict" aria-label="Xử lý xung đột bản nháp" hidden>
        <p role="status" data-output="conflict-status"></p>
        <pre data-output="server-draft" lang="en" tabindex="0" aria-label="Bản nháp trên máy chủ"></pre>
        <div class="os-controls">
          <button type="button" data-output="refresh-conflict">Tải bản trên máy chủ</button>
          <button type="button" data-output="use-server-draft">Dùng bản máy chủ</button>
          <button type="button" class="os-primary" data-output="keep-local-draft">Lưu nội dung đang viết</button>
        </div>
      </section>
      <details class="os-check"><summary>Tự kiểm tra trước khi lưu bản sửa</summary>
        <label><input type="checkbox"> Có một ý chính rõ ràng.</label>
        <label><input type="checkbox"> Có ví dụ cụ thể hỗ trợ ý chính.</label>
        <label><input type="checkbox"> Đã đọc lại và kiểm tra thì, dấu câu.</label>
      </details>
    </section>`;
  host.replaceChildren(root);

  const $ = name => root.querySelector(`[data-output="${name}"]`);
  const on = (name, event, fn) => $(name).addEventListener(event, fn);
  const report = (name, text) => { $(name).textContent = text; };
  const disable = (name, value) => { $(name).disabled = value; };
  const lifetime = new AbortController();
  let closed = false;

  async function request(path = '', options = {}, kind = 'json') {
    const response = await fetch(api + path, {
      ...options, cache: 'no-store',
      signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000)]),
    });
    if (!response.ok) {
      const error = Object.assign(new Error(`Output API: ${response.status}`), {status: response.status});
      if (path === '/draft' && response.status === 409) error.current = (await response.json().catch(() => null))?.draft;
      throw error;
    }
    if (kind === 'none') return;
    return kind === 'blob' ? response.blob() : response.json();
  }
  const json = (method, body) => ({method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const draftField = $('draft');
  const unsaved = readUnsaved();
  let base = null;
  let conflict = false;
  let conflictDraft = null;
  let conflictLoading = false;
  let autosave;
  let savingDraft = false;
  let savingRevision = false;
  let revisionAttempt;
  let revisions = [];
  let recordings = [];
  let loaded = false;
  let loading = false;
  let touchedDraft = false;
  if (unsaved) draftField.value = unsaved.text;

  function rememberDraft() {
    try {
      if (base && !conflict && base.text === draftField.value) sessionStorage.removeItem(sessionKey);
      else sessionStorage.setItem(sessionKey, JSON.stringify({text: draftField.value, version: base?.version ?? unsaved?.version ?? null}));
    } catch { /* The editor remains usable when storage is unavailable. */ }
  }

  const count = text => text.trim() ? text.trim().split(/\s+/u).length : 0;

  function syncWriting() {
    const text = draftField.value;
    report('word-count', `${count(text)} từ`);
    disable('save-draft', !base || conflict || savingDraft || base.text === text);
    disable('save-revision', !base || !text.trim() || savingRevision);
    const revision = revisions.find(item => item.id === $('revisions').value);
    report('revision-text', revision?.text ?? 'Chưa có bản sửa để đối chiếu.');
    if (!revision) report('comparison', '');
    else if (revision.text === text) report('comparison', 'Nội dung giống bản nháp hiện tại');
    else {
      const delta = count(text) - count(revision.text);
      report('comparison', `Nội dung khác · ${delta === 0 ? 'cùng số từ' : `bản nháp ${delta > 0 ? '+' : '−'}${Math.abs(delta)} từ`}`);
    }
  }

  function renderRevisions(selected = $('revisions').value) {
    const select = $('revisions');
    select.replaceChildren(...revisions.map((revision, index) => {
      const option = make('option', `${revisions.length - index} · ${timeLabel(revision.createdAt)}`);
      option.value = revision.id;
      return option;
    }));
    select.disabled = !revisions.length;
    if (revisions.some(revision => revision.id === selected)) select.value = selected;
    syncWriting();
  }

  function queueDraft() {
    clearTimeout(autosave);
    if (base && !conflict && !savingDraft && base.text !== draftField.value) {
      autosave = setTimeout(saveDraft, 700);
    }
  }

  function showConflict(server = null) {
    conflict = true;
    conflictDraft = server;
    $('conflict').hidden = false;
    report('draft-status', 'Đã tạm dừng tự động lưu.');
    report('conflict-status', server
      ? `Có một bản nháp khác trên máy chủ (phiên bản ${server.version}). Nội dung đang viết vẫn ở trên.`
      : 'Bản nháp đã thay đổi ở nơi khác. Hãy tải bản máy chủ để đối chiếu.');
    report('server-draft', server ? server.text || '(Bản nháp trống)' : 'Chưa tải được nội dung.');
    disable('use-server-draft', !server || conflictLoading);
    disable('keep-local-draft', !server || conflictLoading);
    disable('refresh-conflict', conflictLoading);
    syncWriting();
  }

  async function refreshConflict() {
    if (!conflict || conflictLoading) return;
    conflictLoading = true;
    showConflict(conflictDraft);
    report('conflict-status', 'Đang tải bản máy chủ…');
    let failed = false;
    try {
      const {draft} = await request();
      if (!closed) conflictDraft = draft;
    } catch {
      if (closed) return;
      conflictDraft = null;
      failed = true;
    } finally {
      if (!closed) {
        conflictLoading = false;
        showConflict(conflictDraft);
        if (failed) report('conflict-status', 'Không tải được bản máy chủ. Nội dung đang viết vẫn được giữ; hãy thử lại.');
      }
    }
  }

  async function saveDraft() {
    clearTimeout(autosave);
    if (!base || conflict || savingDraft || base.text === draftField.value) return;
    const text = draftField.value;
    savingDraft = true;
    syncWriting();
    report('draft-status', 'Đang lưu bản nháp…');
    let saved = false;
    try {
      const {draft} = await request('/draft', json('PUT', {text, version: base.version}));
      if (closed) return;
      base = draft;
      saved = true;
      rememberDraft();
      report('draft-status', draftField.value === base.text ? 'Đã lưu bản nháp.' : 'Có thay đổi chưa lưu.');
    } catch (error) {
      if (closed) return;
      if (error.status === 409) {
        const current = error.current;
        const available = typeof current?.text === 'string' && Number.isInteger(current.version);
        showConflict(available ? current : null);
        if (!available) void refreshConflict();
      } else report('draft-status', 'Không lưu được bản nháp. Nội dung vẫn được giữ; hãy thử lại.');
    } finally {
      if (!closed) {
        savingDraft = false;
        syncWriting();
        if (saved || draftField.value !== text) queueDraft();
      }
    }
  }

  function resolveConflict(useServer) {
    if (!conflictDraft || conflictLoading) return;
    base = conflictDraft;
    if (useServer) draftField.value = base.text;
    conflict = false;
    conflictDraft = null;
    $('conflict').hidden = true;
    rememberDraft();
    const same = draftField.value === base.text;
    report('draft-status', same ? 'Đang dùng bản nháp trên máy chủ.' : 'Có thay đổi chưa lưu.');
    syncWriting();
    draftField.focus();
    if (!same) void saveDraft();
  }

  async function saveRevision() {
    const text = draftField.value;
    if (!base || !text.trim() || savingRevision) return;
    if (revisionAttempt?.text !== text) revisionAttempt = {id: crypto.randomUUID(), text};
    savingRevision = true;
    report('revision-status', 'Đang lưu bản sửa…');
    syncWriting();
    try {
      const {revision} = await request('/revisions', json('POST', revisionAttempt));
      if (closed) return;
      revisionAttempt = null;
      revisions = [revision, ...revisions.filter(item => item.id !== revision.id)];
      renderRevisions(revision.id);
      report('revision-status', 'Đã lưu bản sửa để đối chiếu.');
    } catch {
      if (!closed) report('revision-status', 'Không lưu được bản sửa. Hãy thử lại.');
    } finally {
      if (!closed) {
        savingRevision = false;
        syncWriting();
      }
    }
  }

  on('draft', 'input', () => {
    touchedDraft = true;
    rememberDraft();
    syncWriting();
    if (!conflict) report('draft-status', !base ? 'Đang giữ nội dung chưa đồng bộ.'
      : savingDraft ? 'Đang lưu; có thay đổi mới.' : base.text === draftField.value ? 'Đã lưu bản nháp.' : 'Đang chờ tự động lưu…');
    queueDraft();
  });
  on('save-draft', 'click', saveDraft);
  on('save-revision', 'click', saveRevision);
  on('revisions', 'change', syncWriting);
  on('refresh-conflict', 'click', refreshConflict);
  on('keep-local-draft', 'click', () => resolveConflict(false));
  on('use-server-draft', 'click', () => resolveConflict(true));

  let mode = 'idle';
  let stream;
  let recorder;
  let context;
  let analyser;
  let samples;
  let meterFrame;
  let clockTick;
  let clockLimit;
  let startedAt;
  let chunks = [];
  let bytes = 0;
  let stopReason = '';
  let pending;
  let previewUrl;
  let savingRecording = false;
  let selectedPlayback;
  let playbackUrl;
  const deleting = new Set();
  const dayLabel = new Intl.DateTimeFormat('vi-VN', {hour: '2-digit', minute: '2-digit'});

  function syncTransport(next = mode) {
    mode = next;
    $('transport').dataset.mode = mode;
    const states = {idle: 'SẴN SÀNG', asking: 'XIN QUYỀN MIC', recording: 'ĐANG GHI', practice: 'ĐANG BẤM GIỜ', stopping: 'ĐANG KẾT THÚC', preview: 'CHƯA LƯU'};
    report('record-state', states[mode]);
    disable('record', mode !== 'idle');
    disable('practice-timer', !['idle', 'asking'].includes(mode));
    disable('stop', !['recording', 'practice', 'asking'].includes(mode));
    $('pending-recording').hidden = !pending;
    disable('save-recording', !pending || savingRecording);
    disable('discard-recording', !pending || savingRecording);
    disable('recording-label', savingRecording);
  }

  function setClock(ms) {
    const seconds = Math.floor(Math.min(ms, maxMs) / 1000);
    report('timer', `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
  }

  function startClock() {
    startedAt = performance.now();
    setClock(0);
    clockTick = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      setClock(elapsed);
      if (elapsed >= maxMs) stopTransport('time');
    }, 200);
    clockLimit = setTimeout(() => stopTransport('time'), maxMs);
  }

  function stopClock() {
    clearInterval(clockTick);
    clearTimeout(clockLimit);
    if (startedAt !== undefined) setClock(performance.now() - startedAt);
    startedAt = undefined;
  }

  function stopMic() {
    cancelAnimationFrame(meterFrame);
    analyser = samples = undefined;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
    context = undefined;
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    $('signal').value = 0;
    report('signal-label', 'TÍN HIỆU · CHƯA BẬT MIC');
  }

  function startMeter() {
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      samples = new Float32Array(analyser.fftSize);
      context.createMediaStreamSource(stream).connect(analyser);
      void context.resume().catch(() => {});
      const draw = () => {
        if (!analyser || mode !== 'recording') return;
        report('signal-label', context.state === 'running' ? 'TÍN HIỆU · RMS TRỰC TIẾP' : 'TÍN HIỆU · KHÔNG ĐO ĐƯỢC');
        analyser.getFloatTimeDomainData(samples);
        let squares = 0;
        for (const sample of samples) squares += sample * sample;
        $('signal').value = context.state === 'running' ? Math.sqrt(squares / samples.length) : 0;
        meterFrame = requestAnimationFrame(draw);
      };
      draw();
    } catch { report('signal-label', 'TÍN HIỆU · KHÔNG ĐO ĐƯỢC'); }
  }

  function stopTransport(reason = '') {
    if (mode === 'asking') {
      micRequest += 1;
      syncTransport('idle');
      report('recording-status', 'Đã hủy yêu cầu micrô. Bạn vẫn có thể dùng đồng hồ.');
    } else if (mode === 'practice') {
      stopClock();
      syncTransport('idle');
      report('recording-status', 'Đã kết thúc lượt luyện không ghi âm.');
    } else if (mode === 'recording') {
      stopReason = reason;
      stopClock();
      syncTransport('stopping');
      if (recorder.state !== 'inactive') recorder.stop();
    }
  }

  function resetAudio(name) {
    const audio = $(name);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  function releasePreview() {
    pending = undefined;
    if (previewUrl) {
      resetAudio('preview');
      URL.revokeObjectURL(previewUrl);
      previewUrl = undefined;
    }
  }

  function finishRecording(active) {
    if (closed || recorder !== active) return;
    stopClock();
    stopMic();
    recorder = undefined;
    const type = (active.mimeType || chunks[0]?.type || '').split(';')[0].toLowerCase();
    const blob = new Blob(chunks, {type});
    chunks = [];
    if (stopReason === 'error' || !blob.size || blob.size > maxBytes || !['audio/webm', 'audio/ogg'].includes(type)) {
      report('recording-status', blob.size > maxBytes
        ? 'Bản thu vượt 4 MiB nên không thể lưu. Hãy thu ngắn hơn.'
        : 'Không tạo được bản thu WebM/ogg. Bạn vẫn có thể dùng đồng hồ.');
      syncTransport('idle');
      return;
    }
    pending = blob;
    previewUrl = URL.createObjectURL(blob);
    $('preview').src = previewUrl;
    $('recording-label').value = '';
    const limit = stopReason === 'time' ? 'Đã đạt 2 phút. ' : stopReason === 'size' ? 'Đã dừng gần giới hạn 4 MiB. ' : '';
    report('recording-status', `${limit}Hãy nghe lại và chọn “Lưu bản thu” nếu muốn giữ.`);
    syncTransport('preview');
  }

  let micRequest = 0;
  async function startRecording() {
    if (mode !== 'idle') return;
    const MediaRecorder = window.MediaRecorder;
    const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg']
      .find(type => MediaRecorder?.isTypeSupported?.(type));
    if (!mimeType || !navigator.mediaDevices?.getUserMedia) {
      report('recording-status', 'Trình duyệt không hỗ trợ ghi WebM/ogg hoặc không có quyền truy cập micrô. Hãy dùng đồng hồ.');
      return;
    }
    const attempt = ++micRequest;
    setClock(0);
    syncTransport('asking');
    report('recording-status', 'Đang chờ quyền truy cập micrô…');
    try {
      const input = await navigator.mediaDevices.getUserMedia({audio: true});
      if (closed || attempt !== micRequest) {
        input.getTracks().forEach(track => track.stop());
        return;
      }
      stream = input;
      const active = new MediaRecorder(stream, {mimeType, audioBitsPerSecond: 96_000});
      recorder = active;
      chunks = [];
      bytes = 0;
      stopReason = '';
      active.addEventListener('dataavailable', event => {
        if (closed || recorder !== active || !event.data.size) return;
        chunks.push(event.data);
        bytes += event.data.size;
        if (bytes >= maxBytes - 128 * 1024) stopTransport('size');
      });
      active.addEventListener('stop', () => finishRecording(active), {once: true});
      active.addEventListener('error', () => {
        if (closed || recorder !== active) return;
        stopTransport('error');
        stopReason = 'error';
        finishRecording(active);
      }, {once: true});
      active.start(250);
      syncTransport('recording');
      startClock();
      startMeter();
      report('recording-status', 'Đang ghi âm. Âm thanh chỉ được gửi đến máy chủ cục bộ khi bạn bấm lưu.');
    } catch (error) {
      if (closed || attempt !== micRequest) return;
      recorder = undefined;
      stopMic();
      syncTransport('idle');
      report('recording-status', error.name === 'NotAllowedError' || error.name === 'SecurityError'
        ? 'Chưa được cấp quyền micrô. Hãy cấp quyền trong trình duyệt hoặc chọn “Chỉ dùng giờ”.'
        : 'Không mở được micrô. Kiểm tra thiết bị hoặc chọn “Chỉ dùng giờ”.');
    }
  }

  async function saveRecording() {
    if (!pending || savingRecording) return;
    savingRecording = true;
    syncTransport();
    report('recording-status', 'Đang lưu bản thu…');
    const label = $('recording-label').value.trim() || `Bản thu ${dayLabel.format(new Date())}`;
    try {
      const {recording} = await request(`/recordings?${new URLSearchParams({label})}`, {
        method: 'POST', headers: {'Content-Type': pending.type}, body: pending,
      });
      if (closed) return;
      recordings = [recording, ...recordings.filter(item => item.id !== recording.id)];
      releasePreview();
      syncTransport('idle');
      renderRecordings();
      report('recording-status', 'Đã lưu bản thu.');
    } catch (error) {
      if (!closed) report('recording-status', error.status === 413
        ? 'Máy chủ từ chối bản thu vì quá lớn. Bản nghe thử vẫn được giữ.'
        : 'Không lưu được bản thu. Bản nghe thử vẫn được giữ; hãy thử lại.');
    } finally {
      if (!closed) {
        savingRecording = false;
        syncTransport();
      }
    }
  }

  function closePlayback() {
    selectedPlayback = undefined;
    $('playback').hidden = true;
    if (playbackUrl) {
      resetAudio('player');
      URL.revokeObjectURL(playbackUrl);
      playbackUrl = undefined;
    }
  }

  async function playRecording(recording) {
    closePlayback();
    const selection = {id: recording.id};
    selectedPlayback = selection;
    report('recording-status', 'Đang tải bản thu…');
    try {
      const audio = await request(`/recordings/${encodeURIComponent(recording.id)}`, {}, 'blob');
      if (closed || selectedPlayback !== selection) return;
      playbackUrl = URL.createObjectURL(audio);
      $('player').src = playbackUrl;
      report('playback-label', recording.label);
      $('playback').hidden = false;
      report('recording-status', 'Bản thu đã sẵn sàng để nghe.');
      void $('player').play().catch(() => {});
    } catch {
      if (!closed && selectedPlayback === selection) report('recording-status', 'Không tải được bản thu. Hãy thử lại.');
    }
  }

  async function deleteRecording(recording) {
    if (deleting.has(recording.id) || !window.confirm(`Xóa bản thu “${recording.label}”?`)) return;
    deleting.add(recording.id);
    renderRecordings();
    report('recording-status', 'Đang xóa bản thu…');
    try {
      await request(`/recordings/${encodeURIComponent(recording.id)}`, {method: 'DELETE'}, 'none');
      if (closed) return;
      if (selectedPlayback?.id === recording.id) closePlayback();
      recordings = recordings.filter(item => item.id !== recording.id);
      report('recording-status', 'Đã xóa bản thu.');
    } catch {
      if (!closed) report('recording-status', 'Không xóa được bản thu. Hãy thử lại.');
    } finally {
      deleting.delete(recording.id);
      if (!closed) renderRecordings();
    }
  }

  function renderRecordings() {
    const list = $('recordings');
    if (!recordings.length) {
      list.replaceChildren(make('li', loaded ? 'Chưa có bản thu nào.' : 'Chưa tải danh sách bản thu.'));
      return;
    }
    list.replaceChildren(...recordings.map(recording => {
      const row = make('li', undefined, 'recording-row');
      const info = make('div');
      info.append(make('strong', recording.label), make('small', timeLabel(recording.createdAt)));
      const play = make('button', 'Nghe', 'play-recording');
      const remove = make('button', 'Xóa', 'delete-recording');
      play.type = remove.type = 'button';
      play.disabled = remove.disabled = deleting.has(recording.id);
      play.setAttribute('aria-label', `Nghe: ${recording.label}`);
      remove.setAttribute('aria-label', `Xóa: ${recording.label}`);
      play.addEventListener('click', () => playRecording(recording));
      remove.addEventListener('click', () => deleteRecording(recording));
      row.append(info, play, remove);
      return row;
    }));
  }

  on('record', 'click', startRecording);
  on('stop', 'click', () => stopTransport());
  on('practice-timer', 'click', () => {
    if (!['idle', 'asking'].includes(mode)) return;
    micRequest += 1;
    syncTransport('practice');
    startClock();
    report('recording-status', 'Đang bấm giờ luyện nói, không bật micrô.');
  });
  on('save-recording', 'click', saveRecording);
  on('discard-recording', 'click', () => {
    releasePreview();
    syncTransport('idle');
    report('recording-status', 'Đã bỏ bản thu chưa lưu.');
    $('record').focus();
  });
  on('close-playback', 'click', closePlayback);

  async function load() {
    if (loading || loaded) return;
    loading = true;
    $('reload').hidden = true;
    report('load-status', 'Đang tải dữ liệu…');
    try {
      const state = await request();
      if (closed) return;
      const local = draftField.value;
      const cached = readUnsaved() ?? unsaved;
      const oldVersion = cached?.version ?? null;
      loaded = true;
      base = state.draft;
      revisions = state.revisions;
      const existing = new Set(recordings.map(item => item.id));
      recordings.push(...state.recordings.filter(item => !existing.has(item.id)));
      if (!touchedDraft && !unsaved) draftField.value = base.text;
      if (local !== base.text && (touchedDraft || unsaved) && oldVersion !== base.version && (oldVersion !== null || base.text)) {
        // Keep the original version in sessionStorage until the user picks a resolution.
        base = {text: state.draft.text, version: oldVersion};
        showConflict(state.draft);
      } else {
        rememberDraft();
        report('draft-status', base.text === draftField.value ? 'Đã tải bản nháp.' : 'Đang chờ tự động lưu…');
        queueDraft();
      }
      renderRevisions();
      renderRecordings();
      report('load-status', '');
    } catch {
      if (closed) return;
      report('load-status', 'Không tải được dữ liệu từ máy chủ cục bộ.');
      report('draft-status', 'Bạn có thể viết tiếp trong tab này rồi thử tải lại.');
      $('reload').hidden = false;
    } finally {
      loading = false;
    }
  }

  on('reload', 'click', load);
  renderRevisions();
  renderRecordings();
  void load();

  function cleanup() {
    if (closed) return;
    closed = true;
    lifetime.abort();
    clearTimeout(autosave);
    stopClock();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    recorder = undefined;
    chunks = [];
    stopMic();
    releasePreview();
    closePlayback();
    root.remove();
    mounts.delete(host);
  }

  mounts.set(host, cleanup);
  return cleanup;
}
