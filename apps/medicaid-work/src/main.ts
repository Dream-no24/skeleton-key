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
import { clockNow, daysUntil, renderDemoLine } from "../../shared/demo-clock.js";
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
import { requestAi, SAVED_READING_NOTE } from "./ai-client.js";
import type { AiResult } from "./ai-client.js";
import { createNavWarning } from "./nav-warning.js";
import { ICON, routeIconSvg } from "../../shared/icons.js";
import { friendlyDate } from "../../shared/format.js";
import { watchActionsHeight } from "../../shared/layout.js";

// ── App state ────────────────────────────────────────────────────────────────

interface AppState {
  /** True while the flow uses a bundled sample notice (fixed demo date). */
  demoClock: boolean;
  step: 1 | 2 | 3 | 4 | 5;
  explanation: NoticeExplanation | null;
  facts: Facts;
  decision: Decision | null;
  stateCode: "LA" | "NE" | null;
  pdfBlobUrl: string | null;
}

const state: AppState = {
  demoClock: false,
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
  // Thin progress bar: 4 stages, the form and send screens share the last one.
  const pct = Math.min(step, 4) * 25;
  const bar = $("progress");
  bar.setAttribute("aria-valuenow", String(pct));
  const fill = bar.querySelector<HTMLElement>("i");
  if (fill) fill.style.width = `${pct}%`;
  const heading = document.querySelector<HTMLElement>(".step.active .q");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
  window.scrollTo({ top: 0 });
}

// ── Countdown ────────────────────────────────────────────────────────────────

function renderCountdown(): void {
  const el = $("countdown");
  const deadline = state.explanation?.deadlineDate;
  if (!deadline) {
    el.style.display = "none";
    renderDemoLine(el, false);
    return;
  }
  const days = daysUntil(deadline, clockNow(state.demoClock));
  el.style.display = "block";
  el.textContent =
    days > 0
      ? `${days} day${days === 1 ? "" : "s"} left to answer.`
      : `Your deadline was ${deadline}. Call your Medicaid office now.`;
  renderDemoLine(el, state.demoClock);
}

// ── AI calls (own Pages Function only) ──────────────────────────────────────

async function callAi(
  task: "explain" | "facts",
  file: File,
  sampleDoc?: SampleDoc
): Promise<AiResult> {
  const imageBase64 = await fileToBase64(file);
  return requestAi({
    task,
    imageBase64,
    mimeType: file.type || "image/png",
    ...(sampleDoc ? { sampleFile: sampleDoc.file } : {}),
  });
}

// ── Step 1: notice ──────────────────────────────────────────────────────────

