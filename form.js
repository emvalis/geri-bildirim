/* Form */
(function () {
"use strict";

var ENDPOINT = "https://emvalis-feedback.kuralay7221.workers.dev";
var MAX_FILES = 5;
var MAX_SIZE = 20 * 1024 * 1024;   // dosya başına (Telegram bot sınırı 50 MB; worker ile aynı olmalı)
var MAX_TOTAL = 50 * 1024 * 1024;  // toplam
var COOLDOWN = 30000;
var LS_KEY = "emvalis-last";
var BLOCKED = /\.(php|phtml|phar|exe|bat|cmd|sh|com|msi|js|jar|vbs|ps1|scr|cgi|pl|htm|html|apk|dll|lnk|hta)$/i;

function $(id) { return document.getElementById(id); }
function mb(b) { return (b / 1048576).toFixed(0); }

var files = [], busy = false, resetTimer = 0;

$("hint").textContent = "En fazla " + MAX_FILES + " dosya · her biri " + mb(MAX_SIZE) + " MB" + (matchMedia("(pointer:fine)").matches ? " · sürükle-bırak ve Ctrl+V desteklenir" : "");

/* ---------- Uyarı sesleri (dosya gerekmez, Web Audio ile üretilir) ---------- */
var SND_KEY = "emvalis-snd", ac = null, soundOn = true;
try { soundOn = localStorage.getItem(SND_KEY) !== "0"; } catch (x) {}
var SVG0 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>';
var SPK = { on: SVG0 + '<path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>', off: SVG0 + '<path d="M17 9l5 6M22 9l-5 6"/></svg>' };

function paintSnd() {
  $("snd").innerHTML = soundOn ? SPK.on : SPK.off;
  $("snd").setAttribute("aria-pressed", soundOn ? "true" : "false");
  $("snd").setAttribute("aria-label", soundOn ? "Sesi kapat" : "Sesi aç");
}
function getAC() {
  if (!ac) { var C = window.AudioContext || window.webkitAudioContext; if (C) { try { ac = new C(); } catch (x) {} } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
// Tarayıcılar sesi ancak kullanıcı etkileşiminden sonra çalmaya izin verir
["pointerdown", "keydown", "touchstart"].forEach(function (t) { document.addEventListener(t, getAC, { passive: true }); });

function tone(f, t0, d, type, v) {
  var c = ac, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + d + 0.05);
}
function sfx(type) {
  if (!soundOn) return;
  var c = getAC();
  if (!c) return;
  function go() {
    if (type === "ok") { tone(523.25, 0, .25, "sine", .18); tone(659.25, .11, .25, "sine", .18); tone(783.99, .22, .5, "sine", .18); }
    else if (type === "err") { tone(220, 0, .18, "sawtooth", .1); tone(165, .2, .32, "sawtooth", .1); }
    else { tone(880, 0, .2, "sine", .15); tone(660, .14, .32, "sine", .12); }
  }
  if (c.state === "suspended") c.resume().then(go, function () {}); else go();
  if (type === "err" && navigator.vibrate) navigator.vibrate([60, 40, 60]);
}
$("snd").onclick = function () {
  soundOn = !soundOn;
  try { localStorage.setItem(SND_KEY, soundOn ? "1" : "0"); } catch (x) {}
  paintSnd();
  if (soundOn) sfx("info");
};
paintSnd();

/* ---------- Modal ---------- */
var ICONS = {
  ok: '<svg viewBox="0 0 52 52"><circle class="d" pathLength="1" cx="26" cy="26" r="22"/><path class="d d2" pathLength="1" d="M16 27l7 7 14-15"/></svg>',
  err: '<svg viewBox="0 0 52 52"><circle class="d" pathLength="1" cx="26" cy="26" r="22"/><path class="d d2" pathLength="1" d="M19 19l14 14M33 19L19 33"/></svg>',
  info: '<svg viewBox="0 0 52 52"><circle class="d" pathLength="1" cx="26" cy="26" r="22"/><path class="d d2" pathLength="1" d="M26 24v11M26 17v.5"/></svg>'
};
var lastFocus = null, closeTimer = 0, onClose = null;

function openModal(type, title, text, cb) {
  clearTimeout(closeTimer);
  if ($("ov").hidden) lastFocus = document.activeElement;
  onClose = cb || null;
  $("dlg").className = "dlg " + type;
  $("mi").innerHTML = ICONS[type] || ICONS.info;
  $("mt").textContent = title;
  $("mm").textContent = text;
  $("ov").hidden = false;
  void $("ov").offsetWidth;
  $("ov").classList.add("open");
  if (type === "err") $("dlg").classList.add("shk");
  sfx(type);
  $("mo").focus();
}

function closeModal() {
  if ($("ov").hidden) return;
  $("ov").classList.remove("open");
  closeTimer = setTimeout(function () {
    $("ov").hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    var cb = onClose; onClose = null;
    if (cb) cb();
  }, 220);
}

$("mo").onclick = closeModal;
$("ov").addEventListener("click", function (e) { if (e.target === $("ov")) closeModal(); });
document.addEventListener("keydown", function (e) {
  if ($("ov").hidden) return;
  if (e.key === "Escape") closeModal();
  else if (e.key === "Tab") { e.preventDefault(); $("mo").focus(); }
});

/* ---------- Yardımcılar ---------- */
function setBtn(text, pct, ok) {
  $("bt").textContent = text;
  $("fill").style.width = pct + "%";
  $("btn").classList.toggle("ok", !!ok);
}
function lsGet() { try { return Number(localStorage.getItem(LS_KEY)) || 0; } catch (x) { return 0; } }
function lsSet(v) { try { localStorage.setItem(LS_KEY, String(v)); } catch (x) {} }
function totalSize() { var t = 0; for (var i = 0; i < files.length; i++) t += files[i].size; return t; }

function setInvalid(inputId, groupId, bad) {
  var g = $(groupId);
  g.classList.remove("err");
  if (bad) { void g.offsetWidth; g.classList.add("err"); $(inputId).setAttribute("aria-invalid", "true"); }
  else $(inputId).removeAttribute("aria-invalid");
}
[["contact", "fs"], ["message", "fm"]].forEach(function (p) {
  $(p[0]).addEventListener("input", function () { setInvalid(p[0], p[1], false); });
});

function render() {
  var box = $("files");
  box.innerHTML = "";
  files.forEach(function (f, i) {
    var c = document.createElement("div");
    c.className = "chip";
    var s = document.createElement("span");
    s.textContent = f.name + " · " + (f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + " KB" : (f.size / 1048576).toFixed(1) + " MB");
    s.title = f.name;
    var x = document.createElement("button");
    x.type = "button";
    x.textContent = "✕";
    x.setAttribute("aria-label", f.name + " dosyasını kaldır");
    x.onclick = function () { if (busy) return; files.splice(i, 1); render(); };
    c.appendChild(s);
    c.appendChild(x);
    box.appendChild(c);
  });
}

["dz", "dc", "dv"].forEach(function (id) {
  $(id).onkeydown = function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(id).querySelector("input").click(); }
  };
});

function onPick(e) {
  var input = e.target;
  var picked = Array.prototype.slice.call(input.files || []);
  input.value = "";
  addFiles(picked);
}

function addFiles(picked) {
  var msgs = [];
  function add(m) { if (msgs.indexOf(m) < 0) msgs.push(m); }

  if (busy) return;

  picked.forEach(function (f) {
    if (files.some(function (g) { return g.name === f.name && g.size === f.size && g.lastModified === f.lastModified; })) return;
    if (files.length >= MAX_FILES) return add("En fazla " + MAX_FILES + " dosya ekleyebilirsiniz.");
    if (f.size === 0) return add(f.name + " boş bir dosya.");
    if (BLOCKED.test(f.name)) return add(f.name + " türü güvenlik nedeniyle kabul edilmiyor.");
    if (f.size > MAX_SIZE) return add(f.name + " " + mb(MAX_SIZE) + " MB sınırını aşıyor.");
    if (totalSize() + f.size > MAX_TOTAL) return add("Toplam dosya boyutu " + mb(MAX_TOTAL) + " MB'ı geçemez.");
    files.push(f);
  });

  render();
  if (msgs.length) openModal("info", "Bazı dosyalar eklenemedi", msgs.join("\n"));
}
$("fi").onchange = $("ci").onchange = $("cv").onchange = onPick;

/* Sürükle-bırak, panodan yapıştır, Ctrl+Enter, karakter sayacı */
var cardEl = document.querySelector(".card"), dragN = 0;
function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") > -1; }
window.addEventListener("dragover", function (e) { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener("drop", function (e) { if (hasFiles(e)) e.preventDefault(); });
cardEl.addEventListener("dragenter", function (e) { if (hasFiles(e)) { dragN++; cardEl.classList.add("drop"); } });
cardEl.addEventListener("dragleave", function (e) { if (hasFiles(e) && --dragN <= 0) { dragN = 0; cardEl.classList.remove("drop"); } });
cardEl.addEventListener("drop", function (e) {
  dragN = 0; cardEl.classList.remove("drop");
  if (hasFiles(e) && e.dataTransfer.files.length) addFiles(Array.prototype.slice.call(e.dataTransfer.files));
});
document.addEventListener("paste", function (e) {
  var fl = Array.prototype.slice.call((e.clipboardData && e.clipboardData.files) || []);
  if (fl.length && !e.clipboardData.getData("text/plain") && $("ov").hidden && $("cov").hidden) { e.preventDefault(); addFiles(fl); }
});
$("message").addEventListener("keydown", function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); if ($("f").requestSubmit) $("f").requestSubmit(); }
});
$("message").addEventListener("input", function () {
  var n = this.value.length, c = $("cnt");
  c.textContent = n > 2100 ? n + " / 2600" : "";
  c.classList.toggle("max", n >= 2600);
});

