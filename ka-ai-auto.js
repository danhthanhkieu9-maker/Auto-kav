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
    "top:12px",
    "right:12px",
    "z-index:2147483647",
    "width:245px",
    "background:#0f172a",
    "color:#f8fafc",
    "border:2px solid #38bdf8",
    "border-radius:10px",
    "padding:10px",
    "font-family:sans-serif",
    "font-size:12px",
    "box-shadow:0 8px 24px rgba(0,0,0,0.65)"
  ].join(";");

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:bold;color:#38bdf8;">
      <span>KA AI SCAN & CLICK</span>
      <button id="ka-ai-hide" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>
    </div>
    <input id="ka-ai-key" type="password" placeholder="Dán Gemini API Key..." value="${apiKey}" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />
    <button id="ka-ai-start" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>
    <div id="ka-ai-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:48px;max-height:140px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng. Nhập API Key rồi bấm Bắt đầu.</div>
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

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return (
      rect.width > 4 &&
      rect.height > 4 &&
      st.display !== "none" &&
      st.visibility !== "hidden" &&
      parseFloat(st.opacity) > 0 &&
      !panel.contains(el)
    );
  }

  function scanScreen() {
    const root =
      document.querySelector(".perseus-renderer, .framework-perseus, main") ||
      document.body;

    // 1. Vùng câu hỏi
    const qArea =
      root.querySelector(".perseus-renderer") ||
      root.querySelector('[class*="question"]') ||
      root;
    const questionText = (qArea.innerText || "").replace(/\s+/g, " ").trim();

    // 2. Các lựa chọn trắc nghiệm + tọa độ
    const choiceNodes = Array.from(
      root.querySelectorAll(
        'button[role="radio"], button[role="checkbox"], [role="radio"], [role="checkbox"], .perseus-radio-option, label'
      )
    ).filter((el) => {
      if (!isVisible(el)) return false;
      const txt = (el.innerText || "").trim();
      return txt.length > 0 && txt.length < 400;
    });

    // Khử phần tử lồng nhau, giữ phần tử đại diện gọn nhất
    const choices = choiceNodes
      .filter((el) => !choiceNodes.some((other) => other !== el && el.contains(other)))
      .map((el, idx) => {
        const r = el.getBoundingClientRect();
        return {
          index: idx,
          el,
          text: (el.innerText || "").replace(/\s+/g, " ").trim(),
          x: Math.round(r.left + r.width / 2),
          y: Math.round(r.top + r.height / 2),
          rect: r
        };
      });

    // 3. Các ô tự luận / nhập số + tọa độ
    const inputNodes = Array.from(
      root.querySelectorAll(
        'input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea, [contenteditable="true"]'
      )
    ).filter((el) => isVisible(el) && !panel.contains(el));

    const inputs = inputNodes.map((el, idx) => {
      const r = el.getBoundingClientRect();
      return {
        index: idx,
        el,
        x: Math.round(r.left + r.width / 2),
        y: Math.round(r.top + r.height / 2),
        rect: r
      };
    });

    return { questionText, choices, inputs };
  }

  function clickAtCoord(el, x, y) {
    const target = document.elementFromPoint(x, y) || el;
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y
    };
    if (window.PointerEvent) {
      target.dispatchEvent(new PointerEvent("pointerdown", opts));
      target.dispatchEvent(new PointerEvent("pointerup", opts));
    }
    target.dispatchEvent(new MouseEvent("mousedown", opts));
    target.dispatchEvent(new MouseEvent("mouseup", opts));
    target.dispatchEvent(new MouseEvent("click", opts));
    if (typeof target.click === "function") target.click();
    if (typeof el.click === "function" && el !== target) el.click();
  }

  function setInputValue(el, value) {
    el.focus();
    const proto =
      el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) {
      setter.call(el, String(value));
    } else if (el.isContentEditable) {
      el.textContent = String(value);
    } else {
      el.value = String(value);
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  async function askAI(key, scanData) {
    const choiceList = scanData.choices
      .map((c) => `[${c.index}] (x=${c.x}, y=${c.y}): ${c.text}`)
      .join("\n");
    const inputCount = scanData.inputs.length;

    const prompt = [
      "Bạn là bộ giải bài tập trắc nghiệm và tự luận.",
      "Hãy trả về DUY NHẤT một JSON hợp lệ (không markdown, không giải thích dài).",
      'Nếu là trắc nghiệm: {"type":"choice","index":0,"answer":"..."}',
      'Nếu là tự luận/điền đáp án: {"type":"input","values":["..."]}',
      `Số ô tự luận tìm thấy: ${inputCount}`,
      `Danh sách lựa chọn:\n${choiceList || "(Không có)"}`,
      `Nội dung màn hình/câu hỏi:\n${scanData.questionText.slice(0, 2500)}`
    ].join("\n\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI không trả về JSON đúng định dạng");
    }
    return JSON.parse(jsonMatch[0]);
  }

  startBtn.onclick = async () => {
    apiKey = keyInput.value.trim();
    localStorage.setItem(STORAGE_KEY, apiKey);
    if (!apiKey) {
      statusBox.textContent = "Thiếu Gemini API Key.";
      return;
    }

    startBtn.disabled = true;
    statusBox.textContent = "Bước 1: Đang quét màn hình tìm câu hỏi & vùng đáp án...";

    try {
      const firstScan = scanScreen();
      if (!firstScan.questionText) {
        throw new Error("Không đọc được nội dung câu hỏi trên màn hình.");
      }

      statusBox.textContent = `Đã quét (${firstScan.choices.length} lựa chọn, ${firstScan.inputs.length} ô nhập). Đang gửi AI giải...`;
      const aiResult = await askAI(apiKey, firstScan);

      statusBox.textContent = "Bước 2: AI đã trả đáp án. Đang quét lại màn hình lấy tọa độ...";
      const secondScan = scanScreen();

      if (aiResult.type === "choice") {
        const idx = Number(aiResult.index);
        const targetChoice =
          secondScan.choices[idx] ||
          secondScan.choices.find(
            (c) =>
              aiResult.answer &&
              c.text.toLowerCase().includes(String(aiResult.answer).toLowerCase())
          );

        if (!targetChoice) {
          throw new Error("Không tìm thấy tọa độ đáp án sau khi quét lại.");
        }

        clickAtCoord(targetChoice.el, targetChoice.x, targetChoice.y);
        statusBox.textContent = `Đã bấm tọa độ (${targetChoice.x}, ${targetChoice.y}): ${targetChoice.text.slice(0, 80)}\nBấm Tiếp theo / Kiểm tra.`;
      } else if (aiResult.type === "input") {
        const vals = Array.isArray(aiResult.values) ? aiResult.values : [];
        if (!secondScan.inputs.length || !vals.length) {
          throw new Error("Không tìm thấy ô tự luận hoặc giá trị đáp án.");
        }

        vals.forEach((val, i) => {
          const inp = secondScan.inputs[i];
          if (!inp) return;
          clickAtCoord(inp.el, inp.x, inp.y);
          setInputValue(inp.el, val);
        });

        try {
          navigator.clipboard.writeText(String(vals[0]));
        } catch (_) {}

        const firstInp = secondScan.inputs[0];
        statusBox.textContent = `Đã điền "${vals.join(", ")}" tại tọa độ (${firstInp.x}, ${firstInp.y}).\nBấm Tiếp theo / Kiểm tra.`;
      } else {
        throw new Error("Định dạng phản hồi AI chưa hỗ trợ.");
      }
    } catch (err) {
      statusBox.textContent = "Lỗi: " + (err && err.message ? err.message : String(err));
    } finally {
      startBtn.disabled = false;
    }
  };

  window.__kaAiTool = { panel, scanScreen, clickAtCoord, setInputValue };
})();
