/* Bağlantı kapısı: sunucuya erişilebiliyor mu? Değilse QR ekranı */
(function () {
"use strict";
var PROBE = "https://emvalis-feedback.kuralay7221.workers.dev";
var PAGE = location.href.split("#")[0];
var gate = document.getElementById("gate"), wrap = document.querySelector(".wrap");
var timer = 0, built = false, running = false, skipped = false, waiting = [];
function $(id) { return document.getElementById(id); }

function show(s) {
  gate.setAttribute("data-s", s);
  gate.classList.add("on");
  wrap.setAttribute("inert", ""); wrap.setAttribute("aria-hidden", "true");
}
function hide() {
  clearTimeout(timer);
  var was = gate.classList.contains("on");
  gate.classList.remove("on");
  wrap.removeAttribute("inert"); wrap.removeAttribute("aria-hidden");
  if (was && !matchMedia("(pointer:coarse)").matches) setTimeout(function () { var i = $("contact"); if (i) i.focus(); }, 60);
}

// Yalnızca worker'dan gelen geçerli JSON "ulaşılabilir" sayılır (kurum engel sayfası bunu taklit edemez)
var NEED_TG = true;   // false yaparsan Telegram kontrolü kapanır

// key: JSON içinde aranan alan. relaxed: CORS okunamazsa yine de "ulaşılabilir" say
function get(url, key, relaxed) {
  return new Promise(function (res) {
    var done = false, ctl = window.AbortController ? new AbortController() : null;
    function fin(v) { if (done) return; done = true; clearTimeout(t); res(v); }
    var t = setTimeout(function () { fin(false); if (ctl) ctl.abort(); }, 6000);
    var sig = ctl ? ctl.signal : undefined;
    fetch(url, { cache: "no-store", signal: sig })
      .then(function (r) { return r.json(); })
      .then(function (j) { fin(!!j && typeof j[key] === "boolean"); })
      .catch(function () {
        if (!relaxed) return fin(false);
        fetch(url, { mode: "no-cors", cache: "no-store", signal: sig })
          .then(function () { fin(true); }, function () { fin(false); });
      });
  });
}

function probe() {
  return Promise.all([
    get(PROBE + "/?_=" + Date.now(), "success", false),
    NEED_TG ? get("https://api.telegram.org/bot0/getMe?_=" + Date.now(), "ok", true) : Promise.resolve(true)
  ]).then(function (r) { return { w: r[0], t: r[1], ok: r[0] && r[1] }; });
}

function buildQR() {
  var q;
  try { q = qrcode(0, "M"); q.addData(PAGE); q.make(); } catch (e) { $("qr").textContent = PAGE; return; }
  var n = q.getModuleCount(), m = n / 2, r, c;
  var h = '<svg viewBox="-2 -2 ' + (n + 4) + " " + (n + 4) + '" shape-rendering="crispEdges" role="img" aria-label="Sayfa bağlantısı QR kodu"><g fill="#0b3d39">';
  for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (q.isDark(r, c))
    h += '<rect x="' + c + '" y="' + r + '" width="1" height="1" style="--d:' + Math.round(300 + Math.hypot(r - m, c - m) * 30) + 'ms"/>';
  $("qr").innerHTML = h + "</g></svg>";
}

function restartBar() {
  var b = $("gbar");
  b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
}
function busy(on) { $("gre").disabled = on; $("grt").textContent = on ? "Denetleniyor…" : "Tekrar dene"; }

function block(p) {
  if (!built) { buildQR(); built = true; }
  var why = "Kurum ağında altyapı erişimi engelli";
  if (navigator.onLine === false) why = "Cihaz çevrimdışı görünüyor";
  $("gwhy").textContent = why;
  show("block");
  restartBar();
  clearTimeout(timer);
  timer = setTimeout(function () { check(); }, 10000);
}

// cb(engelli_mi). Form açıkken yapılan yeniden denemede, engel yoksa ekrana dokunulmaz
function check(cb) {
  if (cb) waiting.push(cb);   // süren denetim varsa sonucu ona da bildir
  if (running) return;
  running = true; busy(true);
  probe().then(function (p) {
    running = false; busy(false);
    if (p.ok) hide(); else if (!skipped) block(p);
    waiting.splice(0).forEach(function (f) { f(!p.ok && !skipped); });
  });
}

$("gre").onclick = function () { check(); };
$("gsk").onclick = function () { skipped = true; hide(); };
$("gcp").onclick = function () {
  var t = $("gct");
  function ok() { t.textContent = "Kopyalandı ✓"; setTimeout(function () { t.textContent = "Bağlantıyı kopyala"; }, 2000); }
  function fb() {
    var a = document.createElement("textarea");
    a.value = PAGE; a.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(a); a.select();
    try { document.execCommand("copy"); ok(); } catch (e) {}
    document.body.removeChild(a);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(PAGE).then(ok, fb); else fb();
};
window.addEventListener("online", function () { if (gate.classList.contains("on") && gate.getAttribute("data-s") === "block") check(); });

window.emvalisGate = { recheck: check };
check();
})();