/* ---------- Bilgisayarda web kamerası (fotoğraf + video) ---------- */
var touch = (window.matchMedia && matchMedia("(pointer:coarse)").matches) ;
var canCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
var canRec = canCam && typeof MediaRecorder !== "undefined";
var opening = false, camT = 0, stream = null, rec = null, chunks = [], recSize = 0, recStart = 0, tick = 0, mode = "photo";

function fmt(sec) { return ("0" + Math.floor(sec / 60)).slice(-2) + ":" + ("0" + sec % 60).slice(-2); }

function closeCam() {
  clearInterval(tick);
  if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
  $("cvid").srcObject = null;
  rec = null; chunks = [];
  $("crt").hidden = true;
  $("cov").classList.remove("open");
  clearTimeout(camT);
  camT = setTimeout(function () { $("cov").hidden = true; }, 220);
}

function cancelCam() {
  if (rec && rec.state === "recording") { rec.ondataavailable = null; rec.onstop = null; try { rec.stop(); } catch (x) {} }
  closeCam();
}

function openCam(m) {
  if (opening || stream) return;
  opening = true;
  mode = m;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: m === "video" }).then(function (s) {
    opening = false;
    stream = s;
    $("cvid").srcObject = s;
    $("cst").textContent = m === "video" ? "Kaydı başlat" : "Fotoğraf çek";
    $("crt").hidden = true;
    clearTimeout(camT);
    $("cov").hidden = false;
    void $("cov").offsetWidth;
    $("cov").classList.add("open");
    $("cshot").focus();
  }).catch(function () {
    opening = false;
    openModal("err", "Kamera açılamadı", "Kamera/mikrofon izni verilmemiş ya da cihaz bulunamadı. \"Dosya\" ile seçim yapabilirsiniz.");
  });
}

