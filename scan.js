/* Tab Scan */
(() => {
const { makeCanvas, scaled, rotate90, detectQuad, warp, applyFilter, buildPdf } = window.ScanImg;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const Q = [ { name: 'Nhỏ gọn', desc: 'Gửi Zalo, email', max: 1200, q: .55 }, { name: 'Vừa', desc: 'Đọc và in thường', max: 1700, q: .72 }, { name: 'Cao', desc: 'Giữ nét tối đa', max: 2500, q: .88 } ];
const SRC_MAX = 2800;
let pages = [], cur = 0, quality = 1, stream = null, last = null, encoded = [], estimateRun = 0, job = null;

const show = id => { $$('#scan section').forEach(s => s.classList.toggle('on', s.id === 's_' + id)); if (id !== 'camera') stopCamera(); };
const busy = async fn => { $('#s_busy').hidden = false; await new Promise(r => setTimeout(r, 30)); try { return await fn(); } finally { $('#s_busy').hidden = true; } };
const mb = n => n < 1048576 / 10 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const free = c => { if (c) c.width = c.height = 0; };
async function load(blob) {
  const url = URL.createObjectURL(blob);
  try { const img = new Image(); img.src = url; await img.decode(); const c = makeCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); return c; }
  finally { URL.revokeObjectURL(url); }
}
let srcCache = null, viewCache = null;
async function source(p) {
  if (srcCache?.blob !== p.blob) { free(srcCache?.c); srcCache = { blob: p.blob, c: await load(p.blob) }; }
  return srcCache.c;
}
async function flat(p, max) { return warp(await source(p), p.quad, max); }
async function preview(p) {
  const key = p.blob, quad = p.quad.join();
  if (viewCache?.key !== key || viewCache.quad !== quad) { free(viewCache?.c); viewCache = { key, quad, c: await flat(p, 1100) }; }
  return viewCache.c;
}
const toBlob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('toBlob')), 'image/jpeg', q));

