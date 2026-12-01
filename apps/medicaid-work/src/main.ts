/**
 * Skeleton Key — Notice to Done (Medicaid) app controller.
 *
 * NETWORK INVARIANT: the only network request this page ever makes is to
 * its own /api/ai route (the Cloudflare Pages Function). It never sends
 * anything to an agency, email relay, fax service, or other external
 * endpoint. The filled PDF and .ics files are produced in the browser and
 * offered as downloads only.
 */

import { evaluate } from "../../../engine/rules/medicaid-ce/index.js";
import { getRoutesForState } from "../../../engine/routes/data.js";
import { generateReminders, toICSFile } from "../../../engine/reminders/index.js";
import { parseNoticeResponse } from "../../../engine/extractor/notice.js";
import { parseFactsResponse } from "../../../engine/extractor/facts.js";
import type { Facts, Decision, NoticeExplanation, SubmissionRoute, ICSReminder } from "../../../engine/types.js";
import {
  SAMPLE_DOCS,
  isSampleMode,
  gateFileInput,
  loadSampleFile,
  fileToBase64,
} from "./sample-mode.js";
import type { SampleDoc } from "./sample-mode.js";
import { createNavWarning } from "./nav-warning.js";

// ── App state ────────────────────────────────────────────────────────────────

interface AppState {
  step: 1 | 2 | 3 | 4 | 5;
  explanation: NoticeExplanation | null;
  facts: Facts;
  decision: Decision | null;
  stateCode: "LA" | "NE" | null;
  pdfBlobUrl: string | null;
}

const state: AppState = {
  step: 1,
  explanation: null,
  facts: {},
  decision: null,
  stateCode: null,
  pdfBlobUrl: null,
};

// ── DOM helpers ──────────────────────────────────────────────────────────────

const $ = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

function showError(message: string): void {
  const el = $("error-banner");
  el.textContent = message;
  el.classList.remove("hidden");
  el.scrollIntoView();
}

function hideError(): void {
  $("error-banner").classList.add("hidden");
}

function showStep(step: number): void {
  state.step = step as AppState["step"];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(".step"))) {
    el.classList.toggle("active", Number(el.dataset.step ?? el.id.replace("step", "")) === step);
  }
  for (const dot of Array.from(document.querySelectorAll<HTMLElement>("#progress .dot"))) {
    const n = Number(dot.dataset.step);
    dot.classList.toggle("done", n <= step);
  }
  window.scrollTo({ top: 0 });
}

// ── Countdown ────────────────────────────────────────────────────────────────

function renderCountdown(): void {
  const el = $("countdown");
  const deadline = state.explanation?.deadlineDate;
  if (!deadline) {
    el.style.display = "none";
    return;
  }
  const days = Math.ceil(
    (new Date(deadline).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
  );
  el.style.display = "block";
  el.textContent =
    days > 0
      ? `⏳ ${days} day${days === 1 ? "" : "s"} left to answer.`
      : `⚠️ Your deadline was ${deadline}. Call your Medicaid office now.`;
}

// ── AI calls (own Pages Function only) ──────────────────────────────────────

async function callAi(task: "explain" | "facts", file: File): Promise<string> {
  const imageBase64 = await fileToBase64(file);
  let response: Response;
  try {
    // The only network call: this app's own Cloudflare Pages Function at /ai.
    response = await fetch("/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, imageBase64, mimeType: file.type || "image/png" }),
    });
  } catch {
    throw new Error(
      "We could not reach the reading service. Check your internet, then try again."
    );
  }
  let data: { text?: string; error?: string };
  try {
    data = (await response.json()) as { text?: string; error?: string };
  } catch {
    throw new Error(
      "The reading service did not answer. Please wait a moment and try again."
    );
  }
  if (!response.ok || typeof data.text !== "string") {
    throw new Error(
      data.error
        ? `The reading service said: ${data.error}`
        : "The reading service did not answer. Please try again."
    );
  }
  return data.text;
}

// ── Step 1: notice ──────────────────────────────────────────────────────────

