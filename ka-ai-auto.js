(function () {
  "use strict";
  var VERSION = "7.1.2";
  var PANEL_ID = "ka-ai-panel-v6";

  /* ===== ENGINE START (thuần toán, không đụng DOM) ===== */
  var EPS = 1e-9;

  function str(v) { return v === null || v === undefined ? "" : String(v); }

  function normalize(t) {
    return str(t).normalize("NFC")
      .replace(/[\u200b-\u200f\u2061-\u2064\ufeff]/g, "")
      .replace(/\u00a0/g, " ")
      .replace(/[−–]/g, "-")
      .replace(/[·×⋅]/g, "*")
      .replace(/÷/g, "/")
      .replace(/≤|⩽/g, "<=")
      .replace(/≥|⩾/g, ">=")
      .replace(/²/g, "^2").replace(/³(?=\s*√)/g, "∛").replace(/³/g, "^3")
      .replace(/(\d),(?=\d)/g, "$1.");
  }

  /* ---------- TeX -> chuỗi tuyến tính ---------- */
  function readGroup(s, i) {
    while (s[i] === " ") i++;
    if (s[i] !== "{") {
      var m = /^(\\[a-zA-Z]+|.)/.exec(s.slice(i));
      return m ? { body: m[0], end: i + m[0].length } : { body: "", end: i };
    }
    var depth = 0;
    for (var j = i; j < s.length; j++) {
      if (s[j] === "{") depth++;
      else if (s[j] === "}" && --depth === 0) return { body: s.slice(i + 1, j), end: j + 1 };
    }
    return { body: s.slice(i + 1), end: s.length };
  }

  function expandCommands(s) {
    var re = /\\(?:d|t|c)?frac(?![a-zA-Z])|\\sqrt(?![a-zA-Z])/;
    var m;
    while ((m = re.exec(s))) {
      var i = m.index + m[0].length;
      var out;
      if (m[0] === "\\sqrt") {
        var index = "";
        var im = /^\s*\[([^\]]*)\]/.exec(s.slice(i));
        if (im) { index = im[1].trim(); i += im[0].length; }
        var g = readGroup(s, i);
        var fn = index === "" || index === "2" ? "sqrt" : index === "3" ? "cbrt" : "unknownroot";
        out = " " + fn + "(" + g.body + ")";
        i = g.end;
      } else {
        var n = readGroup(s, i);
        var d = readGroup(s, n.end);
        out = "((" + n.body + ")/(" + d.body + "))";
        i = d.end;
      }
      s = s.slice(0, m.index) + out + s.slice(i);
    }
    return s;
  }

  function texToPlain(tex) {
    var s = str(tex)
      .replace(/\{,\}/g, ".")
      .replace(/\\(?:text|mathrm|textrm)\s*\{([^{}]*)\}/g, " $1 ")
      .replace(/\\(?:blue|red|green|gold|purple|maroon|teal|gray|pink)[A-E]?(?![a-zA-Z])/g, "")
      .replace(/\\(?:textcolor|color)\s*\{[^{}]*\}/g, "")
      .replace(/\\begin\s*\{array\}\s*\{[^{}]*\}/g, "\n")
      .replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, "\n")
      .replace(/\\\\(\[[^\]]*\])?/g, "\n")
      .replace(/\^\s*\{?\s*\\circ\s*\}?|\\degree/g, "°")
      .replace(/\\(?:left|right)\s*\./g, "")
      .replace(/\\(?:left|right|displaystyle|quad|qquad)(?![a-zA-Z])/g, " ")
      .replace(/\\[,;:! ]/g, " ")
      .replace(/\\(?:l|r)?vert(?![a-zA-Z])/g, "|")
      .replace(/\\(?:cdot|times)(?![a-zA-Z])/g, "*")
      .replace(/\\div(?![a-zA-Z])/g, "/")
      .replace(/\\(?:leq|le|leqslant)(?![a-zA-Z])/g, "<=")
      .replace(/\\(?:geq|ge|geqslant)(?![a-zA-Z])/g, ">=")
      .replace(/\\pi(?![a-zA-Z])/g, "π")
      .replace(/\\(sin|cos|tan|cot)(?![a-zA-Z])/g, " $1 ")
      .replace(/\\(?:\{|\})/g, "\n")
      .replace(/&/g, "");
    s = expandCommands(s);
    return normalize(s.replace(/\{/g, "(").replace(/\}/g, ")")).replace(/[ \t]+/g, " ").trim();
  }

  /* ---------- Bộ phân tích biểu thức: đa thức theo x, y ---------- */
  function constant(v) { return { "0,0": v }; }

  function combine(p, q, sign) {
    var r = {}, k;
    for (k in p) r[k] = p[k];
    for (k in q) r[k] = (r[k] || 0) + sign * q[k];
    return r;
  }

  function multiply(p, q) {
    var r = {};
    Object.keys(p).forEach(function (a) {
      Object.keys(q).forEach(function (b) {
        var u = a.split(","), v = b.split(",");
        var k = (+u[0] + +v[0]) + "," + (+u[1] + +v[1]);
        r[k] = (r[k] || 0) + p[a] * q[b];
      });
    });
    return r;
  }

  function degree(p) {
    return Object.keys(p).reduce(function (d, k) {
      if (Math.abs(p[k]) < EPS) return d;
      var a = k.split(",");
      return Math.max(d, +a[0] + +a[1]);
    }, 0);
  }

  function coef(p, k) { return p[k] || 0; }

  function tokenize(s) {
    var src = normalize(s).replace(/∛/g, " cbrt ").replace(/√/g, " sqrt ");
    var re = /\s*(\d+(?:\.\d+)?|sqrt|cbrt|sin|cos|tan|cot|[xyπ°+\-*/^()|]|\S)/g;
    var out = [], m;
    while ((m = re.exec(src))) {
      out.push({ v: m[1], glued: m[0].length === m[1].length });
    }
    return out;
  }

  function parseExpr(text) {
    var tk = tokenize(text), i = 0, flags = [], absDepth = 0;

    function peek() { return tk[i] ? tk[i].v : ""; }
    function fail() { throw new Error("parse"); }
    function expect(v) { if (peek() !== v) fail(); i++; }
    function node(p, hasVar) { return { p: p, v: hasVar }; }
    function opaque(reason) { flags.push(reason); return node(null, true); }

    function sum() {
      var sign = 1;
      if (peek() === "+" || peek() === "-") sign = tk[i++].v === "-" ? -1 : 1;
      var acc = term();
      if (sign < 0) acc = node(acc.p && multiply(constant(-1), acc.p), acc.v);
      while (peek() === "+" || peek() === "-") {
        var op = tk[i++].v === "-" ? -1 : 1;
        var next = term();
        acc = node(acc.p && next.p ? combine(acc.p, next.p, op) : null, acc.v || next.v);
      }
      return acc;
    }

    function startsFactor(t) {
      if (t === "|") return absDepth === 0;
      return /^(\d|x|y|π|\(|sqrt|cbrt|sin|cos|tan|cot)/.test(t);
    }

    function product(a, b) {
      if (a.v && b.v) flags.push("có tích của hai biểu thức chứa ẩn");
      return node(a.p && b.p ? multiply(a.p, b.p) : null, a.v || b.v);
    }

    function term() {
      var acc = power();
      for (;;) {
        var t = peek();
        if (t === "*") { i++; acc = product(acc, power()); }
        else if (t === "/") {
          i++;
          var start = i;
          var den = power();
          if (/^\d/.test(tk[start].v) && tk[i] && tk[i].glued && /^[xy(]$/.test(tk[i].v)) fail();
          if (den.v) acc = opaque("có ẩn ở mẫu");
          else {
            var d = coef(den.p, "0,0");
            if (Math.abs(d) < EPS) fail();
            acc = node(acc.p && multiply(acc.p, constant(1 / d)), acc.v);
          }
        } else if (startsFactor(t)) {
          if (/^\d/.test(t)) fail();
          acc = product(acc, power());
        } else return acc;
      }
    }

    function exponent() {
      var neg = false, n;
      if (peek() === "(") {
        i++;
        if (peek() === "-") { neg = true; i++; }
        n = Number(peek()); i++;
        expect(")");
      } else {
        if (peek() === "-") { neg = true; i++; }
        n = Number(peek()); i++;
      }
      if (!isFinite(n)) fail();
      return neg ? -n : n;
    }

    function raise(base, n) {
      if (!base.v) {
        var value = Math.pow(coef(base.p, "0,0"), n);
        if (!isFinite(value)) fail();
        return node(constant(value), false);
      }
      if (n === 1) return base;
      flags.push("có ẩn với số mũ khác 1");
      if (!base.p || n !== Math.floor(n) || n < 0 || n > 4) return node(null, true);
      var r = constant(1);
      for (var k = 0; k < n; k++) r = multiply(r, base.p);
      return node(r, true);
    }

    function power() {
      if (peek() === "-") {
        i++;
        var inner = power();
        return node(inner.p && multiply(constant(-1), inner.p), inner.v);
      }
      var base = atom();
      if (peek() === "^") { i++; base = raise(base, exponent()); }
      return base;
    }

    function trig(name) {
      var pow = 1;
      if (peek() === "^") { i++; pow = exponent(); }
      var wrapped = peek() === "(";
      if (wrapped) i++;
      var deg = Number(peek()); i++;
      var hasDeg = peek() === "°";
      if (hasDeg) i++;
      if (wrapped) expect(")");
      if (peek() === "°") { i++; hasDeg = true; }
      if (!hasDeg || !isFinite(deg) || deg <= 0 || deg >= 90) fail();
      var rad = deg * Math.PI / 180;
      var val = name === "cot" ? 1 / Math.tan(rad) : Math[name](rad);
      return node(constant(Math.pow(val, pow)), false);
    }

    function atom() {
      var t = peek();
      if (!t) fail();
      i++;
      if (/^\d/.test(t)) return node(constant(Number(t)), false);
      if (t === "π") return node(constant(Math.PI), false);
      if (t === "x" || t === "y") {
        var v = node(t === "x" ? { "1,0": 1 } : { "0,1": 1 }, true);
        if (tk[i] && tk[i].glued && /^\d+$/.test(tk[i].v)) return raise(v, Number(tk[i++].v));
        return v;
      }
      if (t === "(") { var e = sum(); expect(")"); return e; }
      if (t === "|") {
        absDepth++;
        var a = sum();
        absDepth--;
        expect("|");
        return a.v ? opaque("có giá trị tuyệt đối chứa ẩn") : node(constant(Math.abs(coef(a.p, "0,0"))), false);
      }
      if (t === "sqrt" || t === "cbrt") {
        var r = atom();
        if (r.v) return opaque("có căn chứa ẩn");
        var x = coef(r.p, "0,0");
        if (t === "sqrt" && x < 0) fail();
        return node(constant(t === "sqrt" ? Math.sqrt(x) : Math.cbrt(x)), false);
      }
      if (/^(sin|cos|tan|cot)$/.test(t)) return trig(t);
      return fail();
    }

    try {
      if (!tk.length) return null;
      var res = sum();
      if (i !== tk.length) return null;
      return { poly: res.p, flags: flags };
    } catch (_) {
      return null;
    }
  }

  function parseRelation(text) {
    var parts = normalize(text).trim().replace(/[.,:?]+$/, "").split(/(<=|>=|=|<|>)/);
    if (parts.length !== 3) return null;
    var l = parseExpr(parts[0]), r = parseExpr(parts[2]);
    if (!l || !r) return null;
    return {
      raw: parts.join("").trim(),
      op: parts[1],
      poly: l.poly && r.poly ? combine(l.poly, r.poly, -1) : null,
      flags: l.flags.concat(r.flags)
    };
  }

  function classify(rel) {
    if (!rel || rel.op !== "=") return "unknown";
    var linearPoly = rel.poly && degree(rel.poly) <= 1;
    if (rel.flags.length) {
      var cancels = linearPoly && rel.flags.every(function (f) { return /tích|mũ/.test(f); });
      return cancels ? "unknown" : "not";
    }
    if (!linearPoly) return "unknown";
    return Math.abs(coef(rel.poly, "1,0")) > EPS || Math.abs(coef(rel.poly, "0,1")) > EPS ? "linear" : "not";
  }

  function canonical(rel) {
    if (!rel || rel.op !== "=" || !rel.poly || degree(rel.poly) > 1) return null;
    if (rel.flags.some(function (f) { return !/tích|mũ/.test(f); })) return null;
    return { a: coef(rel.poly, "1,0"), b: coef(rel.poly, "0,1"), c: -coef(rel.poly, "0,0") };
  }

  /* ---------- Tách phương trình ---------- */
  function splitTop(s) {
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "\n" || (depth <= 0 && (ch === ";" || ch === "{" || ch === "}"))) {
        out.push(cur); cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function mathSegments(text) {
    var out = [], re = /⟦([\s\S]*?)⟧/g, m;
    while ((m = re.exec(str(text)))) out.push(m[1]);
    return out;
  }

  function plainRuns(text) {
    var words = /\p{L}{2,}/gu;
    return str(text).replace(/⟦[\s\S]*?⟧/g, "\n").replace(words, function (w) {
      return /^(xy|yx|sqrt|cbrt)$/i.test(w) ? w : "\n";
    }).replace(/(?![xyπ])[^\x00-\x7f√∛²³−–≤≥·×⋅°]/gu, "\n").replace(/[?:!]|\.(?!\d)/g, "\n");
  }

  function relations(text) {
    var list = [], seen = {}, bad = 0;
    function add(chunk) {
      splitTop(normalize(chunk)).forEach(function (seg) {
        if (!/[=<>]/.test(seg)) return;
        var rel = parseRelation(seg);
        if (!rel) { bad++; return; }
        var key = rel.raw.replace(/\s+/g, "");
        if (!seen[key]) { seen[key] = true; list.push(rel); }
      });
    }
    mathSegments(text).forEach(add);
    if (!list.length && !bad) add(plainRuns(text));
    return { list: list, bad: bad };
  }

  /* ---------- Số và đáp án ---------- */
  function asFraction(v) {
    if (!isFinite(v)) return null;
    for (var q = 1; q <= 1000; q++) {
      var p = Math.round(v * q);
      if (Math.abs(v - p / q) < 1e-10) return { p: p, q: q };
    }
    return null;
  }

  function fmt(v) {
    var f = asFraction(v);
    if (!f) return null;
    return f.q === 1 ? String(f.p) : f.p + "/" + f.q;
  }

  function near(a, b) { return Math.abs(a - b) < 1e-8; }

  function stripMarks(t) { return normalize(str(t).replace(/[⟦⟧]/g, " ")).trim(); }

  function numberValue(text) {
    var e = parseExpr(text);
    return e && e.poly && !e.flags.length && degree(e.poly) === 0 ? coef(e.poly, "0,0") : null;
  }

  function choiceNumber(text) {
    var t = stripMarks(text)
      .replace(/^[a-zA-Z]\s*=\s*/, "")
      .replace(/\s*\(?\s*(đvtt|đvdt|(mm|cm|dm|m)(\s*\^\s*\(?[23]\)?)?)\s*\)?\s*\.?$/, "");
    return numberValue(t);
  }

  function pairValue(text) {
    var t = stripMarks(text).replace(/^\(\s*x\s*;\s*y\s*\)\s*=\s*/, "").replace(/\.$/, "");
    if (t[0] !== "(" || t[t.length - 1] !== ")") return null;
    var parts = t.slice(1, -1).split(";");
    if (parts.length !== 2) return null;
    var x = numberValue(parts[0]), y = numberValue(parts[1]);
    return x === null || y === null ? null : { x: x, y: y };
  }

  function only(list) { return list.length === 1 ? list[0] : null; }

  function choiceResult(choice, hint, reason) {
    return choice ? { type: "choice", choice: choice, hint: hint, reason: reason } : null;
  }

  function numberResult(s, value, hint, reason) {
    var shown = fmt(value);
    if (s.choices.length) {
      var hit = only(s.choices.filter(function (c) {
        var v = choiceNumber(c.text);
        return v !== null && near(v, value);
      }));
      return choiceResult(hit, hint, reason);
    }
    if (s.inputCount === 1 && shown !== null) return { type: "input", values: [shown], hint: hint, reason: reason };
    return null;
  }

  /* ---------- Các dạng toán ---------- */
  var LINEAR_HINT = "Đưa từng phương trình về dạng ax + by = c (a, b không đồng thời bằng 0). Kiểm tra số mũ, tích xy, ẩn ở mẫu, ẩn trong căn hoặc trị tuyệt đối.";

  function solveClassify(s, q) {
    if (!/bậc nhất (hai|2) ẩn/.test(q)) return null;
    var isSystem = /hệ (hai |2 )?(các )?phương trình|hệ nào/.test(q);
    var need = isSystem ? 2 : 1;

    function verdict(text) {
      var r = relations(text);
      if (r.bad || r.list.length !== need) return { kind: "unknown" };
      var kinds = r.list.map(classify);
      var details = r.list.map(function (rel, k) {
        var why = kinds[k] === "linear" ? "bậc nhất hai ẩn"
          : kinds[k] === "not" ? (rel.flags[0] || "hệ số của x và y đều bằng 0") : "chưa kết luận được";
        return rel.raw + " → " + why;
      }).join("\n");
      var kind = kinds.indexOf("not") !== -1 ? "not"
        : kinds.every(function (k) { return k === "linear"; }) ? "linear" : "unknown";
      return { kind: kind, details: details };
    }

    var yes = only(s.choices.filter(function (c) { return /^(đúng|có|phải)\.?$/i.test(stripMarks(c.text)); }));
    var no = only(s.choices.filter(function (c) { return /^(sai|không|không phải)\.?$/i.test(stripMarks(c.text)); }));
    if (yes && no) {
      if (!/(có\s+)?(phải\s+)?(là\s+)?(một\s+)?(hệ|phương trình).*?(không|$)/.test(q)) return null;
      var v = verdict(s.questionText);
      if (v.kind === "unknown") return null;
      return choiceResult(v.kind === "linear" ? yes : no, LINEAR_HINT, v.details);
    }

    if (!/nào|chọn/.test(q) || /tất cả|những|các đáp án/.test(q) || s.choices.length < 2) return null;
    var negated = /không (phải )?là|không phải/.test(q);
    var all = s.choices.map(function (c) { return { c: c, v: verdict(c.text) }; });
    if (all.some(function (x) { return x.v.kind === "unknown"; })) return null;
    var target = only(all.filter(function (x) { return x.v.kind === (negated ? "not" : "linear"); }));
    return target ? choiceResult(target.c, LINEAR_HINT, target.v.details) : null;
  }

  function twoPoints(l) {
    var pts = [];
    for (var n = 0; n <= 20 && pts.length < 2; n++) {
      var list = n === 0 ? [0] : [n, -n];
      for (var k = 0; k < list.length && pts.length < 2; k++) {
        var t = list[k], p = null;
        if (Math.abs(l.b) > EPS) p = { x: t, y: (l.c - l.a * t) / l.b };
        else if (Math.abs(l.a) > EPS) p = { x: l.c / l.a, y: t };
        if (p && near(p.x, Math.round(p.x)) && near(p.y, Math.round(p.y)) &&
            Math.abs(p.x) <= 10 && Math.abs(p.y) <= 10) {
          pts.push({ x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 });
        }
      }
    }
    return pts.length === 2 ? pts : null;
  }

  function solveGraph(s, q, rels) {
    if (!/vẽ đường thẳng|vẽ đồ thị|biểu diễn/.test(q) || rels.length !== 1) return null;
    var l = canonical(rels[0]);
    var pts = l && twoPoints(l);
    if (!pts) return null;
    return {
      type: "graph", points: pts,
      hint: "Chọn hai giá trị nguyên của một ẩn rồi tính ẩn còn lại.",
      reason: rels[0].raw + " đi qua " + pts.map(function (p) { return "(" + p.x + "; " + p.y + ")"; }).join(" và ")
    };
  }

  function solvePairCheck(s, q, rels) {
    if (!/(cặp số|điểm) nào|nào (sau đây )?là (một )?nghiệm/.test(q) || !s.choices.length) return null;
    if (/tất cả|những/.test(q)) return null;
    var need = /hệ/.test(q) ? 2 : 1;
    if (rels.length !== need) return null;
    var lines = rels.map(canonical);
    if (lines.some(function (l) { return !l; })) return null;
    var pairs = s.choices.map(function (c) { return pairValue(c.text); });
    if (pairs.some(function (p) { return !p; })) return null;
    var negated = /không (phải )?là|không thuộc|không phải/.test(q);
    var hits = s.choices.filter(function (c, k) {
      var ok = lines.every(function (l) { return near(l.a * pairs[k].x + l.b * pairs[k].y, l.c); });
      return negated ? !ok : ok;
    });
    return choiceResult(only(hits), "Thay lần lượt từng cặp (x; y) vào " + (need === 2 ? "cả hai phương trình." : "phương trình."),
      "Chỉ có một lựa chọn " + (negated ? "không thỏa mãn." : "thỏa mãn."));
  }

  function solveSystem(s, q, rels) {
    if (!/hệ/.test(q) || !/giải|nghiệm/.test(q) || rels.length !== 2) return null;
    if (/tham số|không phải|giá trị (của )?(biểu thức|m\b)|tổng|tích|hiệu/.test(q)) return null;
    var p = canonical(rels[0]), r = canonical(rels[1]);
    if (!p || !r) return null;
    if ([p, r].some(function (l) { return Math.abs(l.a) < EPS && Math.abs(l.b) < EPS; })) return null;
    var D = p.a * r.b - r.a * p.b;
    var hint = "Dùng phương pháp thế hoặc cộng đại số để khử một ẩn.";
    if (/số nghiệm|bao nhiêu nghiệm/.test(q)) {
      var same = near(p.a * r.c, r.a * p.c) && near(p.b * r.c, r.b * p.c);
      var label = Math.abs(D) > EPS ? /duy nhất|^1$|^một/i : same ? /vô số/i : /vô nghiệm|^0$|không có/i;
      return choiceResult(only(s.choices.filter(function (c) { return label.test(stripMarks(c.text)); })),
        "So sánh các tỉ số hệ số của hai phương trình.", "Định thức D = a1·b2 − a2·b1 " + (Math.abs(D) > EPS ? "≠ 0." : "= 0."));
    }
    if (Math.abs(D) < EPS) return null;
    var x = (p.c * r.b - r.c * p.b) / D + 0, y = (p.a * r.c - r.a * p.c) / D + 0;
    var fx = fmt(x), fy = fmt(y);
    if (fx === null || fy === null) return null;
    var reason = "D = " + fmt(D) + "; Dx = " + fmt(x * D) + "; Dy = " + fmt(y * D) +
      "\nx = Dx/D = " + fx + "; y = Dy/D = " + fy;
    if (s.choices.length) {
      return choiceResult(only(s.choices.filter(function (c) {
        var v = pairValue(c.text);
        return v && near(v.x, x) && near(v.y, y);
      })), hint, reason);
    }
    return s.inputCount === 2 ? { type: "input", values: [fx, fy], hint: hint, reason: reason + "\n(Thứ tự: x rồi y)" } : null;
  }

  function solveMissing(s, q, rels) {
    if (!/nghiệm|thuộc|tìm|giá trị/.test(q) || /hệ|tham số/.test(q)) return null;
    var pm = /\(\s*([^();]+?)\s*;\s*([^();]+?)\s*\)/.exec(stripMarks(s.questionText));
    var known = null, name = "";
    if (pm) {
      if (pm[2] === "y") { known = numberValue(pm[1]); name = "y"; }
      else if (pm[1] === "x") { known = numberValue(pm[2]); name = "x"; }
    }
    var eqs = rels.slice();
    if (known === null) {
      var fixed = eqs.filter(function (r) { return /^[xy]\s*=\s*-?[\d./]+$/.test(r.raw); });
      var ask = /(?:tìm|tính)(?: giá trị(?: của)?)?\s*([xy])(?![\p{L}])/u.exec(stripMarks(s.questionText).toLowerCase());
      if (fixed.length !== 1 || !ask || fixed[0].raw[0] === ask[1]) return null;
      name = ask[1];
      known = numberValue(fixed[0].raw.split("=")[1]);
      eqs = eqs.filter(function (r) { return r !== fixed[0]; });
    }
    if (known === null || eqs.length !== 1) return null;
    var l = canonical(eqs[0]);
    if (!l) return null;
    var target = name === "y" ? l.b : l.a;
    if (Math.abs(target) < EPS) return null;
    var value = (l.c - (name === "y" ? l.a : l.b) * known) / target + 0;
    return numberResult(s, value, "Thay giá trị đã biết vào phương trình rồi giải ẩn còn lại.",
      "Thay " + (name === "y" ? "x" : "y") + " = " + fmt(known) + " vào " + eqs[0].raw + " được " + name + " = " + fmt(value));
  }

  function solveInequality(s, q, rels) {
    if (!/bất phương trình/.test(q) || rels.length !== 1 || rels[0].op === "=" || !s.choices.length) return null;
    if (/không phải|nguyên|lớn nhất|nhỏ nhất|số nào|giá trị nào/.test(q)) return null;
    function reduce(rel) {
      if (!rel || rel.op === "=" || !rel.poly || rel.flags.length || degree(rel.poly) !== 1) return null;
      var a = coef(rel.poly, "1,0");
      if (coef(rel.poly, "0,1") || Math.abs(a) < EPS) return null;
      var op = a > 0 ? rel.op : { "<": ">", ">": "<", "<=": ">=", ">=": "<=" }[rel.op];
      return { op: op, k: -coef(rel.poly, "0,0") / a };
    }
    var base = reduce(rels[0]);
    if (!base) return null;
    var hits = s.choices.filter(function (c) {
      var v = reduce(parseRelation(stripMarks(c.text)));
      return v && v.op === base.op && near(v.k, base.k);
    });
    return choiceResult(only(hits), "Chuyển vế; khi nhân hoặc chia cho số âm phải đổi chiều.",
      "Nghiệm: x " + base.op + " " + fmt(base.k));
  }

  function solveOneVariable(s, q, rels) {
    if (!/phương trình/.test(q) || !/giải|nghiệm/.test(q) || rels.length !== 1) return null;
    if (/hệ|bất phương|tham số|bình phương|nghịch đảo|hiệu|lớn hơn|nhỏ hơn|lớn nhất|nhỏ nhất|nguyên|dương|âm\b|biểu thức|không phải/.test(q)) return null;
    if (/x_|x\s*\(?[12]\)?\s*[+\-*]\s*x/.test(s.questionText)) return null;
    var rel = rels[0];
    if (rel.op !== "=" || !rel.poly || rel.flags.some(function (f) { return !/tích|mũ/.test(f); })) return null;
    var keys = Object.keys(rel.poly).filter(function (k) { return Math.abs(rel.poly[k]) > EPS; });
    if (keys.some(function (k) { return !/,0$/.test(k); })) return null;
    var a = coef(rel.poly, "2,0"), b = coef(rel.poly, "1,0"), c = coef(rel.poly, "0,0");
    var deg = degree(rel.poly);
    if (deg === 1) {
      return numberResult(s, -c / b + 0, "Chuyển hạng tử chứa x sang một vế.", "x = " + fmt(-c / b + 0));
    }
    if (deg !== 2) return null;
    var delta = b * b - 4 * a * c;
    var count = delta > EPS ? 2 : delta < -EPS ? 0 : 1;
    var info = "a = " + fmt(a) + ", b = " + fmt(b) + ", c = " + fmt(c) + ", Δ = " + fmt(delta);
    if (/số nghiệm|bao nhiêu nghiệm/.test(q)) {
      return numberResult(s, count, "Xét dấu Δ = b² − 4ac.", info);
    }
    var wantSum = /tổng (của )?(hai |các |2 )?nghiệm/.test(q);
    var wantProduct = /tích (của )?(hai |các |2 )?nghiệm/.test(q);
    if (wantSum || wantProduct) {
      if (wantSum === wantProduct || count !== 2) return null;
      var value = (wantSum ? -b / a : c / a) + 0;
      return numberResult(s, value, "Kiểm tra Δ rồi dùng định lí Viète.",
        info + "\n" + (wantSum ? "x1 + x2 = −b/a = " : "x1·x2 = c/a = ") + fmt(value));
    }
    if (count === 0) return null;
    var root = Math.sqrt(Math.max(delta, 0));
    var roots = [(-b - root) / (2 * a) + 0, (-b + root) / (2 * a) + 0].sort(function (m, n) { return m - n; });
    var shown = roots.map(fmt);
    if (shown.indexOf(null) !== -1) return null;
    if (!s.choices.length && s.inputCount === count) {
      return { type: "input", values: shown.slice(0, count), hint: "Nhẩm nghiệm hoặc dùng công thức nghiệm.", reason: info + "\nNghiệm: " + shown.slice(0, count).join("; ") };
    }
    return null;
  }

  function solveArithmetic(s, q) {
    var plain = stripMarks(s.questionText).toLowerCase();
    if (/không phải|làm tròn|gần đúng|xấp xỉ/.test(q)) return null;
    var m = /(căn bậc hai số học|căn bậc ba) của\s*(?:số\s*)?(\(?\s*-?\s*\d+(?:\.\d+)?(?:\s*\/\s*\d+)?\s*\)?)\s*(?:là|bằng)?\s*(?:bao nhiêu)?\s*[?.:=]?\s*$/.exec(plain);
    if (m) {
      var n = numberValue(m[2]);
      var cube = /ba/.test(m[1].replace("hai", ""));
      if (n === null || (!cube && n < 0)) return null;
      var v = cube ? Math.cbrt(n) : Math.sqrt(n);
      return fmt(v) === null ? null : numberResult(s, v,
        cube ? "Tìm số có lập phương bằng số đã cho." : "Tìm số không âm có bình phương bằng số đã cho.", "Kết quả: " + fmt(v));
    }
    if (!/^\s*(hãy\s+)?(tính|tìm giá trị|giá trị|rút gọn)/.test(q)) return null;
    var segs = mathSegments(s.questionText);
    if (segs.length !== 1 || !/√|∛|sqrt|cbrt|sin|cos|tan|cot/.test(segs[0])) return null;
    var rest = s.questionText.replace(/⟦[\s\S]*?⟧/, " ").toLowerCase()
      .replace(/hãy|tính|tìm|giá trị|rút gọn|của|biểu thức|sau|đây|bằng|bao nhiêu|là/g, " ");
    if (/[\p{L}\d]/u.test(rest)) return null;
    var value = numberValue(segs[0].replace(/=\s*\??\s*$/, ""));
    if (value === null) return null;
    return numberResult(s, value, "Tính từng căn hoặc tỉ số lượng giác trước, rồi thực hiện phép tính.",
      "Giá trị: " + (fmt(value) || "≈ " + value.toFixed(6)));
  }

  function solveSolid(s, q) {
    var plain = stripMarks(s.questionText).toLowerCase().replace(/\s+/g, " ");
    var shapes = ["hình trụ", "hình nón", "hình cầu", "mặt cầu"].filter(function (w) { return q.indexOf(w) !== -1; });
    var shape = shapes.length ? shapes[0] : "";
    if (!shape || (shapes.length > 1 && !/cầu/.test(shapes.join("").replace("hình cầumặt cầu", "cầu")))) return null;
    if (/cụt|nửa|nội tiếp|ngoại tiếp|làm tròn|tăng|giảm|gấp|(tính|tìm) (bán kính|chiều cao|đường)/.test(q)) return null;
    var units = (plain.match(/\d\s*(mm|cm|dm|m)(?![\p{L}])/gu) || []).map(function (u) { return u.replace(/[\d\s]/g, ""); });
    if (units.some(function (u) { return u !== units[0]; })) return null;
    function given(pattern) {
      var m = new RegExp("(?:" + pattern + ")\\s*(?:đáy\\s*)?(?:[rhld]\\s*)?(?:=|bằng|là)?\\s*(\\d+(?:\\.\\d+)?)(?!\\s*[/√π.\\d])", "u").exec(plain);
      return m ? Number(m[1]) : null;
    }
    var R = given("bán kính|(?<![\\p{L}])r(?=\\s*=)");
    var d = given("đường kính");
    if (R === null && d !== null) R = d / 2;
    var h = given("chiều cao|đường cao|(?<![\\p{L}])h(?=\\s*=)");
    var l = given("đường sinh|(?<![\\p{L}])l(?=\\s*=)");
    if (R === null) return null;
    var kinds = [/thể tích/, /diện tích xung quanh/, /diện tích toàn phần/, /diện tích (của )?(mặt cầu|hình cầu)/]
      .map(function (re) { return re.test(q); });
    if (kinds.filter(Boolean).length !== 1) return null;
    var k = null, formula = "";
    if (shape === "hình trụ") {
      if (kinds[0] && h !== null) { k = R * R * h; formula = "V = πr²h"; }
      if (kinds[1] && h !== null) { k = 2 * R * h; formula = "Sxq = 2πrh"; }
      if (kinds[2] && h !== null) { k = 2 * R * h + 2 * R * R; formula = "Stp = 2πrh + 2πr²"; }
    } else if (shape === "hình nón") {
      if (l === null && h !== null) l = Math.sqrt(R * R + h * h);
      if (kinds[0] && h !== null) { k = R * R * h / 3; formula = "V = πr²h/3"; }
      if (kinds[1] && l !== null) { k = R * l; formula = "Sxq = πrl"; }
      if (kinds[2] && l !== null) { k = R * l + R * R; formula = "Stp = πrl + πr²"; }
    } else {
      if (kinds[0]) { k = 4 * R * R * R / 3; formula = "V = 4πr³/3"; }
      if (kinds[3]) { k = 4 * R * R; formula = "S = 4πr²"; }
    }
    if (k === null || fmt(k) === null) return null;
    var hint = "Công thức: " + formula + ".";
    var reason = formula + " = " + fmt(k) + "π";
    if (s.choices.length) {
      var factor = /3\.14/.test(plain) ? 3.14 : Math.PI;
      return numberResult(s, k * factor, hint, reason);
    }
    if (/3\.14/.test(plain)) return numberResult(s, k * 3.14, hint, reason + " (π ≈ 3,14)");
    if (/theo π|theo pi|[.…_?]\s*π/.test(plain)) return numberResult(s, k, hint, reason + " (nhập hệ số của π)");
    return null;
  }

  function solveByAlgorithm(s) {
    if (!s || !s.questionText || s.unreadable || s.multiSelect) return null;
    var q = stripMarks(s.questionText).toLowerCase().replace(/\s+/g, " ");
    var classified = solveClassify(s, q);
    if (classified) return classified;
    if (/bậc nhất (hai|2) ẩn/.test(q) && /có phải|phương trình nào|hệ.*nào.*là hệ/.test(q)) return null;
    var found = relations(s.questionText);
    if (!found.bad) {
      var solvers = [solveGraph, solvePairCheck, solveSystem, solveMissing, solveInequality, solveOneVariable];
      for (var i = 0; i < solvers.length; i++) {
        var res = solvers[i](s, q, found.list);
        if (res) return res;
      }
    }
    return solveArithmetic(s, q) || solveSolid(s, q);
  }
  /* ===== ENGINE END ===== */

  var old = document.getElementById(PANEL_ID);
  if (old) old.remove();

  var MATH_SEL = ".katex-display, .katex, mjx-container, .MathJax, math";
  var CONTROL_SEL = 'input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]';
  var ROW_SEL = '.perseus-radio-option, [data-testid^="choice"]';
  var SKIP_SEL = "script, style, noscript, svg, nav, header, footer, aside, button, select, textarea, #" + PANEL_ID;

  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function isShown(el) {
    var r = el.getBoundingClientRect();
    var st = window.getComputedStyle(el);
    return r.width > 1 && r.height > 1 && st.display !== "none" && st.visibility !== "hidden";
  }

  function mathmlToPlain(n) {
    if (n.nodeType === 3) return n.textContent;
    var tag = str(n.localName).toLowerCase();
    var kids = Array.prototype.slice.call(n.children || []);
    var a = kids.map(mathmlToPlain);
    if (tag === "annotation" || tag === "annotation-xml") return "";
    if (tag === "mfrac") return "((" + a[0] + ")/(" + a[1] + "))";
    if (tag === "msup") return a[1] === "∘" || a[1] === "°" ? a[0] + "°" : a[0] + "^(" + a[1] + ")";
    if (tag === "msqrt") return " sqrt(" + a.join("") + ")";
    if (tag === "mroot") return (a[1] === "3" ? " cbrt(" : " unknownroot(") + a[0] + ")";
    if (tag === "msub") return a[0] + "_" + a[1];
    if (tag === "mtable") return "\n" + a.join("\n") + "\n";
    if (tag === "mfenced") return "(" + a.join(";") + ")";
    if (!kids.length) return n.textContent;
    return a.join("");
  }

  function readMath(el) {
    var tex = el.querySelector('annotation[encoding="application/x-tex"]');
    if (tex) return texToPlain(tex.textContent);
    var math = el.localName === "math" ? el : el.querySelector("math");
    if (math) {
      var plain = mathmlToPlain(math).replace(/[{}]/g, "\n");
      return normalize(plain).trim();
    }
    return null;
  }

  function serialize(root, excluded) {
    var out = "", unreadable = false;
    function walk(n) {
      if (n.nodeType === 3) { out += n.textContent; return; }
      if (n.nodeType !== 1 || excluded.indexOf(n) !== -1) return;
      if (n.matches(MATH_SEL)) {
        var m = readMath(n);
        if (m === null) unreadable = true;
        else out += " ⟦" + m + "⟧ ";
        return;
      }
      if (n !== root && n.matches(SKIP_SEL)) return;
      var st = window.getComputedStyle(n);
      if (st.display === "none" || st.visibility === "hidden") return;
      var block = !/^(inline|contents)/.test(st.display);
      if (block) out += "\n";
      Array.prototype.forEach.call(n.childNodes, walk);
      if (block) out += "\n";
    }
    walk(root);
    return { text: normalize(out).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(), unreadable: unreadable };
  }

  function findChoiceRows() {
    var rows = all(ROW_SEL).filter(isShown);
    if (!rows.length) {
      rows = all(CONTROL_SEL).map(function (ctl) {
        var row = ctl.closest("li, label");
        if (row) return row;
        row = ctl;
        while (row.parentElement && row.parentElement !== document.body &&
               all(CONTROL_SEL, row.parentElement).length === 1) row = row.parentElement;
        return row;
      }).filter(isShown);
    }
    return rows.filter(function (r, i) {
      return rows.indexOf(r) === i && !rows.some(function (o) { return o !== r && o.contains(r); }) &&
        !r.closest("#" + PANEL_ID);
    });
  }

  function findInputs() {
    var inputs = all('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]):not([type="search"]), textarea, [contenteditable="true"], [role="textbox"], .keypad-input, .mq-editable-field')
      .filter(function (el) { return !el.closest("#" + PANEL_ID + ", nav, header") && isShown(el); });
    return inputs.filter(function (el) {
      return !inputs.some(function (o) { return o !== el && el.contains(o); });
    });
  }

  function scan() {
    var rows = findChoiceRows();
    var unreadable = false;
    var choices = rows.map(function (el, i) {
      var r = serialize(el, []);
      if (!r.text) r = serialize(el.querySelector("button") || el, []);
      unreadable = unreadable || r.unreadable || !r.text;
      var text = r.text.replace(/\n/g, " ")
        .replace(/^\s*\(?(?:lựa chọn|choice)\s*[A-F]\)?\s*[,:.]?\s*/i, "")
        .replace(/^[A-F](?:[.):]\s*|\s+(?=\S)|(?=⟦))/, "").trim();
      return { index: i, el: el, text: text };
    });

    var roots = all(".perseus-renderer").filter(function (el) {
      return isShown(el) && !el.closest('[class*="hint"], #' + PANEL_ID) &&
        !rows.some(function (r) { return r.contains(el); });
    });
    roots = roots.filter(function (el) {
      return !roots.some(function (o) { return o !== el && o.contains(el); });
    });
    if (!roots.length) roots = [document.querySelector('main, [role="main"]') || document.body];

    var question = roots.map(function (root) {
      var r = serialize(root, rows);
      unreadable = unreadable || r.unreadable;
      return r.text;
    }).join("\n")
      .split("\n")
      .filter(function (line) {
        return !/^(hãy )?chọn (1|một) đáp án\s*:?$|^(gợi ý|bỏ qua|kiểm tra( kết quả| lại)?|thông báo sự cố|nội dung liên quan)$/i.test(line.trim());
      })
      .join("\n").slice(0, 4000);

    var inputs = findInputs();

    return {
      questionText: question,
      choices: choices,
      inputCount: inputs.length,
      unreadable: unreadable,
      multiSelect: rows.some(function (r) { return r.querySelector('input[type="checkbox"], [role="checkbox"]'); }) ||
        /chọn tất cả/i.test(question)
    };
  }

  function fireClick(node, cx, cy) {
    if (!node) return;
    try { if (typeof node.focus === "function") node.focus({ preventScroll: true }); } catch (_) {}
    var ev = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, buttons: 1 };
    try {
      if (typeof window.PointerEvent === "function") {
        node.dispatchEvent(new window.PointerEvent("pointerdown", ev));
        node.dispatchEvent(new window.PointerEvent("pointerup", ev));
      }
    } catch (_) {}
    try {
      node.dispatchEvent(new window.MouseEvent("mousedown", ev));
      node.dispatchEvent(new window.MouseEvent("mouseup", ev));
      node.dispatchEvent(new window.MouseEvent("click", ev));
    } catch (_) {}
    if (typeof node.click === "function") {
      try { HTMLElement.prototype.click.call(node); } catch (_) {
        try { node.click(); } catch (_) {}
      }
    }
  }

  function clickChoiceRow(rowEl) {
    if (!rowEl) return;
    try { rowEl.scrollIntoView({ behavior: "instant", block: "center" }); } catch (_) {}
    var rect = rowEl.getBoundingClientRect();
    var cx = Math.round(rect.left + Math.min(rect.width * 0.35, 110));
    var cy = Math.round(rect.top + rect.height / 2);
    var targets = all('input[type="radio"], [role="radio"], label, button', rowEl);
    for (var i = 0; i < targets.length; i++) {
      if (isShown(targets[i])) {
        fireClick(targets[i], cx, cy);
        return;
      }
    }
    fireClick(rowEl, cx, cy);
  }

  function fillInputEl(el, val) {
    var target = el.matches('input, textarea, [contenteditable="true"]')
      ? el
      : (all('input, textarea, [contenteditable="true"]', el)[0] || el);
    try { target.scrollIntoView({ behavior: "instant", block: "center" }); } catch (_) {}
    try { target.focus(); } catch (_) {}
    var sVal = str(val);
    if (target.isContentEditable) {
      target.textContent = sVal;
    } else {
      var proto = target.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, "value");
      if (desc && typeof desc.set === "function") desc.set.call(target, sVal);
      else target.value = sVal;
    }
    try { target.dispatchEvent(new Event("input", { bubbles: true })); } catch (_) {}
    try { target.dispatchEvent(new Event("change", { bubbles: true })); } catch (_) {}
  }

  var STORAGE_KEY = "KA_AI_CONFIG_V1";
  var PRESETS = {
    claude: { baseUrl: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-5" },
    openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/free" },
    groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
    gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
    openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" }
  };
  var cfg = { provider: "algorithm", autoSelect: true, apiKey: "", baseUrl: PRESETS.claude.baseUrl, model: PRESETS.claude.model };
  try {
    var saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    Object.keys(cfg).forEach(function (k) {
      if (k === "autoSelect" && typeof saved[k] === "boolean") cfg[k] = saved[k];
      else if (typeof saved[k] === "string") cfg[k] = saved[k];
    });
  } catch (_) {}

  var field = "width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;";
  var button = "width:100%;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;";
  var panel = document.createElement("div");
  panel.id = PANEL_ID;
  panel.style.cssText = "position:fixed;top:60px;right:8px;z-index:2147483647;width:255px;background:#0f172a;color:#f8fafc;border:2px solid #38bdf8;border-radius:10px;padding:8px;font-family:sans-serif;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,.65)";
  panel.innerHTML =
    '<div style="display:flex;justify-content:space-between;margin-bottom:6px;font-weight:bold;color:#38bdf8"><span>KA Toán 9 V' + VERSION + '</span>' +
    '<button data-k="hide" type="button" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px">Thu gọn</button></div>' +
    '<div data-k="body"><select data-k="provider" style="' + field + '">' +
    '<option value="algorithm">Thuật toán (Không dùng AI)</option>' +
    '<option value="claude">Claude (Anthropic)</option>' +
    '<option value="openrouter">OpenRouter</option>' +
    '<option value="groq">Groq</option>' +
    '<option value="gemini">Gemini</option>' +
    '<option value="openai">OpenAI / Custom</option></select>' +
    '<label style="display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;color:#cbd5e1;"><input data-k="autoSelect" type="checkbox"> Tự động chọn / điền đáp án</label>' +
    '<div data-k="ai"><input data-k="baseUrl" placeholder="Base URL" style="' + field + '"><input data-k="model" placeholder="Model" style="' + field + '">' +
    '<input data-k="apiKey" type="password" placeholder="API Key" style="' + field + '"></div>' +
    '<button data-k="start" type="button" style="' + button + 'background:#16a34a">Giải ngay</button>' +
    '<button data-k="reveal" type="button" style="' + button + 'background:#2563eb;display:none">Xem lời giải</button>' +
    '<div data-k="status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:200px;overflow-y:auto;white-space:pre-wrap;line-height:1.35">Sẵn sàng giải Toán 9 (Thuật toán / Claude / AI).</div></div>';
  document.body.appendChild(panel);

  var ui = {};
  all("[data-k]", panel).forEach(function (el) { ui[el.getAttribute("data-k")] = el; });
  var pending = null, busy = false;

  function setStatus(t) { ui.status.textContent = str(t); }

  function mark(el) {
    el.setAttribute("data-ka-mark", el.style.outline || "");
    el.style.outline = "3px dashed #22c55e";
  }
  function unmark(el) {
    el.style.outline = el.getAttribute("data-ka-mark");
    el.removeAttribute("data-ka-mark");
  }
  function reset() {
    pending = null;
    ui.reveal.style.display = "none";
    all("[data-ka-mark]").forEach(unmark);
  }

  function syncUI() { ui.ai.style.display = ui.provider.value === "algorithm" ? "none" : "block"; }
  function saveCfg() {
    cfg.provider = ui.provider.value.trim();
    cfg.autoSelect = Boolean(ui.autoSelect.checked);
    ["baseUrl", "model", "apiKey"].forEach(function (k) { cfg[k] = ui[k].value.trim(); });
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  }
  ui.provider.value = cfg.provider || "algorithm";
  ui.autoSelect.checked = Boolean(cfg.autoSelect);
  ["baseUrl", "model", "apiKey"].forEach(function (k) { ui[k].value = cfg[k]; });
  syncUI();

  function applyResult(res, shouldSelect) {
    if (res.type === "graph") {
      var pts = res.points.map(function (p) { return "(" + p.x + "; " + p.y + ")"; }).join(" và ");
      setStatus("2 điểm chuẩn: " + pts + "\n" + res.reason);
      return;
    }
    if (res.type === "choice") {
      var current = scan().choices[res.choice.index];
      var targetEl = (current && current.el) || res.choice.el;
      if (targetEl) mark(targetEl);
      if (shouldSelect && targetEl) {
        clickChoiceRow(targetEl);
        setStatus("Đã chọn " + String.fromCharCode(65 + res.choice.index) + "\n" + res.reason);
      } else {
        setStatus("Đáp án " + String.fromCharCode(65 + res.choice.index) + "\n" + res.reason);
      }
      return;
    }
    if (res.type === "input") {
      var inputs = findInputs();
      if (shouldSelect && inputs.length) {
        for (var i = 0; i < res.values.length && i < inputs.length; i++) {
          fillInputEl(inputs[i], res.values[i]);
        }
        setStatus("Đã điền: " + res.values.join("; ") + "\n" + res.reason);
      } else {
        setStatus("Kết quả: " + res.values.join("; ") + "\n" + res.reason);
      }
    }
  }

  ui.provider.addEventListener("change", function () {
    var p = PRESETS[ui.provider.value];
    if (p) { ui.baseUrl.value = p.baseUrl; ui.model.value = p.model; }
    syncUI(); saveCfg(); reset();
    setStatus("Đã đổi chế độ.");
  });
  ui.autoSelect.addEventListener("change", saveCfg);
  [ui.baseUrl, ui.model, ui.apiKey].forEach(function (el) { el.addEventListener("change", saveCfg); });
  ui.hide.addEventListener("click", function () {
    var closed = ui.body.style.display === "none";
    ui.body.style.display = closed ? "block" : "none";
    ui.hide.textContent = closed ? "Thu gọn" : "Mở";
  });

  ui.reveal.addEventListener("click", function () {
    if (!pending) return;
    if (scan().questionText !== pending.question) { reset(); setStatus("Câu hỏi đã đổi, hãy quét lại."); return; }
    applyResult(pending.result, false);
  });

  function askAI(snap) {
    if (!cfg.apiKey || !cfg.baseUrl) return Promise.reject(new Error("Chưa nhập API Key hoặc Base URL"));
    var base = cfg.baseUrl.replace(/\/+$/, "");
    var isClaude = cfg.provider === "claude" || /anthropic\.com\/v1\/messages$/i.test(base);
    var url = isClaude ? base : (/\/chat\/completions$/.test(base) ? base : base + "/chat/completions");
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 25000);
    var prompt = [
      "Bạn là gia sư Toán lớp 9 (chương trình KNTT/CTST/CD).",
      "Trả về DUY NHẤT 1 object JSON hợp lệ:",
      '{"index":0,"reason":"giải thích ngắn gọn"}',
      "Lựa chọn:\n" + snap.choices.map(function (c, i) { return "[" + i + "] " + c.text; }).join("\n"),
      "Đề:\n" + snap.questionText
    ].join("\n\n");

    if (isClaude) {
      return fetch(url, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": cfg.apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: cfg.model || PRESETS.claude.model,
          max_tokens: 400,
          temperature: 0,
          messages: [{ role: "user", content: prompt }]
        })
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      }).then(function (data) {
        var txt = data && Array.isArray(data.content)
          ? data.content.map(function (b) { return b && b.text ? b.text : ""; }).join("\n").trim()
          : "";
        if (!txt) throw new Error("Claude không trả về nội dung");
        return txt;
      }).finally(function () { clearTimeout(timer); });
    }

    return fetch(url, {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.apiKey },
      body: JSON.stringify({ model: cfg.model, temperature: 0, messages: [{ role: "user", content: prompt }] })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      var c = data && data.choices && data.choices[0];
      if (!c || !c.message || !c.message.content) throw new Error("AI không trả về nội dung");
      return str(c.message.content);
    }).finally(function () { clearTimeout(timer); });
  }

  ui.start.addEventListener("click", function () {
    if (busy) return;
    reset(); saveCfg();
    try {
      var snap = scan();
      var result = solveByAlgorithm(snap);
      if (result) {
        pending = { question: snap.questionText, result: result };
        ui.reveal.style.display = "block";
        applyResult(result, cfg.autoSelect);
        return;
      }
      if (cfg.provider === "algorithm") {
        setStatus("Chế độ Thuật toán chưa hỗ trợ dạng câu này." +
          (snap.unreadable ? "\n(Có công thức không đọc được chính xác.)" : "") +
          "\nĐề quét được: " + snap.questionText.slice(0, 200));
        return;
      }
      if (snap.unreadable) throw new Error("Có công thức không đọc được chính xác");
      busy = true; ui.start.disabled = true;
      setStatus("Đang gọi AI giải Toán 9...");
      askAI(snap).then(function (raw) {
        var m = raw.match(/\{[\s\S]*\}/);
        if (!m) { setStatus(raw); return; }
        var parsed = JSON.parse(m[0]);
        var idx = Number(parsed.index);
        if (isFinite(idx) && snap.choices[idx]) {
          var aiRes = { type: "choice", choice: snap.choices[idx], reason: str(parsed.reason) };
          pending = { question: snap.questionText, result: aiRes };
          ui.reveal.style.display = "block";
          applyResult(aiRes, cfg.autoSelect);
        } else {
          setStatus(raw);
        }
      }).catch(function (e) { setStatus("Lỗi AI: " + e.message); })
        .finally(function () { busy = false; ui.start.disabled = false; });
    } catch (e) {
      setStatus("Lỗi: " + (e && e.message ? e.message : str(e)));
    }
  });
})();
