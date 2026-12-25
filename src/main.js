// Web3Forms public access key — submissions are delivered to the business inbox.
const WEB3FORMS_ACCESS_KEY = "6395fb13-ebd1-4cdb-b47f-99dff004418b";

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
const submitStatus = document.querySelector("#submit-status");
const submitButton = form.querySelector("button[type=submit]");
let currentSummary = "";

function readAttribution() {
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"];
  let stored = {};
  try {
    stored = JSON.parse(sessionStorage.getItem("ft_attribution") || "{}") || {};
  } catch {
    stored = {};
  }
  const params = new URLSearchParams(window.location.search);
  const next = { ...stored };
  keys.forEach((key) => {
    const value = params.get(key);
    if (value) next[key] = value.slice(0, 120);
  });
  if (!next.landing_page) next.landing_page = window.location.href.slice(0, 300);
  if (!next.referrer && document.referrer) next.referrer = document.referrer.slice(0, 300);
  try {
    sessionStorage.setItem("ft_attribution", JSON.stringify(next));
  } catch {
    // sessionStorage unavailable: attribution is best-effort only
  }
  return next;
}

const attribution = readAttribution();

function trackEvent(name, params) {
  if (typeof window.gtag === "function") window.gtag("event", name, params || {});
}

const cookieBanner = document.querySelector("#cookie-banner");

function showCookieBanner() {
  if (cookieBanner) cookieBanner.hidden = false;
}

function applyConsent(value) {
  try {
    localStorage.setItem("ft_analytics_consent", value);
  } catch {
    // localStorage unavailable: consent choice applies to this page view only
  }
  window.ftAnalyticsConsent = value;
  if (cookieBanner) cookieBanner.hidden = true;
  if (value === "granted") {
    if (typeof window.ftLoadAnalytics === "function") window.ftLoadAnalytics();
  } else if (window.ftAnalyticsLoaded) {
    window.location.reload();
  }
}

if (cookieBanner && window.ftAnalyticsConsent !== "granted" && window.ftAnalyticsConsent !== "denied") {
  showCookieBanner();
}
if (new URLSearchParams(window.location.search).get("cookie_settings") === "1") {
  showCookieBanner();
}
document.querySelectorAll("[data-cookie-consent]").forEach((button) => {
  button.addEventListener("click", () => applyConsent(button.getAttribute("data-cookie-consent") || "denied"));
});
document.querySelectorAll("[data-open-cookie-settings]").forEach((button) => {
  button.addEventListener("click", showCookieBanner);
});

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
  trackEvent("rfq_open", { trigger: "cta" });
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validateForm()) return;

  const data = new FormData(form);
  currentSummary = buildSummary(data);
  const payload = {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: `FormThread RFQ — ${data.get("company") || "New inquiry"} — ${data.get("partType") || "Custom screws"}`,
    from_name: `FormThread RFQ — ${data.get("name") || "Website visitor"}`,
    replyto: data.get("email") || "",
    name: data.get("name") || "",
    email: data.get("email") || "",
    company: data.get("company") || "",
    country: data.get("country") || "",
    part_family: data.get("partType") || "",
    material_preference: data.get("material") || "",
    order_quantity: data.get("quantity") || "",
    estimated_annual_usage: data.get("annualUsage") || "",
    target_timing: data.get("timeline") || "",
    drawing_link: data.get("drawingLink") || "",
    application_conditions: data.get("application") || "",
    dimensions_finish: data.get("specification") || "",
    rfq_brief: currentSummary,
    utm_source: attribution.utm_source || "",
    utm_medium: attribution.utm_medium || "",
    utm_campaign: attribution.utm_campaign || "",
    utm_term: attribution.utm_term || "",
    utm_content: attribution.utm_content || "",
    landing_page: attribution.landing_page || "",
    referrer: attribution.referrer || "",
    botcheck: false
  };

  submitStatus.textContent = "Sending your RFQ…";
  submitStatus.classList.remove("is-error");
  submitButton.disabled = true;
  submitButton.setAttribute("aria-busy", "true");

  try {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    });
    const resultData = await response.json().catch(() => ({}));
    if (!response.ok || resultData.success === false) {
      throw new Error(resultData.message || "Submission failed");
    }

    summaryNode.textContent = currentSummary;
    copyStatus.textContent = "";
    form.hidden = true;
    result.hidden = false;
    resultTitle.textContent = "Your RFQ has been sent.";
    resultMessage.textContent = "Thank you — your inquiry is in our inbox. We will reply to the work email you provided.";
    result.focus?.();
    document.querySelector("#copy-rfq").focus();
    trackEvent("generate_lead", {
      form_name: "rfq",
      lead_source: attribution.utm_source || "direct",
      utm_source: attribution.utm_source || "",
      utm_medium: attribution.utm_medium || "",
      utm_campaign: attribution.utm_campaign || ""
    });
  } catch (error) {
    submitStatus.textContent = "Could not send your RFQ right now. Please try again in a moment, or email us directly.";
    submitStatus.classList.add("is-error");
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
  }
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

document.addEventListener("click", (event) => {
  const link = event.target?.closest?.('a[href^="http"]');
  if (!link) return;
  try {
    const url = new URL(link.href, location.href);
    if (url.hostname === location.hostname) return;
    trackEvent("outbound_click", { link_url: link.href, link_text: (link.innerText || "").trim().slice(0, 80) });
  } catch {
    // ignore malformed links
  }
}, true);

document.querySelector("#current-year").textContent = new Date().getFullYear();