/* ---- lưu trữ: chỉ 1 file cuối, ghi đè cùng một khoá ---- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('vq-scan', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction('f', mode), r = fn(t.objectStore('f')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; });
}
function renderHome() {
  $('#s_last').hidden = !last; $('#s_empty').hidden = !!last;
  if (!last) return;
  if ($('#s_lastThumb').src) URL.revokeObjectURL($('#s_lastThumb').src);
  $('#s_lastThumb').src = URL.createObjectURL(last.images[0]);
  $('#s_lastName').textContent = last.name;
  $('#s_lastInfo').textContent = `${last.images.length} trang · ${mb(last.pdf.size)}`;
}
function openViewer() {
  $('#s_pages').querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
  $('#s_pages').replaceChildren(...last.images.map((b, i) => Object.assign(new Image(), { src: URL.createObjectURL(b), alt: 'Trang ' + (i + 1) })));
  $('#s_vName').textContent = last.name; show('viewer');
  setZoom(1); $('#s_pages').scrollTo(0, 0);
}
/* phóng to tài liệu: 2 ngón, bấm đúp, nút − +, Ctrl + lăn chuột. (mx,my) là điểm giữ nguyên trên màn hình */
let zoom = 1;
function setZoom(z, mx, my) {
  const box = $('#s_pages'), r = box.getBoundingClientRect();
  z = Math.min(5, Math.max(1, z));
  const x = mx === undefined ? box.clientWidth / 2 : mx - r.left, y = my === undefined ? box.clientHeight / 2 : my - r.top;
  const cx = (box.scrollLeft + x) / zoom, cy = (box.scrollTop + y) / zoom;
  zoom = z; box.style.setProperty('--z', z);
  box.scrollLeft = cx * z - x; box.scrollTop = cy * z - y;
  $('#s_zVal').textContent = Math.round(z * 100) + '%';
}
function initZoom() {
  const box = $('#s_pages');
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  let d0 = 0, z0 = 1, tapT = 0, tapX = 0, tapY = 0, down = null;
  box.addEventListener('touchstart', e => {
    if (e.touches.length === 2) { d0 = dist(e.touches); z0 = zoom; down = null; tapT = 0; e.preventDefault(); }
    else down = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: false });
  box.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !d0) return;
    e.preventDefault();
    const t = e.touches;
    setZoom(z0 * dist(t) / d0, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
  }, { passive: false });
  box.addEventListener('touchend', e => {
    if (e.touches.length < 2) d0 = 0;
    if (!down || e.touches.length) return;
    const p = e.changedTouches[0], now = Date.now();
    if (Math.hypot(p.clientX - down.x, p.clientY - down.y) > 10) { tapT = 0; return; }
    if (now - tapT < 300 && Math.hypot(p.clientX - tapX, p.clientY - tapY) < 30) { e.preventDefault(); tapT = 0; setZoom(zoom > 1 ? 1 : 2.5, p.clientX, p.clientY); }
    else { tapT = now; tapX = p.clientX; tapY = p.clientY; }
  }, { passive: false });
  box.addEventListener('dblclick', e => setZoom(zoom > 1 ? 1 : 2.5, e.clientX, e.clientY));
  box.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 200), e.clientX, e.clientY); }, { passive: false });
  /* chặn Safari phóng cả trang khi đang chụm trong màn xem */
  ['gesturestart', 'gesturechange'].forEach(n => box.addEventListener(n, e => e.preventDefault()));
  $('#s_zIn').onclick = () => setZoom(zoom * 1.5);
  $('#s_zOut').onclick = () => setZoom(zoom / 1.5);
  $('#s_zVal').onclick = () => setZoom(1);
}
async function share() {
  const file = new File([last.pdf], last.name, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = last.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/* ---- thêm ảnh ---- */
async function addImage(input) {
  const src = scaled(input, SRC_MAX), small = scaled(src, 400);
  const blob = await toBlob(src, .92), tb = await toBlob(small, .7);
  pages.push({ blob, quad: detectQuad(src), filter: pages[0]?.filter || 'clear', thumb: URL.createObjectURL(tb), ok: false });
  free(src); free(small);
}
async function addFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('image/'));
  if (!list.length) return;
  let failed = 0;
  await busy(async () => {
    for (const f of list) {
      const url = URL.createObjectURL(f);
      try { const img = new Image(); img.src = url; await img.decode(); await addImage(img); }
      catch { failed++; }
      finally { URL.revokeObjectURL(url); }
    }
  });
  if (failed) alert(`Không đọc được ${failed} ảnh.`);
  if (pages.length) renderArrange();
}
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
    $('#s_video').srcObject = stream; updateCamera(); show('camera');
  } catch { $('#s_camInput').click(); }
}
function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
function updateCamera() {
  $('#s_camCount').textContent = `Đã chụp ${pages.length} trang`;
  const p = pages[pages.length - 1];
  p ? $('#s_camThumb').src = p.thumb : $('#s_camThumb').removeAttribute('src');
}
let camStart = 0;
function add(kind) {
  if (kind === 'more') { $('#s_add').hidden = false; return; }
  camStart = pages.length;
  kind === 'cam' ? startCamera() : $('#s_libInput').click();
}

/* ---- sắp xếp ---- */
function renderArrange() {
  $('#s_arrCount').textContent = pages.length + ' ảnh';
  $('#s_grid').replaceChildren(...pages.map((p, i) => {
    const el = document.createElement('div'); el.className = 'cell'; el.dataset.i = i;
    el.innerHTML = `<img src="${p.thumb}" alt=""><span>Trang ${i + 1}</span><button aria-label="Bỏ trang ${i + 1}">×</button>`;
    el.querySelector('button').onclick = () => { URL.revokeObjectURL(p.thumb); pages.splice(i, 1); pages.length ? renderArrange() : show('home'); };
    el.onpointerdown = e => {
      if (e.target.tagName === 'BUTTON') return;
      el.setPointerCapture(e.pointerId); el.classList.add('drag');
      el.onpointerup = ev => {
        const to = document.elementsFromPoint(ev.clientX, ev.clientY).map(n => n.closest('.cell')).find(n => n && n !== el);
        if (to) { const [m] = pages.splice(i, 1); pages.splice(+to.dataset.i, 0, m); }
        renderArrange();
      };
      el.onpointercancel = () => renderArrange();
    };
    return el;
  }));
  show('arrange');
}

