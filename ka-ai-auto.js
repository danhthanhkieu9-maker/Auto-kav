(function () {
  const OLD = document.getElementById("ka-ai-panel-v6");
  if (OLD) OLD.remove();

  const STORAGE_KEY = "KA_AI_CONFIG_V1";
  const DEFAULT_CFG = {
    provider: "openrouter",
    apiKey: "",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openrouter/free"
  };

  let cfg = Object.assign({}, DEFAULT_CFG);
  try {
    cfg = Object.assign({}, DEFAULT_CFG, JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"));
  } catch (_) {}

  const panel = document.createElement("div");
  panel.id = "ka-ai-panel-v6";
  panel.style.cssText =
    "position:fixed;top:60px;right:8px;z-index:2147483647;width:255px;background:#0f172a;color:#f8fafc;border:2px solid #38bdf8;border-radius:10px;padding:8px;font-family:sans-serif;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.65)";

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:bold;color:#38bdf8;">
      <span>KA AI V6.8 HYBRID</span>
      <button id="ka-v6-hide" type="button" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>
    </div>
    <select id="ka-v6-provider" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;">
      <option value="openrouter">OpenRouter</option>
      <option value="groq">Groq (OpenAI API)</option>
      <option value="gemini">Gemini</option>
      <option value="openai">OpenAI / Custom</option>
    </select>
    <input id="ka-v6-base" type="text" placeholder="Base URL" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;margin-bottom:5px;font-size:11px;" />
    <input id="ka-v6-model" type="text" placeholder="Model" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;" />
    <input id="ka-v6-key" type="password" placeholder="API Key" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />
    <button id="ka-v6-start" type="button" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>
    <div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:180px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V6.8.</div>
  `;

  (document.body || document.documentElement).appendChild(panel);

  const elProvider = document.getElementById("ka-v6-provider");
  const elBase = document.getElementById("ka-v6-base");
  const elModel = document.getElementById("ka-v6-model");
  const elKey = document.getElementById("ka-v6-key");
  const elStart = document.getElementById("ka-v6-start");
  const elStatus = document.getElementById("ka-v6-status");
  const elHide = document.getElementById("ka-v6-hide");

  const PRESETS = {
    openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openrouter/free" },
    groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
    gemini: { baseUrl: "https://generativelanguage.googleapis.com", model: "gemini-2.5-flash" },
    openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" }
  };

  elProvider.value = PRESETS[cfg.provider] ? cfg.provider : "openrouter";
  elBase.value = (cfg.baseUrl || "").replace(/[\[\]()]/g, "");
  elModel.value = cfg.model || "";
  elKey.value = cfg.apiKey || "";

  function setStatus(msg) {
    elStatus.textContent = String(msg);
  }

  function saveCfg() {
    cfg = {
      provider: elProvider.value,
      baseUrl: elBase.value.trim().replace(/[\[\]()]/g, ""),
      model: elModel.value.trim(),
      apiKey: elKey.value.trim()
    };
    elBase.value = cfg.baseUrl;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  }

  elProvider.addEventListener("change", () => {
    const p = PRESETS[elProvider.value];
    if (p) {
      elBase.value = p.baseUrl;
      if (!elModel.value.trim()) elModel.value = p.model;
    }
    saveCfg();
  });

  [elBase, elModel, elKey].forEach((inp) => {
    inp.addEventListener("change", saveCfg);
    inp.addEventListener("blur", saveCfg);
  });

  elHide.addEventListener("click", () => {
    panel.style.display = "none";
  });

  async function fetchTimeout(url, opts = {}, ms = 7500) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const id = setTimeout(() => { if (ctrl) ctrl.abort(); }, ms);
    try {
      const p = fetch(url, ctrl ? Object.assign({}, opts, { signal: ctrl.signal }) : opts);
      const t = new Promise((_, rej) => setTimeout(() => rej(new Error("Timeout")), ms));
      return await Promise.race([p, t]);
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("Timeout");
      throw e;
    } finally {
      clearTimeout(id);
    }
  }

  function cleanText(el) {
    if (!el) return "";
    const clone = el.cloneNode(true);
    clone.querySelectorAll(".katex-mathml").forEach((n) => n.remove());
    return (clone.innerText || clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  function findGraphBox() {
    const svgs = Array.from(document.querySelectorAll("svg")).filter((svg) => {
      if (panel.contains(svg)) return false;
      const r = svg.getBoundingClientRect();
      return r.width >= 180 && r.height >= 180 && r.top > 50 && r.top < window.innerHeight * 0.9;
    });
    if (!svgs.length) return null;
    svgs.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return (rb.width * rb.height) - (ra.width * ra.height);
    });
    return { svg: svgs[0], rect: svgs[0].getBoundingClientRect() };
  }

  function scan() {
    const visible = Array.from(document.querySelectorAll("body *")).filter((el) => {
      if (panel.contains(el)) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width >= 16 && r.height >= 16 && s.display !== "none" && s.visibility !== "hidden" && parseFloat(s.opacity) > 0;
    });

    const inputs = visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < 55 || r.top > window.innerHeight * 0.9) return false;
        if (el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]')) {
          return true;
        }
        const role = (el.getAttribute("role") || "").toLowerCase();
        const aria = (el.getAttribute("aria-label") || "").toLowerCase();
        return (role === "textbox" || role === "spinbutton" || /answer|input|đáp án|nhập/i.test(aria)) && r.width >= 24 && r.height >= 20 && r.height <= 90;
      })
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);

    const uniqueInputs = [];
    inputs.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dup = uniqueInputs.some((u) => Math.abs(u.x - (r.left + r.width / 2)) < 12 && Math.abs(u.y - (r.top + r.height / 2)) < 12);
      if (!dup) {
        uniqueInputs.push({
          index: uniqueInputs.length,
          el,
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2)
        });
      }
    });

    const questionText = visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 65 && r.top < window.innerHeight * 0.85 && r.height >= 16 && r.height < 180;
      })
      .map(cleanText)
      .filter((t, i, a) => t && t.length < 320 && !/^(nội dung liên quan|gợi ý|kiểm tra kết quả|kiểm tra lại|bỏ qua|thông báo sự cố|hãy chọn 1 đáp án:?)$/i.test(t) && a.indexOf(t) === i)
      .join(" | ")
      .slice(0, 2600);

    const isGraph = Boolean(findGraphBox()) && /vẽ đường thẳng|biểu diễn|đồ thị|mặt phẳng tọa độ/i.test(questionText);

    const rows = isGraph ? [] : visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < 65 || r.top > window.innerHeight * 0.92) return false;
        if (r.width < window.innerWidth * 0.55 || r.height < 36 || r.height > 210) return false;
        const t = cleanText(el);
        if (!t || t.length > 300) return false;
        if (/^(bỏ qua|kiểm tra kết quả|kiểm tra lại|gợi ý|tiếp theo|ẩn|bắt đầu|nội dung liên quan|thông báo sự cố)/i.test(t)) return false;
        const hasChildRow = visible.some((o) => {
          if (o === el || !el.contains(o)) return false;
          const or = o.getBoundingClientRect();
          return or.width >= window.innerWidth * 0.5 && or.height >= 34 && or.height < r.height - 3;
        });
        if (hasChildRow) return false;
        return /^[A-E]\b/.test(t) || Boolean(el.querySelector('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg'));
      })
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

    const choices = [];
    rows.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dup = choices.some((c) => Math.abs(c.top - r.top) < 12);
      if (!dup) {
        choices.push({
          index: choices.length,
          el,
          text: cleanText(el),
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2),
          top: r.top
        });
      }
    });

    return { questionText, choices, inputs: uniqueInputs, isGraph };
  }

  function clickEl(el, x, y) {
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "instant", block: "center" });
    const r = el ? el.getBoundingClientRect() : null;
    const cx = r ? Math.round(r.left + r.width / 2) : x;
    const cy = r ? Math.round(r.top + r.height / 2) : y;
    const inner = el && el.querySelector ? el.querySelector('button, [role="radio"], [role="checkbox"], input, textarea, [contenteditable="true"], label') : null;
    const target = inner || document.elementFromPoint(cx, cy) || el;
    const ev = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy };
    if (window.PointerEvent) {
      target.dispatchEvent(new PointerEvent("pointerdown", ev));
      target.dispatchEvent(new PointerEvent("pointerup", ev));
    }
    target.dispatchEvent(new MouseEvent("mousedown", ev));
    target.dispatchEvent(new MouseEvent("mouseup", ev));
    target.dispatchEvent(new MouseEvent("click", ev));
    if (typeof target.click === "function") target.click();
    return { x: cx, y: cy, target };
  }

  function fillEl(el, val) {
    const target = el.matches('input, textarea, [contenteditable="true"]')
      ? el
      : (el.querySelector && el.querySelector('input, textarea, [contenteditable="true"]')) || el;
    target.focus();
    const str = String(val);
    if (target.isContentEditable) {
      target.textContent = str;
    } else {
      const proto = target.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(target, str);
      else target.value = str;
    }
    target.dispatchEvent(new InputEvent("input", { bubbles: true, data: str, inputType: "insertText" }));
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
  }

  function parseLinearEq(str) {
    const norm = String(str || "")
      .replace(/−/g, "-")
      .replace(/\s+/g, "")
      .replace(/,/g, ".");
    const m = norm.match(/([+-]?\d*(?:\.\d+)?)x([+-]\d*(?:\.\d+)?)y=([+-]?\d+(?:\.\d+)?)/i);
    if (!m) return null;
    const parseCoeff = (s, signFallback) => {
      if (!s || s === "+") return 1;
      if (s === "-") return -1;
      const n = Number(s);
      return Number.isFinite(n) ? n : signFallback;
    };
    const a = parseCoeff(m[1], NaN);
    const b = parseCoeff(m[2], NaN);
    const c = Number(m[3]);
    if (![a, b, c].every(Number.isFinite)) return null;
    return { a, b, c };
  }

  function isValidLinearTwoVar(eqStr) {
    const s = String(eqStr || "").replace(/−/g, "-").replace(/\s+/g, "");
    if (/\/x|\/y|√|sqrt|\^2|x\^|y\^|xy/i.test(s)) return false;
    const eq = parseLinearEq(s);
    if (!eq) return false;
    return Math.abs(eq.a) > 1e-9 || Math.abs(eq.b) > 1e-9;
  }

  function solveByAlgorithm(s) {
    // 1. Nhận diện hệ hai phương trình bậc nhất hai ẩn
    if (/hệ.*phương trình bậc nhất hai ẩn/i.test(s.questionText) && s.choices.length >= 2) {
      for (const ch of s.choices) {
        const cleaned = ch.text.replace(/^[A-E]\s*/i, "").replace(/,/g, ".");
        const parts = cleaned.split(/(?=[+-]?\d*(?:\.\d+)?x|[+-]?\d*(?:\.\d+)?y|0x)/i);
        const eqs = [];
        for (let i = 0; i < cleaned.length; i++) {
          const sub = cleaned.slice(i);
          const matchEq = sub.match(/^([+-]?\d*(?:\.\d+)?x[+-]\d*(?:\.\d+)?y=[+-]?\d+(?:\.\d+)?)/i);
          if (matchEq) {
            eqs.push(matchEq[1]);
            i += matchEq[1].length - 1;
          }
        }
        if (eqs.length >= 2 && eqs.every(isValidLinearTwoVar)) {
          return {
            type: "choice",
            choice: ch,
            reason: `[Thuật toán] Cả hai phương trình ${eqs[0]} và ${eqs[1]} đều hợp lệ dạng bậc nhất hai ẩn.`
          };
        }
      }
    }

    // 2. Tìm giá trị còn thiếu của nghiệm (x; y) khi có 1 ô nhập
    const eqMatch = s.questionText.replace(/−/g, "-").match(/([+-]?\d*(?:\.\d+)?)x\s*([+-]\s*\d*(?:\.\d+)?)y\s*=\s*([+-]?\d+(?:\.\d+)?)/i);
    const pairMatch = s.questionText.replace(/−/g, "-").match(/\(\s*([+-]?\d*(?:\.\d+)?)?\s*[;,]\s*([+-]?\d*(?:\.\d+)?)?\s*\)/);
    if (s.inputs.length === 1 && eqMatch && pairMatch) {
      const a = eqMatch[1] === "" || eqMatch[1] === "+" ? 1 : eqMatch[1] === "-" ? -1 : Number(eqMatch[1]);
      const bStr = eqMatch[2].replace(/\s+/g, "");
      const b = bStr === "+" ? 1 : bStr === "-" ? -1 : Number(bStr);
      const c = Number(eqMatch[3]);
      const xVal = pairMatch[1] !== undefined && pairMatch[1] !== "" ? Number(pairMatch[1]) : null;
      const yVal = pairMatch[2] !== undefined && pairMatch[2] !== "" ? Number(pairMatch[2]) : null;

      if ([a, b, c].every(Number.isFinite)) {
        if (xVal !== null && yVal === null && Math.abs(b) > 1e-9) {
          const yAns = (c - a * xVal) / b;
          const fmt = Number.isInteger(yAns) ? String(yAns) : String(Math.round(yAns * 1000) / 1000);
          return {
            type: "input",
            values: [fmt],
            reason: `[Thuật toán] Thay x = ${xVal} vào phương trình được y = ${fmt}.`
          };
        }
        if (yVal !== null && xVal === null && Math.abs(a) > 1e-9) {
          const xAns = (c - b * yVal) / a;
          const fmt = Number.isInteger(xAns) ? String(xAns) : String(Math.round(xAns * 1000) / 1000);
          return {
            type: "input",
            values: [fmt],
            reason: `[Thuật toán] Thay y = ${yVal} vào phương trình được x = ${fmt}.`
          };
        }
      }
    }

    // 3. Tìm 2 điểm nguyên đẹp cho bài vẽ đường thẳng ax + by = c
    if (s.isGraph && eqMatch) {
      const a = eqMatch[1] === "" || eqMatch[1] === "+" ? 1 : eqMatch[1] === "-" ? -1 : Number(eqMatch[1]);
      const bStr = eqMatch[2].replace(/\s+/g, "");
      const b = bStr === "+" ? 1 : bStr === "-" ? -1 : Number(bStr);
      const c = Number(eqMatch[3]);
      const pts = [];
      for (let x = -10; x <= 10 && pts.length < 2; x++) {
        if (Math.abs(b) > 1e-9) {
          const y = (c - a * x) / b;
          if (Number.isInteger(y) && y >= -10 && y <= 10) {
            pts.push({ x, y });
          }
        }
      }
      if (pts.length >= 2) {
        return {
          type: "graph",
          points: pts,
          reason: `[Thuật toán] 2 điểm nguyên thỏa mãn: (${pts[0].x}; ${pts[0].y}) và (${pts[1].x}; ${pts[1].y}).`
        };
      }
    }

    return null;
  }

  function pickChoice(choices, ans) {
    if (!choices || !choices.length) return null;
    const rawAns = String(ans.answer || "").trim();
    const letterMatch =
      rawAns.match(/^[A-E]\b/i) ||
      String(ans.reason || "").match(/đáp án(?:\s+đúng)?\s*(?:là)?\s*[:\-]?\s*([A-E])\b/i) ||
      String(ans.reason || "").match(/\bchọn\s+([A-E])\b/i);

    if (letterMatch) {
      const ch = letterMatch[1].toUpperCase();
      const byLetter = choices.find((c) => new RegExp("^" + ch + "\\b", "i").test(c.text.trim()));
      if (byLetter) return byLetter;
      const letterMap = { A: 0, B: 1, C: 2, D: 3, E: 4 };
      if (letterMap[ch] !== undefined && choices[letterMap[ch]]) {
        return choices[letterMap[ch]];
      }
    }

    if (rawAns) {
      const low = rawAns.toLowerCase().replace(/\s+/g, " ");
      const exact = choices.find((c) => c.text.toLowerCase().replace(/\s+/g, " ").includes(low));
      if (exact) return exact;
    }

    const idx = Number(ans.index);
    if (Number.isInteger(idx) && idx >= 0 && idx < choices.length) {
      return choices[idx];
    }
    return null;
  }

  async function callApi(c, prompt) {
    const base = (c.baseUrl || "").replace(/\/+$/, "");
    const model = c.model || (PRESETS[c.provider] && PRESETS[c.provider].model) || "openrouter/free";

    if (c.provider === "gemini") {
      const url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(c.apiKey)}`;
      const res = await fetchTimeout(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const txt = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} (${model})`);
      const data = JSON.parse(txt);
      return { raw: data?.candidates?.[0]?.content?.parts?.[0]?.text || "", label: `gemini:${model}` };
    }

    const endpoint = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${c.apiKey}` };
    if (c.provider === "openrouter") {
      headers["HTTP-Referer"] = location.origin || "https://khanacademy.org";
      headers["X-Title"] = "KA AI V6.8";
    }
    const res = await fetchTimeout(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ model, temperature: 0, messages: [{ role: "user", content: prompt }] })
    });
    const txt = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} (${model})`);
    let data;
    try { data = JSON.parse(txt); } catch (_) { throw new Error("Phản hồi không phải JSON"); }
    return { raw: data?.choices?.[0]?.message?.content || "", label: `${c.provider}:${model}` };
  }

  function applyResult(resObj, s2, labelText) {
    if (resObj.type === "graph") {
      const pts = Array.isArray(resObj.points) ? resObj.points : [];
      const ptStr = pts.map((p) => `(${p.x}; ${p.y})`).join(" và ");
      setStatus(`2 điểm chuẩn: ${ptStr || "(không rõ)"} [${labelText}]\n${resObj.reason || ""}`);
      return;
    }

    if (resObj.type === "input") {
      const vals = Array.isArray(resObj.values) ? resObj.values : [];
      if (!s2.inputs.length || !vals.length) throw new Error("Thiếu ô nhập hoặc giá trị");
      let pt = { x: 0, y: 0 };
      vals.forEach((v, i) => {
        const inp = s2.inputs[i] || s2.inputs[0];
        if (!inp) return;
        pt = clickEl(inp.el, inp.x, inp.y);
        fillEl(inp.el, v);
      });
      setStatus(`Đã điền "${vals.join(", ")}" (${pt.x}, ${pt.y}) [${labelText}]\n${resObj.reason || ""}`);
      return;
    }

    if (resObj.type === "choice") {
      const pick = resObj.choice || pickChoice(s2.choices, resObj);
      if (!pick) {
        throw new Error(`Không khớp đáp án (index=${resObj.index}, answer=${resObj.answer || ""})`);
      }
      const pt = clickEl(pick.el, pick.x, pick.y);
      setStatus(`Đã chọn [${pick.index}] ${pick.text.slice(0, 40)} (${pt.x}, ${pt.y}) [${labelText}]\n${resObj.reason || ""}`);
      return;
    }

    throw new Error("Định dạng đáp án không hỗ trợ");
  }

  let busy = false;
  elStart.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    elStart.disabled = true;
    saveCfg();
    try {
      setStatus("Đang quét câu hỏi...");
      const s1 = scan();
      const algo = solveByAlgorithm(s1);

      // Nếu thuật toán giải được ngay các dạng chuẩn thì chạy tức thì, không lo treo chờ AI
      if (algo) {
        applyResult(algo, s1, "algorithm");
        return;
      }

      if (!cfg.apiKey) throw new Error("Chưa nhập API Key");
      if (!cfg.baseUrl) throw new Error("Chưa nhập Base URL");
      if (!s1.choices.length && !s1.inputs.length && !s1.isGraph) {
        throw new Error("Không tìm thấy đáp án, ô nhập hoặc đồ thị trên màn hình");
      }

      const modeHint = s1.isGraph
        ? 'Trả về JSON: {"type":"graph","reason":"...","points":[{"x":0,"y":6},{"x":4,"y":0}]}.'
        : s1.inputs.length > 0
          ? 'Trả về JSON: {"type":"input","reason":"...","values":["..."]}. Cặp (x; y): x trước, y sau.'
          : 'Trả về JSON: {"type":"choice","reason":"...","index":0,"answer":"A/B/C/D"}.';

      const prompt = [
        modeHint,
        "Trả về DUY NHẤT 1 object JSON hợp lệ:",
        `Số ô nhập: ${s1.inputs.length}`,
        `Lựa chọn:\n${s1.choices.map((x) => `[${x.index}] ${x.text}`).join("\n")}`,
        `Nội dung trang:\n${s1.questionText}`
      ].join("\n\n");

      setStatus(`Đang gọi ${cfg.provider} (${cfg.model})...`);
      try {
        const { raw, label } = await callApi(cfg, prompt);
        const match = String(raw).match(/\{[\s\S]*\}/);
        if (!match) throw new Error("AI không trả về JSON");
        const ans = JSON.parse(match[0]);
        applyResult(ans, scan(), label);
      } catch (aiErr) {
        const retryAlgo = solveByAlgorithm(scan());
        if (retryAlgo) {
          applyResult(retryAlgo, scan(), "fallback-algorithm");
        } else {
          throw aiErr;
        }
      }
    } catch (e) {
      setStatus("Lỗi: " + (e && e.message ? e.message : String(e)));
    } finally {
      busy = false;
      elStart.disabled = false;
    }
  });
})();
