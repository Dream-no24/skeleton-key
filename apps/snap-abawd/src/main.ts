/**
 * Skeleton Key — SNAP time limit tracker (app controller).
 *
 * NETWORK INVARIANT: the only network request this page makes is to its own
 * /ai Pages Function. It never sends anything to an agency. The .ics files are
 * made in the browser and offered as downloads only.
 */

import { clockNow, daysUntil, renderDemoLine } from "../../shared/demo-clock.js";
import { evaluate, summarize, entryForDecision } from "../../../engine/rules/snap-abawd/index.js";
import type { MonthEntry, MonthKey } from "../../../engine/rules/snap-abawd/index.js";
import { getSnapRoutes } from "../../../engine/routes/index.js";
import { generateSnapReminders, toICSFile, SNAP_PRODID } from "../../../engine/reminders/index.js";
import { parseNoticeResponse } from "../../../engine/extractor/notice.js";
import { parseFactsResponse } from "../../../engine/extractor/facts.js";
import type { Facts, Decision, NoticeExplanation } from "../../../engine/types.js";
import { SAMPLE_DOCS, isSampleMode, gateFileInput, loadSampleFile, fileToBase64 } from "./sample-mode.js";
import type { SampleDoc } from "./sample-mode.js";
import { requestAi, SAVED_READING_NOTE } from "./ai-client.js";
import type { AiResult } from "./ai-client.js";
import { friendlyDate } from "../../shared/format.js";
import {
  NEXT_ENTRY,
  ENTRY_WORDS,
  monthLabel,
  monthEndDate,
  currentMonthKey,
  decidingReasons,
  escapeHtml,
  monthFullName,
} from "./month-view.js";
import { ICON, routeIconSvg } from "../../shared/icons.js";
import { watchActionsHeight } from "../../shared/layout.js";

/** Month used when the sample pay stubs are loaded (docs: November 2026). */
const SAMPLE_MONTH: MonthKey = "2026-11";

interface AppState {
  /** True while the flow uses a bundled sample notice (fixed demo date). */
  demoClock: boolean;
  explanation: NoticeExplanation | null;
  facts: Facts;
  decision: Decision | null;
  targetMonth: MonthKey;
  entries: Record<MonthKey, MonthEntry>;
}

const state: AppState = {
  demoClock: isSampleMode(),
  explanation: null,
  facts: {},
  decision: null,
  targetMonth: isSampleMode() ? SAMPLE_MONTH : currentMonthKey(new Date()),
  entries: {},
};

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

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
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(".step"))) {
    el.classList.toggle("active", el.id === `step${step}`);
  }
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

// ── AI calls (own Pages Function only) ───────────────────────────────────────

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

// ── Step 1: notice ───────────────────────────────────────────────────────────

function renderCountdown(): void {
  const el = $("countdown");
  const deadline = state.explanation?.deadlineDate;
  const ms = deadline ? new Date(deadline).getTime() : NaN;
  if (!deadline || Number.isNaN(ms)) {
    el.style.display = "none";
    renderDemoLine(el, false);
    return;
  }
  const days = daysUntil(deadline, clockNow(state.demoClock));
  el.style.display = "block";
  el.textContent =
    days > 0
      ? `${days} day${days === 1 ? "" : "s"} left to answer.`
      : `Your deadline was ${deadline}. Contact your state SNAP office now.`;
  renderDemoLine(el, state.demoClock);
}

async function processNotice(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const { text, fromCache } = await callAi("explain", file, sampleDoc);
  state.demoClock = sampleDoc !== undefined;
  const explanation = parseNoticeResponse(text);
  state.explanation = explanation;
  $("notice-fields").innerHTML = `
    <p class="kv"><b>What they ask</b> ${escapeHtml(explanation.request || "—")}</p>
    <p class="kv"><b>Deadline</b> ${escapeHtml(explanation.deadlineDate ?? "not stated")}</p>
    <p class="kv"><b>Case ID</b> ${escapeHtml(explanation.caseId ?? "not stated")}</p>
    <p class="kv"><b>How to answer</b> ${escapeHtml(explanation.howToRespond || "—")}</p>
    ${fromCache ? `<p class="p small saved-note">${SAVED_READING_NOTE}</p>` : ""}
  `;
  $("notice-result").classList.remove("hidden");
  $("step1").classList.add("ready"); // Next becomes the main button
  renderCountdown();
}

