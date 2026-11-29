/* Client filter for the security-domain KEV library. The catalog JSON is static. */
(function () {
  var root = document.querySelector("[data-vuln-library]");
  if (!root) return;
  var list = root.querySelector("[data-vuln-list]");
  var status = root.querySelector("[data-vuln-status]");
  var more = root.querySelector("[data-vuln-more]");
  var qInput = root.querySelector("[data-vuln-q]");
  var ransomInput = root.querySelector("[data-vuln-ransom]");
  var fromInput = root.querySelector("[data-vuln-from]");
  var toInput = root.querySelector("[data-vuln-to]");
  var PAGE = 40;
  var items = [];
  var matched = [];
  var shown = PAGE;

  function esc(value) {
    return String(value || "").replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  function params() {
    return new URLSearchParams(location.search);
  }

  function readQuery() {
    var query = params();
    qInput.value = query.get("q") || "";
    ransomInput.value = query.get("ransom") || "";
    fromInput.value = query.get("from") || "";
    toInput.value = query.get("to") || "";
  }

  function writeQuery() {
    var query = new URLSearchParams();
    if (qInput.value.trim()) query.set("q", qInput.value.trim());
    if (ransomInput.value) query.set("ransom", ransomInput.value);
    if (fromInput.value) query.set("from", fromInput.value);
    if (toInput.value) query.set("to", toInput.value);
    var next = query.toString();
    history.replaceState(null, "", next ? "?" + next : location.pathname);
  }

  function hay(item) {
    return [item.cve, item.vendor, item.product, item.name, item.desc, item.action].join("\n").toLowerCase();
  }

  function applyFilter() {
    var q = qInput.value.trim().toLowerCase();
    var ransom = ransomInput.value;
    var from = fromInput.value;
    var to = toInput.value;
    matched = items.filter(function (item) {
      if (q && hay(item).indexOf(q) === -1) return false;
      if (ransom && item.ransom !== ransom) return false;
      if (from && (item.added || "") < from) return false;
      if (to && (item.added || "") > to) return false;
      return true;
    });
    shown = PAGE;
    render();
  }

  function card(item) {
    var ransom = item.ransom === "Known" ? "已知被用于勒索软件活动" : "未标明勒索软件活动";
    var links = (item.advisories || []).map(function (link) {
      var bits = [];
      if (link.href) bits.push('<a href="' + esc(link.href) + '">' + esc(link.title || link.workday || "站内通告") + "</a>");
      if (link.url) bits.push('<a href="' + esc(link.url) + '" target="_blank" rel="noopener noreferrer">外部通告</a>');
      var meta = [link.workday, link.source].filter(Boolean).join(" · ");
      return "<li>" + bits.join(" · ") + (meta ? ' <span class="meta">' + esc(meta) + "</span>" : "") + "</li>";
    }).join("");
    var cisa = "https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=" + encodeURIComponent(item.cve);
    return '<article class="vuln-card" id="' + esc(item.cve) + '">' +
      '<header class="vuln-head"><div><p class="kicker">' + esc(item.cve) + "</p><h2>" + esc(item.name || item.cve) + "</h2>" +
      '<p class="meta">' + esc(item.vendor) + (item.product ? " · " + esc(item.product) : "") + "</p></div>" +
      '<p class="meta vuln-dates">列入 ' + esc(item.added || "—") + (item.due ? " · 修复期限 " + esc(item.due) : "") + "<br>" + esc(ransom) + "</p></header>" +
      (item.desc ? "<p>" + esc(item.desc) + "</p>" : "") +
      (item.action ? '<p class="vuln-action"><b>官方修复建议</b> ' + esc(item.action) + "</p>" : "") +
      '<p class="meta"><a href="' + esc(cisa) + '" target="_blank" rel="noopener noreferrer">CISA 目录中的此条</a></p>' +
      (links ? '<h3>相关通告</h3><ul class="vuln-links">' + links + "</ul>" : "") +
      "</article>";
  }

  function render() {
    var slice = matched.slice(0, shown);
    list.innerHTML = slice.map(card).join("");
    status.textContent = matched.length ? "显示 " + slice.length + " / " + matched.length + " 条，目录共 " + items.length + " 条" : "没有符合条件的条目。目录共 " + items.length + " 条。";
    more.hidden = slice.length >= matched.length;
  }

  function boot(catalog) {
    items = catalog.items || [];
    readQuery();
    applyFilter();
  }

  root.querySelector("form").addEventListener("submit", function (event) { event.preventDefault(); });
  qInput.addEventListener("input", function () { writeQuery(); applyFilter(); });
  ransomInput.addEventListener("change", function () { writeQuery(); applyFilter(); });
  fromInput.addEventListener("change", function () { writeQuery(); applyFilter(); });
  toInput.addEventListener("change", function () { writeQuery(); applyFilter(); });
  more.addEventListener("click", function () { shown += PAGE; render(); });

  status.textContent = "正在加载目录…";
  fetch(root.getAttribute("data-index"), { cache: "no-cache" }).then(function (response) {
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }).then(boot).catch(function () {
    status.textContent = "目录加载失败，请刷新重试。";
  });
})();
