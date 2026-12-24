// Set this to a business inbox before publishing to enable prefilled email handoff.
const RFQ_EMAIL = "";

const header = document.querySelector(".site-header");
const menuButton = document.querySelector("#menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
const dialog = document.querySelector("#rfq-dialog");
const form = document.querySelector("#rfq-form");
const result = document.querySelector("#rfq-result");
const summaryNode = document.querySelector("#rfq-summary");
const resultTitle = document.querySelector("#result-title");
const resultMessage = document.querySelector("#result-message");
const copyStatus = document.querySelector("#copy-status");
let currentSummary = "";

const updateHeader = () => header.classList.toggle("scrolled", window.scrollY > 16);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

function setMenu(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  mobileMenu.hidden = !open;
}

menuButton.addEventListener("click", () => {
  setMenu(menuButton.getAttribute("aria-expanded") !== "true");
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenu(false));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuButton.focus();
  }
});

function openRfq() {
  setMenu(false);
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => {
    const target = result.hidden ? form.querySelector("input") : document.querySelector("#copy-rfq");
    target?.focus();
  });
}

document.querySelectorAll("[data-open-rfq]").forEach((button) => {
  button.addEventListener("click", openRfq);
});

document.querySelector("[data-close-rfq]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

function validationMessage(field) {
  if (field.validity.valueMissing) return "Please complete this field.";
  if (field.validity.typeMismatch && field.type === "email") return "Enter a valid email address.";
  if (field.validity.typeMismatch && field.type === "url") return "Enter a complete URL, including https://.";
  return "Please check this value.";
}

function validateForm() {
  form.classList.add("was-validated");
  let firstInvalid = null;
  form.querySelectorAll("input, select, textarea").forEach((field) => {
    const error = field.parentElement.querySelector(".field-error");
    error.textContent = field.checkValidity() ? "" : validationMessage(field);
    field.setAttribute("aria-invalid", String(!field.checkValidity()));
    if (!field.checkValidity() && !firstInvalid) firstInvalid = field;
  });
  firstInvalid?.focus();
  return !firstInvalid;
}

form.querySelectorAll("input, select, textarea").forEach((field) => {
  field.addEventListener("input", () => {
    if (!form.classList.contains("was-validated")) return;
    const error = field.parentElement.querySelector(".field-error");
    error.textContent = field.checkValidity() ? "" : validationMessage(field);
    field.setAttribute("aria-invalid", String(!field.checkValidity()));
  });
});

function buildSummary(data) {
  const labels = {
    name: "Contact",
    email: "Work email",
    company: "Company",
    country: "Country / region",
    partType: "Part family",
    material: "Material preference",
    quantity: "Order quantity",
    annualUsage: "Estimated annual usage",
    timeline: "Target timing",
    drawingLink: "Drawing link",
    application: "Application & operating conditions",
    specification: "Key dimensions, tolerances & finish"
  };
  const lines = [
    "FORMTHREAD — CUSTOM SCREW RFQ",
    `Prepared: ${new Date().toISOString().slice(0, 10)}`,
    "",
    ...Object.entries(labels).map(([key, label]) => `${label}: ${data.get(key) || "Not specified"}`),
    "",
    "Follow-up: Attach dimensioned drawings and relevant assembly images before sending.",
    "Note: Specifications, manufacturing capabilities and commercial terms require confirmation."
  ];
  return lines.join("\n");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) return;

  const data = new FormData(form);
  currentSummary = buildSummary(data);
  summaryNode.textContent = currentSummary;
  copyStatus.textContent = "";
  form.hidden = true;
  result.hidden = false;

  if (RFQ_EMAIL) {
    resultTitle.textContent = "Your RFQ is ready to send.";
    resultMessage.textContent = "Your email app should open with a prefilled inquiry. Attach your drawing files before sending.";
    const subject = `Custom screw RFQ — ${data.get("company")} — ${data.get("partType")}`;
    window.location.href = `mailto:${RFQ_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(currentSummary)}`;
  } else {
    resultTitle.textContent = "Your RFQ brief is ready.";
    resultMessage.textContent = "Demo mode: nothing has been sent. Copy or download this brief, or connect a business inbox to enable email handoff.";
  }
  result.focus?.();
  document.querySelector("#copy-rfq").focus();
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const copied = document.execCommand("copy");
    helper.remove();
    return copied;
  }
}

document.querySelector("#copy-rfq").addEventListener("click", async () => {
  const copied = await copyText(currentSummary);
  copyStatus.textContent = copied ? "RFQ brief copied to the clipboard." : "Copy failed. Select the brief above and copy it manually.";
});

document.querySelector("#download-rfq").addEventListener("click", () => {
  const blob = new Blob([currentSummary], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `formthread-rfq-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  copyStatus.textContent = "RFQ brief downloaded.";
});

document.querySelector("#edit-rfq").addEventListener("click", () => {
  result.hidden = true;
  form.hidden = false;
  copyStatus.textContent = "";
  form.querySelector("input").focus();
});

document.querySelector("#current-year").textContent = new Date().getFullYear();