async function processNotice(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const text = await callAi("explain", file);
  const explanation = parseNoticeResponse(text);
  if (sampleDoc?.state) {
    explanation.state = sampleDoc.state;
  }
  state.explanation = explanation;
  state.stateCode =
    explanation.state === "LA" || explanation.state === "NE"
      ? explanation.state
      : sampleDoc?.state ?? null;

  const fields = $("notice-fields");
  fields.innerHTML = `
    <p class="kv"><b>What they ask:</b> ${escapeHtml(explanation.request || "—")}</p>
    <p class="kv"><b>Deadline:</b> ${escapeHtml(explanation.deadlineDate ?? "not stated")}</p>
    <p class="kv"><b>Case ID:</b> ${escapeHtml(explanation.caseId ?? "not stated")}</p>
    <p class="kv"><b>How to answer:</b> ${escapeHtml(explanation.howToRespond || "—")}</p>
  `;
  $("notice-result").classList.remove("hidden");
  if (explanation.caseId) nonProofFacts.caseId = explanation.caseId;
  renderCountdown();
}

// ── Step 2: proof + manual facts ─────────────────────────────────────────────

const MANUAL_FIELDS: Array<{
  key: keyof Facts & string;
  label: string;
  type: "number" | "checkbox" | "text";
}> = [
  { key: "workHoursThisMonth", label: "Hours you worked this month", type: "number" },
  { key: "communityServiceHoursThisMonth", label: "Hours you volunteered this month", type: "number" },
  { key: "workProgramHoursThisMonth", label: "Hours in a work program this month", type: "number" },
  { key: "monthlyIncome", label: "Money you made this month (dollars)", type: "number" },
  { key: "ageYears", label: "Your age", type: "number" },
  { key: "educationEnrolledHalfTime", label: "I am in school at least half-time", type: "checkbox" },
  { key: "isPregnant", label: "I am pregnant", type: "checkbox" },
  { key: "isCaretakerOfChildUnder14", label: "I care for a child 13 or younger", type: "checkbox" },
  { key: "isFormerFosterYouth", label: "I was in foster care as a youth", type: "checkbox" },
  { key: "isMedicallyFragile", label: "A doctor says work would harm my health", type: "checkbox" },
  { key: "isInmateOfPublicInstitution", label: "I live in a jail, prison, or public institution", type: "checkbox" },
  { key: "isInDrugAlcoholTreatment", label: "I am in drug or alcohol treatment", type: "checkbox" },
  { key: "isAmericanIndianOrAlaskaNative", label: "I am American Indian or Alaska Native", type: "checkbox" },
  { key: "memberName", label: "Your full name", type: "text" },
];

function renderManualFields(): void {
  const box = $("manual-facts");
  for (const f of MANUAL_FIELDS) {
    const label = document.createElement("label");
    label.textContent = f.label;
    let input: HTMLInputElement;
    if (f.type === "checkbox") {
      input = document.createElement("input");
      input.type = "checkbox";
      input.style.width = "28px";
      input.style.height = "28px";
      input.style.minHeight = "28px";
      label.insertBefore(input, label.firstChild);
      box.appendChild(label);
    } else {
      input = document.createElement("input");
      input.type = f.type;
      input.dataset.factsKey = f.key;
      label.appendChild(input);
      box.appendChild(label);
    }
    input.dataset.factsKey = f.key;
  }
}

/** Facts that come from the notice or from the user's own typing (not proofs). */
const nonProofFacts: Facts = {};

/** Per-document proof facts, keyed by the sample doc file (or file name+size). */
const proofContributions = new Map<string, Facts>();

/** Numeric Facts that must be summed across several proof documents. */
const SUMMED_NUMERIC_FACTS = new Set([
  "workHoursThisMonth",
  "communityServiceHoursThisMonth",
  "workProgramHoursThisMonth",
  "combinedQualifyingHoursThisMonth",
  "monthlyIncome",
  "sixMonthAverageMonthlyIncome",
]);

function mergeFacts(): void {
  const merged: Record<string, unknown> = { ...nonProofFacts };
  // Sum numeric facts across every processed proof document.
  const sums: Record<string, number> = {};
  for (const ext of proofContributions.values()) {
    for (const [k, v] of Object.entries(definedOnly(ext))) {
      if (SUMMED_NUMERIC_FACTS.has(k) && typeof v === "number") {
        sums[k] = (sums[k] ?? 0) + v;
      }
    }
  }
  // Non-numeric (and not-yet-known) facts from the latest proofs.
  for (const ext of proofContributions.values()) {
    for (const [k, v] of Object.entries(definedOnly(ext))) {
      if (SUMMED_NUMERIC_FACTS.has(k)) continue;
      if (v !== undefined && merged[k] === undefined) merged[k] = v;
    }
  }
  // Typed values win; otherwise use the summed proof hours and income.
  for (const [k, s] of Object.entries(sums)) {
    if (merged[k] === undefined) merged[k] = s;
  }
  state.facts = merged as Facts;
}