// ── Step 2: proof + typed numbers ────────────────────────────────────────────

const MANUAL_FIELDS: Array<{ key: keyof Facts & string; label: string; type: "number" | "checkbox" }> = [
  { key: "workHoursThisMonth", label: "Hours you worked this month", type: "number" },
  { key: "workProgramHoursThisMonth", label: "Hours in a work program this month", type: "number" },
  { key: "isInWorkfare", label: "I am in a workfare program this month", type: "checkbox" },
  { key: "ageYears", label: "Your age", type: "number" },
];

/** Optional exemption checklist (step 3). Each item is an exception in the rule pack. */
const EXEMPTION_TOGGLES: Array<{ label: string; factsKey: keyof Facts & string }> = [
  { label: "I am responsible for a child under 14", factsKey: "isCaretakerOfChildUnder14" },
  { label: "I am pregnant", factsKey: "isPregnant" },
  { label: "I am physically or mentally unfit for work", factsKey: "isUnfitForWork" },
  { label: "I am exempt from the general SNAP work rules", factsKey: "isExemptFromSNAPWorkRequirement" },
  {
    label: "I am an Indian, Urban Indian, or California Indian",
    factsKey: "isIndianUrbanIndianOrCaliforniaIndian",
  },
];

const manualFacts: Record<string, unknown> = {};
const proofContributions = new Map<string, Facts>();
const proofLabels = new Map<string, string>();
const pendingProofReads = new Set<Promise<unknown>>();
let loadingAllSamples = false;

function renderManualFields(): void {
  const box = $("manual-facts");
  for (const f of MANUAL_FIELDS) {
    const label = document.createElement("label");
    label.textContent = f.label;
    const input = document.createElement("input");
    input.type = f.type;
    input.dataset.factsKey = f.key;
    if (f.type === "checkbox") {
      label.className = "check";
      label.insertBefore(input, label.firstChild);
    } else {
      label.appendChild(input);
    }
    box.appendChild(label);
  }
}

function collectManualFacts(): void {
  for (const f of MANUAL_FIELDS) delete manualFacts[f.key];
  for (const input of Array.from(
    document.querySelectorAll<HTMLInputElement>("#manual-facts input[data-facts-key]")
  )) {
    const key = input.dataset.factsKey as string;
    if (input.type === "checkbox") {
      if (input.checked) manualFacts[key] = true;
    } else if (input.value !== "") {
      const n = Number(input.value);
      if (Number.isFinite(n) && n >= 0) manualFacts[key] = n;
    }
  }
  mergeFacts();
}

/** Typed values win. Work hours from every proof are added together. */
function mergeFacts(): void {
  const merged: Record<string, unknown> = { ...manualFacts };
  let proofHours = 0;
  let sawHours = false;
  for (const f of proofContributions.values()) {
    if (typeof f.workHoursThisMonth === "number") {
      proofHours += f.workHoursThisMonth;
      sawHours = true;
    }
  }
  if (sawHours && merged["workHoursThisMonth"] === undefined) merged["workHoursThisMonth"] = proofHours;
  state.facts = merged as Facts;
}

function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

function renderProofList(): void {
  const list = $("proof-list");
  list.innerHTML = "";
  let total = 0;
  for (const [key, facts] of proofContributions) {
    const h = typeof facts.workHoursThisMonth === "number" ? facts.workHoursThisMonth : 0;
    total += h;
    const li = document.createElement("li");
    li.className = "doc";
    li.innerHTML = `<span class="ico ok" aria-hidden="true">${ICON.check}</span><div><b>${escapeHtml(
      proofLabels.get(key) ?? key
    )}</b><small>${h > 0 ? `${trimNum(h)} hours` : "no hours read"}</small></div>`;
    list.appendChild(li);
  }
  $("proof-totals-row").classList.toggle("hidden", proofContributions.size === 0);
  $("proof-totals").textContent =
    proofContributions.size === 0 ? "" : `${trimNum(total)} h`;
}