function startRec() {
  var types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"], mt = "", i;
  for (i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) { mt = types[i]; break; }
  chunks = []; recSize = 0;
  var opt = { videoBitsPerSecond: 1500000 };
  if (mt) opt.mimeType = mt;
  try { rec = new MediaRecorder(stream, opt); }
  catch (x) { closeCam(); openModal("err", "Kayıt başlatılamadı", "Tarayıcınız video kaydını desteklemiyor. \"Dosya\" ile video seçebilirsiniz."); return; }
  rec.ondataavailable = function (e) {
    if (!e.data || !e.data.size) return;
    chunks.push(e.data); recSize += e.data.size;
    if (recSize > MAX_SIZE * 0.95 && rec && rec.state === "recording") rec.stop();   // boyut sınırına gelince otomatik durdur
  };
  rec.onstop = function () {
    var type = (rec && rec.mimeType) || mt || "video/webm";
    var blob = new Blob(chunks, { type: type });
    var ext = /mp4/.test(type) ? "mp4" : "webm";
    closeCam();
    if (blob.size) addFiles([new File([blob], "video-" + Date.now() + "." + ext, { type: type.split(";")[0], lastModified: Date.now() })]);
  };
  rec.start(1000);
  recStart = Date.now();
  $("crt").hidden = false;
  $("crt").textContent = "● 00:00";
  $("cst").textContent = "Kaydı durdur";
  tick = setInterval(function () { $("crt").textContent = "● " + fmt(Math.floor((Date.now() - recStart) / 1000)); }, 500);
}

