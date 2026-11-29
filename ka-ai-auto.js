(function () {
  var OLD = document.getElementById("ka-ai-panel-v6");
  if (OLD && OLD.parentNode) OLD.parentNode.removeChild(OLD);

  var STORAGE_KEY = "KA_AI_CONFIG_V1";
  var DEFAULT_CFG = {
    provider: "openrouter",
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
      "<span>KA AI V6.8.6</span>" +
      '<button id="ka-v6-hide" type="button" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>' +
    "</div>" +
    '<select id="ka-v6-provider" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;">' +
      '<option value="openrouter">OpenRouter</option>' +
      '<option value="groq">Groq (OpenAI API)</option>' +
      '<option value="gemini">Gemini</option>' +
      '<option value="openai">OpenAI / Custom</option>' +
    "</select>" +
    '<input id="ka-v6-base" type="text" placeholder="Base URL" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;margin-bottom:5px;font-size:11px;" />' +
    '<input id="ka-v6-model" type="text" placeholder="Model" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;" />' +
    '<input id="ka-v6-key" type="password" placeholder="API Key" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />' +
    '<button id="ka-v6-start" type="button" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>' +
    '<div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:195px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V6.8.6.</div>';

  (document.body || document.documentElement).appendChild(panel);

  var elProvider = document.getElementById("ka-v6-provider");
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
    try {
      return toArr(ctx.querySelectorAll(sel));
    } catch (_) {
      return [];
    }
  }

  function rectOf(el) {
    try {
      return el.getBoundingClientRect();
    } catch (_) {
      return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
    }
  }

  function styleOf(el) {
    try {
      return window.getComputedStyle(el);
    } catch (_) {
      return { display: "block", visibility: "visible", opacity: "1" };
    }
  }

  elProvider.value = PRESETS[cfg.provider] ? cfg.provider : "openrouter";
  elBase.value = safeStr(cfg.baseUrl).replace(/[\[\]()]/g, "");
  elModel.value = safeStr(cfg.model);
  elKey.value = safeStr(cfg.apiKey);

  function setStatus(msg) {
    if (elStatus) elStatus.textContent = safeStr(msg);
  }

  function saveCfg() {
    cfg.provider = safeStr(elProvider.value) || "openrouter";
    cfg.baseUrl = safeStr(elBase.value).trim().replace(/[\[\]()]/g, "");
    cfg.model = safeStr(elModel.value).trim();
    cfg.apiKey = safeStr(elKey.value).trim();
    elBase.value = cfg.baseUrl;
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch (_) {}
  }

  elProvider.addEventListener("change", function () {
    var p = PRESETS[elProvider.value];
    if (p) {
      elBase.value = p.baseUrl;
      if (!safeStr(elModel.value).trim()) elModel.value = p.model;
    }
    saveCfg();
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
      xhr.onerror = function () {
        reject(new Error("Lỗi kết nối mạng"));
      };
      xhr.ontimeout = function () {
        reject(new Error("Timeout"));
      };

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
      if (!dup) {
        uniqueInputs.push({ index: uniqueInputs.length, el: el, x: cx, y: cy });
      }
    }

    var qParts = [];
    for (var q = 0; q < visible.length; q++) {
      var qEl = visible[q];
      var qr = rectOf(qEl);
      if (qr.top >= 65 && qr.top < window.innerHeight * 0.85 && qr.height >= 16 && qr.height < 180) {
        var qt = cleanText(qEl);
        if (qt && qt.length < 320 && !isNoiseText(qt) && qParts.indexOf(qt) === -1) {
          qParts.push(qt);
        }
      }
    }
    var questionText = qParts.join(" | ").slice(0, 2600);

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
      .sort(function (a, b) {
        return rectOf(a).top - rectOf(b).top;
      });

    var choices = [];
    for (var c = 0; c < rows.length; c++) {
      var cEl = rows[c];
      var cr = rectOf(cEl);
      var cDup = false;
      for (var k = 0; k < choices.length; k++) {
        if (Math.abs(choices[k].top - cr.top) < 12) {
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

  function parseLinearEq(str) {
    var norm = safeStr(str).replace(/−/g, "-").replace(/\s+/g, "").replace(/,/g, ".");
    var m = norm.match(/([+-]?\d*(?:\.\d+)?)x([+-]\d*(?:\.\d+)?)y=([+-]?\d+(?:\.\d+)?)/i);
    if (!m) return null;
    var parseCoeff = function (s) {
      if (!s || s === "+") return 1;
      if (s === "-") return -1;
      var n = Number(s);
      return isFinite(n) ? n : NaN;
    };
    var a = parseCoeff(m[1]);
    var b = parseCoeff(m[2]);
    var c = Number(m[3]);
    if (!isFinite(a) || !isFinite(b) || !isFinite(c)) return null;
    return { a: a, b: b, c: c };
  }

  function isValidLinearTwoVar(eqStr) {
    var s = safeStr(eqStr).replace(/−/g, "-").replace(/\s+/g, "");
    if (/\/x|\/y|√|sqrt|\^2|x\^|y\^|xy/i.test(s)) return false;
    var eq = parseLinearEq(s);
    if (!eq) return false;
    return Math.abs(eq.a) > 1e-9 || Math.abs(eq.b) > 1e-9;
  }

  function solveByAlgorithm(s) {
    if (!s || !s.questionText) return null;

    if (/hệ.*phương trình bậc nhất hai ẩn/i.test(s.questionText) && s.choices.length >= 2) {
      for (var idx = 0; idx < s.choices.length; idx++) {
        var ch = s.choices[idx];
        var cleaned = safeStr(ch.text).replace(/^[A-E]\s*/i, "").replace(/,/g, ".");
        var eqs = [];
        for (var i = 0; i < cleaned.length; i++) {
          var matchEq = cleaned.slice(i).match(/^([+-]?\d*(?:\.\d+)?x[+-]\d*(?:\.\d+)?y=[+-]?\d+(?:\.\d+)?)/i);
          if (matchEq) {
            eqs.push(matchEq[1]);
            i += matchEq[1].length - 1;
          }
        }
        if (eqs.length >= 2 && eqs.every(isValidLinearTwoVar)) {
          return {
            type: "choice",
            choice: ch,
            reason: "[Thuật toán] " + eqs[0] + " và " + eqs[1] + " đều hợp lệ."
          };
        }
      }
    }

    var normQ = safeStr(s.questionText).replace(/−/g, "-");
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
          var yAns = (c - a * xVal) / b;
          var fmtY = Math.floor(yAns) === yAns ? safeStr(yAns) : safeStr(Math.round(yAns * 1000) / 1000);
          return { type: "input", values: [fmtY], reason: "[Thuật toán] Thay x = " + xVal + " được y = " + fmtY + "." };
        }
        if (yVal !== null && xVal === null && Math.abs(a) > 1e-9) {
          var xAns = (c - b * yVal) / a;
          var fmtX = Math.floor(xAns) === xAns ? safeStr(xAns) : safeStr(Math.round(xAns * 1000) / 1000);
          return { type: "input", values: [fmtX], reason: "[Thuật toán] Thay y = " + yVal + " được x = " + fmtX + "." };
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
        return {
          type: "graph",
          points: pts,
          reason: "[Thuật toán] (" + pts[0].x + "; " + pts[0].y + ") và (" + pts[1].x + "; " + pts[1].y + ")."
        };
      }
    }

    return null;
  }

  function pickChoice(choices, ans) {
    if (!choices || !choices.length || !ans) return null;
    var rawAns = safeStr(ans.answer).trim();
    var letterMatch =
      rawAns.match(/^[A-E]\b/i) ||
      safeStr(ans.reason).match(/đáp án(?:\s+đúng)?\s*(?:là)?\s*[:\-]?\s*([A-E])\b/i) ||
      safeStr(ans.reason).match(/\bchọn\s+([A-E])\b/i);

    if (letterMatch) {
      var ch = letterMatch[1].toUpperCase();
      var byLetter = choices.find(function (c) {
        return new RegExp("^" + ch + "\\b", "i").test(safeStr(c.text).trim());
      });
      if (byLetter) return byLetter;
      var letterMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };
      if (letterMap[ch] !== undefined && choices[letterMap[ch]]) return choices[letterMap[ch]];
    }

    if (rawAns) {
      var low = rawAns.toLowerCase().replace(/\s+/g, " ");
      var exact = choices.find(function (c) {
        return safeStr(c.text).toLowerCase().replace(/\s+/g, " ").indexOf(low) !== -1;
      });
      if (exact) return exact;
    }

    var idx = Number(ans.index);
    if (Math.floor(idx) === idx && idx >= 0 && idx < choices.length) return choices[idx];
    return null;
  }

  async function callApi(c, prompt) {
    if (!c.apiKey) throw new Error("Chưa nhập API Key");
    if (!c.baseUrl) throw new Error("Chưa nhập Base URL");

    var base = safeStr(c.baseUrl).replace(/\/+$/, "");
    var model = safeStr(c.model) || (PRESETS[c.provider] && PRESETS[c.provider].model) || "openrouter/free";

    if (c.provider === "gemini") {
      var url = base + "/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(c.apiKey);
      var bodyStr = JSON.stringify({ contents: [{ parts: [{ text: safeStr(prompt) }] }] });
      var res = await postJsonXhr(url, { "Content-Type": "application/json" }, bodyStr);
      if (!res.ok) throw new Error("HTTP " + res.status + " (" + model + ")");
      var data = JSON.parse(res.text);
      var textOut = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0]
        ? data.candidates[0].content.parts[0].text
        : "";
      return { raw: safeStr(textOut), label: "gemini:" + model };
    }

    var endpoint = /\/chat\/completions$/i.test(base) ? base : base + "/chat/completions";
    var headers = { "Content-Type": "application/json", Authorization: "Bearer " + c.apiKey };
    if (c.provider === "openrouter") {
      var orig = "";
      try { orig = window.location && window.location.origin ? safeStr(window.location.origin) : ""; } catch (_) {}
      headers["HTTP-Referer"] = orig || "https://khanacademy.org";
      headers["X-Title"] = "KA AI V6.8.6";
    }
    var reqBody = JSON.stringify({
      model: model,
      temperature: 0,
      messages: [{ role: "user", content: safeStr(prompt) }]
    });
    var chatRes = await postJsonXhr(endpoint, headers, reqBody);
    if (!chatRes.ok) throw new Error("HTTP " + chatRes.status + " (" + model + ")");
    var chatData;
    try { chatData = JSON.parse(chatRes.text); } catch (_) { throw new Error("Phản hồi không phải JSON"); }
    var msgOut = chatData && chatData.choices && chatData.choices[0] && chatData.choices[0].message
      ? chatData.choices[0].message.content
      : "";
    return { raw: safeStr(msgOut), label: c.provider + ":" + model };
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
      var pick = resObj.choice || pickChoice(s2.choices, resObj);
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
    try {
      algoRes = solveByAlgorithm(curSnap);
    } catch (_) {
      algoRes = null;
    }
    if (algoRes) {
      try {
        applyResult(algoRes, curSnap, "fallback-algorithm");
        return true;
      } catch (_) {}
    }
    var sampleQ = curSnap && curSnap.questionText ? safeStr(curSnap.questionText).slice(0, 110) : "";
    setStatus(
      "Đã xảy ra sự cố khi đang tính thuật toán\n\nLỗi AI: " + safeStr(aiErrMsg) +
      (sampleQ ? "\nĐề quét được: " + sampleQ : "")
    );
    return false;
  }

  var busy = false;
  elStart.addEventListener("click", async function () {
    if (busy) return;
    busy = true;
    elStart.disabled = true;
    saveCfg();
    var s1 = null;
    try {
      setStatus("Đang quét câu hỏi...");
      s1 = scan();

      var modeHint = s1.isGraph
        ? 'Trả về JSON: {"type":"graph","reason":"...","points":[{"x":0,"y":6},{"x":4,"y":0}]}.'
        : s1.inputs.length > 0
          ? 'Trả về JSON: {"type":"input","reason":"...","values":["..."]}. Cặp (x; y): x trước, y sau.'
          : 'Trả về JSON: {"type":"choice","reason":"...","index":0,"answer":"A/B/C/D"}.';

      var choiceLines = s1.choices.map(function (x) { return "[" + x.index + "] " + x.text; }).join("\n");
      var prompt = [
        modeHint,
        "Trả về DUY NHẤT 1 object JSON hợp lệ:",
        "Số ô nhập: " + s1.inputs.length,
        "Lựa chọn:\n" + choiceLines,
        "Nội dung trang:\n" + s1.questionText
      ].join("\n\n");

      setStatus("Đang gọi " + cfg.provider + " (" + cfg.model + ")...");
      var apiRes = await callApi(cfg, prompt);
      var match = safeStr(apiRes.raw).match(/\{[\s\S]*\}/);
      if (!match) throw new Error("AI không trả về JSON");
      var ans = JSON.parse(match[0]);
      applyResult(ans, scan(), apiRes.label);
    } catch (e) {
      var aiErrMsg = e && e.message ? safeStr(e.message) : safeStr(e);
      runAlgorithmFallback(aiErrMsg, s1);
    } finally {
      busy = false;
      elStart.disabled = false;
    }
  });
})();
