(function () {
  if (window.__kaAiTool && window.__kaAiTool.panel) {
    try { window.__kaAiTool.panel.remove(); } catch (_) {}
  }

  const STORAGE_KEY = "KA_AI_CONFIG_V1";
  const DEFAULT_CFG = {
    provider: "gemini",
    apiKey: localStorage.getItem("KA_AI_GEMINI_KEY_V1") || "",
    baseUrl: "https://generativelanguage.googleapis.com",
    model: ""
  };

  let cfg = Object.assign({}, DEFAULT_CFG);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    cfg = Object.assign({}, DEFAULT_CFG, saved);
  } catch (_) {}

  let cachedGeminiModelsByKey = {};

  const panel = document.createElement("div");
  panel.style.cssText = [
    "position:fixed",
    "top:60px",
    "right:8px",
    "z-index:2147483647",
    "width:255px",
    "background:#0f172a",
    "color:#f8fafc",
    "border:2px solid #38bdf8",
    "border-radius:10px",
    "padding:8px",
    "font-family:sans-serif",
    "font-size:12px",
    "box-shadow:0 8px 24px rgba(0,0,0,0.65)"
  ].join(";");

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:bold;color:#38bdf8;">
      <span>KA AI SCAN V5 MULTI</span>
      <button id="ka-ai-hide" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>
    </div>

    <select id="ka-ai-provider" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;">
      <option value="gemini">Gemini (Tự dò model)</option>
      <option value="groq">Groq (OpenAI API)</option>
      <option value="openrouter">OpenRouter (OpenAI API)</option>
      <option value="openai">OpenAI / Custom Compatible</option>
    </select>

    <input id="ka-ai-base" type="text" placeholder="Base URL..." value="${cfg.baseUrl}" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;margin-bottom:5px;font-size:11px;" />

    <input id="ka-ai-model" type="text" placeholder="Model (để trống = tự chọn/mặc định)" value="${cfg.model}" style="width:100%;box-sizing:border-box;padding:5px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:5px;font-size:11px;" />

    <input id="ka-ai-key" type="password" placeholder="Dán API Key..." value="${cfg.apiKey}" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />

    <button id="ka-ai-start" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>
    <div id="ka-ai-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:165px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V5 Multi-AI.</div>
  `;

  (document.body || document.documentElement).appendChild(panel);

  const providerSelect = document.getElementById("ka-ai-provider");
  const baseInput = document.getElementById("ka-ai-base");
  const modelInput = document.getElementById("ka-ai-model");
  const keyInput = document.getElementById("ka-ai-key");
  const startBtn = document.getElementById("ka-ai-start");
  const statusBox = document.getElementById("ka-ai-status");
  const hideBtn = document.getElementById("ka-ai-hide");

  providerSelect.value = cfg.provider;

  const PROVIDER_PRESETS = {
    gemini: {
      baseUrl: "https://generativelanguage.googleapis.com",
      defaultModel: ""
    },
    groq: {
      baseUrl: "https://api.groq.com/openai/v1",
      defaultModel: "llama-3.1-8b-instant"
    },
    openrouter: {
      baseUrl: "https://openrouter.ai/api/v1",
      defaultModel: "openrouter/free"
    },
    openai: {
      baseUrl: "https://api.openai.com/v1",
      defaultModel: "gpt-4o-mini"
    }
  };

  function saveConfig() {
    cfg.provider = providerSelect.value;
    cfg.baseUrl = baseInput.value.trim();
    cfg.model = modelInput.value.trim();
    cfg.apiKey = keyInput.value.trim();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    if (cfg.apiKey) {
      localStorage.setItem("KA_AI_GEMINI_KEY_V1", cfg.apiKey);
    }
  }

  providerSelect.onchange = () => {
    const p = providerSelect.value;
    const preset = PROVIDER_PRESETS[p];
    if (preset) {
      baseInput.value = preset.baseUrl;
      if (!modelInput.value.trim()) {
        modelInput.placeholder = preset.defaultModel
          ? `Mặc định: ${preset.defaultModel}`
          : "Để trống = tự dò model Gemini";
      }
    }
    saveConfig();
  };

  baseInput.onchange = saveConfig;
  modelInput.onchange = saveConfig;
  keyInput.onchange = saveConfig;

  hideBtn.onclick = () => {
    panel.style.display = "none";
  };

  async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (controller) controller.abort();
    }, timeoutMs);

    try {
      const fetchPromise = fetch(
        url,
        controller ? Object.assign({}, options, { signal: controller.signal }) : options
      );
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Hết thời gian chờ (Timeout)")), timeoutMs)
      );
      return await Promise.race([fetchPromise, timeoutPromise]);
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("Hết thời gian chờ (Timeout)");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function getText(el) {
    if (!el) return "";
    const clone = el.cloneNode(true);
    clone.querySelectorAll(".katex-mathml").forEach((n) => n.remove());
    const aria = el.getAttribute("aria-label") || "";
    const txt = (clone.innerText || clone.textContent || "").replace(/\s+/g, " ").trim();
    return aria && !txt.includes(aria) ? `${txt} [${aria}]` : txt;
  }

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return (
      rect.width >= 20 &&
      rect.height >= 20 &&
      st.display !== "none" &&
      st.visibility !== "hidden" &&
      parseFloat(st.opacity) > 0 &&
      !panel.contains(el)
    );
  }

  function scanScreen() {
    const allEls = Array.from(document.querySelectorAll("body *")).filter(isVisible);

    const relatedEl = allEls.find((el) =>
      /nội dung liên quan/i.test((el.innerText || "").trim()) &&
      el.getBoundingClientRect().height < 80
    );
    const bottomBar = allEls.find((el) =>
      /kiểm tra kết quả|bỏ qua/i.test((el.innerText || "").trim()) &&
      el.getBoundingClientRect().top > window.innerHeight * 0.75
    );

    const minTop = 55;
    const maxBottom = Math.min(
      relatedEl ? relatedEl.getBoundingClientRect().top : window.innerHeight,
      bottomBar ? bottomBar.getBoundingClientRect().top : window.innerHeight
    );

    const questionText = allEls
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= minTop && r.top < maxBottom && r.height >= 16 && r.height < 140;
      })
      .map((el) => getText(el))
      .filter((t, i, arr) => t && t.length < 300 && arr.indexOf(t) === i)
      .join(" | ")
      .slice(0, 2500);

    const rowCandidates = allEls.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < minTop || r.bottom > maxBottom + 10) return false;
      if (r.width < window.innerWidth * 0.65 || r.height < 36 || r.height > 150) return false;

      const txt = getText(el);
      if (!txt || txt.length > 220) return false;
      if (/^(bỏ qua|kiểm tra kết quả|tiếp theo|ẩn|bắt đầu|hãy chọn 1 đáp án)/i.test(txt)) {
        return false;
      }

      const hasSmallerRowInside = allEls.some((other) => {
        if (other === el || !el.contains(other)) return false;
        const or = other.getBoundingClientRect();
        return (
          or.width >= window.innerWidth * 0.55 &&
          or.height >= 34 &&
          or.height < r.height - 4
        );
      });
      if (hasSmallerRowInside) return false;

      return (
        /^[A-E]\b/.test(txt) ||
        Boolean(el.querySelector('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg'))
      );
    });

    const dedupedRows = [];
    rowCandidates
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .forEach((el) => {
        const r = el.getBoundingClientRect();
        const exists = dedupedRows.some((prev) => {
          const pr = prev.getBoundingClientRect();
          return Math.abs(pr.top - r.top) < 12 && Math.abs(pr.height - r.height) < 12;
        });
        if (!exists) dedupedRows.push(el);
      });

    const choices = dedupedRows.map((el, idx) => {
      const r = el.getBoundingClientRect();
      return {
        index: idx,
        el,
        text: getText(el),
        x: Math.round(r.left + r.width / 2),
        y: Math.round(r.top + r.height / 2),
        top: r.top
      };
    });

    const inputs = allEls
      .filter((el) =>
        el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]')
      )
      .map((el, idx) => {
        const r = el.getBoundingClientRect();
        return {
          index: idx,
          el,
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2)
        };
      });

    return { questionText, choices, inputs };
  }

  function clickAtCoord(el, x, y) {
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "instant", block: "center" });
    }
    const r = el ? el.getBoundingClientRect() : null;
    const cx = r ? Math.round(r.left + r.width / 2) : x;
    const cy = r ? Math.round(r.top + r.height / 2) : y;

    const innerBtn = el && el.querySelector ? el.querySelector('button, [role="radio"], [role="checkbox"], input, label') : null;
    const target = innerBtn || document.elementFromPoint(cx, cy) || el;

    const opts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy };
    if (window.PointerEvent) {
      target.dispatchEvent(new PointerEvent("pointerdown", opts));
      target.dispatchEvent(new PointerEvent("pointerup", opts));
    }
    target.dispatchEvent(new MouseEvent("mousedown", opts));
    target.dispatchEvent(new MouseEvent("mouseup", opts));
    target.dispatchEvent(new MouseEvent("click", opts));
    if (typeof target.click === "function") target.click();
    if (el && typeof el.click === "function" && el !== target) el.click();
    return { x: cx, y: cy };
  }

  function setInputValue(el, value) {
    el.focus();
    const proto =
      el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, String(value));
    else if (el.isContentEditable) el.textContent = String(value);
    else el.value = String(value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function buildPrompt(scanData) {
    const choiceList = scanData.choices
      .map((c) => `[${c.index}]: ${c.text}`)
      .join("\n");
    return [
      "Bạn là bộ giải bài tập trắc nghiệm và tự luận.",
      "Trả về DUY NHẤT JSON hợp lệ:",
      'Trắc nghiệm: {"type":"choice","index":0,"answer":"..."}',
      'Tự luận: {"type":"input","values":["..."]}',
      `Số ô tự luận: ${scanData.inputs.length}`,
      `Danh sách lựa chọn:\n${choiceList}`,
      `Nội dung câu hỏi:\n${scanData.questionText}`
    ].join("\n\n");
  }

  function parseJsonAnswer(rawText) {
    const match = String(rawText || "").match(/\{[\s\S]*\}/);
    if (!match) throw new Error("AI không trả về JSON");
    return JSON.parse(match[0]);
  }

  async function discoverGeminiModels(baseUrl, key) {
    const cleanBase = (baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
    const cacheKey = `${cleanBase}::${key}`;
    if (cachedGeminiModelsByKey[cacheKey] && cachedGeminiModelsByKey[cacheKey].length) {
      return cachedGeminiModelsByKey[cacheKey];
    }

    const fallbackList = [
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash",
      "gemini-2.0-flash-lite"
    ];

    try {
      const res = await fetchWithTimeout(
        `${cleanBase}/v1beta/models?key=${encodeURIComponent(key)}`,
        {},
        8000
      );
      if (!res.ok) return fallbackList;
      const data = await res.json();
      const models = Array.isArray(data.models) ? data.models : [];

      const supported = models
        .filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent")
        )
        .map((m) => String(m.name || "").replace(/^models\//, ""))
        .filter(
          (name) =>
            name &&
            !/embedding|imagen|veo|lyria|aqa|tts|audio|live|native-audio/i.test(name)
        );

      const ordered = [
        ...supported.filter((n) => /flash/i.test(n)),
        ...supported.filter((n) => !/flash/i.test(n)),
        ...fallbackList
      ];
      const unique = [...new Set(ordered)].slice(0, 6);
      cachedGeminiModelsByKey[cacheKey] = unique;
      return unique;
    } catch (_) {
      return fallbackList;
    }
  }

  async function askGemini(currentCfg, prompt, onProgress) {
    const cleanBase = (currentCfg.baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
    const candidates = currentCfg.model
      ? [currentCfg.model, ...(await discoverGeminiModels(cleanBase, currentCfg.apiKey))]
      : await discoverGeminiModels(cleanBase, currentCfg.apiKey);

    const uniqueModels = [...new Set(candidates.filter(Boolean))];
    let lastErr = new Error("Không gọi được model Gemini nào.");

    for (let i = 0; i < uniqueModels.length; i++) {
      const m = uniqueModels[i];
      if (typeof onProgress === "function") {
        onProgress(`Đang thử model ${i + 1}/${uniqueModels.length}: ${m}...`);
      }
      const url = `${cleanBase}/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(currentCfg.apiKey)}`;
      try {
        const res = await fetchWithTimeout(
          url,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
          },
          12000
        );
        if (res.status === 400 || res.status === 404 || res.status === 429 || res.status === 503) {
          lastErr = new Error(`HTTP ${res.status} (${m})`);
          continue;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status} (${m})`);
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        return { parsed: parseJsonAnswer(raw), usedLabel: `gemini:${m}` };
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if (!/HTTP (400|404|429|503)|Timeout/i.test(lastErr.message)) throw lastErr;
      }
    }
    throw lastErr;
  }

  async function askOpenAiCompatible(currentCfg, prompt, onProgress) {
    const preset = PROVIDER_PRESETS[currentCfg.provider] || PROVIDER_PRESETS.openai;
    const cleanBase = (currentCfg.baseUrl || preset.baseUrl).replace(/\/+$/, "");
    const model = currentCfg.model || preset.defaultModel || "gpt-4o-mini";

    if (typeof onProgress === "function") {
      onProgress(`Đang gọi ${currentCfg.provider}/${model}...`);
    }

    const endpoint = /\/chat\/completions$/i.test(cleanBase)
      ? cleanBase
      : `${cleanBase}/chat/completions`;

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${currentCfg.apiKey}`
    };

    if (currentCfg.provider === "openrouter") {
      headers["HTTP-Referer"] = location.origin || "https://khanacademy.org";
      headers["X-Title"] = "KA AI SCAN V5 MULTI";
    }

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: "user", content: prompt }]
        })
      },
      12000
    );

    const textBody = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${currentCfg.provider}/${model})`);
    }

    let data;
    try {
      data = JSON.parse(textBody);
    } catch (_) {
      throw new Error("Server trả về HTML/không phải JSON.");
    }

    const raw =
      data?.choices?.[0]?.message?.content ||
      data?.output_text ||
      "";
    return { parsed: parseJsonAnswer(raw), usedLabel: `${currentCfg.provider}:${model}` };
  }

  async function askAI(currentCfg, scanData, onProgress) {
    const prompt = buildPrompt(scanData);
    if (currentCfg.provider === "gemini") {
      return askGemini(currentCfg, prompt, onProgress);
    }
    return askOpenAiCompatible(currentCfg, prompt, onProgress);
  }

  startBtn.onclick = async () => {
    saveConfig();
    if (!cfg.apiKey) {
      statusBox.textContent = "Thiếu API Key.";
      return;
    }
    startBtn.disabled = true;
    statusBox.textContent = "Bước 1: Đang quét màn hình...";
    try {
      const s1 = scanScreen();
      if (!s1.choices.length && !s1.inputs.length) {
        statusBox.textContent =
          "0 lựa chọn, 0 ô nhập.\nĐề đọc được:\n" +
          (s1.questionText || "(trống)").slice(0, 160);
        return;
      }

      statusBox.textContent = `Thấy ${s1.choices.length} lựa chọn, ${s1.inputs.length} ô nhập. Đang hỏi AI (${cfg.provider})...`;
      const { parsed: ans, usedLabel } = await askAI(cfg, s1, (msg) => {
        statusBox.textContent = msg;
      });
      const s2 = scanScreen();

      if (ans.type === "choice") {
        const idx = Number(ans.index);
        const targetChoice =
          (Number.isInteger(idx) && idx >= 0 && s2.choices[idx]) ||
          s2.choices.find(
            (c) => ans.answer && c.text.toLowerCase().includes(String(ans.answer).toLowerCase())
          ) ||
          s2.choices[0];

        if (!targetChoice) {
          throw new Error("Không thấy lựa chọn khi quét lần 2.");
        }

        const pt = clickAtCoord(targetChoice.el, targetChoice.x, targetChoice.y);
        statusBox.textContent = `Đã bấm [${targetChoice.index}] tại (${pt.x}, ${pt.y}) [${usedLabel}].`;
      } else if (ans.type === "input") {
        const vals = Array.isArray(ans.values) ? ans.values : [];
        if (!s2.inputs.length || !vals.length) {
          throw new Error("Không tìm thấy ô nhập hoặc đáp án.");
        }
        let pt = { x: 0, y: 0 };
        vals.forEach((v, i) => {
          const inp = s2.inputs[i];
          if (!inp) return;
          pt = clickAtCoord(inp.el, inp.x, inp.y);
          setInputValue(inp.el, v);
        });
        try { navigator.clipboard.writeText(String(vals[0])); } catch (_) {}
        statusBox.textContent = `Đã điền "${vals.join(", ")}" tại (${pt.x}, ${pt.y}) [${usedLabel}].`;
      } else {
        throw new Error("Kiểu đáp án không hỗ trợ.");
      }
    } catch (e) {
      statusBox.textContent = "Lỗi: " + (e && e.message ? e.message : String(e));
    } finally {
      startBtn.disabled = false;
    }
  };

  window.__kaAiTool = { panel, scanScreen, clickAtCoord, setInputValue };
})();