// Telefonda yerel kamera uygulaması açılır; bilgisayarda web kamerası penceresi
$("dc").addEventListener("click", function (e) {
  if (touch || !canCam) return;
  e.preventDefault();
  if (!busy) openCam("photo");
});
$("dv").addEventListener("click", function (e) {
  if (touch || !canRec) return;
  e.preventDefault();
  if (!busy) openCam("video");
});

$("cx").onclick = cancelCam;
$("cov").addEventListener("click", function (e) { if (e.target === $("cov")) cancelCam(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("cov").hidden) cancelCam(); });
document.addEventListener("keydown", function (e) {
  if (e.key === "Tab" && !$("cov").hidden) { e.preventDefault(); $(document.activeElement === $("cshot") ? "cx" : "cshot").focus(); }
});

/* Taslak ve kişi bilgisi bu cihazda saklanır */
var KEEP = ["contact", "message"];
function save() { try { var o = {}; KEEP.forEach(function (k) { o[k] = $(k).value; }); localStorage.setItem("emv-draft", JSON.stringify(o)); } catch (x) {} }
try { var d0 = JSON.parse(localStorage.getItem("emv-draft")) || {}; KEEP.forEach(function (k) { $(k).value = d0[k] || ""; }); } catch (x) {}
$("f").addEventListener("input", save);
var xhrNow = null;
$("cancel").onclick = function () { if (xhrNow) xhrNow.abort(); };
window.addEventListener("beforeunload", function (e) { if (xhrNow) { e.preventDefault(); e.returnValue = ""; } });

$("cshot").onclick = function () {
  if (mode === "video") { if (rec && rec.state === "recording") rec.stop(); else startRec(); return; }
  var v = $("cvid");
  if (!v.videoWidth) return;
  var c = document.createElement("canvas");
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext("2d").drawImage(v, 0, 0);
  c.toBlob(function (b) {
    if (!b) return;
    closeCam();
    addFiles([new File([b], "foto-" + Date.now() + ".jpg", { type: "image/jpeg", lastModified: Date.now() })]);
  }, "image/jpeg", 0.9);
};

