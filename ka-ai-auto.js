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
      <span>KA AI V6.6 GRAPH</span>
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
    <div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:175px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V6.6.</div>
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

  async function fetchTimeout(url, opts = {}, ms = 15000) {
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
    const svg = svgs[0];
    const rect = svg.getBoundingClientRect();
    const circles = Array.from(svg.querySelectorAll("circle")).filter((c) => {
      const r = c.getBoundingClientRect();
      return r.width >= 6 && r.height >= 6;
    });
    return { svg, rect, circles };
  }

  function dragElementTo(el, x1, y1, x2, y2) {
    const target = el || document.elementFromPoint(x1, y1);
    if (!target) return;
    const mk = (type, x, y) => {
      if (window.PointerEvent) {
        target.dispatchEvent(new PointerEvent(type, {
          bubbles: true, cancelable: true, view: window,
          clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true
        }));
      }
      target.dispatchEvent(new MouseEvent(type.replace("pointer", "mouse"), {
        bubbles: true, cancelable: true, view: window, clientX: x, clientY: y
      }));
    };
    mk("pointerdown", x1, y1);
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const mx = Math.round(x1 + ((x2 - x1) * i) / steps);
      const my = Math.round(y1 + ((y2 - y1) * i) / steps);
      mk("pointermove", mx, my);
    }
    mk("pointerup", x2, y2);
  }

  function tryPlotPoints(points, minCoord = -10, maxCoord = 10) {
    const g = findGraphBox();
    if (!g || !Array.isArray(points) || points.length < 2) return false;
    const span = maxCoord - minCoord;
    const toScreen = (pt) => {
      const nx = (Number(pt.x) - minCoord) / span;
      const ny = (maxCoord - Number(pt.y)) / span;
      return {
        sx: Math.round(g.rect.left + nx * g.rect.width),
        sy: Math.round(g.rect.top + ny * g.rect.height)
      };
    };

    const handles = g.circles.slice(0, 2);
    if (handles.length < 2) return false;

    points.slice(0, 2).forEach((pt, idx) => {
      const h = handles[idx];
      const hr = h.getBoundingClientRect();
      const startX = Math.round(hr.left + hr.width / 2);
      const startY = Math.round(hr.top + hr.height / 2);
      const goal = toScreen(pt);
      dragElementTo(h, startX, startY, goal.sx, goal.sy);
    });
    return true;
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
        if ((role === "textbox" || role === "spinbutton" || /answer|input|đáp án|nhập/i.test(aria)) && r.width >= 24 && r.height >= 20 && r.height <= 90) {
          return true;
        }
        return false;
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
      .filter((t, i, a) => t && t.length < 320 && !/^(nội dung liên quan|gợi ý|kiểm tra kết quả|kiểm tra lại|bỏ qua|thông báo sự cố)$/i.test(t) && a.indexOf(t) === i)
      .join(" | ")
      .slice(0, 2600);

    const isGraph = Boolean(findGraphBox()) && /vẽ đường thẳng|biểu diễn|đồ thị|mặt phẳng tọa độ/i.test(questionText);

    const rows = isGraph ? [] : visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < 65 || r.top > window.innerHeight * 0.92) return false;
        if (r.width < window.innerWidth * 0.55 || r.height < 32 || r.height > 165) return false;
        const t = cleanText(el);
        if (!t || t.length > 240) return false;
        if (/^(bỏ qua|kiểm tra kết quả|kiểm tra lại|gợi ý|tiếp theo|ẩn|bắt đầu|nội dung liên quan|thông báo sự cố)/i.test(t)) return false;
        const hasChildRow = visible.some((o) => {
          if (o === el || !el.contains(o)) return false;
          const or = o.getBoundingClientRect();
          return or.width >= window.innerWidth * 0.5 && or.height >= 30 && or.height < r.height - 3;
        });
        if (hasChildRow) return false;
        return /^[A-E]\b/.test(t) || Boolean(el.querySelector('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg'));
      })
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

    const choices = [];
    rows.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dup = choices.some((c) => Math.abs(c.top - r.top) < 10);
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
      headers["X-Title"] = "KA AI V6.6";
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

  let busy = false;
  elStart.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    elStart.disabled = true;
    saveCfg();
    try {
      setStatus("Đang quét câu hỏi...");
      if (!cfg.apiKey) throw new Error("Chưa nhập API Key");
      if (!cfg.baseUrl) throw new Error("Chưa nhập Base URL");

      const s1 = scan();
      const hasInput = s1.inputs.length > 0;
      if (!s1.choices.length && !hasInput && !s1.isGraph) {
        throw new Error("Không tìm thấy đáp án, ô nhập hoặc đồ thị trên màn hình");
      }

      const modeHint = s1.isGraph
        ? 'Đây là bài vẽ đường thẳng trên đồ thị tọa độ (thường từ -10 đến 10). Hãy tìm 2 điểm có tọa độ nguyên đẹp thỏa mãn phương trình và trả về {"type":"graph","reason":"...","points":[{"x":0,"y":6},{"x":4,"y":0}]}.'
        : hasInput
          ? 'Đây là câu tự luận có ô nhập. Cặp nghiệm (x; y) luôn gồm x ở trước, y ở sau. Nếu đã biết y thì thay đúng vào y rồi giải tìm x; nếu đã biết x thì thay đúng vào x rồi tính y. Không tự bịa giá trị không có trong đề. Trả về {"type":"input","reason":"...","values":["giá trị số hoặc biểu thức"]}.'
          : 'Đây là câu trắc nghiệm. Hãy trả về {"type":"choice","reason":"...","index":0,"answer":"..."}.';

      const prompt = [
        modeHint,
        "Giải chính xác từng bước ngắn gọn trong 'reason', kiểm tra lại phép tính trước khi chốt, sau đó trả về DUY NHẤT 1 object JSON hợp lệ:",
        `Số ô nhập: ${s1.inputs.length}`,
        `Lựa chọn:\n${s1.choices.map((x) => `[${x.index}] ${x.text}`).join("\n")}`,
        `Nội dung trang:\n${s1.questionText}`
      ].join("\n\n");

      setStatus(`Đang gọi ${cfg.provider} (${cfg.model})...`);
      const { raw, label } = await callApi(cfg, prompt);
      const match = String(raw).match(/\{[\s\S]*\}/);
      if (!match) throw new Error("AI không trả về JSON");
      const ans = JSON.parse(match[0]);
      const s2 = scan();

      if (s1.isGraph || ans.type === "graph") {
        const pts = Array.isArray(ans.points) ? ans.points : [];
        const ok = tryPlotPoints(pts, -10, 10);
        const ptStr = pts.map((p) => `(${p.x}; ${p.y})`).join(" và ");
        setStatus(
          (ok ? "Đã kéo thử đồ thị tới: " : "2 điểm chuẩn (kéo tay nếu chưa ăn): ") +
          `${ptStr || "(không rõ)"} [${label}]\nLý do: ${ans.reason || ""}`
        );
      } else if (hasInput || ans.type === "input") {
        const vals = Array.isArray(ans.values)
          ? ans.values
          : (ans.answer !== undefined && ans.answer !== null ? [String(ans.answer)] : []);
        if (!s2.inputs.length || !vals.length) throw new Error("Thiếu ô nhập hoặc giá trị");
        let pt = { x: 0, y: 0 };
        vals.forEach((v, i) => {
          const inp = s2.inputs[i] || s2.inputs[0];
          if (!inp) return;
          pt = clickEl(inp.el, inp.x, inp.y);
          fillEl(inp.el, v);
        });
        setStatus(`Đã điền "${vals.join(", ")}" (${pt.x}, ${pt.y}) [${label}]\nLý do: ${ans.reason || ""}`);
      } else if (ans.type === "choice") {
        const pick = pickChoice(s2.choices, ans);
        if (!pick) {
          throw new Error(`Không khớp đáp án (index=${ans.index}, answer=${ans.answer || ""})`);
        }
        const pt = clickEl(pick.el, pick.x, pick.y);
        setStatus(`Đã chọn [${pick.index}] ${pick.text.slice(0, 40)} (${pt.x}, ${pt.y}) [${label}]\nLý do: ${ans.reason || ""}`);
      } else {
        throw new Error("Định dạng đáp án không hỗ trợ");
      }
    } catch (e) {
      setStatus("Lỗi: " + (e && e.message ? e.message : String(e)));
    } finally {
      busy = false;
      elStart.disabled = false;
    }
  });
})();
