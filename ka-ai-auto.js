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
    '<div id="ka-v6-header" style="cursor:grab;user-select:none;display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:bold;color:#38bdf8;">' +
      '<span title="Nhấn giữ để di chuyển">☰ KA AI V7.1.2</span>' +
      '<button id="ka-v6-hide" type="button" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;cursor:pointer;">Ẩn</button>' +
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
    '<div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:200px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V7.1.2.</div>';

  (document.body || document.documentElement).appendChild(panel);

  var elProvider = document.getElementById("ka-v6-provider");
  var elAiFields = document.getElementById("ka-v6-ai-fields");
  var elBase = document.getElementById("ka-v6-base");
  var elModel = document.getElementById("ka-v6-model");
  var elKey = document.getElementById("ka-v6-key");
  var elStart = document.getElementById("ka-v6-start");
  var elStatus = document.getElementById("ka-v6-status");
  var elHide = document.getElementById("ka-v6-hide");
  var elHeader = document.getElementById("ka-v6-header");

  var PRESETS = {
    openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/free" },
    groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
    gemini: { baseUrl: "https://generativelanguage.googleapis.com", model: "gemini-2.5-flash" },
    openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" }
  };

  var INVISIBLE_RE = /[\u200b-\u200f\u2060-\u2064\ufeff]/g;
  var SEP_RE = /\r?\n|\\n|\\\\|;|\u2028|\u2029|⏎|↵|¶|\|/;
  var CHOICE_TF_RE = /^(?:[A-E](?:[.):]\s*|\s*)|[○◯●□☐]\s*|\(\s*\)\s*)?(đúng|sai)\.?$/i;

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

  if (elHeader) {
    var isDragging = false;
    var startX = 0, startY = 0;
    var origLeft = 0, origTop = 0;

    elHeader.addEventListener("mousedown", function (e) {
      if (e.target && e.target.tagName === "BUTTON") return;
      isDragging = true;
      elHeader.style.cursor = "grabbing";
      var rect = panel.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      panel.style.left = origLeft + "px";
      panel.style.top = origTop + "px";
      try { document.body.style.userSelect = "none"; } catch (_) {}
    });

    window.addEventListener("mousemove", function (e) {
      if (!isDragging) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      var newX = Math.max(4, Math.min(window.innerWidth - panel.offsetWidth - 4, origLeft + dx));
      var newY = Math.max(4, Math.min(window.innerHeight - panel.offsetHeight - 4, origTop + dy));
      panel.style.left = newX + "px";
      panel.style.top = newY + "px";
    });

    window.addEventListener("mouseup", function () {
      if (isDragging) {
        isDragging = false;
        elHeader.style.cursor = "grab";
        try { document.body.style.userSelect = ""; } catch (_) {}
      }
    });

    elHeader.addEventListener("touchstart", function (e) {
      if (e.target && e.target.tagName === "BUTTON") return;
      if (!e.touches || !e.touches[0]) return;
      isDragging = true;
      var rect = panel.getBoundingClientRect();
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      origLeft = rect.left;
      origTop = rect.top;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      panel.style.left = origLeft + "px";
      panel.style.top = origTop + "px";
    }, { passive: true });

    window.addEventListener("touchmove", function (e) {
      if (!isDragging || !e.touches || !e.touches[0]) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      var newX = Math.max(4, Math.min(window.innerWidth - panel.offsetWidth - 4, origLeft + dx));
      var newY = Math.max(4, Math.min(window.innerHeight - panel.offsetHeight - 4, origTop + dy));
      panel.style.left = newX + "px";
      panel.style.top = newY + "px";
    }, { passive: true });

    window.addEventListener("touchend", function () {
      isDragging = false;
    });
  }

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
      var fracLines = queryAll(".frac-line", clone);
      for (var fl = 0; fl < fracLines.length; fl++) {
        fracLines[fl].textContent = " / ";
      }
      var sups = queryAll("sup, .msupsub", clone);
      for (var s = 0; s < sups.length; s++) {
        var supTxt = safeStr(sups[s].textContent).trim();
        if (supTxt) sups[s].textContent = "^" + supTxt;
      }
      var raw = "";
      try { raw = clone.innerText; } catch (_) {}
      if (!raw) {
        try { raw = clone.textContent; } catch (_) {}
      }
      return safeStr(raw).replace(INVISIBLE_RE, "").replace(/\s+/g, " ").trim();
    } catch (_) {
      return "";
    }
  }

  function isNoiseText(t) {
    var s = safeStr(t).replace(INVISIBLE_RE, "").trim();
    if (!s) return true;
    if (/^(nội dung liên quan|gợi ý|kiểm tra kết quả|kiểm tra lại|bỏ qua|thông báo sự cố|hãy chọn 1 đáp án:?|chọn tất cả đáp án đúng:?)$/i.test(s)) return true;
    if (/tuần liên tiếp có kỹ năng mới|đạt cấp độ thành thạo|bài luyện tập này bao gồm/i.test(s)) return true;
    if (/^cấp độ\s*\d+\s*\d+\s*\/\s*\d+\s*kỹ năng$/i.test(s)) return true;
    return false;
  }

  function findGraphBox() {
    var svgs = queryAll("svg").filter(function (svg) {
      if (panel.contains(svg)) return false;
      var r = rectOf(svg);
      return r.width >= 180 && r.height >= 180 && r.top > 50 && r.top < window.innerHeight * 1.2;
    });
    if (!svgs.length) return null;
    svgs.sort(function (a, b) {
      var ra = rectOf(a);
      var rb = rectOf(b);
      return (rb.width * rb.height) - (ra.width * ra.height);
    });
    return { svg: svgs[0], rect: rectOf(svgs[0]) };
  }

  function isChoiceCandidate(el, t, r, visible) {
    if (!t || t.length > 340 || isNoiseText(t)) return false;
    if (CHOICE_TF_RE.test(t)) return true;
    if (/^[A-E](?:[\s{⎧⎨⎩⎪⟦.]|[.):]|$)/.test(t) && r.width >= 120 && r.height >= 36 && r.height <= 300) {
      var hasSmallerChoiceChild = visible.some(function (o) {
        if (o === el || !el.contains(o)) return false;
        var or = rectOf(o);
        var ot = cleanText(o);
        return /^[A-E](?:[\s{⎧⎨⎩⎪⟦.]|[.):]|$)/.test(ot) && or.width >= 100 && or.height >= 32 && or.height < r.height - 2;
      });
      if (!hasSmallerChoiceChild) return true;
    }
    if (r.width >= Math.min(window.innerWidth * 0.45, 220) && r.height >= 40 && r.height <= 300) {
      var hasChildRow = visible.some(function (o) {
        if (o === el || !el.contains(o)) return false;
        var or = rectOf(o);
        return or.width >= Math.min(window.innerWidth * 0.45, 220) && or.height >= 36 && or.height < r.height - 3;
      });
      if (!hasChildRow) {
        return queryAll('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg', el).length > 0;
      }
    }
    return false;
  }

  function scan() {
    var maxScanBottom = window.innerHeight * 2.2;
    var visible = queryAll("body *").filter(function (el) {
      if (panel.contains(el)) return false;
      var r = rectOf(el);
      var st = styleOf(el);
      var op = parseFloat(st.opacity);
      return r.width >= 16 && r.height >= 16 && r.top <= maxScanBottom && st.display !== "none" && st.visibility !== "hidden" && (isNaN(op) || op > 0);
    });

    var inputs = visible
      .filter(function (el) {
        var r = rectOf(el);
        if (r.top < 45 || r.top > maxScanBottom) return false;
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
      if (qr.top >= 45 && qr.top < window.innerHeight * 0.85 && qr.height >= 16 && qr.height < 420) {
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
      if (kr.top >= 50 && kr.top < window.innerHeight * 0.85 && kr.width >= 12) {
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
        if (r.top < 50 || r.top > maxScanBottom) return false;
        var t = cleanText(el);
        return isChoiceCandidate(el, t, r, visible);
      })
      .sort(function (a, b) { return rectOf(a).top - rectOf(b).top || rectOf(a).left - rectOf(b).left; });

    var choices = [];
    for (var c = 0; c < rows.length; c++) {
      var cEl = rows[c];
      var cr = rectOf(cEl);
      var cText = cleanText(cEl);
      var cDup = false;
      for (var m = 0; m < choices.length; m++) {
        var sameSpot = Math.abs(choices[m].top - cr.top) < 14 && Math.abs(choices[m].left - cr.left) < 30;
        var sameText = choices[m].text === cText && Math.abs(choices[m].top - cr.top) < 28;
        if (sameSpot || sameText) {
          cDup = true;
          break;
        }
      }
      if (!cDup) {
        choices.push({
          index: choices.length,
          el: cEl,
          text: cText,
          x: Math.round(cr.left + cr.width / 2),
          y: Math.round(cr.top + cr.height / 2),
          top: cr.top,
          left: cr.left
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

  function normalizeMathStr(str) {
    return safeStr(str)
      .normalize("NFC")
      .replace(INVISIBLE_RE, "")
      .replace(/？/g, "?")
      .replace(/\u00a0/g, " ")
      .replace(/[²]/g, "^2")
      .replace(/[³]/g, "^3")
      .replace(/[−–—﹣－]/g, "-")
      .replace(/[×·⋅∙•]/g, "*")
      .replace(/[÷∕⁄]/g, "/")
      .replace(/(\d)\s*:\s*(\d)/g, "$1/$2")
      .replace(/(\d),(?=\d)/g, "$1.");
  }

  function cleanSingleEquation(eqRaw) {
    return normalizeMathStr(eqRaw)
      .replace(/\bbắt buộc\b/gi, " ")
      .replace(/^[\s{⎧⎨⎩⎪⟦•]+|[\s}⎫⎬⎭⎪⟧,.]+$/g, "")
      .replace(/^\((?:1|2|I|II)\)\s+(?=[^\s+\-*/^=])/, "")
      .replace(/[\s,.]+$/, "")
      .trim();
  }

  function hasNonLinearMark(str) {
    var s = normalizeMathStr(str).replace(/\s+/g, "");
    if (/\/[a-zA-Z(]|√|sqrt|\|[^|]*[xy][^|]*\|/.test(s)) return true;
    if (/[xy]\^(?:\(?\s*(?!1(?:\s*\)|$))[0-9])/i.test(s)) return true;
    if (/[xy][2-9]/i.test(s)) return true;
    if (/xy|yx/i.test(s)) return true;
    if (/(?:^|[^a-zA-Z])[a-wz](?:[^a-zA-Z]|$)/i.test(s)) return true;
    if (/\([^()]*[xy][^()]*\)\s*\([^()]*[xy][^()]*\)/i.test(s)) return true;
    return false;
  }

  function evalSimpleLinearExpr(expr) {
    var s = normalizeMathStr(expr).replace(/\s+/g, "");
    if (!s || hasNonLinearMark(s)) return null;

    var divBad = false;
    s = s.replace(/\(([^()]+)\)\/([+-]?\d+(?:\.\d+)?)/g, function (_, inner, divStr) {
      var d = Number(divStr);
      if (!isFinite(d) || Math.abs(d) < 1e-9) {
        divBad = true;
        return "";
      }
      var tks = inner.match(/[+-]?[^+-]+/g) || [];
      return tks.map(function (tk) {
        var mx = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^\(?1\)?)?$/i);
        if (mx) {
          var cx = mx[1] === "" || mx[1] === "+" ? 1 : mx[1] === "-" ? -1 : Number(mx[1]);
          return (cx / d) + "x";
        }
        var my = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^\(?1\)?)?$/i);
        if (my) {
          var cy = my[1] === "" || my[1] === "+" ? 1 : my[1] === "-" ? -1 : Number(my[1]);
          return (cy / d) + "y";
        }
        if (/[a-zA-Z]/.test(tk)) {
          divBad = true;
          return "";
        }
        var nc = Number(tk);
        if (!isFinite(nc)) {
          divBad = true;
          return "";
        }
        return String(nc / d);
      }).join("+").replace(/\+\-/g, "-");
    });

    if (divBad) return null;

    var guard = 0;
    while (/\([^()]+\)/.test(s) && guard++ < 10) {
      var bad = false;
      var before = s;
      s = s.replace(/([+-]?\d*(?:\.\d+)?)\(([^()]+)\)/g, function (_, kRaw, inner) {
        if (/[xy]/i.test(kRaw) && /[xy]/i.test(inner)) {
          bad = true;
          return "";
        }
        var k = kRaw === "" || kRaw === "+" ? 1 : kRaw === "-" ? -1 : Number(kRaw);
        if (!isFinite(k)) {
          bad = true;
          return "";
        }
        var tokens = inner.match(/[+-]?[^+-]+/g) || [];
        return tokens.map(function (tk) {
          var mX = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^\(?1\)?)?$/i);
          if (mX) {
            var cX = mX[1] === "" || mX[1] === "+" ? 1 : mX[1] === "-" ? -1 : Number(mX[1]);
            return (k * cX) + "x";
          }
          var mY = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^\(?1\)?)?$/i);
          if (mY) {
            var cY = mY[1] === "" || mY[1] === "+" ? 1 : mY[1] === "-" ? -1 : Number(mY[1]);
            return (k * cY) + "y";
          }
          if (/[a-zA-Z]/.test(tk)) {
            bad = true;
            return "";
          }
          var nC = Number(tk);
          if (!isFinite(nC)) {
            bad = true;
            return "";
          }
          return String(k * nC);
        }).join("+").replace(/\+\-/g, "-");
      });
      if (bad || s === before) return null;
    }

    if (/[()]/.test(s) || hasNonLinearMark(s)) return null;
    var tokens = s.match(/[+-]?[^+-]+/g) || [];
    if (!tokens.length) return null;
    var ax = 0, by = 0, num = 0;
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      var mX = tk.match(/^([+-]?\d*(?:\.\d+)?)x(?:\^\(?1\)?)?$/i);
      if (mX) {
        var cx = mX[1] === "" || mX[1] === "+" ? 1 : mX[1] === "-" ? -1 : Number(mX[1]);
        if (!isFinite(cx)) return null;
        ax += cx;
        continue;
      }
      var mY = tk.match(/^([+-]?\d*(?:\.\d+)?)y(?:\^\(?1\)?)?$/i);
      if (mY) {
        var cy = mY[1] === "" || mY[1] === "+" ? 1 : mY[1] === "-" ? -1 : Number(mY[1]);
        if (!isFinite(cy)) return null;
        by += cy;
        continue;
      }
      if (/[a-zA-Z]/.test(tk)) return null;
      var val = Number(tk);
      if (!isFinite(val)) return null;
      num += val;
    }
    return { ax: ax, by: by, num: num };
  }

  function parseCanonicalLinearEq(eqStr) {
    var raw = cleanSingleEquation(eqStr);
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

  function checkLinearTwoVarEq(eqStr) {
    var cleaned = cleanSingleEquation(eqStr);
    if (!cleaned || /[<>]/.test(cleaned)) {
      return { eq: cleaned, ok: false, certain: false, reason: "không phải đẳng thức hợp lệ" };
    }
    if (hasNonLinearMark(cleaned)) {
      return { eq: cleaned, ok: false, certain: true, reason: "có bậc cao / tích ẩn / ẩn ở mẫu hoặc căn" };
    }
    var parts = cleaned.split("=");
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      return { eq: cleaned, ok: false, certain: false, reason: "đẳng thức chưa đủ hai vế" };
    }
    var canon = parseCanonicalLinearEq(cleaned);
    if (!canon) {
      return { eq: cleaned, ok: false, certain: true, reason: "chứa ẩn khác x, y hoặc không bậc nhất hai ẩn" };
    }
    if (Math.abs(canon.a) <= 1e-9 && Math.abs(canon.b) <= 1e-9) {
      return { eq: cleaned, ok: false, certain: true, reason: "a và b đều bằng 0" };
    }
    return { eq: cleaned, ok: true, certain: true, reason: "bậc nhất hai ẩn" };
  }

  function isValidLinearTwoVarEq(eqStr) {
    return checkLinearTwoVarEq(eqStr).ok;
  }

  function parseLinear1VarExpr(exprStr) {
    var s = normalizeMathStr(exprStr).replace(/\s+/g, "");
    if (!s) return { a: 0, b: 0, varName: null };

    // Khai triển phân số dạng (y)/(5) hoặc y/5 hoặc (2y)/3
    s = s.replace(/(^|[+-])\(?([+-]?\d*(?:\.\d+)?[a-zA-Z])\)?\/\(?([+-]?\d+(?:\.\d+)?)\)?/g, function (_, sign, varPart, divStr) {
      var d = Number(divStr);
      if (!isFinite(d) || Math.abs(d) < 1e-9) return "";
      var m = varPart.match(/^([+-]?\d*(?:\.\d+)?)([a-zA-Z])$/);
      if (!m) return "";
      var c = m[1] === "" || m[1] === "+" ? 1 : m[1] === "-" ? -1 : Number(m[1]);
      if (sign === "-") c = -c;
      var val = c / d;
      return (val >= 0 ? "+" + val : String(val)) + m[2];
    });

    // Hỗ trợ trường hợp nếu text bị dính y5 (tức y/5 bị mất dấu / trong KaTeX)
    s = s.replace(/(^|[+-])([a-zA-Z])([2-9]|\d{2,})($|[+-])/g, function (_, sign, v, den, tail) {
      var d = Number(den);
      var c = (sign === "-" ? -1 : 1) / d;
      return (c >= 0 ? "+" + c : String(c)) + v + tail;
    });

    var tokens = s.match(/[+-]?[^+-]+/g) || [];
    var a = 0, b = 0, varName = null;
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      var mVar = tk.match(/^([+-]?\d*(?:\.\d+)?)([a-zA-Z])$/);
      if (mVar) {
        var caStr = mVar[1];
        var vn = mVar[2].toLowerCase();
        var ca = caStr === "" || caStr === "+" ? 1 : caStr === "-" ? -1 : Number(caStr);
        if (!isFinite(ca)) continue;
        if (!varName) varName = vn;
        if (varName === vn) a += ca;
        continue;
      }
      var mDiv = tk.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
      if (mDiv) {
        var n1 = Number(mDiv[1]), n2 = Number(mDiv[2]);
        if (isFinite(n1) && isFinite(n2) && Math.abs(n2) > 1e-9) {
          b += n1 / n2;
          continue;
        }
      }
      var num = Number(tk);
      if (isFinite(num)) {
        b += num;
      }
    }
    return { a: a, b: b, varName: varName };
  }

  function solveBPT1Var(normQ) {
    var rawText = normalizeMathStr(normQ)
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=");

    var segments = rawText.split("|");
    // Ưu tiên các phân đoạn ngắn và thuần toán học trước (không chứa chữ tiếng Việt dài)
    segments.sort(function (a, b) {
      var aHasViet = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(a);
      var bHasViet = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(b);
      if (aHasViet && !bHasViet) return 1;
      if (!aHasViet && bHasViet) return -1;
      return a.trim().length - b.trim().length;
    });
    segments.push(rawText);

    var bptRegex = /([0-9a-zA-Z\+\-\*\/\(\)\.\s]+)(<=|>=|<|>)([0-9a-zA-Z\+\-\*\/\(\)\.\s]+)/;

    var bptMatch = null;
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i].trim();
      if (!seg) continue;
      if (/chọn\s+tất\s+cả/i.test(seg) && !/(?:<=|>=|<|>)/.test(seg)) continue;
      var m = seg.match(bptRegex);
      if (m) {
        var testLeft = parseLinear1VarExpr(m[1]);
        var testRight = parseLinear1VarExpr(m[3]);
        var testVar = testLeft.varName || testRight.varName;
        if (testVar && Math.abs(testLeft.a - testRight.a) > 1e-9) {
          bptMatch = m;
          break;
        }
      }
    }

    if (!bptMatch) return null;

    var left = parseLinear1VarExpr(bptMatch[1]);
    var right = parseLinear1VarExpr(bptMatch[3]);
    var varName = (left.varName || right.varName).toLowerCase();
    var op = bptMatch[2];

    var A = left.a - right.a;
    var B = right.b - left.b;
    if (Math.abs(A) < 1e-9) return null;

    var threshold = B / A;
    var finalOp = op;
    if (A < 0) {
      finalOp = op === "<=" ? ">=" : op === ">=" ? "<=" : op === "<" ? ">" : "<";
    }

    return { varName: varName, op: finalOp, threshold: threshold };
  }

  function checkBPT(val, op, threshold) {
    if (op === "<=") return val <= threshold + 1e-9;
    if (op === ">=") return val >= threshold - 1e-9;
    if (op === "<")  return val <  threshold - 1e-9;
    if (op === ">")  return val >  threshold - 1e-9;
    return false;
  }

  function splitEquationsFromChunk(chunk) {
    var t = cleanSingleEquation(chunk).replace(/^[A-E](?:[\s{⎧⎨⎩⎪⟦.]|[.):])?/i, "");
    t = cleanSingleEquation(t);
    var tNoSp = t.replace(/\s+/g, "");
    var eqPositions = [];
    for (var i = 0; i < tNoSp.length; i++) {
      if (tNoSp[i] === "=") eqPositions.push(i);
    }
    if (eqPositions.length < 2) {
      return tNoSp.indexOf("=") !== -1 ? [tNoSp] : [];
    }

    var lhs1 = tNoSp.slice(0, eqPositions[0]).trim();
    var rhs2 = tNoSp.slice(eqPositions[eqPositions.length - 1] + 1).trim();
    var between = tNoSp.slice(eqPositions[0] + 1, eqPositions[eqPositions.length - 1]).trim();

    if (eqPositions.length > 2) {
      for (var e = 1; e < eqPositions.length; e++) {
        var eq1Str = tNoSp.slice(0, eqPositions[e]);
        var eq2Str = tNoSp.slice(eqPositions[e] + 1);
        if (isValidLinearTwoVarEq(eq1Str) && isValidLinearTwoVarEq(eq2Str)) {
          return [eq1Str, eq2Str];
        }
      }
    }

    var depth = 0;
    var splits = [];
    for (var idx = 1; idx < between.length; idx++) {
      var ch = between[idx];
      if (ch === "(") {
        depth++;
      } else if (ch === ")") {
        depth--;
      } else if (depth === 0) {
        var prevCh = between[idx - 1];
        if (ch === "+" || ch === "-") {
          if (!/[eE]/.test(prevCh)) {
            splits.push(idx);
          }
        } else if (prevCh === ")" && /[0-9a-zA-Z(]/.test(ch)) {
          splits.push(idx);
        } else if (/[0-9]/.test(prevCh) && /[a-zA-Z(]/.test(ch)) {
          splits.push(idx);
        }
      }
    }

    for (var s1 = 0; s1 < splits.length; s1++) {
      var sp = splits[s1];
      var rhs1 = between.slice(0, sp).trim();
      var lhs2 = between.slice(sp).trim();
      if (!rhs1 || !lhs2) continue;
      var candidate1 = lhs1 + "=" + rhs1;
      var candidate2 = lhs2 + "=" + rhs2;
      if (isValidLinearTwoVarEq(candidate1) && isValidLinearTwoVarEq(candidate2)) {
        return [candidate1, candidate2];
      }
    }

    for (var s2 = 0; s2 < splits.length; s2++) {
      var sp2 = splits[s2];
      var r1 = between.slice(0, sp2).trim();
      var l2 = between.slice(sp2).trim();
      if (r1 && l2 && !/[+\-*/=(]$/.test(r1) && !/^[*/)=]/.test(l2)) {
        return [lhs1 + "=" + r1, l2 + "=" + rhs2];
      }
    }

    return [tNoSp];
  }

  function extractEquationsFromText(text) {
    var t = normalizeMathStr(text);
    var blockMatch = t.match(/⟦([\s\S]*?)⟧/);
    var source = blockMatch ? blockMatch[1] : t;
    source = source.replace(/(?:hãy chọn 1 đáp án|bắt buộc|kiểm tra kết quả)[\s\S]*$/i, "");
    var parts = source.split(SEP_RE);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var seg = cleanSingleEquation(parts[i]);
      if (!seg || seg.indexOf("=") === -1) continue;
      seg = seg.replace(/^.*?(?=(?:[A-E]\s*)?(?:\([12III]+\)\s*)?[+-]?\d*(?:\.\d+)?[xy]|[+-]?\d*(?:\.\d+)?\s*\()/i, "").trim();
      var splitList = splitEquationsFromChunk(seg);
      for (var s = 0; s < splitList.length; s++) {
        out.push(splitList[s]);
      }
    }
    return out;
  }

  function findChoiceByLabel(choices, targetLabel) {
    var target = safeStr(targetLabel).toLowerCase();
    for (var i = 0; i < choices.length; i++) {
      var txt = safeStr(choices[i].text).replace(INVISIBLE_RE, "").trim();
      var m = CHOICE_TF_RE.exec(txt);
      if (m && m[1].toLowerCase() === target) return choices[i];
    }
    return null;
  }

  function solveByAlgorithm(s) {
    if (!s || !s.questionText) return null;
    var normQ = normalizeMathStr(s.questionText);

    if (/hệ\s+(?:phương trình|pt)\s+(?:sau(?: đây)?|dưới đây)\s+có\s+(?:phải\s+)?là\s+(?:một\s+)?hệ\s+(?:gồm\s+)?(?:hai|2)\s+(?:phương trình|pt)\s+bậc nhất\s+(?:hai|2)\s+ẩn\s+(?:hay\s+)?không/i.test(normQ) && s.choices.length >= 2) {
      var choiceTrue = findChoiceByLabel(s.choices, "đúng");
      var choiceFalse = findChoiceByLabel(s.choices, "sai");
      if (choiceTrue && choiceFalse) {
        var sysEqs = extractEquationsFromText(normQ);
        var checks = sysEqs.map(checkLinearTwoVarEq);
        var anyCertainBad = checks.some(function (c) { return !c.ok && c.certain; });
        if (anyCertainBad) {
          return { type: "choice", choice: choiceFalse, reason: "[Toán 9 - Hệ PT] Có PT vi phạm điều kiện bậc nhất hai ẩn -> Sai." };
        }
        if (sysEqs.length >= 2 && checks.every(function (c) { return c.ok && c.certain; })) {
          return { type: "choice", choice: choiceTrue, reason: "[Toán 9 - Hệ PT] Cả hai PT đều bậc nhất hai ẩn -> Đúng." };
        }
      }
    }

    if (/hệ\s+nào\s+(?:sau(?: đây)?|dưới đây)\s+là\s+hệ\s+(?:gồm\s+)?(?:hai|2)\s+(?:phương trình|pt)\s+bậc nhất\s+(?:hai|2)\s+ẩn/i.test(normQ) && s.choices.length >= 2) {
      var validHits = [];
      for (var idx = 0; idx < s.choices.length; idx++) {
        var ch = s.choices[idx];
        var eqs = splitEquationsFromChunk(ch.text);
        if (eqs.length >= 2 && eqs.every(isValidLinearTwoVarEq)) {
          validHits.push({ choice: ch, eqs: eqs });
        }
      }
      if (validHits.length === 1) {
        return { type: "choice", choice: validHits[0].choice, reason: "[Toán 9 - Hệ PT] Hệ hợp lệ: " + validHits[0].eqs.join(" ; ") + "." };
      }
    }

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
              var ct = normalizeMathStr(s.choices[p].text);
              if (ct.indexOf(sx) !== -1 && ct.indexOf(sy) !== -1) {
                return { type: "choice", choice: s.choices[p], reason: "[Toán 9 - Hệ PT] Khớp (" + sx + "; " + sy + ")." };
              }
            }
          }
        }
      }
    }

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

    var linOneMatch = normQ.match(/([+-]?\d*(?:\.\d+)?)x\s*([+-]\s*\d*(?:\.\d+)?)\s*=\s*([+-]?\d+(?:\.\d+)?)/i);
    if (s.inputs.length === 1 && linOneMatch && !/y/i.test(normQ)) {
      var la = linOneMatch[1] === "" || linOneMatch[1] === "+" ? 1 : linOneMatch[1] === "-" ? -1 : Number(linOneMatch[1]);
      var lb = Number(safeStr(linOneMatch[2]).replace(/\s+/g, ""));
      var lc = Number(linOneMatch[3]);
      if (isFinite(la) && isFinite(lb) && isFinite(lc) && Math.abs(la) > 1e-9) {
        var xSol = fmtNum((lc - lb) / la);
        return { type: "input", values: [xSol], reason: "[Toán 9 - PT 1 ẩn] x = " + xSol + "." };
      }
    }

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

    if (/bất\s*phương\s*trình|bpt/i.test(normQ) || /(?:<=|>=|<|>|≤|≥)/.test(normQ)) {
      var bptInfo = solveBPT1Var(normQ);
      if (bptInfo && s.choices.length >= 1) {
        var matched = [];
        var mismatched = [];
        for (var bi = 0; bi < s.choices.length; bi++) {
          var bch = s.choices[bi];
          var bchText = normalizeMathStr(bch.text).replace(/\s+/g, "");
          var cleanChoice = bchText;
          if (new RegExp("^[A-E]" + bptInfo.varName + "=", "i").test(cleanChoice)) {
            cleanChoice = cleanChoice.slice(1);
          } else if (/^[A-E][.):]/.test(cleanChoice)) {
            cleanChoice = cleanChoice.replace(/^[A-E][.):]/, "");
          }
          var valMatch = cleanChoice.match(new RegExp("^" + bptInfo.varName + "=([+-]?\\d+(?:\\.\\d+)?)$", "i"));
          if (valMatch) {
            var testVal = Number(valMatch[1]);
            if (isFinite(testVal) && checkBPT(testVal, bptInfo.op, bptInfo.threshold)) {
              matched.push(bch);
            } else {
              mismatched.push(bch);
            }
          }
        }
        if (matched.length > 0) {
          var opStr = bptInfo.op === "<=" ? "≤" : bptInfo.op === ">=" ? "≥" : bptInfo.op;
          return {
            type: "multi-choice",
            choices: matched,
            reason: "[Toán - BPT] " + bptInfo.varName + " " + opStr + " " + fmtNum(bptInfo.threshold) + " → chọn: " + matched.map(function (c) { return safeStr(c.text).slice(0, 15); }).join(", ") + "."
          };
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

    if (resObj.type === "multi-choice") {
      var picks = Array.isArray(resObj.choices) ? resObj.choices : [];
      if (!picks.length) throw new Error("Không có đáp án nào thỏa mãn");
      var lastPt = { x: 0, y: 0 };
      for (var mc = 0; mc < picks.length; mc++) {
        var mpick = picks[mc];
        if (!mpick) continue;
        lastPt = clickEl(mpick.el, mpick.x, mpick.y);
      }
      var pickLabels = picks.map(function (p) { return safeStr(p.text).slice(0, 20); }).join(", ");
      setStatus("Đã chọn [multi]: " + pickLabels + " (" + lastPt.x + ", " + lastPt.y + ") [" + labelText + "]\n" + safeStr(resObj.reason));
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
    var sampleQ = curSnap && curSnap.questionText ? safeStr(curSnap.questionText).slice(0, 220) : "";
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
            "Đề quét được: " + safeStr(s1.questionText).slice(0, 220)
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
        "hệ thức lượng tam giác vuông, đường tròn & góc nội tiếp/tứ giác nội tiếp, hàm số y=ax^2, PT bậc hai & định lí Viète.";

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
        headers["X-Title"] = "KA AI V7.1.2";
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
