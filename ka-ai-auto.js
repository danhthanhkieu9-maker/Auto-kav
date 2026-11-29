(function () {
  "use strict";
  var VERSION = "7.2.1";
  var PANEL_ID = "ka-ai-panel-v6";

  /* =========================================================================
   * MATH9 PURE ENGINE (core + solvers + geometry + questions + index)
   * ========================================================================= */
  var Math9 = (function () {
    var LIMIT_INT = BigInt("1000000000000");
    var MAX_DIGITS = 600;

    function Fail(code, message) {
      this.name = "Fail";
      this.code = code;
      this.message = message || code;
      this.stack = new Error(this.message).stack;
    }
    Fail.prototype = Object.create(Error.prototype);
    Fail.prototype.constructor = Fail;

    function fail(code, msg) {
      throw new Fail(code, msg);
    }

    function babs(a) {
      return a < 0n ? -a : a;
    }

    function gcd(a, b) {
      a = babs(a);
      b = babs(b);
      while (b) {
        var t = a % b;
        a = b;
        b = t;
      }
      return a;
    }

    function Rat(n, d) {
      this.n = n;
      this.d = d;
    }
    Rat.of = function (n, d) {
      if (d === undefined) d = 1n;
      if (d === 0n) fail("DIV_ZERO");
      if (d < 0n) { n = -n; d = -d; }
      var g = gcd(n, d) || 1n;
      n = n / g;
      d = d / g;
      if (n.toString().length > MAX_DIGITS || d.toString().length > MAX_DIGITS) fail("LIMIT");
      return new Rat(n, d);
    };
    Rat.prototype.add = function (o) { return Rat.of(this.n * o.d + o.n * this.d, this.d * o.d); };
    Rat.prototype.mul = function (o) { return Rat.of(this.n * o.n, this.d * o.d); };
    Rat.prototype.div = function (o) { return Rat.of(this.n * o.d, this.d * o.n); };
    Rat.prototype.neg = function () { return Rat.of(-this.n, this.d); };
    Rat.prototype.sign = function () { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; };
    Rat.prototype.toString = function () { return this.d === 1n ? String(this.n) : this.n + "/" + this.d; };
    Rat.prototype.toNumber = function () { return Number(this.n) / Number(this.d); };

    function extractPower(n, k) {
      if (n > LIMIT_INT) {
        var lo = 0n, hi = n;
        while (lo < hi) {
          var m = (lo + hi + 1n) / 2n;
          var p = 1n;
          for (var i = 0; i < k; i++) p *= m;
          if (p <= n) lo = m;
          else hi = m - 1n;
        }
        var pLo = 1n;
        for (var j = 0; j < k; j++) pLo *= lo;
        if (pLo === n) return [lo, 1n];
        fail("LIMIT");
      }
      var out = 1n, rest = n;
      for (var pCand = 2n; ; pCand++) {
        var pk = 1n;
        for (var c = 0; c < k; c++) pk *= pCand;
        if (pk > rest) break;
        while (rest % pk === 0n) {
          rest = rest / pk;
          out = out * pCand;
        }
      }
      return [out, rest];
    }

    function Val(map) {
      this.t = map;
    }
    Val.make = function (terms) {
      var m = new Map();
      for (var i = 0; i < terms.length; i++) {
        var x = terms[i];
        var key = String(x.r) + "|" + String(x.p);
        var old = m.get(key);
        var q = old ? old.q.add(x.q) : x.q;
        if (q.sign() === 0) m.delete(key);
        else m.set(key, { q: q, r: x.r, p: x.p });
      }
      if (m.size > 64) fail("LIMIT");
      return new Val(m);
    };
    Val.rat = function (n, d) {
      return Val.make([{ q: Rat.of(n, d === undefined ? 1n : d), r: 1n, p: 0 }]);
    };
    Val.int = function (n) { return Val.rat(BigInt(n)); };
    Val.PI_TERM = { q: Rat.of(1n), r: 1n, p: 1 };
    Val.pi = function () { return Val.make([Val.PI_TERM]); };
    Val.root = function (r) { return Val.make([{ q: Rat.of(1n), r: r, p: 0 }]); };

    Val.prototype.list = function () { return Array.from(this.t.values()); };
    Val.prototype.isZero = function () { return this.t.size === 0; };
    Val.prototype.hasPi = function () { return this.list().some(function (x) { return x.p !== 0; }); };
    Val.prototype.asRat = function () {
      if (this.isZero()) return Rat.of(0n);
      var l = this.list();
      return l.length === 1 && l[0].r === 1n && l[0].p === 0 ? l[0].q : null;
    };
    Val.prototype.add = function (o) { return Val.make(this.list().concat(o.list())); };
    Val.prototype.neg = function () {
      return Val.make(this.list().map(function (x) { return { q: x.q.neg(), r: x.r, p: x.p }; }));
    };
    Val.prototype.sub = function (o) { return this.add(o.neg()); };
    Val.prototype.mul = function (o) {
      var out = [];
      var aList = this.list(), bList = o.list();
      for (var i = 0; i < aList.length; i++) {
        for (var j = 0; j < bList.length; j++) {
          var a = aList[i], b = bList[j];
          var g = gcd(a.r, b.r);
          var r = (a.r / g) * (b.r / g);
          if (r > LIMIT_INT) fail("LIMIT");
          out.push({ q: a.q.mul(b.q).mul(Rat.of(g)), r: r, p: a.p + b.p });
        }
      }
      return Val.make(out);
    };
    Val.prototype.pow = function (e) {
      if (!Number.isInteger(e) || Math.abs(e) > 12) fail("LIMIT");
      if (e < 0) return Val.int(1).div(this.pow(-e));
      var v = Val.int(1);
      for (var i = 0; i < e; i++) v = v.mul(this);
      return v;
    };
    Val.prototype.somePrime = function () {
      var x = this.list().find(function (t) { return t.r > 1n; });
      if (!x) return null;
      var p = 2n;
      while (p * p <= x.r && x.r % p !== 0n) p = p + 1n;
      return x.r % p === 0n && p * p <= x.r ? p : x.r;
    };
    Val.prototype.split = function (p) {
      var l = this.list();
      return [
        Val.make(l.filter(function (x) { return x.r % p !== 0n; })),
        Val.make(l.filter(function (x) { return x.r % p === 0n; }).map(function (x) { return { q: x.q, r: x.r / p, p: x.p }; }))
      ];
    };
    Val.prototype.div = function (o) {
      if (o.isZero()) fail("DIV_ZERO");
      var num = this, den = o;
      for (var guard = 0; den.t.size > 1; guard++) {
        if (guard > 6) fail("LIMIT");
        var p = den.somePrime();
        if (p === null) fail("UNSUPPORTED", "Mẫu chứa π nhiều hạng tử");
        var sp = den.split(p);
        var conj = sp[0].sub(sp[1].mul(Val.root(p)));
        num = num.mul(conj);
        den = den.mul(conj);
      }
      var d = den.list()[0];
      var inv = Val.make([{ q: Rat.of(1n).div(d.q.mul(Rat.of(d.r))), r: d.r, p: -d.p }]);
      return num.mul(inv);
    };
    Val.prototype.sign = function () {
      if (this.isZero()) return 0;
      var l = this.list();
      if (l.every(function (x) { return x.q.sign() > 0; })) return 1;
      if (l.every(function (x) { return x.q.sign() < 0; })) return -1;
      if (l.some(function (x) { return x.p !== l[0].p; })) fail("UNSUPPORTED", "Không so sánh chính xác được biểu thức trộn π");
      var p = this.somePrime();
      if (p === null) return l[0].q.sign();
      var sp = this.split(p);
      var A = sp[0], B = sp[1];
      var sa = A.sign(), sb = B.sign();
      if (sa === 0) return sb;
      if (sb === 0 || sa === sb) return sa;
      return sa * A.mul(A).sub(B.mul(B).mul(Val.rat(p))).sign();
    };
    Val.prototype.eq = function (o) { return this.sub(o).isZero(); };
    Val.prototype.cmp = function (o) { return this.sub(o).sign(); };
    Val.prototype.sqrt = function () {
      if (this.isZero()) return this;
      if (this.sign() < 0) fail("NEG_ROOT");
      var q = this.asRat();
      if (q) {
        var ep = extractPower(q.n * q.d, 2);
        return Val.make([{ q: Rat.of(ep[0], q.d), r: ep[1], p: 0 }]);
      }
      var l = this.list();
      var a = l.find(function (x) { return x.r === 1n && x.p === 0; });
      var b = l.find(function (x) { return x.r !== 1n && x.p === 0; });
      if (l.length === 2 && a && b) {
        var A = Val.make([a]), B = Val.make([b]);
        var D = A.mul(A).sub(B.mul(B)).asRat();
        if (D && D.sign() >= 0) {
          var s = Val.rat(D.n, D.d).sqrt();
          if (s.asRat()) {
            var u = A.add(s).div(Val.int(2)).sqrt();
            var v = A.sub(s).div(Val.int(2)).sqrt();
            var res = b.q.sign() > 0 ? u.add(v) : u.sub(v);
            var abs = res.sign() < 0 ? res.neg() : res;
            if (abs.mul(abs).eq(this)) return abs;
          }
        }
      }
      return fail("UNSUPPORTED", "Không khai căn chính xác được");
    };
    Val.prototype.cbrt = function () {
      var q = this.asRat();
      if (!q) fail("UNSUPPORTED", "Căn bậc ba của biểu thức vô tỉ");
      function root(n) {
        if (n === 0n) return 0n;
        var ep = extractPower(babs(n), 3);
        if (ep[1] !== 1n) fail("UNSUPPORTED", "Căn bậc ba vô tỉ");
        return n < 0n ? -ep[0] : ep[0];
      }
      return Val.rat(root(q.n), root(q.d));
    };
    Val.prototype.substitutePi = function (approx) {
      return this.list().reduce(function (s, x) {
        return s.add(Val.make([{ q: x.q, r: x.r, p: 0 }]).mul(Val.rat(approx.n, approx.d).pow(x.p)));
      }, Val.int(0));
    };
    Val.prototype.toNumber = function () {
      return this.list().reduce(function (s, x) {
        return s + x.q.toNumber() * Math.sqrt(Number(x.r)) * Math.pow(Math.PI, x.p);
      }, 0);
    };
    Val.prototype.toString = function () {
      if (this.isZero()) return "0";
      var l = this.list().sort(function (a, b) {
        return a.p - b.p || (a.r < b.r ? -1 : a.r > b.r ? 1 : 0);
      });
      var den = l.reduce(function (m, x) { return (m / gcd(m, x.q.d)) * x.q.d; }, 1n);
      var parts = l.map(function (x) {
        var c = x.q.n * (den / x.q.d);
        var piUp = x.p > 0 ? "π" + (x.p > 1 ? "^" + x.p : "") : "";
        var piDown = x.p < 0 ? "/π" + (x.p < -1 ? "^" + (-x.p) : "") : "";
        var sym = (x.r !== 1n ? "√" + x.r : "") + piUp;
        var mag = sym && babs(c) === 1n ? sym : String(babs(c)) + sym;
        return { neg: c < 0n, s: mag + piDown };
      });
      var body = parts.map(function (x, i) {
        return (i === 0 ? (x.neg ? "-" : "") : x.neg ? " - " : " + ") + x.s;
      }).join("");
      if (den === 1n) return body;
      return parts.length > 1 ? "(" + body + ")/" + den : body + "/" + den;
    };

    var ZERO = Val.int(0), ONE = Val.int(1), TWO = Val.int(2);

    var VULGAR = {
      "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4",
      "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5",
      "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8"
    };
    var SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";

    function normalize(input) {
      if (typeof input !== "string" || input.length > 500) fail("LIMIT");
      var s = input;
      var vulgarClass = "[" + Object.keys(VULGAR).join("") + "]";
      if (new RegExp("[0-9)]\\s*" + vulgarClass).test(s)) fail("AMBIGUOUS", "Hỗn số hoặc phân số dính liền");
      s = s
        .replace(new RegExp(vulgarClass, "g"), function (c) { return "(" + VULGAR[c] + ")"; })
        .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, function (m) {
          return "^" + Array.from(m).map(function (c) { return SUPER.indexOf(c); }).join("");
        })
        .replace(/[−–—﹣－]/g, "-")
        .replace(/[×·⋅∙•]/g, "*")
        .replace(/[÷:∕⁄]/g, "/")
        .replace(/≤|⩽|=</g, "<=")
        .replace(/≥|⩾|=>/g, ">=")
        .replace(/[₁]/g, "1")
        .replace(/[₂]/g, "2")
        .replace(/x_([12])/g, "x$1")
        .replace(/\*\*/g, "^")
        .replace(/(\d),(?=[\d(])/g, "$1.");
      if (/\d\s+[\d.]/.test(s)) fail("AMBIGUOUS", "Hai số cách nhau bởi khoảng trắng");
      return s.replace(/\s+/g, "");
    }

    function decimal(tok) {
      var m = /^(\d+)(?:\.(\d*)(?:\((\d+)\))?)?$/.exec(tok);
      if (!m || tok.endsWith(".") || tok.length > 40) fail("SYNTAX", "Số không hợp lệ: " + tok);
      var intPart = m[1], frac = m[2] || "", rep = m[3];
      var base10 = 1n;
      for (var i = 0; i < frac.length; i++) base10 *= 10n;
      var v = Val.rat(BigInt(intPart + frac), base10);
      if (rep) {
        var repPow = 1n;
        for (var j = 0; j < rep.length; j++) repPow *= 10n;
        v = v.add(Val.rat(BigInt(rep), (repPow - 1n) * base10));
      }
      return v;
    }

    function tokenize(s, roots) {
      var out = [];
      var src = s.replace(/cotg/g, "cot").replace(/tg/g, "tan");
      var TOKEN = /\d+(?:\.\d*(?:\(\d+\))?)?|sqrt|cbrt|abs|sin|cos|tan|cot|tg|cotg|pi|x[12]|[a-zA-Z]|[π√∛+\-*/^()|°]/y;
      for (var i = 0; i < src.length;) {
        TOKEN.lastIndex = i;
        var m = TOKEN.exec(src);
        if (!m) fail("SYNTAX", 'Ký tự không hiểu được tại "' + src.slice(i) + '"');
        var t = m[0];
        if (/^x[12]$/.test(t) && !roots) fail("AMBIGUOUS", '"' + t + '": dùng x^2 hay x*2?');
        out.push(t === "pi" ? "π" : t === "√" ? "sqrt" : t === "∛" ? "cbrt" : t);
        i += t.length;
      }
      return out;
    }

    function isFn(t) { return /^(sqrt|cbrt|abs|sin|cos|tan|cot)$/.test(t); }
    function startsAtom(t) { return !!t && /^(\d|[a-zA-Zπ(])/.test(t); }

    function parseExpr(text, roots) {
      if (roots === undefined) roots = false;
      var tk = tokenize(normalize(text), roots);
      var i = 0, depth = 0, absDepth = 0;
      function peek() { return tk[i]; }
      function eat(t) { if (tk[i++] !== t) fail("SYNTAX", 'Thiếu "' + t + '"'); }

      function sum() {
        if (++depth > 60) fail("LIMIT");
        var a = product();
        while (peek() === "+" || peek() === "-") {
          var op = tk[i++], b = product();
          a = { k: "add", a: a, b: op === "+" ? b : { k: "neg", a: b } };
        }
        depth--;
        return a;
      }
      function product() {
        var a = unary(), divided = false;
        for (;;) {
          var t = peek();
          if (t === "*") { i++; a = { k: "mul", a: a, b: unary() }; }
          else if (t === "/") { i++; a = { k: "div", a: a, b: unary() }; divided = true; }
          else if (startsAtom(t) || (t === "|" && !absDepth) || (t && isFn(t))) {
            if (divided) fail("AMBIGUOUS", "Nhân ẩn sau phép chia: hãy thêm dấu ngoặc");
            if (/^\d/.test(t)) fail("AMBIGUOUS", "Số đứng sau thừa số mà không có dấu nhân");
            a = { k: "mul", a: a, b: power() };
          } else return a;
        }
      }
      function unary() {
        if (++depth > 60) fail("LIMIT");
        var r;
        if (peek() === "-") { i++; r = { k: "neg", a: unary() }; }
        else if (peek() === "+") { i++; r = unary(); }
        else r = power();
        depth--;
        return r;
      }
      function power() {
        var t = peek();
        var a = atom();
        if (peek() === "^") {
          if ((t === "sqrt" || t === "cbrt") && tk[i - 1] !== ")") fail("AMBIGUOUS", "Căn kèm số mũ: hãy thêm ngoặc");
          i++;
          var neg = false, paren = false;
          if (peek() === "(") { paren = true; i++; }
          if (peek() === "-") { neg = true; i++; }
          var e = tk[i++];
          if (!e || !/^\d+$/.test(e)) fail("UNSUPPORTED", "Số mũ phải là số nguyên");
          if (paren) eat(")");
          if (peek() === "^") fail("AMBIGUOUS", "Lũy thừa chồng");
          a = { k: "pow", a: a, e: neg ? -Number(e) : Number(e) };
        }
        return a;
      }
      function atom() {
        var t = tk[i++];
        if (t === undefined) fail("SYNTAX", "Biểu thức bị thiếu");
        if (/^\d/.test(t)) return maybeDeg({ k: "num", v: decimal(t) });
        if (t === "π") return { k: "pi" };
        if (t === "(") { var a = sum(); eat(")"); return maybeDeg(a); }
        if (t === "|") {
          if (absDepth) fail("AMBIGUOUS", "Trị tuyệt đối lồng nhau: dùng abs()");
          absDepth++; var a2 = sum(); eat("|"); absDepth--;
          return { k: "fn", f: "abs", a: a2 };
        }
        if (isFn(t)) {
          if (peek() === "(") { i++; var a3 = sum(); eat(")"); return { k: "fn", f: t, a: a3 }; }
          var a4 = atom();
          var next = peek();
          if (next && /^([a-zA-Z]|π|\()/.test(next) && !isFn(next)) fail("AMBIGUOUS", "Phạm vi của " + t + " không rõ");
          return { k: "fn", f: t, a: a4 };
        }
        if (/^([a-zA-Z]|x[12])$/.test(t)) return { k: "var", name: t };
        return fail("SYNTAX", 'Không mong đợi "' + t + '"');
      }
      function maybeDeg(a) {
        if (peek() === "°") { i++; return { k: "deg", a: a }; }
        return a;
      }
      var root = sum();
      if (i !== tk.length) fail("SYNTAX", 'Thừa "' + tk.slice(i).join("") + '"');
      return root;
    }

    function varsOf(n, out) {
      if (!out) out = new Set();
      if (n.k === "var") out.add(n.name);
      if ("a" in n && n.a) varsOf(n.a, out);
      if ("b" in n && n.b) varsOf(n.b, out);
      return out;
    }

    function exactTrig(f, deg) {
      var r = function (num) { return Val.int(num).sqrt(); };
      var sinMap = {
        0: function () { return ZERO; },
        30: function () { return ONE.div(TWO); },
        45: function () { return r(2).div(TWO); },
        60: function () { return r(3).div(TWO); },
        90: function () { return ONE; }
      };
      if (!sinMap[deg]) fail("UNSUPPORTED", "Chỉ tính chính xác các góc 0°, 30°, 45°, 60°, 90°");
      var s = sinMap[deg](), c = sinMap[90 - deg]();
      return f === "sin" ? s : f === "cos" ? c : f === "tan" ? s.div(c) : c.div(s);
    }

    function monoKey(m) {
      return Object.keys(m).sort().map(function (v) { return v + "^" + m[v]; }).join("*");
    }

    function Poly(termsMap) {
      this.terms = termsMap;
    }
    Poly.make = function (list) {
      var map = new Map();
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        var k = monoKey(item.m);
        var old = map.get(k);
        var s = old ? old.c.add(item.c) : item.c;
        if (s.isZero()) map.delete(k);
        else map.set(k, { m: item.m, c: s });
      }
      if (map.size > 200) fail("LIMIT");
      return new Poly(map);
    };
    Poly.const = function (c) { return Poly.make([{ m: {}, c: c }]); };
    Poly.var = function (v) { var m = {}; m[v] = 1; return Poly.make([{ m: m, c: ONE }]); };
    Poly.prototype.list = function () { return Array.from(this.terms.values()); };
    Poly.prototype.add = function (o) { return Poly.make(this.list().concat(o.list())); };
    Poly.prototype.scale = function (c) {
      return Poly.make(this.list().map(function (t) { return { m: t.m, c: t.c.mul(c) }; }));
    };
    Poly.prototype.sub = function (o) { return this.add(o.scale(ONE.neg())); };
    Poly.prototype.mul = function (o) {
      var out = [], aList = this.list(), bList = o.list();
      for (var i = 0; i < aList.length; i++) {
        for (var j = 0; j < bList.length; j++) {
          var a = aList[i], b = bList[j];
          var m = Object.assign({}, a.m);
          Object.keys(b.m).forEach(function (v) { m[v] = (m[v] || 0) + b.m[v]; });
          out.push({ m: m, c: a.c.mul(b.c) });
        }
      }
      return Poly.make(out);
    };
    Poly.prototype.pow = function (e) {
      if (e < 0 || e > 12) fail("LIMIT");
      var p = Poly.const(ONE);
      for (var i = 0; i < e; i++) p = p.mul(this);
      return p;
    };
    Poly.prototype.isZero = function () { return this.terms.size === 0; };
    Poly.prototype.vars = function () {
      var s = new Set();
      this.list().forEach(function (t) { Object.keys(t.m).forEach(function (v) { s.add(v); }); });
      return Array.from(s).sort();
    };
    Poly.prototype.constant = function () { return this.vars().length ? null : this.coef({}); };
    Poly.prototype.coef = function (m) {
      var entry = this.terms.get(monoKey(m));
      return entry ? entry.c : ZERO;
    };
    Poly.prototype.degree = function (vs) {
      var maxD = 0;
      this.list().forEach(function (t) {
        var d = vs.reduce(function (acc, v) { return acc + (t.m[v] || 0); }, 0);
        if (d > maxD) maxD = d;
      });
      return maxD;
    };
    Poly.prototype.coefficient = function (vs, target) {
      return Poly.make(this.list()
        .filter(function (t) { return vs.every(function (v) { return (t.m[v] || 0) === (target[v] || 0); }); })
        .map(function (t) {
          var nm = {};
          Object.keys(t.m).forEach(function (v) { if (vs.indexOf(v) === -1) nm[v] = t.m[v]; });
          return { m: nm, c: t.c };
        }));
    };
    Poly.prototype.at = function (env) {
      return this.list().reduce(function (s, t) {
        var p = Poly.const(t.c);
        Object.keys(t.m).forEach(function (v) {
          var e = t.m[v];
          var base = env[v] ? Poly.const(env[v]) : Poly.var(v);
          p = p.mul(base.pow(e));
        });
        return s.add(p);
      }, Poly.const(ZERO));
    };

    function toFrac(node, env, allowDen) {
      if (!env) env = {};
      if (allowDen === undefined) allowDen = false;
      function go(x) { return toFrac(x, env, allowDen); }
      function whole(n) { return { n: n, d: Poly.const(ONE) }; }
      function divide(a, b) {
        if (b.n.isZero()) fail("DIV_ZERO");
        var c = b.n.constant(), bd = b.d.constant();
        if (c && bd) return { n: a.n.scale(bd.div(c)), d: a.d };
        if (!allowDen) fail("VAR_IN_DENOMINATOR", "Ẩn/tham số ở mẫu");
        return { n: a.n.mul(b.d), d: a.d.mul(b.n) };
      }
      function constantOf(x, code) {
        var f = go(x), n = f.n.constant(), d = f.d.constant();
        if (!n || !d) fail(code);
        return n.div(d);
      }

      switch (node.k) {
        case "num": return whole(Poly.const(node.v));
        case "pi": return whole(Poly.const(Val.pi()));
        case "var": return whole(env[node.name] ? Poly.const(env[node.name]) : Poly.var(node.name));
        case "deg": return fail("UNSUPPORTED", "Ký hiệu độ chỉ dùng trong hàm lượng giác");
        case "neg": { var aNeg = go(node.a); return { n: aNeg.n.scale(ONE.neg()), d: aNeg.d }; }
        case "add": {
          var aAdd = go(node.a), bAdd = go(node.b);
          var ad = aAdd.d.constant(), bd = bAdd.d.constant();
          if (ad && bd) return whole(aAdd.n.scale(ONE.div(ad)).add(bAdd.n.scale(ONE.div(bd))));
          return { n: aAdd.n.mul(bAdd.d).add(bAdd.n.mul(aAdd.d)), d: aAdd.d.mul(bAdd.d) };
        }
        case "mul": { var aMul = go(node.a), bMul = go(node.b); return { n: aMul.n.mul(bMul.n), d: aMul.d.mul(bMul.d) }; }
        case "div": return divide(go(node.a), go(node.b));
        case "pow": {
          var aPow = go(node.a), eAbs = Math.abs(node.e);
          if (node.e <= 0 && aPow.n.isZero()) fail(node.e < 0 ? "DIV_ZERO" : "UNSUPPORTED");
          if (node.e === 0 && !aPow.n.constant()) fail("UNSUPPORTED", "Mũ 0 của biểu thức chứa biến cần điều kiện");
          var p = { n: aPow.n.pow(eAbs), d: aPow.d.pow(eAbs) };
          return node.e < 0 ? divide(whole(Poly.const(ONE)), p) : p;
        }
        case "fn": {
          if (node.f === "sqrt") return whole(Poly.const(constantOf(node.a, "VAR_IN_ROOT").sqrt()));
          if (node.f === "cbrt") return whole(Poly.const(constantOf(node.a, "VAR_IN_ROOT").cbrt()));
          if (node.f === "abs") {
            var vAbs = constantOf(node.a, "VAR_IN_ABS");
            return whole(Poly.const(vAbs.sign() < 0 ? vAbs.neg() : vAbs));
          }
          var arg = node.a.k === "deg" ? node.a.a : node.a;
          var d = constantOf(arg, "VAR_IN_FUNCTION").asRat();
          if (!d || d.d !== 1n) fail("UNSUPPORTED", "Góc phải là số đo độ đặc biệt");
          return whole(Poly.const(exactTrig(node.f, Number(d.n))));
        }
      }
    }

    function toPoly(node, env) {
      var f = toFrac(node, env || {});
      var d = f.d.constant();
      if (!d) fail("VAR_IN_DENOMINATOR");
      return f.n.scale(ONE.div(d));
    }

    function valueOf(x, env) {
      if (typeof x === "number" && !(Number.isFinite(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER)) fail("LIMIT");
      var v = toPoly(parseExpr(String(x)), env || {}).constant();
      if (!v) fail("UNBOUND", "Còn biến chưa có giá trị");
      return v;
    }

    function solution(answer, text, steps, guide) {
      return { answer: answer, text: text, steps: steps, guide: guide };
    }

    function toEnv(e) {
      var out = {};
      Object.keys(e || {}).forEach(function (k) { out[k] = valueOf(e[k]); });
      return out;
    }

    function showPoly(p) {
      if (p.isZero()) return "0";
      var degFn = function (m) { return Object.keys(m).reduce(function (acc, k) { return acc + m[k]; }, 0); };
      var keyFn = function (m) { return Object.keys(m).sort().join(""); };
      return p.list().sort(function (a, b) {
        return degFn(b.m) - degFn(a.m) || keyFn(a.m).localeCompare(keyFn(b.m));
      }).map(function (item) {
        var v = Object.keys(item.m).sort().map(function (k) {
          return k + (item.m[k] > 1 ? "^" + item.m[k] : "");
        }).join("");
        var s = String(item.c);
        if (v) s = s === "1" ? v : s === "-1" ? "-" + v : /[ /]/.test(s) ? "(" + s + ")" + v : s + v;
        return s;
      }).join(" + ").replace(/\+ -/g, "- ");
    }

    function par(v) { return v.sign() < 0 ? "(" + v + ")" : String(v); }

    function equationPoly(eq, env) {
      var sides = normalize(eq).split("=");
      if (sides.length !== 2 || /[<>]/.test(eq) || !sides[0] || !sides[1]) fail("SYNTAX", 'Cần đúng một dấu "="');
      var e = toEnv(env);
      return toPoly(parseExpr(sides[0]), e).sub(toPoly(parseExpr(sides[1]), e));
    }

    function linearIssue(p) {
      if (p.vars().some(function (v) { return v !== "x" && v !== "y"; })) return "EXTRA_VARIABLE";
      if (p.list().some(function (t) { return t.m.x && t.m.y; })) return "PRODUCT";
      if (p.degree(["x", "y"]) >= 2) return "DEGREE";
      if (p.degree(["x", "y"]) === 0) return "DEGENERATE";
      return null;
    }

    function linear(eq, env) {
      var p = equationPoly(eq, env);
      var issue = linearIssue(p);
      if (issue) fail("UNSUPPORTED", issue);
      return { a: p.coef({ x: 1 }), b: p.coef({ y: 1 }), c: p.coef({}).neg() };
    }

    function showLinear(l) {
      return showPoly(Poly.var("x").scale(l.a).add(Poly.var("y").scale(l.b))) + " = " + l.c;
    }

    function solveSystem(eq1, eq2, method, env) {
      if (!method) method = "elimination";
      var p = linear(eq1, env), q = linear(eq2, env);
      var D = p.a.mul(q.b).sub(q.a.mul(p.b));
      var Dx = p.c.mul(q.b).sub(q.c.mul(p.b));
      var Dy = p.a.mul(q.c).sub(q.a.mul(p.c));
      var steps = ["(1): " + showLinear(p), "(2): " + showLinear(q)];
      var guide = {
        cramer: "Tính D, Dx, Dy. Nếu D ≠ 0 thì x = Dx/D, y = Dy/D.",
        elimination: "Nhân hai vế để hệ số một ẩn bằng nhau, trừ từng vế, giải phương trình một ẩn rồi thế ngược.",
        substitution: "Rút một ẩn từ một phương trình, thế vào phương trình còn lại."
      }[method];

      if (D.isZero()) {
        steps.push("Hai định thức: D = a1·b2 − a2·b1 = 0.", "Dx = " + Dx + ", Dy = " + Dy + ".");
        if (Dx.isZero() && Dy.isZero()) {
          return solution({ kind: "infinite", relation: showLinear(p) },
            "Vô số nghiệm (x; y) thỏa " + showLinear(p), steps.concat(["Hai đường thẳng trùng nhau."]), guide);
        }
        return solution({ kind: "none" }, "Hệ vô nghiệm", steps.concat(["Hai đường thẳng song song."]), guide);
      }
      var x = Dx.div(D), y = Dy.div(D);
      if (method === "cramer") {
        steps.push("D = " + D + ", Dx = " + Dx + ", Dy = " + Dy + ".", "x = Dx/D = " + x + "; y = Dy/D = " + y + ".");
      } else if (method === "elimination") {
        if (!p.b.isZero() || !q.b.isZero()) {
          steps.push("Nhân (1) với " + par(q.b) + ", (2) với " + par(p.b) + " rồi trừ để khử y: " + par(D) + "·x = " + Dx + ".", "x = " + x + ".");
        }
        var use = !p.b.isZero() ? p : q;
        steps.push("Thế x = " + x + " vào " + showLinear(use) + " được y = " + y + ".");
      } else {
        var byY = !p.b.isZero();
        var k = byY ? p.b : p.a;
        var m = byY ? p.a : p.b;
        var first = byY ? "y" : "x";
        var v1 = byY ? "x" : "y";
        var second = byY ? x : y;
        var expr = showPoly(Poly.const(p.c.div(k)).sub(Poly.var(v1).scale(m.div(k))));
        steps.push("Từ (1): " + first + " = " + expr + ".",
          "Thế " + first + " = " + expr + " vào (2) rồi giải được " + v1 + " = " + second + ".",
          "Suy ra " + first + " = " + (byY ? y : x) + ".");
      }
      return solution({ kind: "unique", x: String(x), y: String(y) }, "(x; y) = (" + x + "; " + y + ")", steps, guide);
    }

    function realRoots(p, v) {
      var deg = p.degree([v]);
      if (p.vars().some(function (u) { return u !== v; }) || deg < 1 || deg > 2) fail("UNSUPPORTED");
      var m2 = {}, m1 = {};
      m2[v] = 2; m1[v] = 1;
      var a = p.coef(m2), b = p.coef(m1), c = p.coef({});
      if (deg === 1) return [c.neg().div(b)];
      var deltaV = b.mul(b).sub(Val.int(4).mul(a).mul(c));
      if (deltaV.sign() < 0) return [];
      var s = deltaV.sqrt(), den = TWO.mul(a);
      var r1 = b.neg().sub(s).div(den), r2 = b.neg().add(s).div(den);
      if (s.isZero()) return [r1];
      return r1.cmp(r2) < 0 ? [r1, r2] : [r2, r1];
    }

    function discussSystem(eq1, eq2, param) {
      if (param === "x" || param === "y") fail("UNSUPPORTED");
      function coeffs(eq) {
        var p = equationPoly(eq);
        if (p.vars().some(function (v) { return ["x", "y", param].indexOf(v) === -1; })) fail("UNSUPPORTED", "Có tham số khác");
        if (p.degree(["x", "y"]) > 1) fail("UNSUPPORTED", "Không bậc nhất theo x, y");
        return [
          p.coefficient(["x", "y"], { x: 1 }),
          p.coefficient(["x", "y"], { y: 1 }),
          p.coefficient(["x", "y"], {}).scale(ONE.neg())
        ];
      }
      var cA = coeffs(eq1), cB = coeffs(eq2);
      var a1 = cA[0], b1 = cA[1], c1 = cA[2];
      var a2 = cB[0], b2 = cB[1], c2 = cB[2];
      var D = a1.mul(b2).sub(a2.mul(b1));
      var Dx = c1.mul(b2).sub(c2.mul(b1));
      var Dy = a1.mul(c2).sub(a2.mul(c1));
      if (D.isZero()) fail("UNSUPPORTED", "D bằng 0 với mọi giá trị tham số");
      var roots = D.constant() ? [] : realRoots(D, param);
      var special = roots.map(function (r) {
        var envP = {}; envP[param] = r;
        var at = function (p) { return p.at(envP).constant(); };
        var rows = [[at(a1), at(b1), at(c1)], [at(a2), at(b2), at(c2)]];
        var zeroLHS = rows.every(function (row) { return row[0].isZero() && row[1].isZero(); });
        var impossible = rows.some(function (row) { return row[0].isZero() && row[1].isZero() && !row[2].isZero(); });
        if (zeroLHS && !impossible) fail("UNSUPPORTED", "Hệ suy biến hoàn toàn");
        var consistent = !impossible && at(Dx).isZero() && at(Dy).isZero();
        return { value: String(r), kind: consistent ? "infinite" : "none" };
      });
      var answer = {
        unique: {
          exclude: roots.map(String),
          x: "(" + showPoly(Dx) + ")/(" + showPoly(D) + ")",
          y: "(" + showPoly(Dy) + ")/(" + showPoly(D) + ")"
        },
        special: special
      };
      var cond = roots.length ? roots.map(function (r) { return param + " ≠ " + r; }).join(" và ") : "mọi " + param;
      var text = ["Với " + cond + ": nghiệm duy nhất x = " + answer.unique.x + ", y = " + answer.unique.y].concat(
        special.map(function (sp) { return "Với " + param + " = " + sp.value + ": " + (sp.kind === "none" ? "vô nghiệm" : "vô số nghiệm"); })
      ).join(". ");
      return solution(answer, text, ["D = " + showPoly(D), "Dx = " + showPoly(Dx), "Dy = " + showPoly(Dy)],
        "Lập D, Dx, Dy; xét D ≠ 0, rồi thay từng nghiệm của D = 0 vào hệ.");
    }

    function findUnknown(eq, known, unknown) {
      if (unknown in known) fail("UNSUPPORTED");
      var p = equationPoly(eq, known);
      var rs = realRoots(p, unknown);
      if (rs.length !== 1) fail("AMBIGUOUS", "Không có hoặc có nhiều giá trị");
      return solution({ name: unknown, value: String(rs[0]) }, unknown + " = " + rs[0],
        ["Thay giá trị đã biết: " + showPoly(p) + " = 0", "Giải được " + unknown + " = " + rs[0]],
        "Thay các giá trị đã biết vào phương trình rồi giải theo ẩn còn lại.");
    }

    function findTwoParameters(eq1, eq2, point, params) {
      var m = params[0], n = params[1];
      if (m === n || params.some(function (v) { return v === "x" || v === "y"; })) fail("UNSUPPORTED");
      var rows = [eq1, eq2].map(function (e) {
        var p = equationPoly(e, point);
        if (p.vars().some(function (v) { return params.indexOf(v) === -1; }) || p.degree(params) > 1) fail("UNSUPPORTED");
        var mm = {}, nn = {};
        mm[m] = 1; nn[n] = 1;
        return [p.coef(mm), p.coef(nn), p.coef({}).neg()];
      });
      var a = rows[0][0], b = rows[0][1], c = rows[0][2];
      var d = rows[1][0], e = rows[1][1], f = rows[1][2];
      var D = a.mul(e).sub(d.mul(b));
      if (D.isZero()) fail("INSUFFICIENT");
      var u = c.mul(e).sub(f.mul(b)).div(D), v = a.mul(f).sub(d.mul(c)).div(D);
      var ans = {}; ans[m] = String(u); ans[n] = String(v);
      return solution(ans, m + " = " + u + ", " + n + " = " + v,
        ["Thay x = " + point.x + ", y = " + point.y + " vào hệ, được hệ theo " + m + ", " + n + "."],
        "Thay nghiệm vào hệ rồi giải hệ theo tham số.");
    }

    function extGcd(a, b) {
      if (b === 0n) return [a < 0n ? -1n : 1n, 0n];
      var uv = extGcd(b, a % b);
      return [uv[1], uv[0] - (a / b) * uv[1]];
    }

    function integerPoints(eq) {
      var l = linear(eq);
      var q = [l.a, l.b, l.c].map(function (v) {
        var r = v.asRat();
        if (!r) fail("UNSUPPORTED", "Hệ số vô tỉ");
        return r;
      });
      var L = q.reduce(function (m, r) { return (m / gcd(m, r.d)) * r.d; }, 1n);
      var a = q[0].n * (L / q[0].d);
      var b = q[1].n * (L / q[1].d);
      var c = q[2].n * (L / q[2].d);
      var g = gcd(a, b);
      if (c % g !== 0n) fail("UNSUPPORTED", "Đường thẳng không đi qua điểm nguyên nào");
      var uv = extGcd(a, b);
      var x0 = uv[0] * (c / g), y0 = uv[1] * (c / g);
      var dx = b / g, dy = -a / g;
      var norm = function (t) { var x = x0 + t * dx, y = y0 + t * dy; return x * x + y * y; };
      var t0 = -(x0 * dx + y0 * dy) / (dx * dx + dy * dy);
      var cand = [-2n, -1n, 0n, 1n, 2n].map(function (k) { return t0 + k; })
        .sort(function (s, t) { return norm(s) < norm(t) ? -1 : norm(s) > norm(t) ? 1 : 0; });
      var pts = cand.slice(0, 2).map(function (t) { return [String(x0 + t * dx), String(y0 + t * dy)]; });
      return solution(pts, pts.map(function (p) { return "(" + p[0] + "; " + p[1] + ")"; }).join(" và "),
        ["Phương trình: " + showLinear(l)],
        "Chọn hai cặp nghiệm nguyên, đánh dấu hai điểm rồi nối thành đường thẳng.");
    }

    function solveInequality(ineq, variable) {
      if (!variable) variable = "x";
      var m = /^([^<>=]+)(<=|>=|<|>)([^<>=]+)$/.exec(normalize(ineq));
      if (!m) fail("SYNTAX", "Cần đúng một dấu bất đẳng thức");
      var p = toPoly(parseExpr(m[1])).sub(toPoly(parseExpr(m[3])));
      if (p.vars().some(function (v) { return v !== variable; }) || p.degree([variable]) !== 1) {
        fail("UNSUPPORTED", "Không phải bậc nhất một ẩn");
      }
      var m1 = {}; m1[variable] = 1;
      var a = p.coef(m1), c = p.coef({}).neg();
      var op = m[2];
      var negative = a.sign() < 0;
      var flipMap = { "<": ">", "<=": ">=", ">": "<", ">=": "<=" };
      if (negative) op = flipMap[op];
      var bound = c.div(a);
      var sym = { "<": "<", "<=": "≤", ">": ">", ">=": "≥" };
      var interval = {
        "<": "(-∞; " + bound + ")",
        "<=": "(-∞; " + bound + "]",
        ">": "(" + bound + "; +∞)",
        ">=": "[" + bound + "; +∞)"
      }[op];
      return solution({ variable: variable, op: op, bound: String(bound), interval: interval },
        variable + " " + sym[op] + " " + bound,
        [
          "Chuyển vế: " + showPoly(Poly.var(variable).scale(a)) + " " + sym[m[2]] + " " + c,
          "Chia hai vế cho " + a + (negative ? " (số âm nên ĐỔI CHIỀU)" : " (số dương, giữ chiều)") + "."
        ],
        "Chuyển hạng tử chứa ẩn sang một vế; khi nhân/chia với số âm phải đổi chiều.");
    }

    function evaluate(expr, env) {
      var v = valueOf(expr, toEnv(env));
      return solution({ exact: String(v), approx: v.toNumber() }, String(v),
        ["Biểu thức: " + normalize(expr), "Rút gọn chính xác: " + v],
        "Đưa thừa số ra ngoài dấu căn, trục căn ở mẫu, gộp căn đồng dạng.");
    }

    function cubeRoot(radicand) {
      var q = valueOf(radicand).asRat();
      if (!q) fail("UNSUPPORTED");
      var N = q.n * q.d * q.d;
      var ep = N === 0n ? [0n, 1n] : extractPower(N < 0n ? -N : N, 3);
      var k = Rat.of(N < 0n ? -ep[0] : ep[0], q.d);
      var text = String(k);
      if (ep[1] !== 1n) {
        var head = k.n === 1n ? "" : k.n === -1n ? "-" : String(k.n);
        text = head + "∛" + ep[1] + (k.d === 1n ? "" : "/" + k.d);
      }
      return solution({ exact: text }, text, ["∛(" + q + ") = " + text],
        "Phân tích số trong căn thành tích có lập phương đúng.");
    }

    function domain(expr, variable) {
      if (!variable) variable = "x";
      var tree = parseExpr(expr);
      if (Array.from(varsOf(tree)).some(function (v) { return v !== variable; })) fail("UNSUPPORTED");
      var cons = [];
      function lin(n, op) {
        var p = toPoly(n), deg = p.degree([variable]);
        if (deg > 1) fail("UNSUPPORTED", "Điều kiện không bậc nhất");
        var m1 = {}; m1[variable] = 1;
        var a = p.coef(m1), b = p.coef({});
        if (deg === 0) {
          var s = b.sign();
          var ok = op === "!=" ? s !== 0 : op === ">" ? s > 0 : s >= 0;
          if (!ok) fail(op === "!=" ? "DIV_ZERO" : "NEG_ROOT");
        } else cons.push({ a: a, b: b, op: op });
      }
      function nonZero(n) {
        if (n.k === "fn" && n.f === "sqrt") lin(n.a, "!=");
        else if (n.k === "mul") { nonZero(n.a); nonZero(n.b); }
        else if (n.k === "neg") nonZero(n.a);
        else if (n.k === "pow") nonZero(n.a);
        else lin(n, "!=");
      }
      function valueOf0(n) {
        var c = toPoly(n).constant();
        if (!c) fail("UNBOUND");
        return c;
      }
      function walk(n) {
        if (n.k === "fn") {
          if (n.f === "sqrt") {
            if (n.a.k === "div" && varsOf(n.a.b).size > 0) {
              if (varsOf(n.a.a).size) fail("UNSUPPORTED", "Căn của phân thức cần xét dấu");
              var kVal = valueOf0(n.a.a), s = kVal.sign();
              if (s === 0) { lin(n.a.b, "!="); return; }
              lin(s > 0 ? n.a.b : { k: "neg", a: n.a.b }, ">");
              return;
            }
            lin(n.a, ">=");
          } else if (n.f !== "cbrt" && n.f !== "abs" && varsOf(n.a).size) fail("VAR_IN_FUNCTION");
        }
        if (n.k === "div") nonZero(n.b);
        if (n.k === "pow" && n.e <= 0) nonZero(n.a);
        if ("a" in n && n.a) walk(n.a);
        if ("b" in n && n.b) walk(n.b);
      }
      walk(tree);

      var lo, hi, ex = [];
      for (var i = 0; i < cons.length; i++) {
        var item = cons[i];
        var x = item.b.neg().div(item.a);
        if (item.op === "!=") {
          if (!ex.some(function (e) { return e.eq(x); })) ex.push(x);
          continue;
        }
        var closed = item.op === ">=";
        if (item.a.sign() > 0) {
          var cLo = lo ? x.cmp(lo.v) : 1;
          if (cLo > 0) lo = { v: x, closed: closed };
          else if (cLo === 0) lo.closed = lo.closed && closed;
        } else {
          var cHi = hi ? x.cmp(hi.v) : -1;
          if (cHi < 0) hi = { v: x, closed: closed };
          else if (cHi === 0) hi.closed = hi.closed && closed;
        }
      }
      if (lo && hi) {
        var cmpBound = lo.v.cmp(hi.v);
        if (cmpBound > 0 || (cmpBound === 0 && !(lo.closed && hi.closed && !ex.some(function (e) { return e.eq(lo.v); })))) {
          fail("UNSUPPORTED", "Tập xác định rỗng");
        }
      }
      var exclude = ex.filter(function (e) {
        if (lo && e.cmp(lo.v) <= 0) { if (e.eq(lo.v)) lo.closed = false; return false; }
        if (hi && e.cmp(hi.v) >= 0) { if (e.eq(hi.v)) hi.closed = false; return false; }
        return true;
      }).sort(function (a, b) { return a.cmp(b); });

      var parts = []
        .concat(lo ? [variable + " " + (lo.closed ? "≥" : ">") + " " + lo.v] : [])
        .concat(hi ? [variable + " " + (hi.closed ? "≤" : "<") + " " + hi.v] : [])
        .concat(exclude.map(function (e) { return variable + " ≠ " + e; }));
      var boundObj = function (x) { return x ? { value: String(x.v), closed: x.closed } : undefined; };
      return solution({ lower: boundObj(lo), upper: boundObj(hi), exclude: exclude.map(String) },
        parts.join(", ") || "Mọi " + variable, parts, "Biểu thức trong căn bậc hai ≥ 0; mẫu thức ≠ 0.");
    }

    function quadCoefs(eq, variable, env) {
      var p = equationPoly(eq, env);
      if (p.vars().some(function (v) { return v !== variable; }) || p.degree([variable]) !== 2) {
        fail("UNSUPPORTED", "Không phải phương trình bậc hai (a ≠ 0)");
      }
      var m2 = {}, m1 = {}; m2[variable] = 2; m1[variable] = 1;
      return { p: p, a: p.coef(m2), b: p.coef(m1), c: p.coef({}) };
    }

    function deltaVal(a, b, c) { return b.mul(b).sub(Val.int(4).mul(a).mul(c)); }

    function solveQuadratic(eq, variable, env) {
      if (!variable) variable = "x";
      var qc = quadCoefs(eq, variable, env);
      var a = qc.a, b = qc.b, c = qc.c, p = qc.p;
      var D = deltaVal(a, b, c), Dp = D.div(Val.int(4));
      var roots = realRoots(p, variable).map(String);
      var count = roots.length;
      var text = count === 0 ? "Phương trình vô nghiệm (trên tập số thực)"
        : count === 1 ? "Nghiệm kép " + variable + " = " + roots[0]
        : variable + " ∈ {" + roots.join("; ") + "}";
      return solution({ a: String(a), b: String(b), c: String(c), delta: String(D), deltaPrime: String(Dp), count: count, roots: roots },
        text,
        ["a = " + a + ", b = " + b + ", c = " + c, "Δ = b² − 4ac = " + D + "; Δ' = " + Dp,
          D.sign() < 0 ? "Δ < 0" : D.isZero() ? "Δ = 0" : "Δ > 0: x = (−b ± √Δ)/(2a)"],
        "Tính Δ (hoặc Δ' khi b chẵn), xét dấu rồi áp dụng công thức nghiệm.");
    }

    function symmetricValue(p, S, P) {
      var rest = p, total = ZERO;
      var s = Poly.var("x1").add(Poly.var("x2"));
      var pr = Poly.var("x1").mul(Poly.var("x2"));
      for (var guard = 0; !rest.isZero(); guard++) {
        if (guard > 100) fail("LIMIT");
        var lead = rest.list().sort(function (u, v) {
          return ((v.m.x1 || 0) - (u.m.x1 || 0)) || ((v.m.x2 || 0) - (u.m.x2 || 0));
        })[0];
        var i = lead.m.x1 || 0, j = lead.m.x2 || 0;
        if (i < j) fail("UNSUPPORTED", "Biểu thức không đối xứng");
        rest = rest.sub(pr.pow(j).mul(s.pow(i - j)).scale(lead.c));
        total = total.add(lead.c.mul(P.pow(j)).mul(S.pow(i - j)));
      }
      return total;
    }

    function checkDenominators(tree, p, variable) {
      var rs = realRoots(p, variable);
      var x1 = rs[0], x2 = rs[rs.length - 1];
      function walk(n) {
        var den = n.k === "div" ? n.b : (n.k === "pow" && n.e < 0 ? n.a : null);
        if (den) {
          var f = toFrac(den, { x1: x1, x2: x2 }, true);
          var c = f.n.constant();
          if (c && c.isZero()) fail("DIV_ZERO");
        }
        if ("a" in n && n.a) walk(n.a);
        if ("b" in n && n.b) walk(n.b);
      }
      walk(tree);
    }

    function vieta(eq, expression, variable) {
      if (!variable) variable = "x";
      var qc = quadCoefs(eq, variable, {});
      var a = qc.a, b = qc.b, c = qc.c, p = qc.p;
      if (deltaVal(a, b, c).sign() < 0) fail("UNSUPPORTED", "Phương trình không có nghiệm thực");
      var S = b.neg().div(a), P = c.div(a);
      var steps = ["Δ ≥ 0 nên có hai nghiệm x1, x2.", "S = x1 + x2 = −b/a = " + S, "P = x1·x2 = c/a = " + P];
      var value;
      if (expression !== undefined) {
        var tree = parseExpr(expression, true);
        var f = toFrac(tree, {}, true);
        var allVars = f.n.vars().concat(f.d.vars());
        if (allVars.some(function (v) { return v !== "x1" && v !== "x2"; })) fail("UNSUPPORTED");
        var swap = function (q) {
          return Poly.make(q.list().map(function (item) {
            var nm = {};
            Object.keys(item.m).forEach(function (k) { nm[k === "x1" ? "x2" : "x1"] = item.m[k]; });
            return { m: nm, c: item.c };
          }));
        };
        if (!f.n.mul(swap(f.d)).sub(swap(f.n).mul(f.d)).isZero()) {
          fail("AMBIGUOUS", "Biểu thức không đối xứng: phụ thuộc thứ tự nghiệm");
        }
        var den = symmetricValue(f.d.mul(swap(f.d)), S, P);
        if (den.isZero()) fail("DIV_ZERO");
        checkDenominators(tree, p, variable);
        var v = symmetricValue(f.n.mul(swap(f.d)), S, P).div(den);
        value = String(v);
        steps.push("Biểu diễn " + normalize(expression) + " theo S và P, được " + v + ".");
      }
      return solution({ sum: String(S), product: String(P), value: value },
        value !== undefined ? value : "x1 + x2 = " + S + "; x1·x2 = " + P,
        steps, "Dùng định lí Viète, biến đổi biểu thức về S = x1 + x2 và P = x1·x2.");
    }

    function coefA(a) {
      var v = valueOf(a);
      if (v.isZero()) fail("UNSUPPORTED", "a phải khác 0");
      return v;
    }
    function parabolaY(a, x) {
      var y = coefA(a).mul(valueOf(x).pow(2));
      return solution({ y: String(y) }, "y = " + y, ["y = " + a + "·(" + x + ")² = " + y], "Thay x vào y = ax².");
    }
    function parabolaX(a, y) {
      var q = valueOf(y).div(coefA(a));
      var xs = [];
      if (q.sign() === 0) xs = ["0"];
      else if (q.sign() > 0) { var r = q.sqrt(); xs = [String(r.neg()), String(r)]; }
      return solution({ x: xs }, xs.length ? "x ∈ {" + xs.join("; ") + "}" : "Không có giá trị x thực",
        ["x² = y/a = " + q], "Giải x² = y/a; nhớ lấy cả hai giá trị đối nhau.");
    }
    function onParabola(a, point) {
      var v = coefA(a).mul(valueOf(point.x).pow(2)), ok = v.eq(valueOf(point.y));
      return solution({ belongs: ok }, ok ? "Điểm thuộc parabol" : "Điểm không thuộc parabol",
        ["ax² = " + v + "; tung độ điểm = " + valueOf(point.y)], "Thay hoành độ vào hàm số rồi so với tung độ.");
    }
    function parabolaA(point) {
      var a = valueOf(point.y).div(valueOf(point.x).pow(2));
      if (a.isZero()) fail("UNSUPPORTED", "a = 0");
      return solution({ a: String(a) }, "a = " + a, ["a = y/x² = " + a], "Thay tọa độ điểm vào y = ax².");
    }

    function positiveLen(x) {
      var r = valueOf(x);
      if (r.hasPi() || r.sign() <= 0) fail("UNSUPPORTED", "Độ dài phải dương (không chứa π)");
      return r;
    }
    function positiveWithPi(x) { return x.substitutePi(Rat.of(355n, 113n)).sign() > 0; }
    function keysGiven(o) {
      return Object.keys(o).filter(function (k) { return o[k] !== undefined; });
    }
    function onlyKeys(o, allowed) {
      if (keysGiven(o).some(function (k) { return allowed.indexOf(k) === -1; })) {
        fail("UNSUPPORTED", "Dữ kiện không được hỗ trợ");
      }
    }
    function exQty(x) { return { exact: String(x), approx: x.toNumber() }; }
    function apQty(x) {
      if (!Number.isFinite(x)) fail("LIMIT");
      return { exact: null, approx: x };
    }

    function rightTriangle(input) {
      onlyKeys(input, ["a", "b", "c", "B", "C"]);
      var keys = keysGiven(input);
      if (keys.length !== 2) fail("INSUFFICIENT", "Cần đúng hai dữ kiện");
      var sides = keys.filter(function (k) { return k === "a" || k === "b" || k === "c"; });
      if (!sides.length) fail("INSUFFICIENT", "Hai góc không xác định được độ dài");
      var steps = [], out;

      if (sides.length === 2) {
        var a = input.a === undefined ? undefined : positiveLen(input.a);
        var b = input.b === undefined ? undefined : positiveLen(input.b);
        var c = input.c === undefined ? undefined : positiveLen(input.c);
        if (!a) {
          a = b.pow(2).add(c.pow(2)).sqrt();
          steps.push("a = √(b² + c²) = " + a);
        } else {
          var leg = b || c;
          if (leg.cmp(a) >= 0) fail("UNSUPPORTED", "Cạnh góc vuông phải nhỏ hơn cạnh huyền");
          var other = a.pow(2).sub(leg.pow(2)).sqrt();
          if (b) c = other; else b = other;
          steps.push("Cạnh còn lại = √(a² − cạnh²) = " + other);
        }
        var sinB = b.div(a), cosB = c.div(a);
        var special = [30, 45, 60].find(function (d) { return exactTrig("sin", d).eq(sinB); });
        var angle = Math.atan2(b.toNumber(), c.toNumber()) * 180 / Math.PI;
        var B = special ? exQty(Val.int(special)) : apQty(angle);
        var C = special ? exQty(Val.int(90 - special)) : apQty(90 - angle);
        steps.push("sin B = b/a = " + sinB);
        out = {
          a: exQty(a), b: exQty(b), c: exQty(c), h: exQty(b.mul(c).div(a)),
          B: B, C: C, sinB: exQty(sinB), cosB: exQty(cosB),
          tanB: exQty(b.div(c)), cotB: exQty(c.div(b))
        };
      } else {
        var side = sides[0];
        var len = positiveLen(input[side]);
        var angleKey = input.B !== undefined ? "B" : "C";
        var given = valueOf(input[angleKey]).asRat();
        if (!given) fail("UNSUPPORTED");
        if (given.sign() <= 0 || given.toNumber() >= 90) fail("UNSUPPORTED", "Góc nhọn phải trong (0°; 90°)");
        var gB = angleKey === "B" ? given.toNumber() : 90 - given.toNumber();
        steps.push("Góc B = " + gB + "°, góc C = " + (90 - gB) + "°");
        var Bq = exQty(angleKey === "B" ? Val.rat(given.n, given.d) : Val.int(90).sub(Val.rat(given.n, given.d)));
        var Cq = exQty(angleKey === "C" ? Val.rat(given.n, given.d) : Val.int(90).sub(Val.rat(given.n, given.d)));
        if ([30, 45, 60].indexOf(gB) !== -1) {
          var s = exactTrig("sin", gB), co = exactTrig("cos", gB);
          var a2 = side === "a" ? len : len.div(side === "b" ? s : co);
          var b2 = a2.mul(s), c2 = a2.mul(co);
          out = {
            a: exQty(a2), b: exQty(b2), c: exQty(c2), h: exQty(b2.mul(c2).div(a2)),
            B: Bq, C: Cq, sinB: exQty(s), cosB: exQty(co),
            tanB: exQty(s.div(co)), cotB: exQty(co.div(s))
          };
        } else {
          var rad = gB * Math.PI / 180, sNum = Math.sin(rad), coNum = Math.cos(rad), L = len.toNumber();
          var aNum = side === "a" ? L : L / (side === "b" ? sNum : coNum);
          var qFn = function (k, valNum) { return side === k ? exQty(len) : apQty(valNum); };
          out = {
            a: qFn("a", aNum), b: qFn("b", aNum * sNum), c: qFn("c", aNum * coNum), h: apQty(aNum * sNum * coNum),
            B: Bq, C: Cq, sinB: apQty(sNum), cosB: apQty(coNum),
            tanB: apQty(sNum / coNum), cotB: apQty(coNum / sNum)
          };
        }
        steps.push("Dùng b = a·sin B = a·cos C; c = a·cos B = a·sin C.");
      }
      var showQ = function (q) { return q.exact !== null ? q.exact : "≈ " + Number(q.approx.toFixed(4)); };
      return solution(out, ["a", "b", "c", "B", "C"].map(function (k) { return k + " = " + showQ(out[k]); }).join("; "),
        steps, "Dùng định lí Pythagore và tỉ số lượng giác của góc nhọn.");
    }

    function degrees(x, max) {
      var r = valueOf(x);
      if (!r.asRat() || r.sign() <= 0 || r.cmp(Val.int(max)) > 0) fail("UNSUPPORTED", "Số đo phải trong (0; " + max + "]");
      return r;
    }

    function inscribedFromArc(interceptedArc) {
      var arc = degrees(interceptedArc, 360);
      if (arc.eq(Val.int(360))) fail("UNSUPPORTED");
      var a = arc.div(TWO);
      return solution({ inscribed: String(a) }, a + "°", ["Góc nội tiếp = sđ cung bị chắn / 2 = " + a + "°"], "Xác định đúng cung bị chắn.");
    }

    function inscribedFromCentral(central, vertexOn) {
      var o = degrees(central, 180);
      if (!vertexOn && !o.eq(Val.int(180))) fail("AMBIGUOUS");
      var a = vertexOn === "minor" ? Val.int(360).sub(o).div(TWO) : o.div(TWO);
      return solution({ inscribed: String(a) }, a + "°", ["Cung bị chắn = " + a.mul(TWO) + "°"], "Góc nội tiếp bằng nửa cung bị chắn.");
    }

    function centralFromInscribed(inscribed) {
      var i = degrees(inscribed, 180);
      if (i.eq(Val.int(180))) fail("UNSUPPORTED");
      var arc = i.mul(TWO);
      var central = arc.cmp(Val.int(180)) > 0 ? Val.int(360).sub(arc) : arc;
      return solution({ interceptedArc: String(arc), central: String(central) },
        "Cung bị chắn " + arc + "°, góc ở tâm " + central + "°",
        ["sđ cung = 2·" + i + " = " + arc + "°"], "Góc ở tâm không vượt quá 180°.");
    }

    function cyclicQuadrilateral(known, ask) {
      onlyKeys(known, ["A", "B", "C", "D"]);
      function angle(k) {
        if (known[k] === undefined) return undefined;
        var a = degrees(known[k], 180);
        if (a.eq(Val.int(180))) fail("UNSUPPORTED");
        return a;
      }
      var opposite = { A: "C", C: "A", B: "D", D: "B" };
      ["A", "B"].forEach(function (k) {
        var x = angle(k), y = angle(opposite[k]);
        if (x && y && !x.add(y).eq(Val.int(180))) fail("UNSUPPORTED", "Dữ kiện mâu thuẫn");
      });
      var direct = angle(ask), op = angle(opposite[ask]);
      var r = direct || (op ? Val.int(180).sub(op) : fail("INSUFFICIENT"));
      return solution({ angle: ask, value: String(r) }, "Góc " + ask + " = " + r + "°",
        ["Góc " + ask + " + góc " + opposite[ask] + " = 180°"], "Tổng hai góc đối của tứ giác nội tiếp bằng 180°.");
    }

    function renderPi(x, mode) {
      if (!mode || mode === "exact") return String(x);
      var p = valueOf(mode.approx).asRat();
      if (!p || p.toNumber() < 3.1 || p.toNumber() > 3.2) fail("UNSUPPORTED", "Giá trị π không hợp lệ");
      var r = x.substitutePi(p), q = r.asRat();
      if (!q) return String(r);
      var d = q.d;
      [2n, 5n].forEach(function (f) { while (d % f === 0n) d = d / f; });
      if (d !== 1n) return String(q);
      var k = 0;
      while (true) {
        var p10 = 1n;
        for (var idx = 0; idx < k; idx++) p10 *= 10n;
        if (p10 % q.d === 0n) break;
        k++;
      }
      var p10Final = 1n;
      for (var idx2 = 0; idx2 < k; idx2++) p10Final *= 10n;
      var abs = (q.n < 0n ? -q.n : q.n) * (p10Final / q.d);
      var s = abs.toString();
      while (s.length < k + 1) s = "0" + s;
      return (q.n < 0n ? "-" : "") + (k ? s.slice(0, -k) + "." + s.slice(-k) : s);
    }

    function arcSector(input, mode) {
      if (!mode) mode = "exact";
      onlyKeys(input, ["R", "n", "l", "S"]);
      if (keysGiven(input).length !== 2) fail("INSUFFICIENT");
      var pi = Val.pi(), c180 = Val.int(180);
      function measure(x) {
        if (x === undefined) return undefined;
        var r = valueOf(x);
        if (!positiveWithPi(r)) fail("UNSUPPORTED");
        return r;
      }
      var R = input.R === undefined ? undefined : positiveLen(input.R);
      var n = input.n === undefined ? undefined : degrees(input.n, 360);
      var l = measure(input.l), S = measure(input.S);
      if (!R) {
        if (n && l) R = l.mul(c180).div(pi.mul(n));
        else if (n && S) R = S.mul(Val.int(360)).div(pi.mul(n)).sqrt();
        else R = TWO.mul(S).div(l);
      }
      if (!n) n = l ? l.mul(c180).div(pi.mul(R)) : S.mul(Val.int(360)).div(pi.mul(R.pow(2)));
      if (!n.asRat() || n.sign() <= 0 || n.cmp(Val.int(360)) > 0) fail("UNSUPPORTED", "Số đo cung không hợp lệ");
      if (!l) l = pi.mul(R).mul(n).div(c180);
      if (!S) S = pi.mul(R.pow(2)).mul(n).div(Val.int(360));
      var answer = { R: renderPi(R, mode), n: String(n), l: renderPi(l, mode), S: renderPi(S, mode) };
      return solution(answer, "R = " + answer.R + "; n = " + answer.n + "°; l = " + answer.l + "; S = " + answer.S,
        ["l = πRn/180", "S = πR²n/360 = lR/2"], "Thay hai đại lượng đã biết vào công thức.");
    }

    function radiusOf(i) {
      if (i.r !== undefined && i.d !== undefined) fail("UNSUPPORTED", "Chỉ cho r hoặc d");
      return i.r !== undefined ? positiveLen(i.r) : i.d !== undefined ? positiveLen(i.d).div(TWO) : undefined;
    }
    function optPos(x) { return x === undefined ? undefined : positiveLen(x); }
    function volumeIn(x) { var r = valueOf(x); if (!positiveWithPi(r)) fail("UNSUPPORTED"); return r; }

    function packSolid(vals, mode, steps) {
      var answer = {};
      Object.keys(vals).forEach(function (k) { answer[k] = renderPi(vals[k], mode); });
      return solution(answer, Object.keys(answer).map(function (k) { return k + " = " + answer[k]; }).join("; "),
        steps, "Xác định bán kính (d = 2r), chiều cao, đường sinh rồi thay vào công thức; chú ý đơn vị.");
    }

    function cylinder(i, mode) {
      if (!mode) mode = "exact";
      onlyKeys(i, ["r", "d", "h", "V"]);
      var r = radiusOf(i);
      if (!r || keysGiven(i).length !== 2) fail("INSUFFICIENT");
      var h = optPos(i.h) || volumeIn(i.V).div(Val.pi().mul(r.pow(2)));
      var Sxq = TWO.mul(Val.pi()).mul(r).mul(h), Stp = Sxq.add(TWO.mul(Val.pi()).mul(r.pow(2)));
      return packSolid({ r: r, h: h, Sxq: Sxq, Stp: Stp, V: Val.pi().mul(r.pow(2)).mul(h) }, mode,
        ["Sxq = 2πrh", "Stp = Sxq + 2πr²", "V = πr²h"]);
    }

    function cone(i, mode) {
      if (!mode) mode = "exact";
      onlyKeys(i, ["r", "d", "h", "l", "V"]);
      if (keysGiven(i).length !== 2) fail("INSUFFICIENT");
      var r = radiusOf(i), h = optPos(i.h), l = optPos(i.l);
      if (i.V !== undefined) {
        if (!r) fail("UNSUPPORTED", "Biết V chỉ hỗ trợ khi biết r hoặc d");
        h = Val.int(3).mul(volumeIn(i.V)).div(Val.pi().mul(r.pow(2)));
        if (h.hasPi()) fail("UNSUPPORTED");
      }
      function legFrom(hyp, leg) {
        if (leg.cmp(hyp) >= 0) fail("UNSUPPORTED", "Đường sinh phải lớn nhất");
        return hyp.pow(2).sub(leg.pow(2)).sqrt();
      }
      if (r && h) l = r.pow(2).add(h.pow(2)).sqrt();
      else if (r && l) h = legFrom(l, r);
      else if (h && l) r = legFrom(l, h);
      else fail("INSUFFICIENT");
      var Sxq = Val.pi().mul(r).mul(l), Stp = Sxq.add(Val.pi().mul(r.pow(2)));
      return packSolid({ r: r, h: h, l: l, Sxq: Sxq, Stp: Stp, V: Val.pi().mul(r.pow(2)).mul(h).div(Val.int(3)) }, mode,
        ["l² = r² + h²", "Sxq = πrl", "Stp = πrl + πr²", "V = πr²h/3"]);
    }

    function sphere(i, mode) {
      if (!mode) mode = "exact";
      onlyKeys(i, ["r", "d"]);
      var r = radiusOf(i);
      if (!r) fail("INSUFFICIENT");
      return packSolid({ r: r, S: Val.int(4).mul(Val.pi()).mul(r.pow(2)), V: Val.rat(4n, 3n).mul(Val.pi()).mul(r.pow(3)) }, mode,
        ["S = 4πr²", "V = 4πr³/3"]);
    }

    function labelOf(x) {
      var s = String(x).trim();
      if (!s) fail("INSUFFICIENT", "Có dữ liệu trống");
      return /^[-−]?\d+([.,]\d+)?$/.test(s) ? String(valueOf(s)) : s.normalize("NFC");
    }
    function pctStr(n, N) { return String(Val.rat(BigInt(n) * 100n, BigInt(N))) + "%"; }
    function statRow(valStr, n, N) {
      return { value: valStr, frequency: n, relative: String(Val.rat(BigInt(n), BigInt(N))), percent: pctStr(n, N) };
    }

    function frequencyTable(data) {
      if (!data || !data.length || data.length > 100000) fail("INSUFFICIENT");
      var countMap = new Map();
      data.forEach(function (d) { var k = labelOf(d); countMap.set(k, (countMap.get(k) || 0) + 1); });
      var rows = Array.from(countMap.entries()).map(function (entry) { return statRow(entry[0], entry[1], data.length); });
      return solution({ total: data.length, rows: rows },
        rows.map(function (r) { return r.value + ": n = " + r.frequency + ", f = " + r.percent; }).join("; "),
        ["Cỡ mẫu N = " + data.length], "f = n/N · 100%.");
    }

    function groupedFrequency(data, groups) {
      if (!data || !data.length || !groups || !groups.length) fail("INSUFFICIENT");
      var g = groups.map(function (pair) {
        var lo = valueOf(pair[0]), hi = valueOf(pair[1]);
        if (lo.cmp(hi) >= 0) fail("UNSUPPORTED");
        return { lo: lo, hi: hi, n: 0 };
      });
      g.forEach(function (x, i) {
        g.slice(i + 1).forEach(function (y) {
          if (x.lo.cmp(y.hi) < 0 && y.lo.cmp(x.hi) < 0) fail("AMBIGUOUS", "Nhóm chồng nhau");
        });
      });
      for (var i = 0; i < data.length; i++) {
        var xVal = valueOf(data[i]);
        var hit = g.find(function (k) { return xVal.cmp(k.lo) >= 0 && xVal.cmp(k.hi) < 0; });
        if (!hit) fail("UNSUPPORTED", "Có số liệu ngoài mọi nhóm");
        hit.n++;
      }
      var rows = g.map(function (k) { return statRow("[" + k.lo + "; " + k.hi + ")", k.n, data.length); });
      return solution({ total: data.length, rows: rows },
        rows.map(function (r) { return r.value + ": " + r.frequency + " (" + r.percent + ")"; }).join("; "),
        ["Cỡ mẫu N = " + data.length], "Đếm số liệu trong từng nửa khoảng [a; b).");
    }

    function countInt(x) {
      if (!Number.isSafeInteger(x) || x < 0) fail("UNSUPPORTED");
      return x;
    }

    function relativeFrequency(i) {
      if (keysGiven(i).length !== 2) fail("INSUFFICIENT");
      var n = i.frequency === undefined ? undefined : Val.int(countInt(i.frequency));
      var N = i.total === undefined ? undefined : Val.int(countInt(i.total));
      var f = i.percent === undefined ? undefined : valueOf(String(i.percent).replace("%", "")).div(Val.int(100));
      if (f && (!f.asRat() || f.sign() < 0 || f.cmp(ONE) > 0)) fail("UNSUPPORTED");
      if (!f) f = n.div(N);
      if (!n) n = f.mul(N);
      if (!N) N = n.div(f);
      var isInt = function (x) { var r = x.asRat(); return r && r.d === 1n; };
      if (!isInt(n) || !isInt(N) || N.sign() <= 0 || n.cmp(N) > 0) fail("UNSUPPORTED", "Tần số/cỡ mẫu phải là số nguyên hợp lệ");
      var answer = { frequency: String(n), total: String(N), percent: String(f.mul(Val.int(100))) + "%" };
      return solution(answer, "n = " + n + ", N = " + N + ", f = " + answer.percent, ["f = n/N"], "Dùng f = n/N · 100%.");
    }

    function probability(favorable, total) {
      if (countInt(total) === 0 || countInt(favorable) > total) fail("UNSUPPORTED");
      var p = Val.rat(BigInt(favorable), BigInt(total));
      return solution({ probability: String(p), favorable: favorable, total: total }, "P = " + p,
        ["n(Ω) = " + total + ", n(A) = " + favorable + " (giả thiết các kết quả đồng khả năng)", "P(A) = " + p],
        "Liệt kê không gian mẫu đồng khả năng rồi đếm kết quả thuận lợi.");
    }

    function probabilityOf(space, eventFn) {
      var hits = space.filter(function (o) {
        var r = eventFn(o);
        if (typeof r !== "boolean") fail("UNSUPPORTED");
        return r;
      });
      return probability(hits.length, space.length);
    }

    var sampleSpace = {
      product: function (faces, times) {
        if (!Number.isInteger(times) || times < 1 || Math.pow(faces.length, times) > 100000) fail("LIMIT");
        var out = [[]];
        for (var i = 0; i < times; i++) {
          var next = [];
          out.forEach(function (p) { faces.forEach(function (f) { next.push(p.concat([f])); }); });
          out = next;
        }
        return out;
      },
      pairs: function (items) {
        if (items.length < 2 || items.length > 400) fail("LIMIT");
        var out = [];
        for (var i = 0; i < items.length; i++) {
          for (var j = i + 1; j < items.length; j++) out.push([items[i], items[j]]);
        }
        return out;
      }
    };

    /* ─────────────── Câu hỏi hệ phương trình Đúng/Sai (questions.ts) ─────────────── */
    var VIOLATIONS = {
      VAR_IN_DENOMINATOR: "có ẩn ở mẫu",
      VAR_IN_ROOT: "có ẩn trong dấu căn",
      VAR_IN_ABS: "có ẩn trong dấu giá trị tuyệt đối",
      VAR_IN_FUNCTION: "có ẩn trong hàm lượng giác"
    };

    function checkEquation(equation) {
      function make(status, reason) { return { equation: equation, status: status, reason: reason }; }
      try {
        var normEq = normalize(equation);
        var sides = normEq.split("=");
        if (sides.length !== 2 || /[<>]/.test(normEq) || !sides[0] || !sides[1]) {
          return make("unknown", "không phải đúng một đẳng thức (có thể quét thiếu hoặc dính dòng)");
        }
        var names = sides.reduce(function (acc, s) {
          return acc.concat(Array.from(varsOf(parseExpr(s))));
        }, []);
        if (names.some(function (v) { return v !== "x" && v !== "y"; })) {
          return make("unknown", "có chữ khác x, y (tham số hoặc ẩn khác)");
        }
        var p = equationPoly(equation);
        var issue = linearIssue(p);
        if (!issue) {
          var l = linear(equation);
          return make("linear", "có dạng ax + by = c với a = " + l.a + ", b = " + l.b + ", c = " + l.c + " (a, b không đồng thời bằng 0)");
        }
        if (issue === "DEGENERATE") return make("not_linear", "sau khi rút gọn, a và b đồng thời bằng 0");
        var reduced = "sau khi rút gọn còn " + showPoly(p) + " = 0";
        if (issue === "PRODUCT") return make("not_linear", "có tích hai ẩn (" + reduced + ")");
        if (issue === "DEGREE") return make("not_linear", "có bậc " + p.degree(["x", "y"]) + ", lớn hơn 1 (" + reduced + ")");
        return make("unknown", issue);
      } catch (e) {
        var why = e instanceof Fail ? VIOLATIONS[e.code] : undefined;
        return why ? make("not_linear", why) : make("unknown", e instanceof Fail ? e.message : "không phân tích được");
      }
    }

    var SYS_OPTION = /^(?:[A-D][.):]\s*|[○◯●□☐]\s*)?(đúng|sai)\.?$/i;
    var SYS_NOISE = /^(?:\*|bắt buộc|\(?\d+([.,]\d+)?\s*điểm\)?)$/i;
    var SYS_SEP = /\r?\n|\\n|\\\\|;|\u2028|\u2029|⏎|↵|¶/;
    var SYS_STEM = new RegExp(
      "^(?:câu(?: hỏi)? ?\\d+ ?[.:)]? ?)?hệ (?:phương trình|pt) (?:sau(?: đây)?|dưới đây) " +
      "có (?:phải )?là (?:một )?hệ (?:gồm )?(?:hai|2) (?:phương trình|pt) bậc nhất (?:hai|2) ẩn " +
      "(?:hay )?không(?: ?[?:.])*$"
    );

    function parseSystemQuestion(raw) {
      if (typeof raw !== "string" || raw.length > 2000) return null;
      var text = raw.normalize("NFC").replace(/？/g, "?").replace(/\u00a0/g, " ");
      function clean(s) { return s.replace(/bắt buộc/gi, " ").replace(/\s+/g, " ").trim(); }

      var blocks = Array.from(text.matchAll(/⟦([\s\S]*?)⟧/g));
      if (blocks.length > 1) return null;
      var stemLines, eqLines, rest;
      function lines(s) {
        return s.split(/\r?\n/).map(clean).filter(function (l) { return l && !SYS_NOISE.test(l); });
      }
      if (blocks.length === 1) {
        var m = blocks[0];
        stemLines = lines(text.slice(0, m.index));
        eqLines = m[1].split(SYS_SEP);
        rest = lines(text.slice(m.index + m[0].length));
      } else {
        var allLines = lines(text);
        var first = allLines.findIndex(function (l) { return l.indexOf("=") !== -1; });
        var opt = allLines.findIndex(function (l) { return SYS_OPTION.test(l); });
        if (first < 0 || opt < first) return null;
        stemLines = allLines.slice(0, first);
        eqLines = allLines.slice(first, opt).reduce(function (acc, l) { return acc.concat(l.split(SYS_SEP)); }, []);
        rest = allLines.slice(opt);
      }

      var stem = stemLines.join(" ");
      if (!SYS_STEM.test(stem.toLowerCase())) return null;

      var equations = eqLines.map(function (e) {
        return clean(e).replace(/^\{\s*/, "").replace(/[,.}]+$/, "").trim();
      }).filter(Boolean);
      if (equations.length !== 2) return null;

      var options = {};
      for (var i = 0; i < rest.length; i++) {
        var mOpt = SYS_OPTION.exec(rest[i]);
        if (!mOpt) return null;
        var key = mOpt[1].toLowerCase() === "đúng" ? "Đúng" : "Sai";
        if (options[key] !== undefined) return null;
        options[key] = rest[i];
      }
      if (!options["Đúng"] || !options["Sai"]) return null;
      return { stem: stem, equations: equations, options: options };
    }

    function answerSystemQuestion(raw) {
      var q = parseSystemQuestion(raw);
      if (!q) return null;
      var checks = q.equations.map(checkEquation);
      var choice = checks.some(function (c) { return c.status === "not_linear"; }) ? "Sai"
        : checks.every(function (c) { return c.status === "linear"; }) ? "Đúng" : null;
      if (!choice) return null;
      var label = { linear: "ĐẠT", not_linear: "KHÔNG ĐẠT", unknown: "CHƯA XÁC ĐỊNH" };
      return solution({ choice: choice, optionText: q.options[choice], checks: checks }, choice,
        checks.map(function (c, i) { return "(" + (i + 1) + ") " + c.equation + ": " + label[c.status] + ", vì " + c.reason + "."; }),
        "Kiểm tra từng phương trình có dạng ax + by = c (a, b không đồng thời bằng 0). Chỉ cần một phương trình không đạt thì hệ không phải hệ hai phương trình bậc nhất hai ẩn.");
    }

    function safe(fn) {
      return function () {
        try { return fn.apply(null, arguments); } catch (_) { return null; }
      };
    }

    function analyzeEquation(eq, env) {
      var normalized = null;
      try {
        normalized = normalize(eq);
        var p = equationPoly(eq, env);
        var issue = linearIssue(p);
        var vars = p.vars();
        if (!issue) {
          var mentionsBoth = /x/.test(normalized) && /y/.test(normalized);
          return { valid: true, kind: vars.length === 2 || mentionsBoth ? "linear2" : "linear1", normalized: normalized };
        }
        if (issue === "DEGREE" && vars.length === 1 && p.degree(vars) === 2) {
          return { valid: true, kind: "quadratic", normalized: normalized };
        }
        return { valid: false, reason: issue, normalized: normalized };
      } catch (e) {
        return { valid: false, reason: e instanceof Fail ? e.code : "SYNTAX", normalized: normalized };
      }
    }

    var matchChoice = safe(function (value, choicesMap) {
      var target = valueOf(value);
      var hits = Object.keys(choicesMap).filter(function (k) { return valueOf(choicesMap[k]).eq(target); });
      if (hits.length !== 1) return null;
      var k = hits[0];
      return { choice: k, value: choicesMap[k], reason: "Phương án " + k + " bằng " + target };
    });

    return {
      Fail: Fail,
      normalizeMath: safe(normalize),
      analyzeEquation: analyzeEquation,
      simplifyPolynomial: safe(function (expr) { return showPoly(toPoly(parseExpr(expr))); }),
      matchChoice: matchChoice,
      checkEquation: checkEquation,
      parseSystemQuestion: parseSystemQuestion,
      answerSystemQuestion: answerSystemQuestion,
      solveSystem: safe(solveSystem),
      discussSystem: safe(discussSystem),
      findUnknown: safe(findUnknown),
      findTwoParameters: safe(findTwoParameters),
      integerPoints: safe(integerPoints),
      solveInequality: safe(solveInequality),
      evaluate: safe(evaluate),
      cubeRoot: safe(cubeRoot),
      domain: safe(domain),
      solveQuadratic: safe(solveQuadratic),
      vieta: safe(vieta),
      parabolaY: safe(parabolaY),
      parabolaX: safe(parabolaX),
      onParabola: safe(onParabola),
      parabolaA: safe(parabolaA),
      rightTriangle: safe(rightTriangle),
      inscribedFromArc: safe(inscribedFromArc),
      inscribedFromCentral: safe(inscribedFromCentral),
      centralFromInscribed: safe(centralFromInscribed),
      cyclicQuadrilateral: safe(cyclicQuadrilateral),
      arcSector: safe(arcSector),
      cylinder: safe(cylinder),
      cone: safe(cone),
      sphere: safe(sphere),
      frequencyTable: safe(frequencyTable),
      groupedFrequency: safe(groupedFrequency),
      relativeFrequency: safe(relativeFrequency),
      probability: safe(probability),
      probabilityOf: safe(probabilityOf),
      sampleSpace: sampleSpace,
      strict: {
        normalize: normalize, parseExpr: parseExpr, toPoly: toPoly, valueOf: valueOf,
        equationPoly: equationPoly, linearIssue: linearIssue, linear: linear,
        solveSystem: solveSystem, discussSystem: discussSystem, findUnknown: findUnknown,
        findTwoParameters: findTwoParameters, integerPoints: integerPoints,
        solveInequality: solveInequality, evaluate: evaluate, cubeRoot: cubeRoot,
        domain: domain, solveQuadratic: solveQuadratic, vieta: vieta,
        parabolaY: parabolaY, parabolaX: parabolaX, onParabola: onParabola, parabolaA: parabolaA,
        rightTriangle: rightTriangle, inscribedFromArc: inscribedFromArc,
        inscribedFromCentral: inscribedFromCentral, centralFromInscribed: centralFromInscribed,
        cyclicQuadrilateral: cyclicQuadrilateral, arcSector: arcSector,
        cylinder: cylinder, cone: cone, sphere: sphere,
        frequencyTable: frequencyTable, groupedFrequency: groupedFrequency,
        relativeFrequency: relativeFrequency, probability: probability,
        probabilityOf: probabilityOf, sampleSpace: sampleSpace
      }
    };
  })();

  window.Math9 = Math9;

  /* =========================================================================
   * QUESTION SOLVER BRIDGE USING MATH9
   * ========================================================================= */
  function str(v) { return v === null || v === undefined ? "" : String(v); }

  function normalizeText(t) {
    return str(t).normalize("NFC")
      .replace(/[\u200b-\u200f\u2061-\u2064\ufeff]/g, "")
      .replace(/\u00a0/g, " ")
      .replace(/[−–]/g, "-")
      .replace(/[·×⋅]/g, "*")
      .replace(/÷/g, "/")
      .replace(/≤|⩽/g, "<=")
      .replace(/≥|⩾/g, ">=")
      .replace(/²/g, "^2").replace(/³/g, "^3")
      .replace(/(\d),(?=\d)/g, "$1.");
  }

  function stripMarks(t) {
    return normalizeText(str(t).replace(/[⟦⟧]/g, " ")).trim();
  }

  function mathSegments(text) {
    var out = [], re = /⟦([\s\S]*?)⟧/g, m;
    while ((m = re.exec(str(text)))) out.push(m[1]);
    return out;
  }

  function only(list) { return list.length === 1 ? list[0] : null; }

  function choiceResult(choice, hint, reason) {
    return choice ? { type: "choice", choice: choice, hint: hint, reason: reason } : null;
  }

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

  function extractEqs(text) {
    var list = [], seen = {};
    var segs = mathSegments(text);
    var chunks = segs.length ? segs : [text];
    chunks.forEach(function (ch) {
      splitTop(normalizeText(ch)).forEach(function (line) {
        var clean = line.replace(/^[A-E]\s*[.:)]?\s*/i, "").replace(/[.,:?]+$/, "").trim();
        if (clean.indexOf("=") !== -1 && clean.split("=").length === 2) {
          var key = clean.replace(/\s+/g, "");
          if (!seen[key]) { seen[key] = true; list.push(clean); }
        }
      });
    });
    return list;
  }

  function solveChoiceByMath9(s, targetVal) {
    if (!s.choices || !s.choices.length) return null;
    var map = {};
    s.choices.forEach(function (c, idx) {
      var cleaned = stripMarks(c.text).replace(/^[a-zA-Z]\s*=\s*/, "").replace(/\.$/, "").trim();
      if (cleaned) map[String(idx)] = cleaned;
    });
    var hit = Math9.matchChoice(targetVal, map);
    return hit ? s.choices[Number(hit.choice)] : null;
  }

  function solveByAlgorithm(s) {
    if (!s || !s.questionText || s.unreadable || s.multiSelect) return null;

    // 0. Câu hỏi Đúng/Sai kiểm tra hệ hai phương trình bậc nhất hai ẩn
    var choiceTail = (s.choices || []).map(function (c) { return c.text; }).join("\n");
    var fullRaw = s.questionText + (choiceTail ? "\n" + choiceTail : "");
    var sysQ = Math9.answerSystemQuestion(fullRaw) || Math9.answerSystemQuestion(s.questionText);
    if (sysQ && s.choices && s.choices.length) {
      var wantLabel = sysQ.answer.choice.toLowerCase();
      var hitSysChoice = only(s.choices.filter(function (c) {
        var ct = stripMarks(c.text).replace(/^(?:[A-D][.):]\s*|[○◯●□☐]\s*)/i, "").replace(/\.$/, "").trim().toLowerCase();
        return ct === wantLabel;
      }));
      if (hitSysChoice) {
        return choiceResult(hitSysChoice, sysQ.guide, sysQ.text + "\n" + sysQ.steps.join("\n"));
      }
    }

    var q = stripMarks(s.questionText).toLowerCase().replace(/\s+/g, " ");
    var hintLinear = "Đưa từng phương trình về dạng ax + by = c (a, b không đồng thời bằng 0); kiểm tra bậc, tích xy, ẩn ở mẫu/căn/trị tuyệt đối.";

    // 1. Phân loại phương trình / hệ bậc nhất hai ẩn
    if (/bậc nhất (hai|2) ẩn/.test(q)) {
      var isSystem = /hệ (hai |2 )?(các )?phương trình|hệ nào/.test(q);
      var need = isSystem ? 2 : 1;

      function judge(text) {
        var eqs = extractEqs(text);
        if (eqs.length !== need) return { kind: "unknown", reason: "" };
        var details = [];
        var kinds = [];
        for (var i = 0; i < eqs.length; i++) {
          var an = Math9.analyzeEquation(eqs[i]);
          if (an.valid && (an.kind === "linear2" || an.kind === "linear1")) {
            kinds.push("linear");
            details.push(eqs[i] + " → bậc nhất");
          } else if (!an.valid) {
            kinds.push("not");
            details.push(eqs[i] + " → không hợp lệ (" + an.reason + ")");
          } else {
            kinds.push("unknown");
            details.push(eqs[i] + " → " + an.kind);
          }
        }
        var kind = kinds.indexOf("not") !== -1 ? "not"
          : kinds.every(function (k) { return k === "linear"; }) ? "linear" : "unknown";
        return { kind: kind, reason: details.join("\n") };
      }

      var yes = only(s.choices.filter(function (c) { return /^(đúng|có|phải)\.?$/i.test(stripMarks(c.text)); }));
      var no = only(s.choices.filter(function (c) { return /^(sai|không|không phải)\.?$/i.test(stripMarks(c.text)); }));
      if (yes && no && /(có\s+)?(phải\s+)?(là\s+)?(một\s+)?(hệ|phương trình).*?(không|$)/.test(q)) {
        var v = judge(s.questionText);
        if (v.kind !== "unknown") {
          return choiceResult(v.kind === "linear" ? yes : no, hintLinear, v.reason);
        }
      }

      if (s.choices.length >= 2 && /nào|chọn/.test(q) && !/tất cả|những|các đáp án/.test(q)) {
        var neg = /không (phải )?là|không phải/.test(q);
        var evaluated = s.choices.map(function (c) { return { c: c, j: judge(c.text) }; });
        if (!evaluated.some(function (x) { return x.j.kind === "unknown"; })) {
          var targets = evaluated.filter(function (x) { return x.j.kind === (neg ? "not" : "linear"); });
          if (targets.length === 1) {
            return choiceResult(targets[0].c, hintLinear, targets[0].j.reason);
          }
        }
      }
    }

    var eqs = extractEqs(s.questionText);

    // 2. Vẽ đường thẳng / 2 điểm nguyên
    if (/vẽ đường thẳng|vẽ đồ thị|biểu diễn/.test(q) && eqs.length === 1) {
      var ip = Math9.integerPoints(eqs[0]);
      if (ip) {
        var pts = ip.answer.map(function (p) { return { x: Number(p[0]), y: Number(p[1]) }; });
        return { type: "graph", points: pts, hint: ip.guide, reason: ip.text + "\n" + ip.steps.join("\n") };
      }
    }

    // 3. Giải hệ 2 phương trình bậc nhất 2 ẩn
    if (/hệ/.test(q) && /giải|nghiệm/.test(q) && eqs.length === 2 && !/tham số|m\b/.test(q)) {
      var sys = Math9.solveSystem(eqs[0], eqs[1], "elimination");
      if (sys && sys.answer.kind === "unique") {
        if (s.inputCount === 2) {
          return { type: "input", values: [sys.answer.x, sys.answer.y], hint: sys.guide, reason: sys.text + "\n" + sys.steps.join("\n") };
        }
        if (s.choices.length) {
          var pairStr = "(" + sys.answer.x + ";" + sys.answer.y + ")";
          var hitPair = only(s.choices.filter(function (c) {
            return stripMarks(c.text).replace(/\s+/g, "").indexOf(pairStr.replace(/\s+/g, "")) !== -1;
          }));
          if (hitPair) return choiceResult(hitPair, sys.guide, sys.text + "\n" + sys.steps.join("\n"));
        }
      }
    }

    // 4. Bất phương trình bậc nhất 1 ẩn
    var ineqMatch = /^([^<>=]+)(<=|>=|<|>)([^<>=]+)$/.exec(normalizeText(s.questionText).replace(/⟦|⟧/g, ""));
    if (/bất phương trình/.test(q) && ineqMatch) {
      var ineqSol = Math9.solveInequality(ineqMatch[0], "x");
      if (ineqSol && s.choices.length) {
        var targetBound = ineqSol.answer.variable + ineqSol.answer.op + ineqSol.answer.bound;
        var hitIneq = only(s.choices.filter(function (c) {
          var ct = normalizeText(stripMarks(c.text)).replace(/\s+/g, "").replace(/≤/g, "<=").replace(/≥/g, ">=");
          return ct.indexOf(targetBound.replace(/\s+/g, "")) !== -1;
        }));
        if (hitIneq) return choiceResult(hitIneq, ineqSol.guide, ineqSol.text + "\n" + ineqSol.steps.join("\n"));
      }
    }

    // 5. Phương trình bậc 1 / bậc 2 một ẩn
    if (/phương trình/.test(q) && /giải|nghiệm/.test(q) && eqs.length === 1 && !/hệ|bất phương|tham số|m\b/.test(q)) {
      var quad = Math9.solveQuadratic(eqs[0], "x");
      if (quad) {
        if (!s.choices.length && s.inputCount === quad.answer.count && quad.answer.count > 0) {
          return { type: "input", values: quad.answer.roots, hint: quad.guide, reason: quad.text + "\n" + quad.steps.join("\n") };
        }
      }
      var an1 = Math9.analyzeEquation(eqs[0]);
      if (an1.valid && an1.kind === "linear1") {
        var parts1 = normalizeText(eqs[0]).split("=");
        var linSol = Math9.solveInequality(parts1[0] + "=" + parts1[1], "x");
        if (!linSol) {
          try {
            var p1 = Math9.strict.equationPoly(eqs[0]);
            var a1 = p1.coef({ x: 1 }), c1 = p1.coef({});
            if (!a1.isZero()) {
              var x1 = c1.neg().div(a1);
              var ch1 = solveChoiceByMath9(s, String(x1));
              if (ch1) return choiceResult(ch1, "Chuyển vế và chia cho hệ số của x.", "x = " + x1);
              if (s.inputCount === 1) return { type: "input", values: [String(x1)], hint: "Chuyển vế và chia cho hệ số của x.", reason: "x = " + x1 };
            }
          } catch (_) {}
        }
      }
    }

    // 6. Tính giá trị biểu thức / căn bậc hai / căn bậc ba / lượng giác
    var segs = mathSegments(s.questionText);
    if (segs.length === 1 && !/[=<>xy]/.test(segs[0]) && !/có phải|nào|hệ|tham số/.test(q)) {
      var ev = Math9.evaluate(segs[0]);
      if (ev) {
        var chEv = solveChoiceByMath9(s, ev.answer.exact);
        if (chEv) return choiceResult(chEv, ev.guide, ev.text + "\n" + ev.steps.join("\n"));
        if (s.inputCount === 1) {
          return { type: "input", values: [ev.answer.exact], hint: ev.guide, reason: ev.text + "\n" + ev.steps.join("\n") };
        }
      }
    }

    return null;
  }

  /* =========================================================================
   * DOM SCANNER & PANEL UI
   * ========================================================================= */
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

  function expandTex(s) {
    var re = /\\(?:d|t|c)?frac(?![a-zA-Z])|\\sqrt(?![a-zA-Z])/;
    var m;
    while ((m = re.exec(s))) {
      var i = m.index + m[0].length;
      function readGroup(pos) {
        while (s[pos] === " ") pos++;
        if (s[pos] !== "{") {
          var mm = /^(\\[a-zA-Z]+|.)/.exec(s.slice(pos));
          return mm ? { body: mm[0], end: pos + mm[0].length } : { body: "", end: pos };
        }
        var depth = 0;
        for (var j = pos; j < s.length; j++) {
          if (s[j] === "{") depth++;
          else if (s[j] === "}" && --depth === 0) return { body: s.slice(pos + 1, j), end: j + 1 };
        }
        return { body: s.slice(pos + 1), end: s.length };
      }
      var out;
      if (m[0] === "\\sqrt") {
        var index = "";
        var im = /^\s*\[([^\]]*)\]/.exec(s.slice(i));
        if (im) { index = im[1].trim(); i += im[0].length; }
        var g = readGroup(i);
        var fn = index === "" || index === "2" ? "sqrt" : index === "3" ? "cbrt" : "unknownroot";
        out = " " + fn + "(" + g.body + ")";
        i = g.end;
      } else {
        var n = readGroup(i);
        var d = readGroup(n.end);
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
    s = expandTex(s);
    return normalizeText(s.replace(/\{/g, "(").replace(/\}/g, ")")).replace(/[ \t]+/g, " ").trim();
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
    if (math) return normalizeText(mathmlToPlain(math).replace(/[{}]/g, "\n")).trim();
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
    return { text: normalizeText(out).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(), unreadable: unreadable };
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
    '<option value="algorithm">Thuật toán Math9 (Không dùng AI)</option>' +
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
    '<div data-k="status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:200px;overflow-y:auto;white-space:pre-wrap;line-height:1.35">Sẵn sàng giải Toán 9 với Math9 Engine.</div></div>';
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
        setStatus("Chế độ Thuật toán Math9 chưa khớp mẫu câu hỏi tự động này." +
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