function refreshCheckButton(): void {
  const btn = $<HTMLButtonElement>("check-status");
  const busy = pendingProofReads.size > 0 || loadingAllSamples;
  btn.disabled = busy;
  btn.textContent = busy ? "Reading your proof…" : "See my months";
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
      ? "We read 1 proof document. Check your numbers below."
      : `We read ${proofContributions.size} proof documents. Hours are added together.`;
  if (savedReadings.size > 0) status.textContent += ` ${SAVED_READING_NOTE}`;
  status.classList.remove("hidden");
  if (state.decision) decideAndRender(); // a late proof must update a decision already shown
}

function processProof(file: File, sampleDoc?: SampleDoc): Promise<void> {
  const work = doProcessProof(file, sampleDoc);
  pendingProofReads.add(work);
  refreshCheckButton();
  const status = $("proof-status");
  status.textContent = "We are reading your proof. This can take a moment…";
  status.classList.remove("hidden");
  void work.catch(() => {});
  return work.finally(() => {
    pendingProofReads.delete(work);
    refreshCheckButton();
  });
}

// ── Step 3: month decision + 36-month tracker ───────────────────────────────

function monthName(): string {
  return monthFullName(state.targetMonth);
}

function statusText(status: Decision["status"]): string {
  const m = monthName();
  return status === "MEETS"
    ? `${m} counts as working`
    : status === "EXEMPT"
      ? `${m}: the time limit does not apply`
      : `${m} may count toward your 3`;
}

const STATUS_SUMMARY: Record<Decision["status"], string> = {
  MEETS: "Working months do not use up your 3.",
  EXEMPT: "This month does not use up any of your 3 months.",
  NEEDS_MORE: "This month may use up 1 of your 3 months.",
};

function decideAndRender(): void {
  const decision = evaluate(state.facts, () => clockNow(state.demoClock).toISOString());
  state.decision = decision;
  const hoursGiven =
    state.facts.workHoursThisMonth !== undefined || state.facts.workProgramHoursThisMonth !== undefined;
  const entry = entryForDecision(decision.status, hoursGiven);
  if (entry === "none") delete state.entries[state.targetMonth];
  else state.entries[state.targetMonth] = entry;
  renderDecision(decision);
  renderTracker();
}

function renderDecision(decision: Decision): void {
  $("decision-chip").innerHTML =
    `<span class="pill ${decision.status}">${decision.status === "MEETS" ? ICON.check : ""}${escapeHtml(statusText(decision.status))}</span>`;
  const hours = state.facts.workHoursThisMonth;
  const programHours = state.facts.workProgramHoursThisMonth;
  $("fact-hours").textContent =
    hours !== undefined
      ? `${trimNum(hours)} (need 80)`
      : programHours !== undefined
        ? `${trimNum(programHours)} in a work program (need 80)`
        : "not given";
  const raw = state.explanation?.deadlineDate;
  $("fact-reply").textContent = raw ? friendlyDate(raw) : "not stated";
  const reasons = $("decision-reasons");
  reasons.innerHTML = "";
  for (const r of decidingReasons(decision)) {
    const word = r.status === "MEETS" ? "Met" : r.status === "EXEMPT" ? "Exempt" : "Needs more";
    const div = document.createElement("div");
    div.className = "reason";
    div.innerHTML = `
      <span class="tag">${escapeHtml(word)}</span>
      <div>${escapeHtml(r.reason)}</div>
      <div class="citation">${escapeHtml(r.source)}</div>`;
    reasons.appendChild(div);
  }
  ($("how-details") as HTMLDetailsElement).open = decision.status === "NEEDS_MORE";
}

function renderExemptionChecklist(): void {
  const list = $("exemption-list");
  list.innerHTML = "";
  for (const t of EXEMPTION_TOGGLES) {
    const label = document.createElement("label");
    label.className = "check";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.dataset.factsKey = t.factsKey;
    cb.addEventListener("change", () => {
      if (cb.checked) manualFacts[t.factsKey] = true;
      else delete manualFacts[t.factsKey];
      mergeFacts();
      decideAndRender();
    });
    label.appendChild(cb);
    label.append(t.label);
    list.appendChild(label);
  }
}

