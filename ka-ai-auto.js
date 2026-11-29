(function () {
  if (window.__kaAiTool && window.__kaAiTool.panel) {
    try { window.__kaAiTool.panel.remove(); } catch (_) {}
  }

  const STORAGE_KEY = "KA_AI_GEMINI_KEY_V1";
  let apiKey = localStorage.getItem(STORAGE_KEY) || "";

  const panel = document.createElement("div");
  panel.style.cssText = [
    "position:fixed",
    "top:60px",
    "right:8px",
    "z-index:2147483647",
    "width:240px",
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
      <span>KA AI SCAN V5</span>
      <button id="ka-ai-hide" style="background:#334155;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:11px;">Ẩn</button>
    </div>
    <input id="ka-ai-key" type="password" placeholder="Dán Gemini API Key..." value="${apiKey}" style="width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin-bottom:6px;font-size:11px;" />
    <button id="ka-ai-start" style="width:100%;background:#16a34a;color:#fff;border:0;padding:8px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:6px;">Bắt đầu</button>
    <div id="ka-ai-status" style="background:#1e293b;color:#fde047;padding:7px;border-radius:6px;min-height:54px;max-height:160px;overflow-y:auto;white-space:pre-wrap;line-height:1.35;">Sẵn sàng V5. Tải lại trang rồi bấm Bắt đầu.</div>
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

    // Tìm mốc giới hạn vùng bài tập (trên "Nội dung liên quan" và trên thanh dưới cùng)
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

    // Lấy toàn bộ text trong vùng câu hỏi/bài tập để gửi AI đọc đề
    const questionText = allEls
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= minTop && r.top < maxBottom && r.height >= 16 && r.height < 140;
      })
      .map((el) => getText(el))
      .filter((t, i, arr) => t && t.length < 300 && arr.indexOf(t) === i)
      .join(" | ")
      .slice(0, 2500);

    // Tìm các hàng đáp án (thường rộng gần hết khung bài, cao khoảng 36–140px, nằm xếp chồng theo chiều dọc)
    const rowCandidates = allEls.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < minTop || r.bottom > maxBottom + 10) return false;
      if (r.width < window.innerWidth * 0.65 || r.height < 36 || r.height > 150) return false;

      const txt = getText(el);
      if (!txt || txt.length > 220) return false;
      if (/^(bỏ qua|kiểm tra kết quả|tiếp theo|ẩn|bắt đầu|hãy chọn 1 đáp án)/i.test(txt)) {
        return false;
      }

      // Loại trừ các hàng nằm bên trong nhau (chỉ giữ cấp hàng gọn nhất)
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

      // Hàng đáp án thường có chữ cái A/B/C/D, thẻ radio/checkbox, hoặc công thức/ký hiệu bên trong
      return (
        /^[A-E]\b/.test(txt) ||
        Boolean(el.querySelector('[role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"], .katex, svg'))
      );
    });

    // Khử trùng nếu hai phần tử bọc cùng một hàng ở cùng tọa độ top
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

    // Ưu tiên bấm vào nút/input/radio bên trong nếu có, không thì bấm vào điểm trung tâm hàng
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
      `Danh sách lựa chọn:\n${choiceList}`,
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
      if (!s1.choices.length && !s1.inputs.length) {
        statusBox.textContent =
          "0 lựa chọn, 0 ô nhập.\nĐề đọc được:\n" +
          (s1.questionText || "(trống)").slice(0, 160);
        return;
      }

      statusBox.textContent = `Thấy ${s1.choices.length} lựa chọn, ${s1.inputs.length} ô nhập. Đang hỏi AI...`;
      const ans = await askAI(apiKey, s1);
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
