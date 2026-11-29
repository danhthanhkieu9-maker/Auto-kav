(function () {
  if (window.__kaAiTool) {
    window.__kaAiTool.panel.style.display = "block";
    return;
  }

  const STORAGE_KEY = "KA_AI_GEMINI_KEY_V1";
  let apiKey = localStorage.getItem(STORAGE_KEY) || "";

  const panel = document.createElement("div");
  panel.style.cssText = [
    "position:fixed",
    "top:60px",
    "right:8px",
    "z-index:2147483647",
    "width:225px",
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
      <span>KA AI SCAN V3</span>
      <button id="ka-ai-hide" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>
    </div>
    <input id="ka-ai-key" type="password" placeholder="Dán Gemini API Key..." value="${apiKey}" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />
    <button id="ka-ai-start" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>
    <div id="ka-ai-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:46px;max-height:130px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Đã mở V3. Bấm Bắt đầu.</div>
  `;

  (document.body || document.documentElement).appendChild(panel);

  const keyInput = document.getElementById("ka-ai-key");
  const startBtn = document.getElementById("ka-ai-start");
  const statusBox = document.getElementById("ka-ai-status");
  const hideBtn = document.getElementById("ka-ai-hide");

  hideBtn.onclick = () => {
    panel.style.display = "none";
  };

  keyInput.onchange = () => {
    apiKey = keyInput.value.trim();
    localStorage.setItem(STORAGE_KEY, apiKey);
  };

  function extractText(el) {
    if (!el) return "";
    const aria = el.getAttribute("aria-label") || "";
    const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    return aria && !txt.includes(aria) ? `${txt} (${aria})` : txt;
  }

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return (
      rect.width >= 24 &&
      rect.height >= 20 &&
      st.display !== "none" &&
      st.visibility !== "hidden" &&
      parseFloat(st.opacity) > 0 &&
      !panel.contains(el)
    );
  }

  function isClickableLike(el) {
    const tag = el.tagName;
    const role = el.getAttribute("role");
    const st = getComputedStyle(el);
    return (
      tag === "BUTTON" ||
      role === "radio" ||
      role === "checkbox" ||
      role === "button" ||
      role === "option" ||
      el.hasAttribute("tabindex") ||
      st.cursor === "pointer"
    );
  }

  function scanScreen() {
    const root = document.querySelector("main") || document.body;
    const questionText = extractText(root).slice(0, 2500);

    // 1. Ưu tiên các phần tử có role/button/li chuẩn
    let candidates = Array.from(
      root.querySelectorAll(
        'button[role="radio"], button[role="checkbox"], [role="radio"], [role="checkbox"], [role="button"], [role="option"], button, li'
      )
    ).filter((el) => {
      if (!isVisible(el)) return false;
      const t = extractText(el);
      if (!t || t.length > 260) return false;
      // Bỏ qua các nút điều hướng chung dưới đáy/đầu trang nếu không phải lựa chọn
      if (/^(bỏ qua|kiểm tra kết quả|tiếp theo|ẩn)$/i.test(t)) return false;
      return true;
    });

    // 2. Nếu không có, quét các khối hàng chứa biểu thức toán/chữ nằm trong vùng câu hỏi
    if (candidates.length === 0) {
      candidates = Array.from(root.querySelectorAll("div, label, span")).filter((el) => {
        if (!isVisible(el)) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 28 || r.height > 180) return false;
        const t = extractText(el);
        if (!t || t.length > 200) return false;
        const hasChildRow = Array.from(el.children).some((ch) => {
          const cr = ch.getBoundingClientRect();
          return cr.height >= 28 && cr.height < r.height - 4;
        });
        return !hasChildRow && (isClickableLike(el) || isClickableLike(el.parentElement));
      });
    }

    const choices = candidates
      .filter((el) => !candidates.some((other) => other !== el && el.contains(other)))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          el,
          text: extractText(el),
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2),
          top: r.top
        };
      })
      .sort((a, b) => a.top - b.top)
      .map((item, idx) => ({ ...item, index: idx }));

    const inputs = Array.from(
      root.querySelectorAll(
        'input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]'
      )
    )
      .filter((el) => isVisible(el))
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
    const target = document.elementFromPoint(cx, cy) || el;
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

  async function askAI(key, scanData) {
    const choiceList = scanData.choices
      .map((c) => `[${c.index}]: ${c.text}`)
      .join("\n");
    const prompt = [
      "Bạn là bộ giải bài tập trắc nghiệm và tự luận.",
      "Trả về DUY NHẤT JSON hợp lệ:",
      'Trắc nghiệm: {"type":"choice","index":0,"answer":"..."}',
      'Tự luận: {"type":"input","values":["..."]}',
      `Số ô tự luận: ${scanData.inputs.length}`,
      `Danh sách lựa chọn:\n${choiceList || "(Không có)"}`,
      `Nội dung câu hỏi:\n${scanData.questionText}`
    ].join("\n\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("AI không trả về JSON");
    return JSON.parse(match[0]);
  }

  startBtn.onclick = async () => {
    apiKey = keyInput.value.trim();
    localStorage.setItem(STORAGE_KEY, apiKey);
    if (!apiKey) {
      statusBox.textContent = "Thiếu Gemini API Key.";
      return;
    }
    startBtn.disabled = true;
    statusBox.textContent = "Bước 1: Đang quét màn hình...";
    try {
      const s1 = scanScreen();
      if (!s1.questionText) throw new Error("Không đọc được câu hỏi.");
      if (!s1.choices.length && !s1.inputs.length) {
        throw new Error("Không tìm thấy lựa chọn hoặc ô nhập trên màn hình.");
      }
      statusBox.textContent = `Thấy ${s1.choices.length} lựa chọn, ${s1.inputs.length} ô nhập. Đang hỏi AI...`;
      const ans = await askAI(apiKey, s1);
      statusBox.textContent = "Bước 2: Đang quét lại lấy tọa độ...";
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
          throw new Error("Không tìm thấy tọa độ lựa chọn khi quét lại.");
        }

        const pt = clickAtCoord(targetChoice.el, targetChoice.x, targetChoice.y);
        statusBox.textContent = `Đã bấm [${targetChoice.index}] tại (${pt.x}, ${pt.y}).`;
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
        statusBox.textContent = `Đã điền "${vals.join(", ")}" tại (${pt.x}, ${pt.y}).`;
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