function collectManualFacts(): void {
  for (const input of Array.from(document.querySelectorAll<HTMLInputElement>(
    "#manual-facts input[data-facts-key]"
  ))) {
    const key = input.dataset.factsKey as keyof Facts & string;
    if (input.type === "checkbox") {
      if (input.checked) (nonProofFacts as Record<string, unknown>)[key] = true;
    } else if (input.type === "number" && input.value !== "") {
      const n = Number(input.value);
      if (Number.isFinite(n)) (nonProofFacts as Record<string, unknown>)[key] = n;
    } else if (input.type === "text" && input.value !== "") {
      (nonProofFacts as Record<string, unknown>)[key] = input.value;
    }
  }
  mergeFacts();
}

async function processProof(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const text = await callAi("facts", file);
  const extracted = parseFactsResponse(text);
  const key = sampleDoc ? sampleDoc.file : `${file.name}:${file.size}`;
  proofContributions.set(key, extracted);
  mergeFacts();
  const status = $("proof-status");
  status.textContent =
    proofContributions.size === 1
      ? "We read 1 proof document. Check your numbers below, then press Check my status."
      : `We read ${proofContributions.size} proof documents. Hours are added together.`;
  status.classList.remove("hidden");
}

function definedOnly(facts: Facts): Facts {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(facts)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Facts;
}

// ── Step 3: decision + routes ──────────────────────────────────────────────

const STATUS_TEXT: Record<Decision["status"], string> = {
  MEETS: "MEETS — you look on track",
  EXEMPT: "EXEMPT — the rules may not apply to you",
  NEEDS_MORE: "NEEDS MORE — add more proof",
};

/**
 * Exemption checklist items shown when status is NEEDS_MORE.
 * Each toggle re-runs evaluate() with the extra fact set to true.
 */
const EXEMPTION_TOGGLES: Array<{
  label: string;
  factsKey: keyof Facts;
}> = [
  { label: "I care for a child age 13 or younger", factsKey: "isCaretakerOfChildUnder14" },
  { label: "I am pregnant or recently gave birth", factsKey: "isPregnant" },
  { label: "A doctor says work would harm my health", factsKey: "isMedicallyFragile" },
  { label: "I am American Indian or Alaska Native", factsKey: "isAmericanIndianOrAlaskaNative" },
  { label: "I was in foster care before age 18", factsKey: "isFormerFosterYouth" },
  { label: "I am in drug or alcohol treatment", factsKey: "isInDrugAlcoholTreatment" },
  { label: "I am a veteran with a 100% disability rating", factsKey: "isVeteranWithTotalDisabilityRating" },
];

/** Return the clause results that explain the final status (hide "not provided" noise). */
function decidingReasons(decision: Decision): typeof decision.reasons {
  if (decision.status === "MEETS") {
    // Show only the clause(s) that actually met.
    return decision.reasons.filter((r) => r.status === "MEETS");
  }
  if (decision.status === "EXEMPT") {
    // Show only the clause that triggered the exemption.
    return decision.reasons.filter((r) => r.status === "EXEMPT");
  }
  // NEEDS_MORE: skip pure "not provided" reasons, cap at 3, prefer those with richer text.
  const notProvided = /not provided|not stated/i;
  const actionable = decision.reasons.filter(
    (r) => r.status === "NEEDS_MORE" && !notProvided.test(r.reason)
  );
  const filler = decision.reasons.filter(
    (r) => r.status === "NEEDS_MORE" && notProvided.test(r.reason)
  );
  return [...actionable, ...filler].slice(0, 3);
}

function renderDecision(): void {
  const decision = state.decision!;
  $("decision-chip").innerHTML =
    `<span class="chip ${decision.status}">${STATUS_TEXT[decision.status]}</span>`;

  const reasons = $("decision-reasons");
  reasons.innerHTML = "";

  for (const r of decidingReasons(decision)) {
    const div = document.createElement("div");
    div.className = "reason";
    const statusWord = r.status === "MEETS" ? "Met" : r.status === "EXEMPT" ? "Exempt" : "Needs more";
    div.innerHTML = `
      <span class="law-pill">${escapeHtml(statusWord)}</span>
      <div>${escapeHtml(r.reason)}</div>
      <details class="law"><summary>Show the law</summary>
        <div class="citation">${escapeHtml(r.source)}</div>
      </details>
    `;
    reasons.appendChild(div);
  }

  // Exemption checklist — only shown when NEEDS_MORE.
  renderExemptionChecklist(decision);

  renderRoutes($("routes"));
}

