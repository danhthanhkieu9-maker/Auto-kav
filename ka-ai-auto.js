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
      <span>KA AI V6.1 ACCURATE</span>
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
    <div id="ka-v6-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:150px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V6.1.</div>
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

  function scan() {
    const visible = Array.from(document.querySelectorAll("body *")).filter((el) => {
      if (panel.contains(el)) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width >= 20 && r.height >= 20 && s.display !== "none" && s.visibility !== "hidden" && parseFloat(s.opacity) > 0;
    });

    const questionText = visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 55 && r.top < window.innerHeight * 0.75 && r.height >= 16 && r.height < 140;
      })
      .map(cleanText)
      .filter((t, i, a) => t && t.length < 300 && a.indexOf(t) === i)
      .join(" | ")
      .slice(0, 2200);

    const rows = visible
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < 55 || r.top > window.innerHeight * 0.85) return false;
        if (r.width < window.innerWidth * 0.6 || r.height < 34 || r.height > 150) return false;
        const t = cleanText(el);
        if (!t || t.length > 220) return false;
        if (/^(bỏ qua|kiểm tra kết quả|tiếp theo|ẩn|bắt đầu)/i.test(t)) return false;
        const hasChildRow = visible.some((o) => {
          if (o === el || !el.contains(o)) return false;
          const or = o.getBoundingClientRect();
          return or.width >= window.innerWidth * 0.55 && or.height >= 32 && or.height < r.height - 4;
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

    const inputs = visible
      .filter((el) => el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]'))
      .map((el, index) => {
        const r = el.getBoundingClientRect();
        return { index, el, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });

    return { questionText, choices, inputs };
  }

  function clickEl(el, x, y) {
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "instant", block: "center" });
    const r = el ? el.getBoundingClientRect() : null;
    const cx = r ? Math.round(r.left + r.width / 2) : x;
    const cy = r ? Math.round(r.top + r.height / 2) : y;
    const inner = el && el.querySelector ? el.querySelector('button, [role="radio"], [role="checkbox"], input, label') : null;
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
    return { x: cx, y: cy };
  }

  function fillEl(el, val) {
    el.focus();
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, String(val));
    else if (el.isContentEditable) el.textContent = String(val);
    else el.value = String(val);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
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
      headers["X-Title"] = "KA AI V6.1";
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
      if (!s1.choices.length && !s1.inputs.length) {
        throw new Error("Không tìm thấy đáp án hoặc ô nhập trên màn hình");
      }

      const prompt = [
        "Giải chính xác từng bước ngắn gọn trong 'reason', sau đó trả về DUY NHẤT 1 object JSON hợp lệ:",
        'Trắc nghiệm: {"type":"choice","reason":"...","index":0,"answer":"..."}',
        'Tự luận: {"type":"input","reason":"...","values":["..."]}',
        `Số ô nhập: ${s1.inputs.length}`,
        `Lựa chọn:\n${s1.choices.map((x) => `[${x.index}] ${x.text}`).join("\n")}`,
        `Câu hỏi:\n${s1.questionText}`
      ].join("\n\n");

      setStatus(`Đang gọi ${cfg.provider} (${cfg.model})...`);
      const { raw, label } = await callApi(cfg, prompt);
      const match = String(raw).match(/\{[\s\S]*\}/);
      if (!match) throw new Error("AI không trả về JSON");
      const ans = JSON.parse(match[0]);
      const s2 = scan();

      if (ans.type === "choice") {
        const idx = Number(ans.index);
        const pick =
          (Number.isInteger(idx) && idx >= 0 && s2.choices[idx]) ||
          s2.choices.find((x) => ans.answer && x.text.toLowerCase().includes(String(ans.answer).toLowerCase())) ||
          s2.choices[0];
        if (!pick) throw new Error("Không thấy lựa chọn để bấm");
        const pt = clickEl(pick.el, pick.x, pick.y);
        setStatus(`Đã chọn [${pick.index}] (${pt.x}, ${pt.y}) [${label}]\nLý do: ${ans.reason || ""}`);
      } else if (ans.type === "input") {
        const vals = Array.isArray(ans.values) ? ans.values : [];
        if (!s2.inputs.length || !vals.length) throw new Error("Thiếu ô nhập hoặc giá trị");
        let pt = { x: 0, y: 0 };
        vals.forEach((v, i) => {
          if (!s2.inputs[i]) return;
          pt = clickEl(s2.inputs[i].el, s2.inputs[i].x, s2.inputs[i].y);
          fillEl(s2.inputs[i].el, v);
        });
        setStatus(`Đã điền "${vals.join(", ")}" (${pt.x}, ${pt.y}) [${label}]\nLý do: ${ans.reason || ""}`);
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
