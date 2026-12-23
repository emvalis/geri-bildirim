/* Tema: ana sayfayla aynı anahtar ("emv") — iki sayfa arasında senkron kalır */
(function () {
var root = document.documentElement, b = document.getElementById("thm"), meta = document.querySelector("meta[name=theme-color]");
function paint() {
  var d = root.getAttribute("data-theme") === "dark";
  b.setAttribute("aria-pressed", d ? "true" : "false");
  b.setAttribute("aria-label", d ? "Açık temaya geç" : "Koyu temaya geç");
  if (meta) meta.content = d ? "#0a1214" : "#eef3f4";
}
function set(t, save) {
  root.setAttribute("data-theme", t);
  if (save) { try { localStorage.setItem("emv", t); } catch (x) {} }
  paint();
}
b.onclick = function () {
  var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark", r = b.getBoundingClientRect();
  var x = r.left + r.width / 2, y = r.top + r.height / 2, rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion:reduce)").matches) { set(next, 1); return; }
  root.classList.add("theme-vt");
  var vt = document.startViewTransition(function () { set(next, 1); });
  vt.ready.then(function () {
    root.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + rad + "px at " + x + "px " + y + "px)"] },
      { duration: 700, easing: "cubic-bezier(.65,0,.25,1)", pseudoElement: "::view-transition-new(root)" });
  }).catch(function () {});
  vt.finished.then(function () { root.classList.remove("theme-vt"); }, function () { root.classList.remove("theme-vt"); });
};
matchMedia("(prefers-color-scheme: dark)").addEventListener && matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (e) {
  var saved = null; try { saved = localStorage.getItem("emv"); } catch (x) {}
  if (saved !== "dark" && saved !== "light") set(e.matches ? "dark" : "light", 0);
});
paint();
})();