function renderExemptionChecklist(decision: Decision): void {
  // Remove any existing checklist.
  const existing = $("exemption-checklist");
  if (existing) existing.remove();

  if (decision.status !== "NEEDS_MORE") return;

  const card = document.createElement("div");
  card.id = "exemption-checklist";
  card.className = "card";
  card.innerHTML = `<h3 style="margin:0 0 8px;color:var(--navy);font-size:18px;">Do any of these apply to you?</h3>
    <p class="hint" style="margin:0 0 10px;">Check any that fit. We will re-check your status right away.</p>`;

  for (const toggle of EXEMPTION_TOGGLES) {
    const label = document.createElement("label");
    label.style.cssText = "display:flex;align-items:center;gap:10px;margin:8px 0;font-size:17px;";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.style.cssText = "width:28px;height:28px;min-height:28px;flex-shrink:0;";
    // Pre-tick if already in state.facts.
    cb.checked = !!(state.facts as Record<string, unknown>)[toggle.factsKey];

    cb.addEventListener("change", () => {
      // Apply the toggle's fact and re-evaluate.
      (nonProofFacts as Record<string, unknown>)[toggle.factsKey] = cb.checked || undefined;
      if (!cb.checked) delete (nonProofFacts as Record<string, unknown>)[toggle.factsKey];
      mergeFacts();
      state.decision = evaluate(state.facts);
      renderDecision();
    });

    label.appendChild(cb);
    label.append(toggle.label);
    card.appendChild(label);
  }

  // Insert the checklist after decision-reasons card, before the routes card.
  const step3 = $("step3");
  const routesCard = $("routes").closest(".card");
  step3.insertBefore(card, routesCard);
}

function renderRoutes(container: HTMLElement): void {
  const routes: SubmissionRoute[] = state.stateCode
    ? getRoutesForState(state.stateCode)
    : [];
  container.innerHTML = "";
  if (routes.length === 0) {
    container.innerHTML = "<p class='hint'>We could not tell your state from the notice. We show Louisiana (LA) and Nebraska (NE) in this demo.</p>";
    return;
  }
  for (const route of routes) {
    const card = document.createElement("div");
    card.className = "route-card";
    card.innerHTML = `
      <span class="icon" aria-hidden="true">${routeIcon(route)}</span>
      <span class="body">
        <span class="method">${escapeHtml(route.method)}</span><br>
        <span class="detail">${escapeHtml(route.label)}<br>${escapeHtml(route.detail ?? "")}</span>
      </span>
      <button class="copy-btn" type="button">Copy</button>
    `;
    const copyBtn = card.querySelector<HTMLButtonElement>(".copy-btn")!;
    copyBtn.addEventListener("click", () => {
      void navigator.clipboard?.writeText(route.detail ?? route.label);
      copyBtn.textContent = "Copied";
    });
    container.appendChild(card);
  }
}

function routeIcon(route: SubmissionRoute): string {
  switch (route.method) {
    case "online": case "qr": return "🌐";
    case "email": return "✉️";
    case "fax": return "📠";
    case "mail": return "📬";
    case "phone": return "📞";
    case "in-person": return "🏢";
  }
}

// ── Step 4: form + reminders ────────────────────────────────────────────────

function renewalDate(deadline: Date): Date {
  const d = new Date(deadline);
  d.setUTCMonth(d.getUTCMonth() + 6);
  return d;
}

async function loadLaTemplate(): Promise<Uint8Array | undefined> {
  // The official LA form template is served from this app (no third party).
  try {
    const response = await fetch("/forms/la-verification-form.pdf");
    if (!response.ok) return undefined;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return undefined;
  }
}

async function buildForm(): Promise<void> {
  const status = $("form-status");
  try {
    // Dynamic import keeps pdf-lib out of the initial page-load bundle.
    const { fillForm } = await import("../../../engine/form/index.js");
    const template =
      state.stateCode === "LA" ? await loadLaTemplate() : undefined;
    const bytes = await fillForm(state.facts, state.stateCode ?? "LA", template);
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    state.pdfBlobUrl = URL.createObjectURL(blob);
    const link = $<HTMLAnchorElement>("download-form");
    link.href = state.pdfBlobUrl;
    status.textContent =
      `Your form is ready (${Math.max(1, Math.round(blob.size / 1024))} kB).` +
      (template
        ? " It is the state's own form, filled in. Nothing was sent anywhere."
        : " We could not load the state form template, so this is a plain page. Nothing was sent anywhere.");
    $("form-actions").classList.remove("hidden");

    navWarning = createNavWarning();
    window.addEventListener("beforeunload", navWarning.handler);
    link.addEventListener("click", () => navWarning?.markDownloaded());
  } catch (err) {
    status.textContent =
      err instanceof Error
        ? `We could not fill the form: ${err.message}`
        : "We could not fill the form.";
  }
}

