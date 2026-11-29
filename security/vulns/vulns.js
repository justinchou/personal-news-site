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
  var layerInput = root.querySelector("[data-vuln-layer]");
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
    if (layerInput) layerInput.value = query.get("layer") || "";
  }

  function writeQuery() {
    var query = new URLSearchParams();
    if (qInput.value.trim()) query.set("q", qInput.value.trim());
    if (ransomInput.value) query.set("ransom", ransomInput.value);
    if (fromInput.value) query.set("from", fromInput.value);
    if (toInput.value) query.set("to", toInput.value);
    if (layerInput && layerInput.value) query.set("layer", layerInput.value);
    var next = query.toString();
    history.replaceState(null, "", next ? "?" + next : location.pathname);
  }

  function hay(item) {
    return [item.id, item.cve, (item.cves || []).join(" "), item.vendor, item.product, item.releases, item.name, item.desc, item.action].join("\n").toLowerCase();
  }

  function applyFilter() {
    var q = qInput.value.trim().toLowerCase();
    var ransom = ransomInput.value;
    var from = fromInput.value;
    var to = toInput.value;
    var layer = layerInput ? layerInput.value : "";
    matched = items.filter(function (item) {
      if (q && hay(item).indexOf(q) === -1) return false;
      if (ransom && item.ransom !== ransom) return false;
      if (layer === "kev" && item.layer !== "kev") return false;
      if (layer === "vendor" && item.layer === "kev") return false;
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
    var primary = item.cve || ((item.cves || [])[0] || "");
    var cisa = primary ? "https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=" + encodeURIComponent(primary) : "";
    var origin = item.origin ? '<span class="tag">' + esc(item.origin) + "</span> " : "";
    return '<article class="vuln-card" id="' + esc(item.id || primary) + '">' +
      '<header class="vuln-head"><div><p class="kicker">' + origin + esc((item.cves || [primary]).filter(Boolean).slice(0, 6).join(" ")) + "</p><h2>" + esc(item.name || primary) + "</h2>" +
      '<p class="meta">' + esc(item.vendor) + (item.product ? " · " + esc(item.product) : "") + (item.releases ? " · " + esc(item.releases) : "") + "</p></div>" +
      '<p class="meta vuln-dates">列入 ' + esc(item.added || "—") + (item.due ? " · 修复期限 " + esc(item.due) : "") + "<br>" + esc(ransom) + "</p></header>" +
      (item.desc ? "<p>" + esc(item.desc) + "</p>" : "") +
      (item.action ? '<p class="vuln-action"><b>官方修复建议</b> ' + esc(item.action) + "</p>" : "") +
      '<p class="meta">' + (item.url ? '<a href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">官方通告</a> ' : "") + (cisa && item.layer === "kev" ? '<a href="' + esc(cisa) + '" target="_blank" rel="noopener noreferrer">CISA 目录中的此条</a>' : "") + "</p>" +
      (links ? '<h3>相关通告</h3><ul class="vuln-links">' + links + "</ul>" : "") +
      "</article>";
  }

  function render() {
    var slice = matched.slice(0, shown);
    list.innerHTML = slice.map(card).join("");
    status.textContent = matched.length ? "显示 " + slice.length + " / " + matched.length + " 条，目录共 " + items.length + " 条" : "目录里没有符合条件的条目。目录共 " + items.length + " 条。";
    more.hidden = slice.length >= matched.length;
    if (!matched.length) lookupCve();
  }

  var SAFE_HOST = /(?:^|\.)(ubuntu\.com|debian\.org|redhat\.com|rockylinux\.org|microsoft\.com|apple\.com|nodejs\.org|nginx\.org|apache\.org|postgresql\.org|redis\.io|github\.com|php\.net|python\.org|openssl\.org|oracle\.com|golang\.org|go\.dev)$/i;

  function lookupCve() {
    var q = qInput.value.trim().toUpperCase();
    if (!/^CVE-\d{4}-\d{4,}$/.test(q)) return;
    status.textContent = "目录里没有这条。正在向 OSV 查询公开摘要…";
    fetch("https://api.osv.dev/v1/vulns/" + encodeURIComponent(q)).then(function (response) {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }).then(function (doc) {
      if (qInput.value.trim().toUpperCase() !== q) return;
      var refs = (doc.references || []).map(function (ref) { return ref.url || ""; }).filter(function (url) {
        try { return SAFE_HOST.test(new URL(url).hostname); } catch (e) { return false; }
      }).slice(0, 6);
      var affected = [];
      (doc.affected || []).forEach(function (row) {
        var name = row.package && row.package.name;
        var ranges = (row.ranges || []).map(function (range) {
          return (range.events || []).filter(function (event) { return event.fixed; }).map(function (event) { return event.fixed; }).join(", ");
        }).filter(Boolean);
        if (name) affected.push(name + (ranges.length ? " 已修复 " + ranges.join(", ") : ""));
      });
      list.innerHTML = card({
        id: "osv:" + q,
        cve: q,
        cves: [q],
        vendor: "OSV",
        product: "",
        releases: affected.slice(0, 4).join(" · "),
        name: doc.summary || q,
        added: (doc.published || "").slice(0, 10),
        due: "",
        desc: "OSV 公开摘要。这里不展示邮件列表和补丁细节。",
        action: refs.length ? "参见下列官方或项目链接。" : "OSV 没有附带可展示的厂商通告链接。",
        ransom: "",
        layer: "osv",
        origin: "OSV 临时查询",
        url: refs[0] || "",
        advisories: refs.slice(1).map(function (url) { return { title: url, url: url, href: "", source: "OSV", workday: "" }; })
      });
      status.textContent = "目录里没有这条。下面是 OSV 的公开摘要，不是本站收录的厂商通告。";
      more.hidden = true;
    }).catch(function () {
      if (qInput.value.trim().toUpperCase() === q) status.textContent = "目录里没有这条，OSV 也没有返回结果。";
    });
  }

  function boot(catalog) {
    items = catalog.items || [];
    readQuery();
    applyFilter();
  }

  root.querySelector("form").addEventListener("submit", function (event) { event.preventDefault(); });
  qInput.addEventListener("input", function () { writeQuery(); applyFilter(); });
  ransomInput.addEventListener("change", function () { writeQuery(); applyFilter(); });
  if (layerInput) layerInput.addEventListener("change", function () { writeQuery(); applyFilter(); });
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
