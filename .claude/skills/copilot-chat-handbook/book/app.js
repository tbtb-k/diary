/* Microsoft Copilot Chat 機能ハンドブック — 画面での動き（ライセンス・章での絞り込み、プロンプトのコピー、印刷） */
(function () {
  var state = { tier: "all", ch: "all" };
  var feats = Array.prototype.slice.call(document.querySelectorAll(".sheet.feat"));
  var count = document.getElementById("filter-count");

  function apply() {
    var filtering = state.tier !== "all" || state.ch !== "all";
    document.body.classList.toggle("filtering", filtering);
    var n = 0;
    feats.forEach(function (s) {
      var okT = state.tier === "all" || s.dataset.tier === state.tier;
      var okC = state.ch === "all" || s.dataset.chapter === state.ch;
      var show = !filtering || (okT && okC);
      s.classList.toggle("hide", !show);
      if (show) n++;
    });
    if (count) count.textContent = n;
    document.querySelectorAll("[data-tier-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-tier-btn") === state.tier ? "true" : "false");
    });
    var sel = document.getElementById("ch-select");
    if (sel && sel.value !== state.ch) sel.value = state.ch;
    if (filtering) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-tier-btn]").forEach(function (b) {
    b.addEventListener("click", function () { state.tier = b.getAttribute("data-tier-btn"); apply(); });
  });
  var sel = document.getElementById("ch-select");
  if (sel) sel.addEventListener("change", function () { state.ch = sel.value; apply(); });
  var reset = document.getElementById("filter-reset");
  if (reset) reset.addEventListener("click", function () { state.tier = "all"; state.ch = "all"; apply(); });

  // 目次などのリンクで、絞り込み中に隠れている機能へ飛ぶときは絞り込みを解く
  document.querySelectorAll('a[href^="#f-"]').forEach(function (a) {
    a.addEventListener("click", function () {
      if (document.body.classList.contains("filtering")) { state.tier = "all"; state.ch = "all"; apply(); }
    });
  });

  // プロンプト例のコピー
  document.querySelectorAll(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var q = btn.closest(".f-prompt").querySelector("blockquote");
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

  // URL の #basic・#premium・#ch-3 で最初から絞り込めるように
  var h = decodeURIComponent(location.hash || "");
  if (h === "#basic" || h === "#premium") { state.tier = h.slice(1); apply(); }
  var m = h.match(/^#ch-([1-9])$/);
  if (m) { state.ch = m[1]; apply(); }
})();
