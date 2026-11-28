import { evaluate } from "../../../engine/rules/medicaid-ce/index.js";
import type { Facts } from "../../../engine/types.js";

const fileInput = document.getElementById("notice-file") as HTMLInputElement;
const checkBtn = document.getElementById("check-btn") as HTMLButtonElement;
const resultDiv = document.getElementById("result") as HTMLDivElement;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

checkBtn.addEventListener("click", async () => {
  const file = fileInput.files?.[0];
  if (!file) {
    resultDiv.style.display = "block";
    resultDiv.textContent = "Please select a file first.";
    return;
  }

  const imageBase64 = await fileToBase64(file);

  let text = "";
  try {
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task: "explain", imageBase64, mimeType: file.type }),
    });
    const data = (await response.json()) as { text?: string; error?: string };
    text = data.text ?? data.error ?? "No response";
  } catch {
    text = "Could not connect to service.";
  }

  // Evaluate with an empty Facts object (extractor integration comes in later milestones).
  const facts: Facts = {};
  const decision = evaluate(facts);

  resultDiv.style.display = "block";
  resultDiv.innerHTML = `
    <strong>Status:</strong> ${decision.status}<br>
    <strong>Source:</strong> ${decision.reasons[0]?.source ?? "N/A"}<br>
    <strong>Notice text:</strong> ${text}
  `;
});