function renderTracker(): void {
  const s = summarize(state.entries, state.targetMonth);
  $("sum-countable").textContent = String(s.countable);
  $("sum-working").textContent = String(s.working);
  $("sum-remaining").textContent = String(s.remaining);
  $("decision-summary").textContent = s.limitReached ? "You have" : "You still have";
  $("tracker-note").textContent = s.limitReached
    ? "All 3 months are used. Contact your state SNAP office."
    : "Working months do not use up your 3.";
  const long = s.limitReached
    ? "You have used all 3 countable months. To keep SNAP, you need 80 hours of work or a work program each month, or an exception. Contact your state SNAP office."
    : `You have ${s.remaining} countable month${s.remaining === 1 ? "" : "s"} left in this 36-month window. ${state.decision ? STATUS_SUMMARY[state.decision.status] : ""}`.trim();
  $("tracker-long").textContent = long;

  const grid = $("month-grid");
  grid.innerHTML = "";
  s.window.forEach((key, i) => {
    const entry: MonthEntry = state.entries[key] ?? "none";
    const { name, year } = monthLabel(key);
    const isCurrent = key === state.targetMonth;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `${entry}${isCurrent ? " current" : ""}${i < s.window.length - 12 ? " older" : ""}`;
    btn.dataset.month = key;
    btn.innerHTML = `<b>${escapeHtml(name)}</b><span aria-hidden="true">${escapeHtml(year)}</span>`;
    btn.setAttribute("aria-label", `${name} 20${year}: ${ENTRY_WORDS[entry]}${isCurrent ? " (this month, set from your numbers)" : ""}`);
    if (isCurrent) btn.disabled = true;
    else
      btn.addEventListener("click", () => {
        const next = NEXT_ENTRY[state.entries[key] ?? "none"];
        if (next === "none") delete state.entries[key];
        else state.entries[key] = next;
        renderTracker();
      });
    grid.appendChild(btn);
  });
  buildReminders();
  renderRoutes();
}

// ── Step 4: routes + reminders ───────────────────────────────────────────────

function renderRoutes(): void {
  const box = $("routes");
  box.innerHTML = "";
  for (const route of getSnapRoutes()) {
    const card = document.createElement("div");
    card.className = "route-row";
    card.innerHTML = `
      <span class="ico" aria-hidden="true">${routeIconSvg(route.method)}</span>
      <span class="body">
        <span class="method">${escapeHtml(route.method)}</span>
        <span class="detail">${escapeHtml(route.label)}<br>${escapeHtml(route.detail ?? "")}</span>
      </span>`;
    box.appendChild(card);
  }
}


function buildReminders(): void {
  const raw = state.explanation?.deadlineDate;
  const parsed = raw ? new Date(raw) : null;
  const deadline = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  const reminders = generateSnapReminders(deadline, monthEndDate(state.targetMonth));
  const make = (id: string, index: number, show: boolean): void => {
    const a = $<HTMLAnchorElement>(id);
    const r = reminders[index];
    a.classList.toggle("hidden", !show || !r);
    if (show && r) a.href = URL.createObjectURL(new Blob([toICSFile([r], SNAP_PRODID)], { type: "text/calendar" }));
  };
  make("ics-deadline", 0, deadline !== null);
  make("ics-month-end", deadline ? 1 : 0, true);
}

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
      $("samplesheet").classList.remove("open");
      await useSampleDoc(doc);
    });
    list.appendChild(btn);
  }
  $("samplesheet").classList.add("open");
}

/** Month picker label, always en-US ("November 2026") whatever the browser locale. */
function monthPickerLabel(key: MonthKey): string {
  return `${monthFullName(key)} ${key.split("-")[0]}`;
}

function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const [y = "1970", m = "1"] = key.split("-");
  const idx = Number(y) * 12 + (Number(m) - 1) + delta;
  return `${String(Math.floor(idx / 12)).padStart(4, "0")}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

function renderMonthList(): void {
  const list = $("month-list");
  list.innerHTML = "";
  const year = state.targetMonth.split("-")[0];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, "0")}`;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", String(key === state.targetMonth));
    b.textContent = monthFullName(key).slice(0, 3);
    b.setAttribute("aria-label", monthPickerLabel(key));
    b.addEventListener("click", () => {
      setTargetMonth(key);
      closeMonthList();
    });
    list.appendChild(b);
  }
}