async function processNotice(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const { text, fromCache } = await callAi("explain", file, sampleDoc);
  state.demoClock = sampleDoc !== undefined; // samples use the fixed demo date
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
    <p class="kv"><b>What they ask</b> ${escapeHtml(explanation.request || "—")}</p>
    <p class="kv"><b>Deadline</b> ${escapeHtml(explanation.deadlineDate ?? "not stated")}</p>
    <p class="kv"><b>Case ID</b> ${escapeHtml(explanation.caseId ?? "not stated")}</p>
    <p class="kv"><b>How to answer</b> ${escapeHtml(explanation.howToRespond || "—")}</p>
    ${fromCache ? `<p class="p small saved-note">${SAVED_READING_NOTE}</p>` : ""}
  `;
  $("notice-result").classList.remove("hidden");
  $("step1").classList.add("ready"); // Next replaces the camera button
  if (explanation.caseId) noticeFacts.caseId = explanation.caseId;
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
      label.className = "check";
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

/** Facts that come from the notice (not proofs, not the user's typing). */
const noticeFacts: Facts = {};

/** Facts the user typed into the manual fields on step 2. */
const manualFacts: Facts = {};

/** Per-document proof facts, keyed by the sample doc file (or file name+size). */
const proofContributions = new Map<string, Facts>();

/** Display label for each processed proof document. */
const proofLabels = new Map<string, string>();

/** In-flight /ai proof reads. "Check my status" waits for all of them. */
const pendingProofReads = new Set<Promise<unknown>>();

/** True while the "Use all sample proof" run is loading documents. */
let loadingAllSamples = false;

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
  const merged: Record<string, unknown> = { ...noticeFacts, ...manualFacts };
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
  // Manual facts are re-read fresh every time, so clearing a field
  // actually clears it (typed values never go stale).
  const manual = manualFacts as Record<string, unknown>;
  for (const f of MANUAL_FIELDS) delete manual[f.key];
  for (const input of Array.from(document.querySelectorAll<HTMLInputElement>(
    "#manual-facts input[data-facts-key]"
  ))) {
    const key = input.dataset.factsKey as keyof Facts & string;
    if (input.type === "checkbox") {
      if (input.checked) manual[key] = true;
    } else if (input.type === "number" && input.value !== "") {
      const n = Number(input.value);
      if (Number.isFinite(n)) manual[key] = n;
    } else if (input.type === "text" && input.value !== "") {
      manual[key] = input.value;
    }
  }
  mergeFacts();
}

/** Render the running list of added proofs (label, hours, pay) + totals. */
function renderProofList(): void {
  const list = $("proof-list");
  let totalHours = 0;
  let totalPay = 0;
  list.innerHTML = "";
  for (const [key, facts] of proofContributions) {
    const label = proofLabels.get(key) ?? key;
    const rec = manualFactsRecord(facts);
    const hours =
      firstNumber(
        rec.workHoursThisMonth,
        rec.communityServiceHoursThisMonth,
        rec.workProgramHoursThisMonth,
        rec.combinedQualifyingHoursThisMonth
      );
    const pay = firstNumber(rec.monthlyIncome);
    totalHours += hours;
    totalPay += pay;
    const li = document.createElement("li");
    li.className = "doc";
    const hoursText = hours > 0 ? `${trimNum(hours)} hours` : "no hours read";
    const payText = pay > 0 ? `$${trimNum(pay)}` : "";
    li.innerHTML = `<span class="ico ok" aria-hidden="true">${ICON.check}</span><div><b>${escapeHtml(label)}</b><small>${escapeHtml(
      `${hoursText}${payText ? ` · ${payText}` : ""}`
    )}</small></div>`;
    list.appendChild(li);
  }
  $("proof-totals-row").classList.toggle("hidden", proofContributions.size === 0);
  $("proof-totals").textContent =
    proofContributions.size === 0
      ? ""
      : `${trimNum(totalHours)} h · $${trimNum(totalPay)}`;
}

function manualFactsRecord(facts: Facts): Record<string, unknown> {
  return facts as Record<string, unknown>;
}

function firstNumber(...values: unknown[]): number {
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  }
  return 0;
}

function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

/** Keep "Check my status" disabled while any /ai proof read is in flight. */
function refreshCheckButton(): void {
  const btn = $<HTMLButtonElement>("check-status");
  const busy = pendingProofReads.size > 0 || loadingAllSamples;
  btn.disabled = busy;
  btn.textContent = busy
    ? "Reading your proof…"
    : "Check my status";
}

/** Sample proofs shown from a recorded reading (live reader failed). */
const savedReadings = new Set<string>();

async function doProcessProof(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const { text, fromCache } = await callAi("facts", file, sampleDoc);
  const extracted = parseFactsResponse(text);
  const key = sampleDoc ? sampleDoc.file : `${file.name}:${file.size}`;
  proofContributions.set(key, extracted);
  if (fromCache) savedReadings.add(key);
  else savedReadings.delete(key);
  proofLabels.set(key, sampleDoc?.label ?? file.name);
  mergeFacts();
  renderProofList();
  const status = $("proof-status");
  status.textContent =
    proofContributions.size === 1
      ? "We read 1 proof document. Check your numbers below, then press Check my status."
      : `We read ${proofContributions.size} proof documents. Hours are added together.`;
  if (savedReadings.size > 0) status.textContent += ` ${SAVED_READING_NOTE}`;
  status.classList.remove("hidden");
  // A decision may already be on screen (the user pressed Check while this
  // proof was still being read, or went back a step). Re-run it so the
  // numbers shown always reflect every proof we have.
  if (state.decision) {
    state.decision = evaluate(state.facts, () => clockNow(state.demoClock).toISOString());
    renderDecision();
  }
}

function processProof(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const work = doProcessProof(file, sampleDoc);
  pendingProofReads.add(work);
  refreshCheckButton();
  const status = $("proof-status");
  status.textContent = "We are reading your proof. This can take a moment…";
  status.classList.remove("hidden");
  void work.catch(() => {}); // rejection surfaces to the caller below
  return work.finally(() => {
    pendingProofReads.delete(work);
    refreshCheckButton();
  });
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
  MEETS: "You meet the rule",
  EXEMPT: "The rule may not apply to you",
  NEEDS_MORE: "We need more from you",
};

const STATUS_SUMMARY: Record<Decision["status"], string> = {
  MEETS: "This month counts.",
  EXEMPT: "You may not need to show work hours.",
  NEEDS_MORE: "Add more proof, or tell us if an exception fits.",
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
    `<span class="pill ${decision.status}">${decision.status === "MEETS" ? ICON.check : ""}${STATUS_TEXT[decision.status]}</span>`;
  $("decision-summary").textContent = STATUS_SUMMARY[decision.status];

  // Key facts. The 80-hour and $580 thresholds are from docs/rules-source.md.
  const f = state.facts as Record<string, unknown>;
  const hours =
    firstNumber(f.workHoursThisMonth) ||
    firstNumber(f.combinedQualifyingHoursThisMonth) ||
    firstNumber(f.communityServiceHoursThisMonth) + firstNumber(f.workProgramHoursThisMonth);
  const income = firstNumber(f.monthlyIncome);
  $("big-hours").textContent = trimNum(hours);
  $("fact-hours").textContent = `${trimNum(hours)} (need 80)`;
  $("fact-income").textContent = `$${trimNum(income)} (need $580)`;
  const reply = state.explanation?.deadlineDate;
  $("fact-reply").textContent = reply ? friendlyDate(reply) : "not stated";

  const reasons = $("decision-reasons");
  reasons.innerHTML = "";
  for (const r of decidingReasons(decision)) {
    const div = document.createElement("div");
    div.className = "reason";
    const statusWord = r.status === "MEETS" ? "Met" : r.status === "EXEMPT" ? "Exempt" : "Needs more";
    div.innerHTML = `
      <span class="tag">${escapeHtml(statusWord)}</span>
      <div>${escapeHtml(r.reason)}</div>
      <div class="citation">${escapeHtml(r.source)}</div>
    `;
    reasons.appendChild(div);
  }
  // When more is needed, the reasons say what is missing, so show them.
  ($("law-details") as HTMLDetailsElement).open = decision.status === "NEEDS_MORE";

  // Exemption checklist — only shown when NEEDS_MORE.
  renderExemptionChecklist(decision);
}

function renderExemptionChecklist(decision: Decision): void {
  // Remove any existing checklist.
  const existing = $("exemption-checklist");
  if (existing) existing.remove();

  if (decision.status !== "NEEDS_MORE") return;

  const card = document.createElement("div");
  card.id = "exemption-checklist";
  card.className = "card";
  card.innerHTML = `<h2>Do any of these apply to you?</h2>
    <p class="p small">Check any that fit. We will re-check your status right away.</p>`;

  for (const toggle of EXEMPTION_TOGGLES) {
    const label = document.createElement("label");
    label.className = "check";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    // Pre-tick if already in state.facts.
    cb.checked = !!(state.facts as Record<string, unknown>)[toggle.factsKey];

    cb.addEventListener("change", () => {
      // Apply the toggle's fact, keep the step-2 checkbox in sync (the
      // step-2 inputs are re-read on every "Check my status"), and
      // re-evaluate.
      (manualFacts as Record<string, unknown>)[toggle.factsKey] = cb.checked || undefined;
      if (!cb.checked) delete (manualFacts as Record<string, unknown>)[toggle.factsKey];
      const step2Input = document.querySelector<HTMLInputElement>(
        `#manual-facts input[data-facts-key="${toggle.factsKey}"]`
      );
      if (step2Input) step2Input.checked = cb.checked;
      mergeFacts();
      state.decision = evaluate(state.facts, () => clockNow(state.demoClock).toISOString());
      renderDecision();
    });

    label.appendChild(cb);
    label.append(toggle.label);
    card.appendChild(label);
  }

  // Insert the checklist right after the "See the law" block.
  $("law-details").insertAdjacentElement("afterend", card);
}

