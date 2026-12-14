/* Copilot Cowork 活用事例集 — 画面での動き（絞り込み・依頼文のコピー・印刷） */
(function () {
  var state = { power: "all", dept: "all" };
  var cases = Array.prototype.slice.call(document.querySelectorAll(".sheet.case, .sheet.case-more"));
  var status = document.getElementById("filter-status");
  var count = document.getElementById("filter-count");

  function apply() {
    var filtering = state.power !== "all" || state.dept !== "all";
    document.body.classList.toggle("filtering", filtering);
    var n = 0;
    cases.forEach(function (s) {
      var okP = state.power === "all" || s.dataset.power === state.power;
      var okD = state.dept === "all" || (" " + s.dataset.depts + " ").indexOf(" " + state.dept + " ") >= 0;
      var show = !filtering || (okP && okD);
      s.classList.toggle("hide", !show);
      if (show && s.classList.contains("case")) n++;
    });
    if (count) count.textContent = n;
    document.querySelectorAll("[data-power-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-power-btn") === state.power ? "true" : "false");
    });
    var sel = document.getElementById("dept-select");
    if (sel && sel.value !== state.dept) sel.value = state.dept;
    if (filtering) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-power-btn]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.power = b.getAttribute("data-power-btn");
      apply();
    });
  });
  var sel = document.getElementById("dept-select");
  if (sel) sel.addEventListener("change", function () { state.dept = sel.value; apply(); });
  var reset = document.getElementById("filter-reset");
  if (reset) reset.addEventListener("click", function () { state.power = "all"; state.dept = "all"; apply(); });

  // 目次などのリンクで、絞り込み中に隠れている事例へ飛ぶときは絞り込みを解く
  document.querySelectorAll('a[href^="#case-"]').forEach(function (a) {
    a.addEventListener("click", function () {
      if (document.body.classList.contains("filtering")) { state.power = "all"; state.dept = "all"; apply(); }
    });
  });

  // 依頼文のコピー
  document.querySelectorAll(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var q = btn.closest(".c-prompt").querySelector("blockquote");
      var text = q ? q.innerText.trim() : "";
      var done = function () {
        var label = btn.querySelector("span");
        var old = label.textContent;
        btn.classList.add("done"); label.textContent = "コピーしました";
        setTimeout(function () { btn.classList.remove("done"); label.textContent = old; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
      } else { fallback(text); done(); }
    });
  });
  function fallback(text) {
    var t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(t);
  }

  var pr = document.getElementById("print-btn");
  if (pr) pr.addEventListener("click", function () { window.print(); });

  // URL の #power-1 や #dept-営業 で最初から絞り込めるように
  var h = decodeURIComponent(location.hash || "");
  var m = h.match(/^#power-([1-5])$/);
  if (m) { state.power = m[1]; apply(); }
  var d = h.match(/^#dept-(.+)$/);
  if (d) { state.dept = d[1]; apply(); }
})();
