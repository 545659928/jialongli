// Rotates the news bar. Pauses on hover or focus and stops once the reader uses the arrows.
(function () {
  var bar = document.querySelector(".newsbar");
  if (!bar) return;
  var items = Array.from(bar.querySelectorAll(".newsbar-item"));
  var pos = bar.querySelector(".newsbar-pos");
  var at = 0, paused = false;
  function show(i) {
    at = (i + items.length) % items.length;
    items.forEach(function (a, k) { a.hidden = k !== at; });
    pos.textContent = at + 1 + "/" + items.length;
  }
  bar.querySelector(".newsbar-ctrl").hidden = false;
  show(0);
  var timer = null;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    timer = setInterval(function () { if (!paused && !document.hidden) show(at + 1); }, 5000);
  }
  ["mouseenter", "focusin"].forEach(function (e) { bar.addEventListener(e, function () { paused = true; }); });
  ["mouseleave", "focusout"].forEach(function (e) { bar.addEventListener(e, function () { paused = false; }); });
  bar.querySelectorAll("button").forEach(function (b) {
    b.addEventListener("click", function () { clearInterval(timer); show(at + Number(b.dataset.step)); });
  });
})();