function buildReminders(): void {
  const deadline = state.explanation?.deadlineDate;
  if (!deadline) return;
  const deadlineDate = new Date(deadline);
  const renewal = renewalDate(deadlineDate);
  const reminders = generateReminders(deadlineDate, renewal);
  const pairs: Array<[string, ICSReminder]> = [
    ["ics-deadline", reminders[0]!],
    ["ics-renewal", reminders[1]!],
    ["ics-deadline-2", reminders[0]!],
    ["ics-renewal-2", reminders[1]!],
  ];
  for (const [id, reminder] of pairs) {
    const a = $<HTMLAnchorElement>(id);
    a.href = URL.createObjectURL(
      new Blob([toICSFile([reminder])], { type: "text/calendar" })
    );
  }
}

let navWarning: ReturnType<typeof createNavWarning> | null = null;

// ── Sample sheet ─────────────────────────────────────────────────────────────

function openSampleSheet(kind: "notice" | "proof"): void {
  const list = $("sample-list");
  list.innerHTML = "";
  for (const doc of SAMPLE_DOCS.filter((d) => d.kind === kind)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "doc";
    btn.textContent = doc.label;
    btn.addEventListener("click", async () => {
      closeSampleSheet();
      await useSampleDoc(doc);
    });
    list.appendChild(btn);
  }
  $("samplesheet").classList.add("open");
}

function closeSampleSheet(): void {
  $("samplesheet").classList.remove("open");
}

async function useSampleDoc(doc: SampleDoc): Promise<void> {
  hideError();
  try {
    const file = await loadSampleFile(doc);
    if (doc.kind === "notice") {
      await processNotice(file, doc);
      showStep(1); // stay on step 1; result card appears below
      $("notice-result").scrollIntoView({ behavior: "smooth" });
    } else {
      await processProof(file, doc);
      $("proof-status").scrollIntoView({ behavior: "smooth" });
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not load the sample document.";
    showError(`We could not use that sample. ${message}`);
  }
}

// ── Wiring ──────────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function init(): void {
  renderManualFields();

  // Sample_Mode gate on both file inputs (no-op when the flag is off).
  const noticeInput = $<HTMLInputElement>("notice-file");
  const proofInput = $<HTMLInputElement>("proof-file");
  gateFileInput(noticeInput, (doc) => void useSampleDoc(doc));
  gateFileInput(proofInput, (doc) => void useSampleDoc(doc));

  if (isSampleMode()) {
    for (const id of ["notice-note", "proof-note"]) {
      $(id).classList.remove("hidden");
    }
  }

  // Real file picks (production mode only; disabled in Sample_Mode).
  noticeInput.addEventListener("change", async () => {
    const file = noticeInput.files?.[0];
    if (!file) return;
    try {
      await processNotice(file);
      $("notice-result").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      showError(err instanceof Error ? err.message : "We could not read that notice.");
    }
  });
  proofInput.addEventListener("change", async () => {
    const file = proofInput.files?.[0];
    if (!file) return;
    try {
      await processProof(file);
    } catch (err) {
      showError(err instanceof Error ? err.message : "We could not read that proof.");
    }
  });

  $("try-samples").addEventListener("click", () => openSampleSheet("notice"));
  $("try-samples-proof").addEventListener("click", () => openSampleSheet("proof"));
  $("close-sheet").addEventListener("click", closeSampleSheet);

  $("to-step2").addEventListener("click", () => {
    hideError();
    showStep(2);
  });

  $("check-status").addEventListener("click", () => {
    hideError();
    collectManualFacts();
    state.decision = evaluate(state.facts);
    renderDecision();
    showStep(3);
    buildReminders(); // requires deadline; inert if absent
  });

  $("to-step4").addEventListener("click", () => {
    hideError();
    showStep(4);
    void buildForm();
    buildReminders();
  });

  $("to-step5").addEventListener("click", () => {
    hideError();
    showStep(5);
    renderRoutes($("routes-final"));
  });
}

init();
