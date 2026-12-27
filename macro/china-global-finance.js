/* 中国对外援助与投资专题：用内联 SVG 画图，颜色取站点 CSS 变量，随浅色/深色主题切换。 */
(function () {
  "use strict";
  var dataEl = document.getElementById("cgf-data");
  if (!dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var PALETTE = ["var(--accent)", "var(--accent-2)", "var(--accent-3)", "var(--warn)", "var(--ok)", "var(--danger)", "var(--muted)"];

  function fmt(v, nd) {
    if (v === null || v === undefined || isNaN(v)) return "—";
    return Number(v).toLocaleString("zh-CN", { maximumFractionDigits: nd === undefined ? 1 : nd, minimumFractionDigits: 0 });
  }
  function el(name, attrs, text) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / p;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * p;
  }
  function niceMin(v) {
    if (v >= 0) return 0;
    return -niceMax(-v);
  }

  /* spec: {labels:[], series:[{name, values:[], type:'bar'|'line', color, stack}], unit, nd, rightAxis?} */
  function draw(host, spec) {
    host.innerHTML = "";
    var W = Math.max(320, host.clientWidth || 720);
    var H = spec.height || (W < 520 ? 280 : 340);
    var ml = 52, mr = 14, mt = 14, mb = spec.rotate ? 62 : 40;
    var iw = W - ml - mr, ih = H - mt - mb;
    var n = spec.labels.length;
    var stacked = spec.series.some(function (s) { return s.stack; });
    var maxV = 0, minV = 0;
    for (var i = 0; i < n; i++) {
      var pos = 0, neg = 0;
      spec.series.forEach(function (s) {
        var v = s.values[i];
        if (v === null || v === undefined) return;
        if (stacked && s.stack) { if (v >= 0) pos += v; else neg += v; }
        else { maxV = Math.max(maxV, v); minV = Math.min(minV, v); }
      });
      maxV = Math.max(maxV, pos); minV = Math.min(minV, neg);
    }
    var hi = niceMax(maxV), lo = niceMin(minV);
    if (hi === lo) hi = lo + 1;
    function y(v) { return mt + ih - (v - lo) / (hi - lo) * ih; }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", height: H, role: "img", "aria-label": spec.title || "图表" });
    var ticks = 5;
    for (var t = 0; t <= ticks; t++) {
      var val = lo + (hi - lo) * t / ticks;
      var yy = y(val);
      svg.appendChild(el("line", { x1: ml, x2: W - mr, y1: yy, y2: yy, stroke: "var(--line)", "stroke-width": 1 }));
      svg.appendChild(el("text", { x: ml - 6, y: yy + 4, "text-anchor": "end", fill: "var(--muted)", "font-size": 11 }, fmt(val, Math.abs(hi - lo) < 10 ? 1 : 0)));
    }
    if (lo < 0) svg.appendChild(el("line", { x1: ml, x2: W - mr, y1: y(0), y2: y(0), stroke: "var(--ink-2)", "stroke-width": 1 }));
    var step = iw / n;
    var bw = Math.min(step * 0.7, 36);
    var bars = spec.series.filter(function (s) { return s.type !== "line"; });
    var groups = [];
    bars.forEach(function (s) { var g = s.stack ? "stack" : s.name; if (groups.indexOf(g) < 0) groups.push(g); });
    var tip = host.parentNode.querySelector(".cgf-tip");
    function showTip(evt, i) {
      if (!tip) return;
      var lines = ["<b>" + spec.labels[i] + "</b>"];
      spec.series.forEach(function (s) {
        if (s.values[i] === null || s.values[i] === undefined) return;
        lines.push('<span style="color:' + s.color + '">■</span> ' + s.name + "：" + fmt(s.values[i], spec.nd) + (spec.unit || ""));
      });
      tip.innerHTML = lines.join("<br>");
      tip.hidden = false;
      var r = host.getBoundingClientRect();
      var x = evt.clientX - r.left + 12, yv = evt.clientY - r.top + 12;
      if (x + 200 > r.width) x = evt.clientX - r.left - 200;
      tip.style.left = Math.max(0, x) + "px";
      tip.style.top = yv + "px";
    }
    function hideTip() { if (tip) tip.hidden = true; }
    for (var i2 = 0; i2 < n; i2++) {
      var cx = ml + step * i2 + step / 2;
      var p0 = 0, n0 = 0;
      groups.forEach(function (g, gi) {
        var members = bars.filter(function (s) { return (s.stack ? "stack" : s.name) === g; });
        var gw = bw / groups.length;
        var x0 = cx - bw / 2 + gi * gw;
        members.forEach(function (s) {
          var v = s.values[i2];
          if (v === null || v === undefined) return;
          var base, top;
          if (s.stack) {
            if (v >= 0) { base = p0; p0 += v; top = p0; } else { base = n0; n0 += v; top = n0; }
          } else { base = 0; top = v; }
          var y1 = y(Math.max(base, top)), y2 = y(Math.min(base, top));
          svg.appendChild(el("rect", { x: x0 + 1, y: y1, width: Math.max(1, gw - 2), height: Math.max(0.5, y2 - y1), fill: s.color, opacity: s.opacity || 0.9 }));
        });
      });
      var every = Math.ceil(n / (W < 520 ? 6 : 12));
      if (i2 % every === 0 || i2 === n - 1) {
        var lab = el("text", { x: cx, y: H - mb + 16, "text-anchor": spec.rotate ? "end" : "middle", fill: "var(--muted)", "font-size": 11 }, spec.labels[i2]);
        if (spec.rotate) lab.setAttribute("transform", "rotate(-40 " + cx + " " + (H - mb + 16) + ")");
        svg.appendChild(lab);
      }
      var hit = el("rect", { x: ml + step * i2, y: mt, width: step, height: ih, fill: "transparent" });
      (function (idx) {
        hit.addEventListener("mousemove", function (e) { showTip(e, idx); });
        hit.addEventListener("click", function (e) { showTip(e, idx); });
        hit.addEventListener("mouseleave", hideTip);
      })(i2);
      svg.appendChild(hit);
    }
    spec.series.filter(function (s) { return s.type === "line"; }).forEach(function (s) {
      var d = "", started = false;
      for (var i3 = 0; i3 < n; i3++) {
        var v = s.values[i3];
        if (v === null || v === undefined) { started = false; continue; }
        var cx2 = ml + step * i3 + step / 2;
        d += (started ? "L" : "M") + cx2.toFixed(1) + " " + y(v).toFixed(1) + " ";
        started = true;
      }
      svg.appendChild(el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": 2.2, "stroke-dasharray": s.dash || "" }));
    });
    host.appendChild(svg);
    var legend = document.createElement("div");
    legend.className = "cgf-legend";
    spec.series.forEach(function (s) {
      var sp = document.createElement("span");
      sp.innerHTML = '<i style="background:' + s.color + (s.type === "line" ? ";height:3px;border-radius:2px" : "") + '"></i>' + s.name;
      legend.appendChild(sp);
    });
    host.appendChild(legend);
  }

  /* horizontal bars: items [{name, value}], unit */
  function hbars(host, items, unit, nd) {
    host.innerHTML = "";
    var max = Math.max.apply(null, items.map(function (x) { return x.value || 0; })) || 1;
    var wrap = document.createElement("div");
    wrap.className = "cgf-hbars";
    items.forEach(function (x, i) {
      var row = document.createElement("div");
      row.className = "cgf-hbar";
      row.innerHTML = '<span class="cgf-hbar-name">' + x.name + '</span><span class="cgf-hbar-track"><span class="cgf-hbar-fill" style="width:' +
        ((x.value || 0) / max * 100).toFixed(1) + '%;background:' + PALETTE[0] + '"></span></span><span class="cgf-hbar-val">' + fmt(x.value, nd) + (unit || "") + "</span>";
      wrap.appendChild(row);
    });
    host.appendChild(wrap);
  }

  var charts = [];
  function reg(id, fn) { var h = document.getElementById(id); if (h) charts.push(function () { fn(h); }); }
  var S = D.sources;

  if (S.bu) {
    var bu = S.bu;
    reg("cgf-bu-year", function (h) {
      draw(h, { title: "政策性银行主权贷款年度金额", labels: bu.years.map(String), unit: " 亿美元", nd: 1,
        series: [
          { name: "进出口银行", values: bu.by_year.map(function (r) { return r.chexim / 100; }), stack: true, color: PALETTE[0] },
          { name: "国家开发银行", values: bu.by_year.map(function (r) { return r.cdb / 100; }), stack: true, color: PALETTE[1] }
        ] });
    });
    reg("cgf-bu-sector", function (h) {
      var top = bu.sectors.slice(0, 6);
      var names = { "Energy": "能源", "Transportation": "交通", "Other": "其他", "Financial Sector": "金融部门", "Industry and Trade/Services": "工业与贸易/服务", "Information and Communication Technology": "信息通信" };
      draw(h, { title: "按行业的年度贷款", labels: bu.years.map(String), unit: " 亿美元", nd: 1,
        series: top.map(function (s, i) { return { name: names[s.sector] || s.sector, values: s.by_year.map(function (v) { return v / 100; }), stack: true, color: PALETTE[i % PALETTE.length] }; }) });
    });
  }
  if (S.ids) {
    var ids = S.ids;
    var bn = function (arr) { return arr.map(function (v) { return v === null ? null : v / 1e9; }); };
    reg("cgf-ids-stock", function (h) {
      draw(h, { title: "对华双边公共外债存量", labels: ids.years.map(String), unit: " 亿美元", nd: 0,
        series: [{ name: "债务存量（DOD）", values: bn(ids.series.dod).map(function (v) { return v === null ? null : v * 10; }), type: "line", color: PALETTE[0] }] });
    });
    reg("cgf-ids-flows", function (h) {
      draw(h, { title: "新借入与还本付息", labels: ids.years.map(String), unit: " 亿美元", nd: 0,
        series: [
          { name: "当年发放额（DIS）", values: bn(ids.series.dis).map(function (v) { return v === null ? null : v * 10; }), color: PALETTE[1] },
          { name: "当年还本付息（TDS）", values: bn(ids.series.tds).map(function (v) { return v === null ? null : v * 10; }), color: PALETTE[3] },
          { name: "净流量（NFL）", values: bn(ids.series.nfl).map(function (v) { return v === null ? null : v * 10; }), type: "line", color: PALETTE[5] }
        ] });
    });
    reg("cgf-ids-top", function (h) {
      var zh = D.country_zh || {};
      hbars(h, ids.top_borrowers.map(function (b) { return { name: zh[b.iso3] || b.name, value: b.dod / 1e9 * 10 }; }), " 亿美元", 0);
    });
  }
  if (S.mofcom) {
    var mf = S.mofcom;
    reg("cgf-odi-annual", function (h) {
      draw(h, { title: "中国对外直接投资年度流量与存量", labels: mf.annual.rows.map(function (r) { return String(r.year); }), unit: " 亿美元", nd: 1,
        series: [
          { name: "流量", values: mf.annual.rows.map(function (r) { return r.flow; }), color: PALETTE[0] },
          { name: "年末存量", values: mf.annual.rows.map(function (r) { return r.stock; }), type: "line", color: PALETTE[3] }
        ] });
    });
    reg("cgf-odi-monthly", function (h) {
      var rows = mf.monthly_odi.filter(function (r) { return r.year === 2026; });
      var con = {};
      mf.monthly_contract.forEach(function (r) { if (r.year === 2026) con[r.month] = r.turnover_usd_yi; });
      draw(h, { title: "2026 年月度累计", labels: rows.map(function (r) { return "1–" + r.month + "月"; }), unit: " 亿美元", nd: 1,
        series: [
          { name: "全行业对外直接投资（累计）", values: rows.map(function (r) { return r.all_usd_yi; }), type: "line", color: PALETTE[0] },
          { name: "对外承包工程完成营业额（累计）", values: rows.map(function (r) { return con[r.month] === undefined ? null : con[r.month]; }), type: "line", color: PALETTE[2] }
        ] });
    });
  }
  if (S.aiddata) {
    var ad = S.aiddata;
    reg("cgf-aid-year", function (h) {
      var t = function (k) { return ad.by_year.map(function (r) { return r[k] / 1e9 * 10; }); };
      draw(h, { title: "AidData 官方承诺年度分布", labels: ad.years.map(String), unit: " 亿美元", nd: 0,
        series: [
          { name: "贷款 · 中低收入", values: t("loan_lmic"), stack: true, color: PALETTE[0] },
          { name: "贷款 · 高收入", values: t("loan_hic"), stack: true, color: PALETTE[1] },
          { name: "赠款 · 中低收入", values: t("grant_lmic"), stack: true, color: PALETTE[4] },
          { name: "赠款 · 高收入", values: t("grant_hic"), stack: true, color: PALETTE[2] },
          { name: "债务重组等其他", values: t("other"), stack: true, color: PALETTE[6] }
        ] });
    });
  }
  if (S.aei) {
    var ae = S.aei;
    reg("cgf-aei-annual", function (h) {
      draw(h, { title: "CGIT 与商务部口径的年度对外投资", labels: ae.annual_investment.map(function (r) { return r.period.replace(", H1", "上半年"); }), unit: " 亿美元", nd: 1,
        series: [
          { name: "CGIT 投资（企业披露，≥0.95 亿美元）", values: ae.annual_investment.map(function (r) { return r.cgit * 10; }), color: PALETTE[0] },
          { name: "商务部口径（报告所列）", values: ae.annual_investment.map(function (r) { return r.mofcom * 10; }), type: "line", color: PALETTE[3] }
        ] });
    });
    reg("cgf-aei-sector", function (h) {
      var rows = ae.sectors_cumulative.filter(function (r) { return r.sector !== "Total"; });
      var zh = { "Energy": "能源", "Metals": "金属", "Transport": "交通", "Real Estate": "房地产", "Finance": "金融", "Agriculture": "农业", "Technology": "科技", "Entertainment": "娱乐", "Tourism": "旅游", "Logistics": "物流", "Health": "医疗", "Chemicals": "化工", "Other*": "其他" };
      draw(h, { title: "CGIT 累计行业分布", labels: rows.map(function (r) { return zh[r.sector] || r.sector; }), unit: " 亿美元", nd: 0, rotate: true,
        series: [
          { name: "投资", values: rows.map(function (r) { return r.investment * 10; }), color: PALETTE[0] },
          { name: "工程承包", values: rows.map(function (r) { return r.construction * 10; }), color: PALETTE[2] }
        ] });
    });
  }
  function renderAll() { charts.forEach(function (f) { f(); }); }
  renderAll();
  var rt;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(renderAll, 150); });
})();