/* ---- cắt 4 góc ---- */
async function renderCrop() {
  show('crop');
  const p = pages[cur], stage = $('#s_crop main'), cv = $('#s_cropCv'), src = await source(p);
  const k = Math.min((stage.clientWidth - 48) / src.width, (stage.clientHeight - 48) / src.height);
  cv.width = src.width * k; cv.height = src.height * k;
  cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
  $('#s_cropNum').textContent = `${cur + 1}/${pages.length}`;
  drawQuad();
}
function drawQuad() {
  const q = pages[cur].quad, cv = $('#s_cropCv');
  $('#s_cropSvg polygon').setAttribute('points', q.map(([x, y]) => `${x * cv.width},${y * cv.height}`).join(' '));
  $$('#s_cropWrap i').forEach((h, i) => { h.style.left = q[i][0] * 100 + '%'; h.style.top = q[i][1] * 100 + '%'; });
}
$$('#s_cropWrap i').forEach((h, i) => {
  h.onpointerdown = e => h.setPointerCapture(e.pointerId);
  h.onpointermove = e => {
    if (!h.hasPointerCapture(e.pointerId)) return;
    const r = $('#s_cropWrap').getBoundingClientRect(), c = v => Math.min(1, Math.max(0, v));
    pages[cur].quad[i] = [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
    pages[cur].ok = false; drawQuad();
  };
});

/* ---- bộ lọc ---- */
async function renderFilter() {
  show('filter');
  const p = pages[cur];
  p.ok = true;
  const view = applyFilter(await preview(p), p.filter), cv = $('#s_preview');
  cv.width = view.width; cv.height = view.height; cv.getContext('2d').drawImage(view, 0, 0); free(view);
  $('#s_fNum').textContent = `${cur + 1}/${pages.length}`;
  $('#s_prev').hidden = cur === 0; $('#s_next').hidden = cur === pages.length - 1;
  $$('#s_filters button').forEach(b => { b.classList.toggle('sel', b.dataset.f === p.filter); b.setAttribute('aria-pressed', b.dataset.f === p.filter); });
  $('#s_thumbs').replaceChildren(...pages.map((pg, i) => { const im = new Image(); im.src = pg.thumb; im.alt = 'Trang ' + (i + 1); im.className = i === cur ? 'sel' : ''; im.onclick = () => go(i); return im; }));
}
/* sang trang khác: trang chưa duyệt khung thì qua màn cắt trước */
function go(i) { cur = i; busy(async () => pages[i].ok ? renderFilter() : renderCrop()); }

/* ---- tạo PDF ---- */
async function encode(level, cache = encoded) {
  if (cache[level]) return cache[level];
  const out = [];
  for (const p of [...pages]) {
    const f = await flat(p, Q[level].max), c = applyFilter(f, p.filter);
    const blob = await toBlob(c, Q[level].q);
    out.push({ w: c.width, h: c.height, blob, bytes: new Uint8Array(await blob.arrayBuffer()) });
    free(f); free(c);
    await new Promise(r => setTimeout(r));
  }
  return cache[level] = out;
}
async function renderExport() {
  show('export'); encoded = [];
  const run = ++estimateRun, sizes = [];
  $('#s_expNum').textContent = pages.length + ' trang';
  $('#s_expThumbs').replaceChildren();
  $('#s_quality').replaceChildren();
  for (const [i, p] of pages.entries()) {
    const f = await flat(p, 260), c = applyFilter(f, p.filter), im = new Image();
    im.alt = 'Trang ' + (i + 1); im.src = c.toDataURL('image/jpeg', .7); free(f); free(c);
    if (run !== estimateRun) return;
    $('#s_expThumbs').append(im);
  }
  const draw = () => {
    $('#s_quality').replaceChildren(...Q.map((x, i) => {
      const b = document.createElement('button'); b.className = i === quality ? 'sel' : '';
      b.innerHTML = `<span><b>${x.name}</b><br><small>${x.desc}</small></span><b>${sizes[i] ? '≈ ' + mb(sizes[i]) : '…'}</b>`;
      b.onclick = () => { quality = i; draw(); };
      return b;
    }));
    $('#s_make').textContent = 'Tạo PDF' + (sizes[quality] ? ' · ≈ ' + mb(sizes[quality]) : '');
  };
  draw();
  for (const i of [quality, 0, 1, 2]) {
    await new Promise(r => setTimeout(r, 30));
    if (run !== estimateRun) return;
    const out = await (job = encode(i));
    if (run !== estimateRun) return;
    sizes[i] = buildPdf(out).size; draw();
  }
}
async function makePdf() {
  estimateRun++;
  await busy(async () => {
    await job;
    const out = await encode(quality), d = new Date(), two = n => String(n).padStart(2, '0');
    const file = { name: `Scan ${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}.pdf`, pdf: buildPdf(out), images: out.map(o => o.blob) };
    try { await store('readwrite', s => s.put(file, 'last')); }
    catch { alert('Không lưu được vào máy. Hãy bấm chia sẻ để lưu file ra ngoài trước khi đóng app.'); }
    last = file;
    pages.forEach(p => URL.revokeObjectURL(p.thumb)); pages = []; encoded = [];
    renderHome(); show('home');
  });
}

/* ---- sự kiện ---- */
$$('[data-add]').forEach(b => b.onclick = () => add(b.dataset.add));
$$('[data-src]').forEach(b => b.onclick = () => { $('#s_add').hidden = true; add(b.dataset.src); });
$('#s_addCancel').onclick = () => $('#s_add').hidden = true;
$('#s_libInput').onchange = $('#s_camInput').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
$('#s_shoot').onclick = async () => {
  const v = $('#s_video'); if (!v.videoWidth) return;
  const c = makeCanvas(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0);
  await addImage(c); updateCamera();
};
$('#s_camDone').onclick = () => pages.length ? renderArrange() : show('home');
$('#s_camCancel').onclick = () => { pages.splice(camStart).forEach(p => URL.revokeObjectURL(p.thumb)); pages.length ? renderArrange() : show('home'); };
$$('[data-home]').forEach(b => b.onclick = () => {
  if (b.closest('#s_arrange')) { if (!confirm('Bỏ các ảnh đang làm?')) return; pages.forEach(p => URL.revokeObjectURL(p.thumb)); pages = []; }
  show('home');
});
$('#s_arrNext').onclick = () => { cur = 0; renderCrop(); };
$('#s_cropBack').onclick = () => cur ? (cur--, renderFilter()) : renderArrange();
$('#s_rotate').onclick = () => busy(async () => {
  const p = pages[cur], turned = rotate90(await source(p));
  p.blob = await toBlob(turned, .92); free(turned);
  p.quad = [3, 0, 1, 2].map(i => [1 - p.quad[i][1], p.quad[i][0]]); p.ok = false; await renderCrop();
});
$('#s_auto').onclick = async () => { const p = pages[cur]; p.quad = detectQuad(await source(p)); p.ok = false; drawQuad(); };
$('#s_cropNext').onclick = () => busy(renderFilter);
$('#s_filterBack').onclick = () => renderCrop();
$('#s_prev').onclick = () => go(cur - 1);
$('#s_next').onclick = () => go(cur + 1);
$$('#s_filters button').forEach(b => b.onclick = () => busy(async () => {
  ($('#s_all').checked ? pages : [pages[cur]]).forEach(p => p.filter = b.dataset.f); await renderFilter();
}));
$('#s_all').onchange = e => { if (e.target.checked) pages.forEach(p => p.filter = pages[cur].filter); };
$('#s_done').onclick = () => {
  const i = pages.findIndex(p => !p.ok);   // còn trang chưa duyệt khung cắt
  if (i >= 0) return go(i);
  renderExport();
};
$('#s_expBack').onclick = () => { estimateRun++; renderFilter(); };
$('#s_make').onclick = makePdf;
initZoom();
/* bấm = mở file; bấm giữ (hoặc chuột phải) = đổi tên hoặc xoá */
let holdT = null, held = false, x0 = 0, y0 = 0;
const askDelete = () => {
  held = true; clearTimeout(holdT);
  $('#s_delMsg').textContent = last.name; $('#s_delAsk').hidden = false; $('#s_delYes').hidden = true; $('#s_ren').hidden = false; $('#s_renBox').hidden = true; $('#s_del').classList.remove('renaming'); $('#s_del').hidden = false;
};
const openBtn = $('#s_openLast');
openBtn.onpointerdown = e => { held = false; x0 = e.clientX; y0 = e.clientY; clearTimeout(holdT); if (e.button === 0) holdT = setTimeout(askDelete, 550); };
openBtn.onpointermove = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(holdT); };
openBtn.onpointerup = openBtn.onpointercancel = openBtn.onpointerleave = () => clearTimeout(holdT);
openBtn.oncontextmenu = e => { e.preventDefault(); askDelete(); };
openBtn.onclick = () => { if (!held) openViewer(); held = false; };
/* vừa hiện bảng thì bỏ qua cú nhả tay đầu tiên */
let armed = false;
$('#s_del').onpointerdown = () => armed = true;
const closeDel = () => { $('#s_renInput').blur(); $('#s_del').hidden = true; armed = false; };
$('#s_ren').onclick = () => {
  $('#s_ren').hidden = $('#s_delAsk').hidden = true; $('#s_renBox').hidden = false; $('#s_del').classList.add('renaming');
  $('#s_delMsg').textContent = 'Đổi tên file';
  const i = $('#s_renInput'); i.value = last.name.replace(/\.pdf$/i, ''); i.focus(); i.setSelectionRange(0, i.value.length);
};
const saveName = async () => {
  const base = $('#s_renInput').value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\.pdf$/i, '').trim().slice(0, 100);
  if (!base) { $('#s_delMsg').textContent = 'Hãy nhập tên file'; return; }
  const next = { ...last, name: base + '.pdf' };
  try { await store('readwrite', s => s.put(next, 'last')); } catch { alert('Chưa đổi được tên, thử lại.'); return; }
  last = next; closeDel(); renderHome();
};
$('#s_renSave').onclick = saveName;
$('#s_renInput').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveName(); } };
$('#s_del').onclick = e => { if (armed && e.target.id === 's_del') closeDel(); };
$('#s_delNo').onclick = closeDel;
$('#s_delAsk').onclick = () => { $('#s_ren').hidden = true; $('#s_delMsg').textContent = `Xoá "${last.name}"? Không khôi phục lại được.`; $('#s_delAsk').hidden = true; $('#s_delYes').hidden = false; };
$('#s_delYes').onclick = async () => {
  try { await store('readwrite', s => s.delete('last')); } catch { alert('Chưa xoá được, thử lại.'); return; }
  last = null; closeDel(); renderHome();
  $('#s_pages').querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src)); $('#s_pages').replaceChildren();
};
$$('.share').forEach(b => b.onclick = share);
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if ($('#scan.on') && $('#s_home.on, #s_arrange.on')) addFiles(e.dataTransfer.files); });
addEventListener('resize', () => { if ($('#s_crop.on')) renderCrop(); });
/* iOS dừng camera khi app xuống nền -> bật lại khi quay về */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('#s_camera.on')) { stopCamera(); startCamera(); } });
show('home');
store('readonly', s => s.get('last')).then(f => { last = f || null; renderHome(); }).catch(renderHome);
})();