/* ---------- Gönderim ---------- */
$("f").onsubmit = function (e) {
  e.preventDefault();
  if (busy) return;

  var form = e.target;
  var contact = $("contact").value.trim();
  var msg = $("message").value.trim();
  var okC = !contact || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  setInvalid("contact", "fs", !okC);
  setInvalid("message", "fm", !msg);
  if (!okC || !msg) { (!okC ? $("contact") : $("message")).focus(); return; }

  var now = Date.now(), last = lsGet();
  var wait = (last && last <= now) ? COOLDOWN - (now - last) : 0;
  if (wait > 0) {
    openModal("info", "Biraz bekleyin", Math.ceil(wait / 1000) + " saniye sonra tekrar deneyebilirsiniz.");
    return;
  }
  if (location.protocol === "file:") {
    openModal("err", "Sayfa dosyadan açılmış", "Gönderim için https://emvalis.github.io/geri-bildirim/ adresini kullanın.");
    return;
  }

  busy = true;
  $("btn").disabled = true;
  setBtn("Gönderiliyor… 0%", 0);

  var fd = new FormData(form);
  var ref = "EMV-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  var head = [ref, "E-posta: " + (contact || "belirtilmedi"), "Cihaz: " + navigator.userAgent.slice(0, 140) + " | " + screen.width + "x" + screen.height];
  fd.set("sicil", (contact || "belirtilmedi").slice(0, 50));   // mevcut worker "sicil" alanını bekliyor
  fd.set("message", head.join("\n") + "\n\n" + msg);
  files.forEach(function (f) { fd.append("files", f, f.name); });

  var xhr = new XMLHttpRequest();
  xhr.open("POST", ENDPOINT);
  xhr.timeout = 180000;
  xhrNow = xhr;
  $("cancel").hidden = false;
  xhr.onloadend = function () { xhrNow = null; $("cancel").hidden = true; };

  function fail(m, title) {
    busy = false;
    $("btn").disabled = false;
    setBtn("Gönder", 0);
    openModal("err", title || "Gönderilemedi", m);
  }

  xhr.upload.onprogress = function (p) {
    if (p.lengthComputable && p.total > 0) {
      var v = Math.min(100, Math.round(p.loaded / p.total * 100));
      setBtn("Gönderiliyor… " + v + "%", v);
    }
  };
  xhr.upload.onload = function () { setBtn("İşleniyor…", 100); };

  xhr.onerror = function () {
    xhrNow = null;
    var msg = "İnternet bağlantınızı kontrol edip tekrar deneyin.", ttl = "Bağlantı kurulamadı";
    if (!window.emvalisGate) return fail(msg, ttl);
    busy = false; $("btn").disabled = false; setBtn("Gönder", 0);
    // Sunucuya ulaşılamıyorsa QR ekranı açılır; sorun geçiciyse klasik hata gösterilir
    window.emvalisGate.recheck(function (blocked) { if (!blocked) openModal("err", ttl, msg); });
  };
  xhr.onabort = function () { fail("Lütfen tekrar deneyin.", "Gönderim iptal edildi"); };
  xhr.ontimeout = function () { fail("Daha küçük dosyalarla tekrar deneyin.", "Zaman aşımı"); };

  xhr.onload = function () {
    var r = {};
    try { r = JSON.parse(xhr.responseText) || {}; } catch (x) {}
    if (xhr.status < 200 || xhr.status >= 300 || !r.success) {
      return fail(r.message || "Beklenmeyen bir hata oluştu.");
    }

    lsSet(Date.now());
    xhrNow = null;
    setBtn("Gönderildi", 100, true);
    var c = $("contact").value;
    form.reset();
    $("contact").value = c; $("cnt").textContent = "";
    save();
    files = [];
    render();
    openModal("ok", "Teşekkürler!", (r.message || "Geri bildiriminiz alındı.") + "\nTakip numaranız: " + ref);

    clearTimeout(resetTimer);
    resetTimer = setTimeout(function () {
      busy = false;
      $("btn").disabled = false;
      setBtn("Gönder", 0);
    }, 3200);
  };

  xhr.send(fd);
};
})();
