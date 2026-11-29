import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
let modPath = "./dist/index.js";
let inputFile = null;
let asJson = false;
const rest = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--mod" || a === "-m") {
    modPath = args[++i];
  } else if (a === "--file" || a === "-f") {
    inputFile = args[++i];
  } else if (a === "--json") {
    asJson = true;
  } else {
    rest.push(a);
  }
}

async function readText() {
  if (inputFile) {
    return fs.readFileSync(path.resolve(inputFile), "utf8");
  }
  if (rest.length > 1) {
    return rest.slice(1).join(" ").replace(/\\n/g, "\n");
  }
  if (!process.stdin.isTTY) {
    const chunks = [];
    for await (const chunk of process.stdin) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk));
    }
    return chunks.join("");
  }
  return "";
}

function printSol(title, sol) {
  if (!sol) {
    console.log(`[${title}] Không giải được hoặc dữ liệu chưa đủ chắc chắn (null).`);
    return;
  }
  if (asJson) {
    console.log(JSON.stringify({ mode: title, ...sol }, null, 2));
    return;
  }
  console.log(`=== ${title} ===`);
  console.log("Đáp án:", sol.text);
  if (sol.steps?.length) {
    console.log("Các bước / lý do:");
    for (const s of sol.steps) console.log(" -", s);
  }
  if (sol.guide) console.log("Gợi ý:", sol.guide);
}

function usage() {
  console.log(
    [
      "Cách dùng khan-math9.mjs [--mod ./dist/index.js] [--json]:",
      '  node khan-math9.mjs sys-check "<đề đúng/sai hệ pt>"',
      '  node khan-math9.mjs sys "<pt1>" "<pt2>" [cramer|elimination|substitution]',
      '  node khan-math9.mjs ineq "<bất phương trình>" [biến=x]',
      '  node khan-math9.mjs eval "<biểu thức>"',
      '  node khan-math9.mjs domain "<biểu thức>" [biến=x]',
      '  node khan-math9.mjs quad "<phương trình bậc hai>" [biến=x]',
      '  node khan-math9.mjs vieta "<pt bậc hai>" ["<biểu thức đối xứng>"]',
      '  node khan-math9.mjs tri a=10 B=30',
      '  node khan-math9.mjs --file de.txt   (tự động thử sys-check)',
    ].join("\n")
  );
}

async function main() {
  const cmd = rest[0];
  if (!cmd || cmd === "--help" || cmd === "-h") {
    usage();
    process.exit(0);
  }

  const resolvedMod = path.resolve(modPath);
  if (!fs.existsSync(resolvedMod)) {
    console.error(`Không tìm thấy ${resolvedMod}. Hãy biên dịch TypeScript sang thư mục dist trước.`);
    process.exit(1);
  }

  const M = await import(pathToFileURL(resolvedMod).href);

  if (inputFile && cmd !== "sys-check") {
    const content = fs.readFileSync(path.resolve(inputFile), "utf8");
    printSol("sys-check", M.answerSystemQuestion(content));
    return;
  }

  switch (cmd) {
    case "sys-check": {
      const raw = await readText();
      printSol("sys-check", M.answerSystemQuestion(raw));
      break;
    }
    case "sys": {
      const [, eq1, eq2, method = "elimination"] = rest;
      printSol("sys", M.solveSystem(eq1, eq2, method));
      break;
    }
    case "ineq": {
      const [, ineq, variable = "x"] = rest;
      printSol("ineq", M.solveInequality(ineq, variable));
      break;
    }
    case "eval": {
      const expr = await readText();
      printSol("eval", M.evaluate(expr));
      break;
    }
    case "domain": {
      const [, expr, variable = "x"] = rest;
      printSol("domain", M.domain(expr, variable));
      break;
    }
    case "quad": {
      const [, eq, variable = "x"] = rest;
      printSol("quad", M.solveQuadratic(eq, variable));
      break;
    }
    case "vieta": {
      const [, eq, expr, variable = "x"] = rest;
      printSol("vieta", M.vieta(eq, expr, variable));
      break;
    }
    case "tri": {
      const input = {};
      for (const kv of rest.slice(1)) {
        const [k, v] = kv.split("=");
        if (k && v !== undefined) input[k] = v;
      }
      printSol("tri", M.rightTriangle(input));
      break;
    }
    default:
      usage();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error("Lỗi:", err);
  process.exit(1);
});
