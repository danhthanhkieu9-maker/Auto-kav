(function () {
  var OLD = document.getElementById("ka-ai-panel-v6");
  if (OLD && OLD.parentNode) OLD.parentNode.removeChild(OLD);

  var STORAGE_KEY = "KA_AI_CONFIG_V1";
  var DEFAULT_CFG = {
    provider: "algorithm",
    apiKey: "",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openrouter/free"
  };

  var cfg = {
    provider: DEFAULT_CFG.provider,
    apiKey: DEFAULT_CFG.apiKey,
    baseUrl: DEFAULT_CFG.baseUrl,
    model: DEFAULT_CFG.model
  };

  try {
    var rawCfg = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : "";
    if (rawCfg) {
      var parsedCfg = JSON.parse(rawCfg);
      if (parsedCfg && typeof parsedCfg === "object") {
        if (parsedCfg.provider) cfg.provider = String(parsedCfg.provider);
        if (typeof parsedCfg.apiKey === "string") cfg.apiKey = parsedCfg.apiKey;
        if (typeof parsedCfg.baseUrl === "string") cfg.baseUrl = parsedCfg.baseUrl;
        if (typeof parsedCfg.model === "string") cfg.model = parsedCfg.model;
      }
    }
  } catch (_) {}

  var panel = document.createElement("div");
  panel.id = "ka-ai-panel-v6";
  panel.style.cssText =
    "position:fixed;top:60px;right:8px;z-index:2147483647;width:255px;background:#0f172a;color:#f8fafc;border:2px solid #38bdf8;border-radius:10px;padding:8px;font-family:sans-serif;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.65)";

  panel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:bold;color:#38bdf8;">' +
      "<span>KA AI V7.0.2</span>" +
      '<button id="ka-v6-hide" type="button" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>' +
    "</div>" +
    '<select id="ka-v6-provider" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;">' +
      '<option value="algorithm">Thuật toán (Không dùng AI)</option>' +
      '<option value="openrouter">OpenRouter</option>' +
      '<option value="groq">Groq (OpenAI API)</option>' +
      '<option value="gemini">Gemini</option>' +
      '<option value="openai">OpenAI / Custom</option>' +
    "</select>" +
    '<div id="ka-v6-ai-fields">' +
      '<input id="ka-v6-base" type="text" placeholder="Base URL" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;margin-bottom:5px;font-size:11px;" />' +
      '<input id="ka-v6-model" type="text" placeholder="Model" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;" />' +
      '<input id="ka-v6-key" type="password" placeholder="API Key" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />' +
    "</div>" +
    '<button id="ka-v6-start" type="button" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>' +
    '<div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:200px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V7.0.2.</div>';

  (document.body || document.documentElement).appendChild(panel);

  var elProvider = document.getElementById("ka-v6-provider");
  var elAiFields = document.getElementById("ka-v6-ai-fields");
  var elBase = document.getElementById("ka-v6-base");
  var elModel = document.getElementById("ka-v6-model");
  var elKey = document.getElementById("ka-v6-key");
  var elStart = document.getElementById("ka-v6-start");
  var elStatus = document.getElementById("ka-v6-status");
  var elHide = document.getElementById("ka-v6-hide");

  var PRESETS = {
    openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/free" },
    groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
    gemini: { baseUrl: "https://generativelanguage.googleapis.com", model: "gemini-2.5-flash" },
    openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" }
  };

  function safeStr(v) {
    if (v === null || v === undefined) return "";
    try { return String(v); } catch (_) { return ""; }
  }

  function toArr(nodeList) {
    var out = [];
    if (!nodeList) return out;
    for (var i = 0; i < nodeList.length; i++) out.push(nodeList[i]);
    return out;
  }

  function queryAll(sel, root) {
    var ctx = root || document;
    try { return toArr(ctx.querySelectorAll(sel)); } catch (_) { return []; }
  }

  function rectOf(el) {
    try { return el.getBoundingClientRect(); } catch (_) { return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }; }
  }

  function styleOf(el) {
    try { return window.getComputedStyle(el); } catch (_) { return { display: "block", visibility: "visible", opacity: "1" }; }
  }

  function syncModeUI() {
    if (elAiFields) elAiFields.style.display = elProvider.value === "algorithm" ? "none" : "block";
  }

  var validModes = ["algorithm", "openrouter", "groq", "gemini", "openai"];
  elProvider.value = validModes.indexOf(cfg.provider) !== -1 ? cfg.provider : "algorithm";
  elBase.value = safeStr(cfg.baseUrl).replace(/[\[\]()]/g, "");
  elModel.value = safeStr(cfg.model);
  elKey.value = safeStr(cfg.apiKey);
  syncModeUI();

  function setStatus(msg) {
    if (elStatus) elStatus.textContent = safeStr(msg);
  }

  function saveCfg() {
    cfg.provider = safeStr(elProvider.value) || "algorithm";
    cfg.baseUrl = safeStr(elBase.value).trim().replace(/[\[\]()]/g, "");
    cfg.model = safeStr(elModel.value).trim();
    cfg.apiKey = safeStr(elKey.value).trim();
    elBase.value = cfg.baseUrl;
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  elProvider.addEventListener("change", function () {
    syncModeUI();
    var p = PRESETS[elProvider.value];
    if (p) {
      elBase.value = p.baseUrl;
      if (!safeStr(elModel.value).trim()) elModel.value = p.model;
    }
    saveCfg();
    setStatus(
      elProvider.value === "algorithm"
        ? "Đã bật chế độ Thuật toán (Không dùng AI)."
        : "Đã chuyển sang AI: " + elProvider.value + "."
    );
  });

  [elBase, elModel, elKey].forEach(function (inp) {
    inp.addEventListener("change", saveCfg);
    inp.addEventListener("blur", saveCfg);
  });

  elHide.addEventListener("click", function () {
    panel.style.display = "none";
  });

  function postJsonXhr(url, headers, payloadStr, ms) {
    var timeoutMs = ms || 25000;
    return new Promise(function (resolve, reject) {
      var xhr;
      try {
        xhr = new XMLHttpRequest();
        xhr.open("POST", url, true);
        xhr.timeout = timeoutMs;
      } catch (initErr) {
        reject(new Error("XHR init: " + safeStr(initErr && initErr.message ? initErr.message : initErr)));
        return;
      }

      var hKeys = Object.keys(headers || {});
      for (var i = 0; i < hKeys.length; i++) {
        var k = hKeys[i];
        try { xhr.setRequestHeader(k, headers[k]); } catch (_) {}
      }

      xhr.onload = function () {
        var st = 0;
        var txt = "";
        try { st = xhr.status; } catch (_) {}
        try { txt = safeStr(xhr.responseText); } catch (_) {}
        resolve({ ok: st >= 200 && st < 300, status: st, text: txt });
      };
      xhr.onerror = function () { reject(new Error("Lỗi kết nối mạng")); };
      xhr.ontimeout = function () { reject(new Error("Timeout")); };

      try {
        xhr.send(safeStr(payloadStr));
      } catch (sendErr) {
        reject(new Error("XHR send: " + safeStr(sendErr && sendErr.message ? sendErr.message : sendErr)));
      }
    });
  }

  function cleanText(el) {
    if (!el) return "";
    try {
      var clone = el.cloneNode(true);
      var mathml = queryAll(".katex-mathml", clone);
      for (var i = 0; i < mathml.length; i++) {
        if (mathml[i].parentNode) mathml[i].parentNode.removeChild(mathml[i]);
      }
      var sups = queryAll("sup", clone);
      for (var s = 0; s < sups.length; s++) {
        var supTxt = safeStr(sups[s].textContent).trim();
        if (supTxt) sups[s].textContent = "^" + supTxt;
      }
      var raw = "";
      try { raw = clone.innerText; } catch (_) {}
      if (!raw) {
        try { raw = clone.textContent; } catch (_) {}
      }
      return safeStr(raw).replace(/\s+/g, " ").trim();
    } catch (_) {
      return "";
    }
  }

  function isNoiseText(t) {
    var s = safeStr(t).trim();
    if (!s) return true;
    if (/^(nội dung liên quan|gợi ý|kiểm tra kết quả|kiểm tra lại|bỏ qua|thông báo sự cố|hãy chọn 1 đáp án:?)$/i.test(s)) return true;
    if (/tuần liên tiếp có kỹ năng mới|đạt cấp độ thành thạo/i.test(s)) return true;
    if (/^cấp độ\s*\d+\s*\d+\s*\/\s*\d+\s*kỹ năng$/i.test(s)) return true;
    return false;
  }

  function findGraphBox() {
    var svgs = queryAll("svg").filter(function (svg) {
      if (panel.contains(svg)) return false;
      var r = rectOf(svg);
      return r.width >= 180 && r.height >= 180 && r.top > 50 && r.top < window.innerHeight * 0.9;
    });
    if (!svgs.length) return null;
    svgs.sort(function (a, b) {
      var ra = rectOf(a);
      var rb = rectOf(b);
      return (rb.width * rb.height) - (ra.width * ra.height);
    });
    return { svg: svgs[0], rect: rectOf(svgs[0]) };
  }

  function scan() {
    var visible = queryAll("body *").filter(function (el) {
      if (panel.contains(el)) return false;
      var r = rectOf(el);
      var st = styleOf(el);
      var op = parseFloat(st.opacity);
      return r.width >= 16 && r.height >= 16 && st.display !== "none" && st.visibility !== "hidden" && (isNaN(op) || op > 0);
    });

    var inputs = visible
      .filter(function (el) {
        var r = rectOf(el);
        if (r.top < 55 || r.top > window.innerHeight * 0.9) return false;
        try {
          if (el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]')) {
            return true;
          }
        } catch (_) {}
        var role = safeStr(el.getAttribute && el.getAttribute("role")).toLowerCase();
        var aria = safeStr(el.getAttribute && el.getAttribute("aria-label")).toLowerCase();
        return (role === "textbox" || role === "spinbutton" || /answer|input|đáp án|nhập/i.test(aria)) && r.width >= 24 && r.height >= 20 && r.height <= 90;
      })
      .sort(function (a, b) {
        var ra = rectOf(a);
        var rb = rectOf(b);
        return ra.top - rb.top || ra.left - rb.left;
      });

    var uniqueInputs = [];
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      var r = rectOf(el);
      var cx = Math.round(r.left + r.width / 2);
      var cy = Math.round(r.top + r.height / 2);
      var dup = false;
      for (var u = 0; u < uniqueInputs.length; u++) {
        if (Math.abs(uniqueInputs[u].x - cx) < 12 && Math.abs(uniqueInputs[u].y - cy) < 12) {
          dup = true;
          break;
        }
      }
      if (!dup) uniqueInputs.push({ index: uniqueInputs.length, el: el, x: cx, y: cy });
    }

    var qParts = [];
    for (var q = 0; q < visible.length; q++) {
      var qEl = visible[q];
      var qr = rectOf(qEl);
      if (qr.top >= 65 && qr.top < window.innerHeight * 0.85 && qr.height >= 16 && qr.height < 420) {
        var qt = cleanText(qEl);
        if (qt && qt.length < 520 && !isNoiseText(qt) && qParts.indexOf(qt) === -1) {
          qParts.push(qt);
        }
      }
    }

    var katexNodes = queryAll(".katex-display, .katex");
    for (var k = 0; k < katexNodes.length; k++) {
      var kn = katexNodes[k];
      if (panel.contains(kn)) continue;
      var kr = rectOf(kn);
      if (kr.top >= 80 && kr.top < window.innerHeight * 0.82 && kr.width >= 12) {
        var kt = cleanText(kn);
        if (kt && qParts.indexOf(kt) === -1 && qParts.join(" ").indexOf(kt) === -1) {
          qParts.push(kt);
        }
      }
    }

    var questionText = qParts.join(" | ").slice(0, 3000);
    var isGraph = Boolean(findGraphBox()) && /vẽ đường thẳng|biểu diễn|đồ thị|mặt phẳng tọa độ/i.test(questionText);

    var rows = isGraph ? [] : visible
      .filter(function (el) {
        var r = rectOf(el);
        if (r.top < 65 || r.top > window.innerHeight * 0.92) return false;
        if (r.width < window.innerWidth * 0.55 || r.height < 36 || r.height > 210) return false;
        var t = cleanText(el);
        if (!t || t.length > 300 || isNoiseText(t)) return false;
        var hasChildRow = visible.some(function (o) {
          if (o === el || !el.contains(o)) return false;
          var or = rectOf(o);
          return or.width >= window.innerWidth * 0.5 && or.height >= 34 && or.height < r.height - 3;
        });
        if (hasChildRow) return false;
        return /^[A-E]\b/.test(t) || queryAll('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg', el).length > 0;
      })
      .sort(function (a, b) { return rectOf(a).top - rectOf(b).top; });

    var choices = [];
    for (var c = 0; c < rows.length; c++) {
      var cEl = rows[c];
      var cr = rectOf(cEl);
      var cDup = false;
      for (var m = 0; m < choices.length; m++) {
        if (Math.abs(choices[m].top - cr.top) < 12) {
          cDup = true;
          break;
        }
      }
      if (!cDup) {
        choices.push({
          index: choices.length,
          el: cEl,
          text: cleanText(cEl),
          x: Math.round(cr.left + cr.width / 2),
          y: Math.round(cr.top + cr.height / 2),
          top: cr.top
        });
      }
    }

    return { questionText: questionText, choices: choices, inputs: uniqueInputs, isGraph: isGraph };
  }

  function clickEl(el, x, y) {
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: "instant", block: "center" }); } catch (_) {}
    }
    var r = el ? rectOf(el) : null;
    var cx = r ? Math.round(r.left + r.width / 2) : x;
    var cy = r ? Math.round(r.top + r.height / 2) : y;
    var inner = el ? queryAll('button, [role="radio"], [role="checkbox"], input, textarea, [contenteditable="true"], label', el)[0] : null;
    var target = inner || (document.elementFromPoint ? document.elementFromPoint(cx, cy) : null) || el;
    if (!target) return { x: cx, y: cy };
    var ev = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy };
    try {
      if (typeof window.PointerEvent === "function") {
        target.dispatchEvent(new window.PointerEvent("pointerdown", ev));
        target.dispatchEvent(new window.PointerEvent("pointerup", ev));
      }
    } catch (_) {}
    try {
      target.dispatchEvent(new window.MouseEvent("mousedown", ev));
      target.dispatchEvent(new window.MouseEvent("mouseup", ev));
      target.dispatchEvent(new window.MouseEvent("click", ev));
    } catch (_) {}
    if (typeof target.click === "function") {
      try { HTMLElement.prototype.click.call(target); } catch (_) {
        try { target.click(); } catch (_) {}
      }
    }
    return { x: cx, y: cy };
  }

  function fillEl(el, val) {
    var isInp = false;
    try { isInp = el.matches('input, textarea, [contenteditable="true"]'); } catch (_) {}
    var target = isInp ? el : (queryAll('input, textarea, [contenteditable="true"]', el)[0] || el);
    try { target.focus(); } catch (_) {}
    var str = safeStr(val);
    if (target.isContentEditable) {
      target.textContent = str;
    } else {
      var proto = target.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, "value");
      if (desc && typeof desc.set === "function") desc.set.call(target, str);
      else target.value = str;
    }
    try { target.dispatchEvent(new Event("input", { bubbles: true })); } catch (_) {}
    try { target.dispatchEvent(new Event("change", { bubbles: true })); } catch (_) {}
  }

  function fmtNum(n) {
    if (!isFinite(n)) return "";
    if (Math.abs(n - Math.round(n)) < 1e-9) return safeStr(Math.round(n));
    return safeStr(Math.round(n * 10000) / 10000);
  }

  function hasNonLinearMark(str) {
    var s = safeStr(str).replace(/−/g, "-").replace(/\s+/g, "");
    if (/\/[a-zA-Z(]|√|sqrt|\|[^|]*[xy][^|]*\||\^(?!1(?![0-9]))|[xy](?:2|3|4|5|6|7|8|9)|xy|yx/i.test(s)) {
      return true;
    }
    // Bắt tích hai biểu thức chứa biến: (x±...)(y±...), (x±...)y, x(y±...)
    if (/\([^()]*[xy][^()]*\)\s*\([^()]*[xy][^()]*\)/i.test(s)) return true;
    if (/\([^()]*x[^()]*\)\s*[+-]?\d*(?:\.\d+)?y/i.test(s)) return true;
    if (/\([^()]*y[^()]*\)\s*[+-]?\d*(?:\.\d+)?x/i.test(s)) return true;
    if (/[+-]?\d*(?:\.\d+)?x\s*\([^()]*y[^()]*\)/i.test(s)) return true;
    if (/[+-]?\d*(?:\.\d+)?y\s*\([^()]*x[^()]*\)/i.test(s)) return true;
    return false;
  }

  function evalSimpleLinearExpr(expr) {
    var s = safeStr(expr).replace(/−/g, "-").replace(/\s+/g, "").replace(/,/g, ".");
    if (!s || hasNonLinearMark(s)) return null;

    // Quy đồng chia hằng số dạng (...)/k hoặc số/k (k là số khác 0)
    s = s.replace(/\(([^()]+)\)\/([+-]?\d+(?:\.\d+)?)/g, function (_, inner, divStr) {
      var d = Number(divStr);
      if (!isFinite(d) || Math.abs(d) < 1e-9) return "";
      var tks = inner.match(/[+-]?[^+-]+/g) || [];
      return tks.map(function (tk) {
        var mx = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^1)?$/i);
        if (mx) {
          var cx = mx[1] === "" || mx[1] === "+" ? 1 : mx[1] === "-" ? -1 : Number(mx[1]);
          return (cx / d) + "x";
        }
        var my = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^1)?$/i);
        if (my) {
          var cy = my[1] === "" || my[1] === "+" ? 1 : my[1] === "-" ? -1 : Number(my[1]);
          return (cy / d) + "y";
        }
        var nc = Number(tk);
        return isFinite(nc) ? String(nc / d) : "";
      }).join("+").replace(/\+\-/g, "-");
    });

    s = s.replace(/([+-]?\d*(?:\.\d+)?)\(([^()]+)\)/g, function (_, kRaw, inner) {
      var k = kRaw === "" || kRaw === "+" ? 1 : kRaw === "-" ? -1 : Number(kRaw);
      if (!isFinite(k)) return "";
      var tokens = inner.match(/[+-]?[^+-]+/g) || [];
      return tokens.map(function (tk) {
        var mX = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^1)?$/i);
        if (mX) {
          var cX = mX[1] === "" || mX[1] === "+" ? 1 : mX[1] === "-" ? -1 : Number(mX[1]);
          return (k * cX) + "x";
        }
        var mY = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^1)?$/i);
        if (mY) {
          var cY = mY[1] === "" || mY[1] === "+" ? 1 : mY[1] === "-" ? -1 : Number(mY[1]);
          return (k * cY) + "y";
        }
        var nC = Number(tk);
        return isFinite(nC) ? String(k * nC) : "";
      }).join("+").replace(/\+\-/g, "-");
    });

    if (hasNonLinearMark(s)) return null;
    var tokens = s.match(/[+-]?[^+-]+/g) || [];
    var ax = 0, by = 0, num = 0;
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      var mX = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^1)?$/i);
      if (mX) {
        var cx = mX[1] === "" || mX[1] === "+" ? 1 : mX[1] === "-" ? -1 : Number(mX[1]);
        if (!isFinite(cx)) return null;
        ax += cx;
        continue;
      }
      var mY = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^1)?$/i);
      if (mY) {
        var cy = mY[1] === "" || mY[1] === "+" ? 1 : mY[1] === "-" ? -1 : Number(mY[1]);
        if (!isFinite(cy)) return null;
        by += cy;
        continue;
      }
      var val = Number(tk);
      if (!isFinite(val)) return null;
      num += val;
    }
    return { ax: ax, by: by, num: num };
  }

  function parseCanonicalLinearEq(eqStr) {
    var raw = safeStr(eqStr).replace(/−/g, "-").replace(/,/g, ".");
    var parts = raw.split("=");
    if (parts.length !== 2) return null;
    var left = evalSimpleLinearExpr(parts[0]);
    var right = evalSimpleLinearExpr(parts[1]);
    if (!left || !right) return null;
    return {
      a: left.ax - right.ax,
      b: left.by - right.by,
      c: right.num - left.num
    };
  }

  function isValidLinearTwoVarEq(eqStr) {
    var raw = safeStr(eqStr).replace(/−/g, "-").replace(/,/g, ".");
    if (hasNonLinearMark(raw)) return false;
    var canon = parseCanonicalLinearEq(raw);
    if (!canon) return false;
    return Math.abs(canon.a) > 1e-9 || Math.abs(canon.b) > 1e-9;
  }

  function extractEquationsFromText(text) {
    var t = safeStr(text).replace(/^[A-E]\s*/i, "").replace(/−/g, "-").replace(/,/g, ".");
    var eqMatches = t.match(/[^=;|]+=\s*[+-]?\d*(?:\.\d+)?(?:\s*\([^()]+\))?/g) || [];
    return eqMatches.map(function (item) {
      return item.replace(/^.*?(?=[+-]?\d*(?:\.\d+)?[xy]|[+-]?\d*(?:\.\d+)?\s*\()/i, "").trim();
    }).filter(Boolean);
  }

  function findChoiceByLabel(choices, regexList) {
    for (var i = 0; i < choices.length; i++) {
      var txt = safeStr(choices[i].text).trim();
      for (var r = 0; r < regexList.length; r++) {
        if (regexList[r].test(txt)) return choices[i];
      }
    }
    return null;
  }

  function solveByAlgorithm(s) {
    if (!s || !s.questionText) return null;
    var normQ = safeStr(s.questionText).replace(/−/g, "-").replace(/,/g, ".");

    // 1. Dạng Đúng / Sai: Hệ hai phương trình bậc nhất hai ẩn
    if (/có phải là hệ hai phương trình bậc nhất hai ẩn không/i.test(normQ) && s.choices.length >= 2) {
      var choiceTrue = findChoiceByLabel(s.choices, [/\bđúng\b/i]);
      var choiceFalse = findChoiceByLabel(s.choices, [/\bsai\b/i]);
      if (choiceTrue && choiceFalse) {
        if (hasNonLinearMark(normQ) || /(?:^|[^0-9.])0x\s*\+\s*0y/i.test(normQ)) {
          return {
            type: "choice",
            choice: choiceFalse,
            reason: "[Toán 9 - Hệ PT] Có dấu hiệu bậc cao/ẩn ở mẫu/căn/trị tuyệt đối/hệ số 0 -> Sai."
          };
        }
        var sysEqs = extractEquationsFromText(normQ);
        if (sysEqs.length >= 2 && sysEqs.every(isValidLinearTwoVarEq)) {
          return {
            type: "choice",
            choice: choiceTrue,
            reason: "[Toán 9 - Hệ PT] Cả hai phương trình đều bậc nhất hai ẩn -> Đúng."
          };
        }
      }
    }

    // 2. Dạng trắc nghiệm chọn hệ phương trình bậc nhất hai ẩn
    if (/hệ.*phương trình bậc nhất hai ẩn/i.test(normQ) && s.choices.length >= 2) {
      for (var idx = 0; idx < s.choices.length; idx++) {
        var ch = s.choices[idx];
        var eqs = extractEquationsFromText(ch.text);
        if (eqs.length >= 2 && eqs.every(isValidLinearTwoVarEq)) {
          return {
            type: "choice",
            choice: ch,
            reason: "[Toán 9 - Hệ PT] Hệ hợp lệ: " + eqs[0] + " và " + eqs[1] + "."
          };
        }
      }
    }

    // 3. Giải hệ 2 phương trình bậc nhất hai ẩn
    var allEqs = extractEquationsFromText(normQ);
    if (allEqs.length >= 2 && /nghiệm/i.test(normQ)) {
      var c1 = parseCanonicalLinearEq(allEqs[0]);
      var c2 = parseCanonicalLinearEq(allEqs[1]);
      if (c1 && c2) {
        var det = c1.a * c2.b - c2.a * c1.b;
        if (Math.abs(det) > 1e-9) {
          var solX = (c1.c * c2.b - c2.c * c1.b) / det;
          var solY = (c1.a * c2.c - c2.a * c1.c) / det;
          var sx = fmtNum(solX);
          var sy = fmtNum(solY);
          if (s.inputs.length >= 2) {
            return { type: "input", values: [sx, sy], reason: "[Toán 9 - Hệ PT] (x; y) = (" + sx + "; " + sy + ")." };
          }
          if (s.choices.length >= 2) {
            for (var p = 0; p < s.choices.length; p++) {
              var ct = safeStr(s.choices[p].text).replace(/,/g, ".");
              if (ct.indexOf(sx) !== -1 && ct.indexOf(sy) !== -1) {
                return { type: "choice", choice: s.choices[p], reason: "[Toán 9 - Hệ PT] Khớp (" + sx + "; " + sy + ")." };
              }
            }
          }
        }
      }
    }

    // 4. Tìm giá trị còn thiếu của nghiệm (x; y)
    var eqMatch = normQ.match(/([+-]?\d*(?:\.\d+)?)x\s*([+-]\s*\d*(?:\.\d+)?)y\s*=\s*([+-]?\d+(?:\.\d+)?)/i);
    var pairMatch = normQ.match(/\(\s*([+-]?\d*(?:\.\d+)?)?\s*[;,]\s*([+-]?\d*(?:\.\d+)?)?\s*\)/);

    if (s.inputs.length === 1 && eqMatch && pairMatch) {
      var a = eqMatch[1] === "" || eqMatch[1] === "+" ? 1 : eqMatch[1] === "-" ? -1 : Number(eqMatch[1]);
      var bStr = safeStr(eqMatch[2]).replace(/\s+/g, "");
      var b = bStr === "+" ? 1 : bStr === "-" ? -1 : Number(bStr);
      var c = Number(eqMatch[3]);
      var xVal = pairMatch[1] !== undefined && pairMatch[1] !== "" ? Number(pairMatch[1]) : null;
      var yVal = pairMatch[2] !== undefined && pairMatch[2] !== "" ? Number(pairMatch[2]) : null;

      if (isFinite(a) && isFinite(b) && isFinite(c)) {
        if (xVal !== null && yVal === null && Math.abs(b) > 1e-9) {
          var fmtY = fmtNum((c - a * xVal) / b);
          return { type: "input", values: [fmtY], reason: "[Toán 9] Thay x = " + xVal + " được y = " + fmtY + "." };
        }
        if (yVal !== null && xVal === null && Math.abs(a) > 1e-9) {
          var fmtX = fmtNum((c - b * yVal) / a);
          return { type: "input", values: [fmtX], reason: "[Toán 9] Thay y = " + yVal + " được x = " + fmtX + "." };
        }
      }
    }

    // 5. Đồ thị đường thẳng ax + by = c
    if (s.isGraph && eqMatch) {
      var ga = eqMatch[1] === "" || eqMatch[1] === "+" ? 1 : eqMatch[1] === "-" ? -1 : Number(eqMatch[1]);
      var gbStr = safeStr(eqMatch[2]).replace(/\s+/g, "");
      var gb = gbStr === "+" ? 1 : gbStr === "-" ? -1 : Number(gbStr);
      var gc = Number(eqMatch[3]);
      var pts = [];
      for (var x = -10; x <= 10 && pts.length < 2; x++) {
        if (Math.abs(gb) > 1e-9) {
          var y = (gc - ga * x) / gb;
          if (Math.floor(y) === y && y >= -10 && y <= 10) pts.push({ x: x, y: y });
        }
      }
      if (pts.length >= 2) {
        return { type: "graph", points: pts, reason: "[Toán 9 - Đồ thị] (" + pts[0].x + "; " + pts[0].y + ") và (" + pts[1].x + "; " + pts[1].y + ")." };
      }
    }

    // 6. Phương trình bậc nhất một ẩn
    var linOneMatch = normQ.match(/([+-]?\d*(?:\.\d+)?)x\s*([+-]\s*\d+(?:\.\d+)?)\s*=\s*([+-]?\d+(?:\.\d+)?)/i);
    if (s.inputs.length === 1 && linOneMatch && !/y/i.test(normQ)) {
      var la = linOneMatch[1] === "" || linOneMatch[1] === "+" ? 1 : linOneMatch[1] === "-" ? -1 : Number(linOneMatch[1]);
      var lb = Number(safeStr(linOneMatch[2]).replace(/\s+/g, ""));
      var lc = Number(linOneMatch[3]);
      if (isFinite(la) && isFinite(lb) && isFinite(lc) && Math.abs(la) > 1e-9) {
        var xSol = fmtNum((lc - lb) / la);
        return { type: "input", values: [xSol], reason: "[Toán 9 - PT 1 ẩn] x = " + xSol + "." };
      }
    }

    // 7. Căn bậc hai số học đơn giản
    var sqrtMatch = normQ.match(/√\s*\(?\s*([+-]?\d+(?:\.\d+)?)\s*\)?/);
    if (s.inputs.length === 1 && sqrtMatch && !/[xy]/i.test(normQ)) {
      var sv = Number(sqrtMatch[1]);
      if (isFinite(sv) && sv >= 0) {
        var rSqrt = Math.sqrt(sv);
        if (Math.abs(rSqrt - Math.round(rSqrt)) < 1e-9) {
          return { type: "input", values: [fmtNum(rSqrt)], reason: "[Toán 9 - Căn thức] " + fmtNum(rSqrt) + "." };
        }
      }
    }

    return null;
  }

  function applyResult(resObj, s2, labelText) {
    if (!resObj) throw new Error("Không có kết quả");
    if (resObj.type === "graph") {
      var pts = Array.isArray(resObj.points) ? resObj.points : [];
      var ptStr = pts.map(function (p) { return "(" + p.x + "; " + p.y + ")"; }).join(" và ");
      setStatus("2 điểm chuẩn: " + (ptStr || "(không rõ)") + " [" + labelText + "]\n" + safeStr(resObj.reason));
      return;
    }

    if (resObj.type === "input") {
      var vals = Array.isArray(resObj.values) ? resObj.values : [];
      if (!s2.inputs.length || !vals.length) throw new Error("Thiếu ô nhập hoặc giá trị");
      var pt = { x: 0, y: 0 };
      for (var i = 0; i < vals.length; i++) {
        var inp = s2.inputs[i] || s2.inputs[0];
        if (!inp) continue;
        pt = clickEl(inp.el, inp.x, inp.y);
        fillEl(inp.el, vals[i]);
      }
      setStatus('Đã điền "' + vals.join(", ") + '" (' + pt.x + ", " + pt.y + ") [" + labelText + "]\n" + safeStr(resObj.reason));
      return;
    }

    if (resObj.type === "choice") {
      var pick = resObj.choice;
      if (!pick) throw new Error("Không khớp đáp án");
      var cPt = clickEl(pick.el, pick.x, pick.y);
      setStatus("Đã chọn [" + pick.index + "] " + safeStr(pick.text).slice(0, 40) + " (" + cPt.x + ", " + cPt.y + ") [" + labelText + "]\n" + safeStr(resObj.reason));
      return;
    }

    throw new Error("Định dạng đáp án không hỗ trợ");
  }

  function runAlgorithmFallback(aiErrMsg, snap) {
    var curSnap = snap || scan();
    var algoRes = null;
    try { algoRes = solveByAlgorithm(curSnap); } catch (_) { algoRes = null; }
    if (algoRes) {
      try {
        applyResult(algoRes, curSnap, "fallback-algorithm");
        return true;
      } catch (_) {}
    }
    var sampleQ = curSnap && curSnap.questionText ? safeStr(curSnap.questionText).slice(0, 140) : "";
    setStatus(
      "Đã xảy ra sự cố khi đang tính thuật toán\n\nLỗi AI: " + safeStr(aiErrMsg) +
      (sampleQ ? "\nĐề quét được: " + sampleQ : "")
    );
    return false;
  }

  var busy = false;
  elStart.addEventListener("click", function () {
    if (busy) return;
    busy = true;
    elStart.disabled = true;
    saveCfg();

    var s1 = null;
    try {
      setStatus("Đang quét câu hỏi...");
      s1 = scan();

      var algoRes = null;
      try { algoRes = solveByAlgorithm(s1); } catch (_) { algoRes = null; }

      if (cfg.provider === "algorithm") {
        if (algoRes) {
          applyResult(algoRes, s1, "algorithm-only");
        } else {
          setStatus(
            "Chế độ Thuật toán chưa hỗ trợ dạng câu này.\n" +
            "Đề quét được: " + safeStr(s1.questionText).slice(0, 140)
          );
        }
        busy = false;
        elStart.disabled = false;
        return;
      }

      if (algoRes) {
        applyResult(algoRes, s1, "algorithm");
        busy = false;
        elStart.disabled = false;
        return;
      }

      if (!cfg.apiKey) throw new Error("Chưa nhập API Key");
      if (!cfg.baseUrl) throw new Error("Chưa nhập Base URL");

      var base = safeStr(cfg.baseUrl).replace(/\/+$/, "");
      var model = safeStr(cfg.model) || (PRESETS[cfg.provider] && PRESETS[cfg.provider].model) || "openrouter/free";
      var math9Guide =
        "Bạn là gia sư Toán lớp 9 (chương trình KNTT/CTST/CD): hệ PT & BPT bậc nhất một/hai ẩn, căn bậc hai/căn bậc ba, " +
        "hệ thức lượng tam giác vuông, đường tròn & góc nội tiếp/tứ giác nội tiếp, hàm số y=ax^2, PT bậc hai & định lí Viète, " +
        "thống kê/xác suất, hình trụ/nón/cầu. Lưu ý: nếu là câu Đúng/Sai về hệ PT bậc nhất hai ẩn, chỉ Đúng khi TẤT CẢ PT đều bậc nhất hai ẩn.";

      var prompt = [
        math9Guide,
        "Trả về DUY NHẤT 1 object JSON hợp lệ:",
        '{"type":"choice","reason":"...","index":0,"answer":"A/B/C/D"}',
        "Lựa chọn:\n" + s1.choices.map(function (x) { return "[" + x.index + "] " + x.text; }).join("\n"),
        "Nội dung trang:\n" + s1.questionText
      ].join("\n\n");

      setStatus("Đang gọi " + cfg.provider + " (" + model + ")...");

      var endpoint = /\/chat\/completions$/i.test(base) ? base : base + "/chat/completions";
      var headers = { "Content-Type": "application/json", Authorization: "Bearer " + cfg.apiKey };
      if (cfg.provider === "openrouter") {
        headers["HTTP-Referer"] = "https://khanacademy.org";
        headers["X-Title"] = "KA AI V7.0.2";
      }

      postJsonXhr(endpoint, headers, JSON.stringify({
        model: model,
        temperature: 0,
        messages: [{ role: "user", content: prompt }]
      })).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status + " (" + model + ")");
        var data = JSON.parse(res.text);
        var raw = data && data.choices && data.choices[0] && data.choices[0].message ? safeStr(data.choices[0].message.content) : "";
        var match = raw.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("AI không trả về JSON");
        var ans = JSON.parse(match[0]);
        var s2 = scan();
        var idx = Number(ans.index);
        var ch = (isFinite(idx) && s2.choices[idx]) ? s2.choices[idx] : null;
        if (!ch) throw new Error("Không khớp đáp án");
        applyResult({ type: "choice", choice: ch, reason: safeStr(ans.reason) }, s2, cfg.provider + ":" + model);
      }).catch(function (err) {
        runAlgorithmFallback(err && err.message ? err.message : safeStr(err), s1);
      }).finally(function () {
        busy = false;
        elStart.disabled = false;
      });
    } catch (e) {
      runAlgorithmFallback(e && e.message ? e.message : safeStr(e), s1);
      busy = false;
      elStart.disabled = false;
    }
  });
})();
