"use client";

import { useEffect, useRef, useState } from "react";

interface LivePhpAdmissionFormProps {
  formHtml: string;
}

type FormStep = "form" | "review" | "result" | "external";

interface ProxyResponse {
  ok?: boolean;
  step?: FormStep;
  finalUrl?: string;
  redirectUrl?: string;
  refNo?: string | null;
  html?: string;
  message?: string | null;
  error?: string;
}

const LIVE_ORIGIN = "https://allsaintspublicschool.com";
const DEFAULT_FORM_URL = `${LIVE_ORIGIN}/online_admission`;

function isFileAssetUrl(url: string): boolean {
  return /\/uploads\/|\.(pdf|png|jpe?g|webp|gif|zip|rar|docx?|xlsx?)(\?|$)/i.test(url);
}

export default function LivePhpAdmissionForm({ formHtml }: LivePhpAdmissionFormProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentHtml, setCurrentHtml] = useState(formHtml);
  const [step, setStep] = useState<FormStep>("form");
  const [refNo, setRefNo] = useState<string | null>(null);
  const [externalUrl, setExternalUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check Status Modal State
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusRefNo, setStatusRefNo] = useState("");
  const [statusDob, setStatusDob] = useState("");
  const [statusDobPicker, setStatusDobPicker] = useState("");
  const [statusRefError, setStatusRefError] = useState("");
  const [statusDobError, setStatusDobError] = useState("");
  const [statusInvalidError, setStatusInvalidError] = useState("");
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const openStatusModal = () => {
    setStatusRefError("");
    setStatusDobError("");
    setStatusInvalidError("");
    setShowStatusModal(true);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusRefError("");
    setStatusDobError("");
    setStatusInvalidError("");

    if (!statusRefNo.trim()) {
      setStatusRefError("The Reference Number field is required.");
      return;
    }
    if (!statusDob.trim()) {
      setStatusDobError("The Date of Birth field is required.");
      return;
    }

    setIsCheckingStatus(true);
    try {
      const body = new URLSearchParams({
        refno: statusRefNo.trim(),
        student_dob: statusDob.trim(),
      });
      const res = await fetch(
        `/api/live-admission-proxy?target=${encodeURIComponent(
          `${LIVE_ORIGIN}/welcome/checkadmissionstatus`
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
        }
      );
      const data = await res.json();

      const stripTags = (val: unknown) =>
        typeof val === "string" ? val.replace(/<[^>]*>/g, "").trim() : "";

      if (data.status === 0 && data.error && typeof data.error === "object") {
        setStatusRefError(stripTags(data.error.refno));
        setStatusDobError(stripTags(data.error.dob || data.error.student_dob));
        return;
      }

      if (data.status === 2) {
        setStatusInvalidError(
          stripTags(data.error) || "Invalid Reference Number or Date of Birth."
        );
        return;
      }

      if (data.ok && (data.html || data.refNo)) {
        setShowStatusModal(false);
        applyProxyResponse(data);
        return;
      }

      setStatusInvalidError(
        typeof data.error === "string"
          ? data.error
          : "Unable to check admission status. Please try again."
      );
    } catch {
      setStatusInvalidError(
        "Unable to check admission status right now. Please try again."
      );
    } finally {
      setIsCheckingStatus(false);
    }
  };

  // Sync if the server prop changes
  useEffect(() => {
    setCurrentHtml(formHtml);
    setStep("form");
    setRefNo(null);
    setExternalUrl(null);
    setErrorMessage(null);
  }, [formHtml]);

  const scrollToTop = () => {
    if (cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const applyProxyResponse = (data: ProxyResponse) => {
    if (data.refNo) {
      setRefNo(data.refNo);
    }

    if (data.step === "external" && data.redirectUrl) {
      setExternalUrl(data.redirectUrl);
      setStep("external");
      setErrorMessage(null);
      scrollToTop();
      return;
    }

    if (data.step === "form" && data.html) {
      setCurrentHtml(data.html);
      setStep("form");
      setErrorMessage(data.message || null);
      scrollToTop();
      return;
    }

    if ((data.step === "review" || data.step === "result") && (data.html || data.refNo)) {
      setCurrentHtml(data.step === "result" && data.refNo ? "" : data.html || "");
      setStep(data.step);
      setErrorMessage(data.error || null);
      scrollToTop();
      return;
    }

    setErrorMessage(
      data.error || "Unable to complete this step. Please verify your details and try again."
    );
  };

  useEffect(() => {
    const root = containerRef.current;
    if (!root || step === "external") return;

    const cleanups: Array<() => void> = [];

    // ─── STEP 1 ("form"): Enhance #form1 fields ─────────────────────────
    const form1 = root.querySelector("form#form1") as HTMLFormElement | null;
    if (step === "form" && form1) {
      // 1. Make #dob editable with dd-mm-yyyy placeholder + sync with a native date picker
      const dobInput = root.querySelector("#dob") as HTMLInputElement | null;
      if (dobInput) {
        dobInput.removeAttribute("readonly");
        dobInput.setAttribute("placeholder", "dd-mm-yyyy");
        dobInput.setAttribute("autocomplete", "off");

        if (!dobInput.dataset.pickerAttached && dobInput.parentElement) {
          dobInput.dataset.pickerAttached = "1";
          const wrap = document.createElement("div");
          wrap.className = "asps-dob-wrap";
          dobInput.parentElement.insertBefore(wrap, dobInput);
          wrap.appendChild(dobInput);

          const picker = document.createElement("input");
          picker.type = "date";
          picker.className = "asps-dob-picker";
          picker.setAttribute("aria-label", "Pick Date of Birth");
          picker.addEventListener("change", () => {
            if (picker.value) {
              const [y, m, d] = picker.value.split("-");
              if (y && m && d) {
                dobInput.value = `${d}-${m}-${y}`;
              }
            }
          });
          wrap.appendChild(picker);
        }
      }

      // 1b. Require mandatory fields marked with * (except hidden section_id)
      root.querySelectorAll(".form-group").forEach((group) => {
        if (group.closest(".displaynone")) return;
        if (!group.querySelector("small.req")) return;
        group.querySelectorAll("input, select, textarea").forEach((field) => {
          if (
            field instanceof HTMLInputElement &&
            (field.type === "hidden" || field.type === "file")
          ) {
            return;
          }
          field.setAttribute("required", "required");
        });
      });

      // 1c. Live input & validation rules for Phone, Name, and Email fields
      const PHONE_NAMES = new Set([
        "custom_fields[students][1]",
        "father_phone",
        "mother_phone",
        "guardian_phone",
      ]);
      const NAME_NAMES = new Set([
        "firstname",
        "lastname",
        "father_name",
        "mother_name",
        "guardian_name",
        "guardian_relation",
      ]);
      const EMAIL_NAMES = new Set(["email", "guardian_email"]);

      const clearFieldError = (input: HTMLInputElement) => {
        const group = input.closest(".form-group");
        const existing = group?.querySelector(".asps-val-error");
        if (existing) existing.remove();
        input.classList.remove("asps-input-invalid");
      };

      const setFieldError = (input: HTMLInputElement, message: string) => {
        clearFieldError(input);
        const group = input.closest(".form-group");
        if (group) {
          const err = document.createElement("span");
          err.className = "text-danger asps-val-error";
          err.textContent = message;
          group.appendChild(err);
        }
        input.classList.add("asps-input-invalid");
      };

      // Phone / Mobile Number fields: digits only, max 10 digits
      PHONE_NAMES.forEach((name) => {
        const input = form1.querySelector(`input[name="${name}"]`) as HTMLInputElement | null;
        if (!input) return;
        input.type = "tel";
        input.setAttribute("inputmode", "numeric");
        input.setAttribute("maxlength", "10");
        input.setAttribute("autocomplete", "off");
        if (name === "custom_fields[students][1]") {
          input.setAttribute("pattern", "\\d{10}");
          input.setAttribute("title", "Please enter a valid 10-digit mobile number");
        } else {
          input.setAttribute("pattern", "(\\d{10})?");
          input.setAttribute("title", "Please enter a valid 10-digit phone number");
        }

        const onPhoneKeyDown = (ev: KeyboardEvent) => {
          if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length > 1) return;
          if (!/^\d$/.test(ev.key)) {
            ev.preventDefault();
            return;
          }
          const hasSelection =
            input.selectionStart !== null &&
            input.selectionEnd !== null &&
            input.selectionStart !== input.selectionEnd;
          if (input.value.length >= 10 && !hasSelection) {
            ev.preventDefault();
          }
        };
        const onPhoneInput = () => {
          const cleaned = input.value.replace(/\D/g, "").slice(0, 10);
          if (input.value !== cleaned) input.value = cleaned;
          if (cleaned.length === 10 || (cleaned.length === 0 && name !== "custom_fields[students][1]")) {
            clearFieldError(input);
          }
        };
        const onPhonePaste = (ev: ClipboardEvent) => {
          const pasted = ev.clipboardData?.getData("text") || "";
          if (/\D/.test(pasted)) {
            ev.preventDefault();
            const digits = pasted.replace(/\D/g, "");
            const start = input.selectionStart ?? input.value.length;
            const end = input.selectionEnd ?? input.value.length;
            input.value = (input.value.slice(0, start) + digits + input.value.slice(end)).slice(0, 10);
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        };

        input.addEventListener("keydown", onPhoneKeyDown);
        input.addEventListener("input", onPhoneInput);
        input.addEventListener("paste", onPhonePaste);
        cleanups.push(() => {
          input.removeEventListener("keydown", onPhoneKeyDown);
          input.removeEventListener("input", onPhoneInput);
          input.removeEventListener("paste", onPhonePaste);
        });
      });

      // Name fields: do not allow digits
      NAME_NAMES.forEach((name) => {
        const input = form1.querySelector(`input[name="${name}"]`) as HTMLInputElement | null;
        if (!input) return;

        const onNameKeyDown = (ev: KeyboardEvent) => {
          if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length > 1) return;
          if (/^\d$/.test(ev.key)) {
            ev.preventDefault();
          }
        };
        const onNameInput = () => {
          const cleaned = input.value.replace(/\d/g, "");
          if (input.value !== cleaned) input.value = cleaned;
          clearFieldError(input);
        };
        const onNamePaste = (ev: ClipboardEvent) => {
          const pasted = ev.clipboardData?.getData("text") || "";
          if (/\d/.test(pasted)) {
            ev.preventDefault();
            const text = pasted.replace(/\d/g, "");
            const start = input.selectionStart ?? input.value.length;
            const end = input.selectionEnd ?? input.value.length;
            input.value = input.value.slice(0, start) + text + input.value.slice(end);
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        };

        input.addEventListener("keydown", onNameKeyDown);
        input.addEventListener("input", onNameInput);
        input.addEventListener("paste", onNamePaste);
        cleanups.push(() => {
          input.removeEventListener("keydown", onNameKeyDown);
          input.removeEventListener("input", onNameInput);
          input.removeEventListener("paste", onNamePaste);
        });
      });

      // Email fields: enforce email input type and inline error clearing
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      EMAIL_NAMES.forEach((name) => {
        const input = form1.querySelector(`input[name="${name}"]`) as HTMLInputElement | null;
        if (!input) return;
        input.type = "email";
        const onEmailInput = () => {
          const val = input.value.trim();
          if (emailRegex.test(val) || (val === "" && name !== "email")) {
            clearFieldError(input);
          }
        };
        input.addEventListener("input", onEmailInput);
        cleanups.push(() => input.removeEventListener("input", onEmailInput));
      });

      // 2. Populate #section_id dynamically from CampusOS when #class_id changes
      const classSelect = root.querySelector("#class_id") as HTMLSelectElement | null;
      const sectionSelect = root.querySelector("#section_id") as HTMLSelectElement | null;

      const loadSections = async (classId: string) => {
        if (!sectionSelect) return;
        if (!classId) {
          sectionSelect.innerHTML = '<option value="">Select</option>';
          return;
        }
        try {
          const res = await fetch(`/api/php-sections?class_id=${encodeURIComponent(classId)}`);
          if (!res.ok) return;
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            sectionSelect.innerHTML = data
              .map(
                (item: { id: string | number; section: string }, idx: number) =>
                  `<option value="${String(item.id)}"${idx === 0 ? " selected" : ""}>${String(
                    item.section
                  )}</option>`
              )
              .join("");
          }
        } catch {
          // Keep existing options if network lookup fails
        }
      };

      const onClassChange = () => {
        if (classSelect) {
          loadSections(classSelect.value);
        }
      };

      if (classSelect) {
        classSelect.addEventListener("change", onClassChange);
        cleanups.push(() => classSelect.removeEventListener("change", onClassChange));
        if (classSelect.value) {
          loadSections(classSelect.value);
        }

        // 2b. Replace native #class_id popup with a downward-opening dropdown
        if (!classSelect.dataset.customDropdownAttached && classSelect.parentElement) {
          classSelect.dataset.customDropdownAttached = "1";
          const wrap = document.createElement("div");
          wrap.className = "asps-select-wrap";
          classSelect.parentElement.insertBefore(wrap, classSelect);
          wrap.appendChild(classSelect);
          classSelect.classList.add("asps-select-native");
          classSelect.tabIndex = -1;

          const trigger = document.createElement("button");
          trigger.type = "button";
          trigger.className = "form-control asps-select-trigger";
          trigger.setAttribute("aria-haspopup", "listbox");
          trigger.setAttribute("aria-expanded", "false");

          const labelSpan = document.createElement("span");
          labelSpan.className = "asps-select-label";

          const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          chevron.setAttribute("viewBox", "0 0 24 24");
          chevron.setAttribute("fill", "none");
          chevron.setAttribute("stroke", "currentColor");
          chevron.setAttribute("stroke-width", "2");
          chevron.setAttribute("stroke-linecap", "round");
          chevron.setAttribute("stroke-linejoin", "round");
          chevron.setAttribute("class", "asps-select-chevron");
          chevron.setAttribute("aria-hidden", "true");
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", "m6 9 6 6 6-6");
          chevron.appendChild(path);

          trigger.appendChild(labelSpan);
          trigger.appendChild(chevron);

          const menu = document.createElement("ul");
          menu.className = "asps-select-menu";
          menu.setAttribute("role", "listbox");
          menu.hidden = true;

          const syncLabel = () => {
            const selectedOpt = classSelect.options[classSelect.selectedIndex];
            labelSpan.textContent = selectedOpt ? selectedOpt.textContent || "Select" : "Select";
            menu.querySelectorAll<HTMLLIElement>("[role='option']").forEach((li) => {
              const isSelected = li.dataset.value === classSelect.value;
              li.setAttribute("aria-selected", isSelected ? "true" : "false");
              li.classList.toggle("is-selected", isSelected);
            });
          };

          const closeMenu = () => {
            menu.hidden = true;
            trigger.setAttribute("aria-expanded", "false");
          };

          Array.from(classSelect.options).forEach((opt) => {
            const li = document.createElement("li");
            li.setAttribute("role", "option");
            li.dataset.value = opt.value;
            li.className = "asps-select-option";
            li.textContent = opt.textContent || "";
            li.addEventListener("click", () => {
              classSelect.value = opt.value;
              classSelect.dispatchEvent(new Event("change", { bubbles: true }));
              syncLabel();
              closeMenu();
              trigger.focus();
            });
            menu.appendChild(li);
          });

          syncLabel();

          trigger.addEventListener("click", () => {
            const willOpen = menu.hidden;
            menu.hidden = !willOpen;
            trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
          });

          const onSelectSync = () => syncLabel();
          classSelect.addEventListener("change", onSelectSync);

          const onDocClick = (ev: MouseEvent) => {
            if (!wrap.contains(ev.target as Node)) {
              closeMenu();
            }
          };
          const onDocKeyDown = (ev: KeyboardEvent) => {
            if (ev.key === "Escape") closeMenu();
          };
          document.addEventListener("click", onDocClick);
          document.addEventListener("keydown", onDocKeyDown);

          wrap.appendChild(trigger);
          wrap.appendChild(menu);

          cleanups.push(() => {
            classSelect.removeEventListener("change", onSelectSync);
            document.removeEventListener("click", onDocClick);
            document.removeEventListener("keydown", onDocKeyDown);
            if (wrap.parentElement) {
              wrap.parentElement.insertBefore(classSelect, wrap);
              wrap.remove();
            }
            classSelect.classList.remove("asps-select-native");
            classSelect.tabIndex = 0;
            delete classSelect.dataset.customDropdownAttached;
          });
        }
      }

      // 3. Auto-fill Guardian Details when Father/Mother/Other radio is clicked
      const guardianRadios = Array.from(
        root.querySelectorAll('input[name="guardian_is"]')
      ) as HTMLInputElement[];

      const onGuardianChange = (e: Event) => {
        const target = e.target as HTMLInputElement;
        const val = target.value;
        const gName = root.querySelector("#guardian_name") as HTMLInputElement | null;
        const gRel = root.querySelector("#guardian_relation") as HTMLInputElement | null;
        const gPhone = root.querySelector("#guardian_phone") as HTMLInputElement | null;
        const gOcc = root.querySelector("#guardian_occupation") as HTMLInputElement | null;

        if (val === "father") {
          const fName = (root.querySelector("#father_name") as HTMLInputElement | null)?.value || "";
          const fPhone = (root.querySelector("#father_phone") as HTMLInputElement | null)?.value || "";
          const fOcc =
            (root.querySelector("#father_occupation") as HTMLInputElement | null)?.value || "";
          if (gName) gName.value = fName;
          if (gRel) gRel.value = "Father";
          if (gPhone) gPhone.value = fPhone;
          if (gOcc) gOcc.value = fOcc;
        } else if (val === "mother") {
          const mName = (root.querySelector("#mother_name") as HTMLInputElement | null)?.value || "";
          const mPhone = (root.querySelector("#mother_phone") as HTMLInputElement | null)?.value || "";
          const mOcc =
            (root.querySelector("#mother_occupation") as HTMLInputElement | null)?.value || "";
          if (gName) gName.value = mName;
          if (gRel) gRel.value = "Mother";
          if (gPhone) gPhone.value = mPhone;
          if (gOcc) gOcc.value = mOcc;
        } else {
          if (gName) gName.value = "";
          if (gRel) gRel.value = "";
          if (gPhone) gPhone.value = "";
          if (gOcc) gOcc.value = "";
        }
      };

      guardianRadios.forEach((radio) => {
        radio.addEventListener("change", onGuardianChange);
        cleanups.push(() => radio.removeEventListener("change", onGuardianChange));
      });
    }

    // ─── ALL STEPS: Intercept form submissions via same-page proxy ──────
    const forms = Array.from(root.querySelectorAll("form")) as HTMLFormElement[];
    forms.forEach((form) => {
      const onSubmit = async (e: Event) => {
        e.preventDefault();
        if (isSubmitting) return;

        // Validate #form1 phone, name, and email rules before submitting
        if (form.id === "form1") {
          const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
          let firstInvalid: HTMLInputElement | null = null;

          const showErr = (el: HTMLInputElement, msg: string) => {
            const grp = el.closest(".form-group");
            const prev = grp?.querySelector(".asps-val-error");
            if (prev) prev.remove();
            if (grp) {
              const span = document.createElement("span");
              span.className = "text-danger asps-val-error";
              span.textContent = msg;
              grp.appendChild(span);
            }
            el.classList.add("asps-input-invalid");
            if (!firstInvalid) firstInvalid = el;
          };

          const clearErr = (el: HTMLInputElement) => {
            const grp = el.closest(".form-group");
            const prev = grp?.querySelector(".asps-val-error");
            if (prev) prev.remove();
            el.classList.remove("asps-input-invalid");
          };

          const mobileEl = form.querySelector(
            'input[name="custom_fields[students][1]"]'
          ) as HTMLInputElement | null;
          if (mobileEl) {
            const digits = mobileEl.value.replace(/\D/g, "");
            mobileEl.value = digits;
            if (!/^\d{10}$/.test(digits)) {
              showErr(mobileEl, "Please enter a valid 10-digit mobile number.");
            } else {
              clearErr(mobileEl);
            }
          }

          (
            [
              ["father_phone", "Father Phone must be exactly 10 digits."],
              ["mother_phone", "Mother Phone must be exactly 10 digits."],
              ["guardian_phone", "Guardian Phone must be exactly 10 digits."],
            ] as const
          ).forEach(([fieldName, msg]) => {
            const el = form.querySelector(`input[name="${fieldName}"]`) as HTMLInputElement | null;
            if (!el) return;
            const digits = el.value.replace(/\D/g, "");
            el.value = digits;
            if (digits && !/^\d{10}$/.test(digits)) {
              showErr(el, msg);
            } else {
              clearErr(el);
            }
          });

          (
            [
              ["email", true, "Please enter a valid email address."],
              ["guardian_email", false, "Please enter a valid guardian email address."],
            ] as const
          ).forEach(([fieldName, isReq, msg]) => {
            const el = form.querySelector(`input[name="${fieldName}"]`) as HTMLInputElement | null;
            if (!el) return;
            const val = el.value.trim();
            if ((isReq && !emailPattern.test(val)) || (!isReq && val && !emailPattern.test(val))) {
              showErr(el, msg);
            } else {
              clearErr(el);
            }
          });

          (
            [
              "firstname",
              "lastname",
              "father_name",
              "mother_name",
              "guardian_name",
              "guardian_relation",
            ] as const
          ).forEach((fieldName) => {
            const el = form.querySelector(`input[name="${fieldName}"]`) as HTMLInputElement | null;
            if (!el) return;
            if (/\d/.test(el.value)) {
              showErr(el, "Digits are not allowed in this field.");
            } else {
              clearErr(el);
            }
          });

          if (firstInvalid) {
            const targetEl = firstInvalid as HTMLInputElement;
            targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
            targetEl.focus({ preventScroll: true });
            return;
          }
        }

        const submitBtn = form.querySelector(
          'button[type="submit"], input[type="submit"]'
        ) as HTMLButtonElement | HTMLInputElement | null;
        const originalText =
          submitBtn instanceof HTMLButtonElement
            ? submitBtn.textContent
            : submitBtn instanceof HTMLInputElement
              ? submitBtn.value
              : null;

        const actionAttr = form.getAttribute("action") || DEFAULT_FORM_URL;
        let targetUrl = DEFAULT_FORM_URL;
        try {
          targetUrl = new URL(actionAttr, LIVE_ORIGIN).toString();
        } catch {
          targetUrl = DEFAULT_FORM_URL;
        }

        // If a form points outside allsaintspublicschool.com (e.g. payment gateway), submit normally
        if (new URL(targetUrl).origin !== LIVE_ORIGIN) {
          form.setAttribute("target", "_blank");
          form.submit();
          return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);
        if (submitBtn) {
          submitBtn.disabled = true;
          if (submitBtn instanceof HTMLButtonElement) {
            submitBtn.textContent = "Submitting...";
          } else {
            submitBtn.value = "Submitting...";
          }
        }

        try {
          const method = (form.getAttribute("method") || "POST").toUpperCase();
          let res: Response;

          if (method === "GET") {
            const params = new URLSearchParams();
            new FormData(form).forEach((val, key) => {
              if (typeof val === "string") params.append(key, val);
            });
            const urlWithQuery = params.toString()
              ? `${targetUrl}${targetUrl.includes("?") ? "&" : "?"}${params.toString()}`
              : targetUrl;
            res = await fetch(
              `/api/live-admission-proxy?target=${encodeURIComponent(urlWithQuery)}`,
              { method: "GET" }
            );
          } else {
            const formData = new FormData(form);
            // Include the clicked submit button name/value if present
            if (submitBtn?.name) {
              formData.append(submitBtn.name, submitBtn.value || "1");
            }
            res = await fetch(
              `/api/live-admission-proxy?target=${encodeURIComponent(targetUrl)}`,
              {
                method: "POST",
                body: formData,
              }
            );
          }

          const data: ProxyResponse = await res.json();
          applyProxyResponse(data);
        } catch {
          setErrorMessage(
            "Unable to submit right now. Please check your connection and try again."
          );
        } finally {
          setIsSubmitting(false);
          if (submitBtn && document.body.contains(submitBtn)) {
            submitBtn.disabled = false;
            if (submitBtn instanceof HTMLButtonElement && originalText !== null) {
              submitBtn.textContent = originalText;
            } else if (submitBtn instanceof HTMLInputElement && originalText !== null) {
              submitBtn.value = originalText;
            }
          }
        }
      };

      form.addEventListener("submit", onSubmit);
      cleanups.push(() => form.removeEventListener("submit", onSubmit));
    });

    // ─── REVIEW / RESULT STEPS: Terms checkbox, Print buttons, links ────
    if (step === "review" || step === "result") {
      // Remove hidden Bootstrap modal popups (e.g. unused "Online Admission Terms & Conditions" placeholder modal)
      root.querySelectorAll('.modal, [role="dialog"]').forEach((el) => el.remove());

      // Align Reference No / Form Status / Application Date rows cleanly
      const metaRows = Array.from(
        root.querySelectorAll("ul.reflist li, li, p")
      ).filter((el) => {
        if (el.classList.contains("asps-meta-row")) return false;
        const text = (el.textContent || "").trim();
        return /^(Reference No|Form Status|Application Date)\s*:?\s*.+/i.test(text);
      });

      metaRows.forEach((row) => {
        if (row.children.length > 2) return;
        const fullText = (row.textContent || "").trim();
        let label = "";
        let value = "";

        if (row.children.length === 2) {
          label = (row.children[0].textContent || "").replace(/[:\s]+$/, "").trim();
          value = (row.children[1].textContent || "").trim();
        } else if (row.children.length === 1) {
          const valueEl = row.children[0];
          value = (valueEl.textContent || "").trim();
          const escapedVal = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          label = fullText
            .replace(new RegExp(`${escapedVal}$`), "")
            .replace(/[:\s]+$/, "")
            .trim();
        } else {
          const m = fullText.match(/^(Reference No|Form Status|Application Date)\s*:?\s*(.+)$/i);
          if (!m) return;
          label = m[1].trim();
          value = m[2].trim();
        }

        if (!label || !value) return;
        row.classList.add("asps-meta-row");
        if (row.parentElement?.tagName === "UL") {
          row.parentElement.classList.add("asps-meta-list");
        }
        row.textContent = "";
        const lSpan = document.createElement("span");
        lSpan.className = "asps-meta-label";
        lSpan.textContent = label;
        const sepSpan = document.createElement("span");
        sepSpan.className = "asps-meta-sep";
        sepSpan.textContent = ":";
        const vSpan = document.createElement("span");
        vSpan.className = "asps-meta-value";
        vSpan.textContent = value;
        row.appendChild(lSpan);
        row.appendChild(sepSpan);
        row.appendChild(vSpan);
      });

      // Ensure the final Submit control on the review step is styled as a button
      const reviewSubmitEls = Array.from(
        root.querySelectorAll('button, input[type="submit"], input[type="button"], a')
      ).filter((el) => {
        if (el instanceof HTMLInputElement) {
          return el.value.trim().toLowerCase() === "submit";
        }
        return (el.textContent || "").trim().toLowerCase() === "submit";
      });
      reviewSubmitEls.forEach((el) => el.classList.add("asps-review-submit-btn"));

      // Enable/disable submit button when Terms & Conditions checkbox toggles
      const termCheckbox = root.querySelector(
        '#checkterm, input[name="checkterm"], input[name="terms"], input[name="agree"]'
      ) as HTMLInputElement | null;
      if (termCheckbox) {
        const submitBtns = Array.from(
          new Set([
            ...Array.from(
              root.querySelectorAll('button[type="submit"], input[type="submit"], #submitbtn')
            ),
            ...reviewSubmitEls.filter(
              (el) => el instanceof HTMLButtonElement || el instanceof HTMLInputElement
            ),
          ])
        ) as Array<HTMLButtonElement | HTMLInputElement>;
        const syncTerms = () => {
          submitBtns.forEach((btn) => {
            btn.disabled = !termCheckbox.checked;
          });
        };
        syncTerms();
        termCheckbox.addEventListener("change", syncTerms);
        cleanups.push(() => termCheckbox.removeEventListener("change", syncTerms));

        // Replace premature "Form Has Been Submitted Successfully..!!" banner
        // while the user still needs to agree to terms and click the final Submit button.
        const prematureAlerts = Array.from(root.querySelectorAll(".alert-success")).filter((el) =>
          /form has been submitted|submitted successfully/i.test(el.textContent || "")
        );
        const scrollToTerms = () => {
          termCheckbox.scrollIntoView({ behavior: "smooth", block: "center" });
          termCheckbox.focus({ preventScroll: true });
        };

        const createNoticeBanner = (target: Element | null) => {
          const banner = document.createElement("div");
          banner.className = "asps-pending-banner";

          const textSpan = document.createElement("span");
          textSpan.innerHTML =
            "<strong>Almost done!</strong> Your application is <strong>not submitted yet</strong>. Please tick <strong>I Agree To The Terms And Conditions</strong> and click the final <strong>Submit</strong> button below to complete your registration.";

          const jumpBtn = document.createElement("button");
          jumpBtn.type = "button";
          jumpBtn.className = "asps-pending-jump";
          jumpBtn.textContent = "Go to Submit \u2193";
          jumpBtn.addEventListener("click", scrollToTerms);

          banner.appendChild(textSpan);
          banner.appendChild(jumpBtn);

          if (target && target.parentElement) {
            target.parentElement.replaceChild(banner, target);
            cleanups.push(() => {
              jumpBtn.removeEventListener("click", scrollToTerms);
              if (banner.parentElement) {
                banner.parentElement.replaceChild(target, banner);
              }
            });
          } else {
            root.insertBefore(banner, root.firstChild);
            cleanups.push(() => {
              jumpBtn.removeEventListener("click", scrollToTerms);
              banner.remove();
            });
          }
        };

        if (prematureAlerts.length > 0) {
          prematureAlerts.forEach((alertEl) => createNoticeBanner(alertEl));
        } else if (!root.querySelector(".asps-pending-banner")) {
          createNoticeBanner(null);
        }
      }

      // Wire up print buttons
      root
        .querySelectorAll('button, a')
        .forEach((el) => {
          const text = (el.textContent || "").trim().toLowerCase();
          const id = (el.id || "").toLowerCase();
          const cls = (el.className || "").toString().toLowerCase();
          if (id.includes("print") || cls.includes("print_btn") || text === "print") {
            const onPrint = (e: Event) => {
              e.preventDefault();
              window.print();
            };
            el.addEventListener("click", onPrint);
            cleanups.push(() => el.removeEventListener("click", onPrint));
          }
        });

      // Intercept navigation links back to allsaintspublicschool.com inside the container
      const links = Array.from(root.querySelectorAll("a[href]")) as HTMLAnchorElement[];
      links.forEach((link) => {
        const href = link.getAttribute("href") || "";
        if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
          return;
        }
        let resolved: URL;
        try {
          resolved = new URL(href, LIVE_ORIGIN);
        } catch {
          return;
        }

        // Open uploaded files/PDFs and external sites in a new tab
        if (resolved.origin !== LIVE_ORIGIN || isFileAssetUrl(resolved.toString())) {
          link.setAttribute("target", "_blank");
          link.setAttribute("rel", "noopener noreferrer");
          return;
        }

        const onLinkClick = async (e: Event) => {
          e.preventDefault();
          if (isSubmitting) return;
          setIsSubmitting(true);
          setErrorMessage(null);
          try {
            const res = await fetch(
              `/api/live-admission-proxy?target=${encodeURIComponent(resolved.toString())}`,
              { method: "GET" }
            );
            const data: ProxyResponse = await res.json();
            applyProxyResponse(data);
          } catch {
            setErrorMessage("Unable to load the next step. Please try again.");
          } finally {
            setIsSubmitting(false);
          }
        };

        link.addEventListener("click", onLinkClick);
        cleanups.push(() => link.removeEventListener("click", onLinkClick));
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHtml, step]);

  return (
    <div
      ref={cardRef}
      className="w-full bg-white border border-[#D8EAF8] rounded-3xl p-5 sm:p-8 shadow-sm scroll-mt-24"
    >
      <style>{`
        .asps-live-form .row {
          display: flex;
          flex-wrap: wrap;
          margin-left: -10px;
          margin-right: -10px;
        }
        .asps-live-form [class*="col-"] {
          padding-left: 10px;
          padding-right: 10px;
          width: 100%;
          box-sizing: border-box;
        }
        @media (min-width: 768px) {
          .asps-live-form .col-md-2 { width: 16.6667%; }
          .asps-live-form .col-md-3 { width: 25%; }
          .asps-live-form .col-md-4 { width: 33.3333%; }
          .asps-live-form .col-md-5 { width: 41.6667%; }
          .asps-live-form .col-md-6 { width: 50%; }
          .asps-live-form .col-md-7 { width: 58.3333%; }
          .asps-live-form .col-md-8 { width: 66.6667%; }
          .asps-live-form .col-md-9 { width: 75%; }
          .asps-live-form .col-md-12 { width: 100%; }
        }
        .asps-live-form .printcontent {
          border: 1px solid #e2e8f0;
          border-radius: 0.75rem;
          padding: 1rem 1.25rem;
          margin-bottom: 1.5rem;
          background: #ffffff;
        }
        .asps-live-form .pagetitleh2 {
          display: block;
          width: 100%;
          flex: 0 0 100%;
          background: #f1f5f9;
          color: #092f78;
          font-weight: 700;
          font-size: 1rem;
          padding: 0.65rem 1rem;
          margin: 0 0 1rem 0;
          border-bottom: 1px solid #e2e8f0;
          border-radius: 0.5rem;
        }
        .asps-live-form .form-group {
          margin-bottom: 1rem;
        }
        .asps-live-form label {
          display: inline-block;
          font-size: 0.85rem;
          font-weight: 500;
          color: #334155;
          margin-bottom: 0.35rem;
        }
        .asps-live-form .req {
          color: #dc2626;
          margin-left: 2px;
        }
        .asps-live-form .form-control {
          display: block;
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 9999px;
          padding: 0.5rem 0.9rem;
          font-size: 0.875rem;
          color: #1e293b;
          background-color: #ffffff;
        }
        .asps-live-form textarea.form-control {
          border-radius: 1rem;
          min-height: 68px;
        }
        .asps-live-form .form-control:focus {
          outline: none;
          border-color: #0875c9;
          box-shadow: 0 0 0 3px rgba(8, 117, 201, 0.15);
        }
        .asps-live-form .radio-inline,
        .asps-live-form .checkbox-inline {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          margin-right: 1rem;
          cursor: pointer;
          font-size: 0.875rem;
        }
        .asps-live-form .onlineformbtn,
        .asps-live-form .btn-primary,
        .asps-live-form .btn-info,
        .asps-live-form .btn-warning,
        .asps-live-form .btn-submit,
        .asps-live-form .btn-submit2,
        .asps-live-form .submitbtn,
        .asps-live-form .submit_btn,
        .asps-live-form #submitbtn,
        .asps-live-form button[type="submit"],
        .asps-live-form input[type="submit"],
        .asps-live-form .asps-review-submit-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background-color: #0875c9;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 0.7rem 2rem;
          font-weight: 700;
          font-size: 0.95rem;
          line-height: 1.25;
          cursor: pointer;
          text-decoration: none;
          box-shadow: 0 2px 6px rgba(8, 117, 201, 0.25);
          transition: background-color 0.2s, opacity 0.2s, box-shadow 0.2s;
        }
        .asps-live-form .asps-review-submit-btn {
          margin-left: 0.75rem;
          padding: 0.55rem 1.75rem;
          font-size: 0.9rem;
          vertical-align: middle;
        }
        .asps-live-form .onlineformbtn:hover,
        .asps-live-form .btn-primary:hover,
        .asps-live-form .btn-info:hover,
        .asps-live-form .btn-warning:hover,
        .asps-live-form .btn-submit:hover,
        .asps-live-form .btn-submit2:hover,
        .asps-live-form .submitbtn:hover,
        .asps-live-form .submit_btn:hover,
        .asps-live-form #submitbtn:hover,
        .asps-live-form button[type="submit"]:hover,
        .asps-live-form input[type="submit"]:hover,
        .asps-live-form .asps-review-submit-btn:hover {
          background-color: #0066b5;
          box-shadow: 0 4px 10px rgba(8, 117, 201, 0.3);
        }
        .asps-live-form .onlineformbtn:disabled,
        .asps-live-form button:disabled,
        .asps-live-form input[type="submit"]:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .asps-live-form .btn-default,
        .asps-live-form .modalclosebtn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background-color: #475569;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 0.55rem 1.25rem;
          font-weight: 600;
          font-size: 0.85rem;
          cursor: pointer;
          text-decoration: none;
        }
        .asps-live-form .btn-success {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background-color: #059669;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 0.6rem 1.5rem;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          text-decoration: none;
        }
        .asps-live-form .table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 1rem;
          font-size: 0.875rem;
        }
        .asps-live-form .table th,
        .asps-live-form .table td {
          border: 1px solid #e2e8f0;
          padding: 0.6rem 0.75rem;
          text-align: left;
          vertical-align: top;
          color: #1e293b;
        }
        .asps-live-form .table th {
          background-color: #f8fafc;
          color: #092f78;
          font-weight: 700;
        }
        .asps-live-form .alert {
          border-radius: 0.75rem;
          padding: 0.85rem 1rem;
          margin-bottom: 1rem;
          font-size: 0.875rem;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
        }
        .asps-live-form .alert-success {
          border-color: #a7f3d0;
          background: #ecfdf5;
          color: #065f46;
        }
        .asps-live-form .alert-danger {
          border-color: #fecaca;
          background: #fef2f2;
          color: #991b1b;
        }
        .asps-live-form .asps-pending-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          border-radius: 1rem;
          padding: 0.85rem 1.1rem;
          margin-bottom: 1.25rem;
          font-size: 0.875rem;
          line-height: 1.45;
          border: 1px solid #f59e0b;
          background: #fffbeb;
          color: #92400e;
        }
        .asps-live-form .asps-pending-jump {
          flex: 0 0 auto;
          background-color: #0875c9;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 0.45rem 1.1rem;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.2s;
        }
        .asps-live-form .asps-pending-jump:hover {
          background-color: #0066b5;
        }
        .asps-live-form img {
          max-width: 140px;
          height: auto;
          border-radius: 0.5rem;
        }
        .asps-live-form img[src*="print_headerfooter"],
        .asps-live-form img[src*="school_content"],
        .asps-live-form img[src*="online_admission_receipt"],
        .asps-live-form .print_headerfooter,
        .asps-live-form #printhead {
          display: none !important;
        }
        .asps-live-form .text-danger {
          color: #dc2626;
          font-size: 0.75rem;
        }
        .asps-live-form .asps-val-error {
          display: block;
          margin-top: 0.25rem;
        }
        .asps-live-form .form-control.asps-input-invalid {
          border-color: #dc2626 !important;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12);
        }
        .asps-live-form .text-center { text-align: center; }
        .asps-live-form .text-right { text-align: right; }
        .asps-live-form .reflist,
        .asps-live-form ul.asps-meta-list {
          list-style: none;
          padding: 0;
          margin: 0.75rem 0 1rem 0;
        }
        .asps-live-form .reflist li:not(.asps-meta-row) {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 0.75rem;
          padding: 0.35rem 0;
          font-size: 0.925rem;
          line-height: 1.5;
          color: #1e293b;
        }
        .asps-live-form .asps-meta-row {
          display: grid !important;
          grid-template-columns: 10.5rem auto 1fr;
          align-items: baseline;
          column-gap: 0.6rem;
          padding: 0.3rem 0;
          margin: 0;
          font-size: 0.925rem;
          line-height: 1.5;
          color: #1e293b;
        }
        .asps-live-form .asps-meta-label {
          font-weight: 600;
          color: #092f78;
        }
        .asps-live-form .asps-meta-sep {
          color: #64748b;
          font-weight: 600;
        }
        .asps-live-form .asps-meta-value {
          font-weight: 500;
          color: #1e293b;
        }
        .asps-live-form .displaynone,
        .asps-live-form .modal,
        .asps-live-form [role="dialog"],
        .asps-live-form .modal-backdrop {
          display: none !important;
        }
        .asps-live-form .asps-select-wrap {
          position: relative;
        }
        .asps-live-form .asps-select-native {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 1px;
          opacity: 0;
          pointer-events: none;
          margin: 0;
          padding: 0;
          border: 0;
        }
        .asps-live-form .asps-select-trigger {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          text-align: left;
          cursor: pointer;
          line-height: 1.4;
        }
        .asps-live-form .asps-select-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .asps-live-form .asps-select-chevron {
          flex: 0 0 auto;
          width: 1rem;
          height: 1rem;
          color: #475569;
        }
        .asps-live-form .asps-select-menu {
          position: absolute;
          top: calc(100% + 4px);
          left: 0;
          right: 0;
          z-index: 50;
          margin: 0;
          padding: 0.25rem;
          list-style: none;
          max-height: 14rem;
          overflow-y: auto;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 0.75rem;
          box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.08);
        }
        .asps-live-form .asps-select-menu[hidden] {
          display: none;
        }
        .asps-live-form .asps-select-option {
          padding: 0.45rem 0.75rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          color: #1e293b;
          cursor: pointer;
          transition: background-color 0.15s, color 0.15s;
        }
        .asps-live-form .asps-select-option:hover {
          background-color: #eaf6ff;
          color: #092f78;
        }
        .asps-live-form .asps-select-option.is-selected {
          background-color: #0875c9;
          color: #ffffff;
          font-weight: 600;
        }
        .asps-live-form .asps-dob-wrap {
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .asps-live-form .asps-dob-wrap #dob {
          flex: 1 1 auto;
          min-width: 0;
        }
        .asps-live-form .asps-dob-picker {
          flex: 0 0 auto;
          width: 2.35rem;
          height: 2.35rem;
          padding: 0.25rem 0.35rem;
          border: 1px solid #cbd5e1;
          border-radius: 9999px;
          background: #f8fafc;
          color: #334155;
          cursor: pointer;
        }
        .asps-live-form .asps-dob-picker:hover {
          border-color: #0875c9;
          background: #eaf6ff;
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#092F78] m-0">
          Online Admission
        </h2>
        <button
          type="button"
          onClick={openStatusModal}
          className="inline-flex items-center justify-center rounded-full bg-slate-600 hover:bg-slate-700 text-white px-5 py-2 text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
        >
          Check Your Form Status
        </button>
      </div>

      {refNo && step !== "form" && (
        <div className={step === "result" ? "rounded-2xl border border-[#D8EAF8] bg-[#EAF6FF] px-4 py-3 text-xs sm:text-sm text-[#092F78]" : "mb-4 rounded-2xl border border-[#D8EAF8] bg-[#EAF6FF] px-4 py-3 text-xs sm:text-sm text-[#092F78]"}>
          <strong>Reference Number:</strong> <span className="font-mono font-bold">{refNo}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {step === "external" && externalUrl ? (
        <div className="rounded-2xl border border-[#D8EAF8] bg-[#F4FAFF] p-8 text-center">
          <h3 className="text-lg font-serif font-bold text-[#092F78] mb-2">
            Continue to Official Payment / Confirmation Page
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mb-5">
            Your application has moved to an external gateway to complete the process.
          </p>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-full bg-[#0875C9] hover:bg-[#0066B5] text-white px-7 py-3 text-sm font-bold transition-colors"
          >
            Continue &rarr;
          </a>
        </div>
      ) : step === "result" && refNo ? null : (
        <div
          ref={containerRef}
          className="asps-live-form"
          dangerouslySetInnerHTML={{ __html: currentHtml }}
        />
      )}

      {step === "form" && (
        <div className="mt-4 rounded-2xl border border-[#D8EAF8] bg-[#EAF6FF] px-4 py-3 text-xs sm:text-sm text-[#092F78]">
          <strong>Important:</strong> After clicking <strong>Submit</strong>, the Review step will
          load right here. Please tick{" "}
          <strong>I Agree To The Terms And Conditions</strong> and click the final{" "}
          <strong>Submit</strong> button to complete your registration.
        </div>
      )}

      {showStatusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setShowStatusModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#D8EAF8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="m-0 font-serif text-lg font-bold text-[#092F78]">
                Check Your Form Status
              </h3>
              <button
                type="button"
                onClick={() => setShowStatusModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleStatusSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="asps_status_refno"
                  className="mb-1.5 block text-xs sm:text-sm font-medium text-slate-700"
                >
                  Enter Your Reference Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="asps_status_refno"
                  type="text"
                  autoComplete="off"
                  value={statusRefNo}
                  onChange={(e) => setStatusRefNo(e.target.value)}
                  className="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-800 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20"
                />
                {statusRefError && (
                  <p className="mt-1 text-xs text-red-600">{statusRefError}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="asps_status_dob"
                  className="mb-1.5 block text-xs sm:text-sm font-medium text-slate-700"
                >
                  Select Your Date of Birth <span className="text-red-600">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="asps_status_dob"
                    type="text"
                    placeholder="dd-mm-yyyy"
                    autoComplete="off"
                    value={statusDob}
                    onChange={(e) => setStatusDob(e.target.value)}
                    className="min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-800 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20"
                  />
                  <input
                    type="date"
                    aria-label="Pick Date of Birth"
                    value={statusDobPicker}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStatusDobPicker(val);
                      if (val) {
                        const [y, m, d] = val.split("-");
                        if (y && m && d) setStatusDob(`${d}-${m}-${y}`);
                      }
                    }}
                    className="h-9 w-9 flex-none rounded-full border border-slate-300 bg-slate-50 px-1.5 text-slate-700 hover:border-[#0875C9] hover:bg-[#EAF6FF] cursor-pointer"
                  />
                </div>
                {statusDobError && (
                  <p className="mt-1 text-xs text-red-600">{statusDobError}</p>
                )}
              </div>

              {statusInvalidError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {statusInvalidError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="rounded-full bg-slate-600 hover:bg-slate-700 px-5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isCheckingStatus}
                  className="rounded-full bg-[#0875C9] hover:bg-[#0066B5] disabled:opacity-60 px-6 py-2 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  {isCheckingStatus ? "Checking..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