function renderRoutes(container: HTMLElement): void {
  const routes: SubmissionRoute[] = state.stateCode
    ? getRoutesForState(state.stateCode)
    : [];
  container.innerHTML = "";
  if (routes.length === 0) {
    container.innerHTML = "<p class='p small'>We could not tell your state from the notice. We show Louisiana (LA) and Nebraska (NE) in this demo.</p>";
    return;
  }
  for (const route of routes) {
    const card = document.createElement("div");
    card.className = "route-row";
    card.innerHTML = `
      <span class="ico" aria-hidden="true">${routeIconSvg(route.method)}</span>
      <span class="body">
        <span class="method">${escapeHtml(route.method)}</span>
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
    btn.innerHTML = `<span class="ico" aria-hidden="true">${ICON.file}</span><span><b>${escapeHtml(doc.label)}</b></span>`;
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

/** Pay-stub samples, in reading order (stub 1 covers the first half of the month). */
const PAYSTUB_SAMPLES = (): SampleDoc[] =>
  SAMPLE_DOCS.filter((d) => d.kind === "proof" && d.file.startsWith("sample-paystub"));

/**
 * Load every pay-stub sample, one after another, so their hours and pay
 * add up (44 h / $506 + 38 h / $437 = 82 h / $943).
 */
async function useAllSampleProof(): Promise<void> {
  if (loadingAllSamples) return;
  hideError();
  loadingAllSamples = true;
  refreshCheckButton();
  const btn = $<HTMLButtonElement>("use-all-samples");
  const label = btn.textContent;
  try {
    const docs = PAYSTUB_SAMPLES();
    let index = 0;
    for (const doc of docs) {
      index++;
      btn.textContent = `Reading pay stub ${index} of ${docs.length}…`;
      const file = await loadSampleFile(doc);
      await processProof(file, doc);
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not load the sample documents.";
    showError(`We could not use the samples. ${message}`);
  } finally {
    loadingAllSamples = false;
    btn.textContent = label;
    refreshCheckButton();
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
  watchActionsHeight();
  if (isSampleMode()) document.body.classList.add("sample-mode");
  renderManualFields();

  // Sample_Mode gate on both file inputs (no-op when the flag is off).
  const noticeInput = $<HTMLInputElement>("notice-file");
  const proofInput = $<HTMLInputElement>("proof-file");
  gateFileInput(noticeInput);
  gateFileInput(proofInput);

  // Primary camera button: opens the (hidden) file input. The sample-only
  // demo never takes a file, so it opens the sample list instead.
  $("take-photo").addEventListener("click", () => {
    if (isSampleMode()) openSampleSheet("notice");
    else noticeInput.click();
  });
  $("notice-sample-row").addEventListener("click", () => {
    const doc = SAMPLE_DOCS.find((d) => d.kind === "notice");
    if (doc) void useSampleDoc(doc);
  });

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
  $("try-samples-proof").addEventListener("click", () => {
    if (isSampleMode()) openSampleSheet("proof");
    else proofInput.click();
  });
  $("close-sheet").addEventListener("click", closeSampleSheet);

  $("to-step2").addEventListener("click", () => {
    hideError();
    showStep(2);
  });

  $("check-status").addEventListener("click", async () => {
    hideError();
    // Never decide on half-read proofs: wait for every in-flight /ai
    // proof read to finish before evaluating.
    if (pendingProofReads.size > 0) {
      refreshCheckButton();
      await Promise.allSettled(Array.from(pendingProofReads));
    }
    collectManualFacts();
    state.decision = evaluate(state.facts, () => clockNow(state.demoClock).toISOString());
    renderDecision();
    showStep(3);
    buildReminders(); // requires deadline; inert if absent
  });

  $("use-all-samples").addEventListener("click", () => void useAllSampleProof());

  $("to-routes").addEventListener("click", () => {
    hideError();
    showStep(5);
    renderRoutes($("routes-final"));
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
