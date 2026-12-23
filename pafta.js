/* Pafta çizimi: sabit tohumla üretilir, her açılışta aynı görünür */
(function () {
"use strict";
var NS = "http://www.w3.org/2000/svg", svg = document.getElementById("plan");
var s = 7;
function r() { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }
function j(v) { return v + (r() - .5) * 10; }
var W = 1200, H = 800, C = 4, R = 4, bw = W / C, bh = H / R, n = 0;
el("rect", { width: W, height: H, fill: "#eef3f4" }, svg);
var gF = el("g", { fill: "#dfeee8" }, svg);
var gL = el("g", { fill: "none", stroke: "#a9c3c9", "stroke-width": 1.1, "stroke-linejoin": "round" }, svg);
var gT = el("g", { "font-family": "system-ui,sans-serif", "text-anchor": "middle" }, svg);
var gH = el("g", { fill: "#0f766e", stroke: "#0f766e", "stroke-width": 1.6 }, svg);
var cells = [];
for (var rw = 0; rw < R; rw++) for (var c = 0; c < C; c++) {
  var x0 = c * bw + 22, y0 = rw * bh + 14, w = bw - 44, h = bh - 28;
  var cols = 3 + Math.floor(r() * 2), rows = 2 + Math.floor(r() * 2), P = [], i, k, d = "";
  for (i = 0; i <= cols; i++) { P[i] = []; for (k = 0; k <= rows; k++) P[i][k] = [j(x0 + w * i / cols), j(y0 + h * k / rows)]; }
  var num = 0;
  for (i = 0; i < cols; i++) for (k = 0; k < rows; k++) {
    var a = P[i][k], b = P[i + 1][k], e = P[i + 1][k + 1], f = P[i][k + 1];
    var q = "M" + a + "L" + b + "L" + e + "L" + f + "Z";
    d += q; num++;
    if (r() < .16) el("path", { d: q }, gF);
    var cx = (a[0] + e[0]) / 2, cy = (a[1] + e[1]) / 2 + 3;
    var t = el("text", { x: cx.toFixed(0), y: cy.toFixed(0), "font-size": 9, fill: "#93adb4", "class": "pf", style: "--i:" + (n % 30) }, gT);
    t.textContent = num;
    cells.push(q);
  }
  el("path", { d: d, pathLength: 1, "class": "ada", style: "--i:" + (n++) }, gL);
  var bt = el("text", { x: x0, y: y0 - 1, "font-size": 10, "font-weight": 700, fill: "#6f98a0", "class": "lb", "text-anchor": "start" }, gT);
  bt.textContent = 121 + rw * C + c;
}
[5, 61, 118].forEach(function (ix, m) {
  el("path", { d: cells[ix % cells.length], "class": "hl", style: "animation-delay:" + (3 + m * 4) + "s" }, gH);
});
})();