function closeMonthList(): void {
  $("month-list").classList.add("hidden");
  $("target-month").setAttribute("aria-expanded", "false");
}

function setTargetMonth(key: MonthKey): void {
  state.targetMonth = key;
  const btn = $("target-month");
  btn.dataset.value = key;
  $("target-month-text").textContent = monthPickerLabel(key);
  btn.setAttribute("aria-label", `Month these hours are for: ${monthPickerLabel(key)}`);
  renderMonthList();
}

async function useSampleDoc(doc: SampleDoc): Promise<void> {
  hideError();
  try {
    const file = await loadSampleFile(doc);
    if (doc.kind === "notice") {
      await processNotice(file, doc);
      $("notice-result").scrollIntoView({ behavior: "smooth" });
    } else {
      setTargetMonth(SAMPLE_MONTH); // the sample stubs are for November 2026
      await processProof(file, doc);
    }
  } catch (err) {
    showError(`We could not use that sample. ${err instanceof Error ? err.message : ""}`.trim());
  }
}

async function useAllSampleProof(): Promise<void> {
  if (loadingAllSamples) return;
  hideError();
  loadingAllSamples = true;
  setTargetMonth(SAMPLE_MONTH);
  refreshCheckButton();
  const btn = $<HTMLButtonElement>("use-all-samples");
  const label = btn.textContent;
  try {
    const docs = SAMPLE_DOCS.filter((d) => d.kind === "proof");
    let i = 0;
    for (const doc of docs) {
      i++;
      btn.textContent = `Reading pay stub ${i} of ${docs.length}…`;
      await processProof(await loadSampleFile(doc), doc);
    }
  } catch (err) {
    showError(`We could not use the samples. ${err instanceof Error ? err.message : ""}`.trim());
  } finally {
    loadingAllSamples = false;
    btn.textContent = label;
    refreshCheckButton();
  }
}

// ── Wiring ───────────────────────────────────────────────────────────────────

function init(): void {
  watchActionsHeight();
  if (isSampleMode()) document.body.classList.add("sample-mode");
  renderManualFields();
  renderExemptionChecklist();
  setTargetMonth(state.targetMonth);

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
  $("skip-notice").addEventListener("click", () => {
    hideError();
    showStep(2);
  });

  noticeInput.addEventListener("change", async () => {
    const file = noticeInput.files?.[0];
    if (!file) return;
    try {
      await processNotice(file);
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

  $("try-samples-proof").addEventListener("click", () => {
    if (isSampleMode()) openSampleSheet("proof");
    else proofInput.click();
  });
  $("close-sheet").addEventListener("click", () => $("samplesheet").classList.remove("open"));
  $("use-all-samples").addEventListener("click", () => void useAllSampleProof());
  $("toggle-months").addEventListener("click", () => {
    const grid = $("month-grid");
    const all = grid.classList.toggle("all");
    $("toggle-months").setAttribute("aria-expanded", String(all));
    $("toggle-months").textContent = all ? "Show last 12 months" : "Show all 36 months";
  });

  $("to-step2").addEventListener("click", () => {
    hideError();
    showStep(2);
  });

  $("month-prev").addEventListener("click", () => setTargetMonth(shiftMonth(state.targetMonth, -1)));
  $("month-next").addEventListener("click", () => setTargetMonth(shiftMonth(state.targetMonth, 1)));
  $("target-month").addEventListener("click", () => {
    const open = $("month-list").classList.toggle("hidden") === false;
    $("target-month").setAttribute("aria-expanded", String(open));
  });

  $("check-status").addEventListener("click", async () => {
    hideError();
    if (pendingProofReads.size > 0) {
      refreshCheckButton();
      await Promise.allSettled(Array.from(pendingProofReads));
    }
    collectManualFacts();
    decideAndRender();
    showStep(3);
  });

  $("to-step4").addEventListener("click", () => {
    hideError();
    showStep(4);
  });
}

init();
