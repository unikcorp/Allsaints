"use client";

import { useMemo, useState } from "react";
import { downloadSingleComplaintPDF } from "@/utils/pdfGenerator";

interface SubmittedComplaintRecord {
  ticket_no: string;
  complainant_name: string;
  user_type: string;
  phone: string;
  email: string;
  category: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
}

interface ParsedHiddenField {
  name: string;
  value: string;
}

interface ParsedVisibleField {
  kind: "input" | "textarea";
  name: string;
  type: string;
  label: string;
  placeholder: string;
  required: boolean;
}

interface LivePhpComplainFormProps {
  formHtml: string;
  isAdmin?: boolean;
  onViewRecords?: () => void;
  onToast?: (msg: string) => void;
}

const LIVE_COMPLAIN_URL = "https://allsaintspublicschool.com/page/complain";

const DEFAULT_FIELDS: ParsedVisibleField[] = [
  {
    kind: "input",
    name: "name",
    type: "text",
    label: "Name",
    placeholder: "Enter Your Name",
    required: true,
  },
  {
    kind: "input",
    name: "email",
    type: "email",
    label: "Email",
    placeholder: "Enter Your Email",
    required: true,
  },
  {
    kind: "input",
    name: "contact_no",
    type: "tel",
    label: "Contact No.",
    placeholder: "Enter Contact No.",
    required: true,
  },
  {
    kind: "textarea",
    name: "description",
    type: "textarea",
    label: "Description",
    placeholder: "Enter Description",
    required: true,
  },
];

function getAttr(tag: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(re);
  if (!match) return "";
  return match[1] ?? match[2] ?? match[3] ?? "";
}

function parseLiveComplainForm(html: string): {
  hiddenFields: ParsedHiddenField[];
  visibleFields: ParsedVisibleField[];
} {
  const hiddenFields: ParsedHiddenField[] = [];
  const visibleFields: ParsedVisibleField[] = [];
  const seenVisible = new Set<string>();

  const labelsByFor: Record<string, string> = {};
  const labelRegex = /<label\b([^>]*)>([\s\S]*?)<\/label>/gi;
  let labelMatch: RegExpExecArray | null;
  while ((labelMatch = labelRegex.exec(html)) !== null) {
    const forId = getAttr(labelMatch[1], "for").trim();
    const text = labelMatch[2].replace(/<[^>]*>/g, "").trim();
    if (forId && text) {
      labelsByFor[forId] = text;
    }
  }

  const controlRegex = /<(input|textarea)\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = controlRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = match[2];
    const name = getAttr(attrs, "name").trim();
    if (!name) continue;

    if (tag === "input") {
      const type = (getAttr(attrs, "type") || "text").toLowerCase();
      if (type === "submit" || type === "button" || type === "reset") continue;
      if (type === "hidden") {
        hiddenFields.push({ name, value: getAttr(attrs, "value") });
        continue;
      }
      if (seenVisible.has(name)) continue;
      seenVisible.add(name);

      const id = getAttr(attrs, "id").trim();
      const validation = getAttr(attrs, "validation");
      const label =
        labelsByFor[id] ||
        labelsByFor[name] ||
        name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      visibleFields.push({
        kind: "input",
        name,
        type:
          name === "contact_no"
            ? "tel"
            : type === "email" || type === "tel" || type === "number"
              ? type
              : "text",
        label,
        placeholder: getAttr(attrs, "placeholder"),
        required: validation.includes("required") || /\brequired\b/i.test(attrs),
      });
    } else if (tag === "textarea") {
      if (seenVisible.has(name)) continue;
      seenVisible.add(name);

      const id = getAttr(attrs, "id").trim();
      const validation = getAttr(attrs, "validation");
      const label =
        labelsByFor[id] ||
        labelsByFor[name] ||
        name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      visibleFields.push({
        kind: "textarea",
        name,
        type: "textarea",
        label,
        placeholder: getAttr(attrs, "placeholder"),
        required:
          name === "description" || validation.includes("required") || /\brequired\b/i.test(attrs),
      });
    }
  }

  return {
    hiddenFields,
    visibleFields: visibleFields.length > 0 ? visibleFields : DEFAULT_FIELDS,
  };
}

export default function LivePhpComplainForm({
  formHtml,
  isAdmin = false,
  onViewRecords,
  onToast,
}: LivePhpComplainFormProps) {
  const { hiddenFields, visibleFields } = useMemo(
    () => parseLiveComplainForm(formHtml),
    [formHtml]
  );

  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState("");
  const [lastSubmitted, setLastSubmitted] = useState<SubmittedComplaintRecord | null>(null);

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const handleFieldChange = (name: string, nextValue: string) => {
    let cleaned = nextValue;
    if (name === "name") {
      cleaned = nextValue.replace(/\d/g, "");
    } else if (name === "contact_no") {
      cleaned = nextValue.replace(/\D/g, "").slice(0, 10);
    }
    setValues((prev) => ({ ...prev, [name]: cleaned }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleFieldKeyDown = (name: string, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
    if (name === "name" && /^\d$/.test(e.key)) {
      e.preventDefault();
    } else if (name === "contact_no") {
      if (!/^\d$/.test(e.key)) {
        e.preventDefault();
        return;
      }
      const input = e.currentTarget;
      const hasSelection =
        input.selectionStart !== null &&
        input.selectionEnd !== null &&
        input.selectionStart !== input.selectionEnd;
      if (input.value.length >= 10 && !hasSelection) {
        e.preventDefault();
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    visibleFields.forEach((f) => {
      const val = (values[f.name] ?? "").trim();
      if (f.required && !val) {
        nextErrors[f.name] = `${f.label} is required.`;
      } else if (f.name === "name" && /\d/.test(val)) {
        nextErrors[f.name] = "Digits are not allowed in this field.";
      } else if (f.name === "email" && val && !emailPattern.test(val)) {
        nextErrors[f.name] = "Please enter a valid email address.";
      } else if (f.name === "contact_no" && val && !/^\d{10}$/.test(val)) {
        nextErrors[f.name] = "Please enter a valid 10-digit contact number.";
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      document.getElementById(`asps_complain_${firstKey}`)?.focus();
      return;
    }
    setFieldErrors({});

    const formData = new FormData();
    hiddenFields.forEach((h) => formData.append(h.name, h.value));
    visibleFields.forEach((f) => formData.append(f.name, values[f.name] ?? ""));
    formData.append("submit", "Submit");

    const ref = `GRV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const snapshot: SubmittedComplaintRecord = {
      ticket_no: ref,
      complainant_name: (values.name || "").trim(),
      user_type: "Parent",
      phone: (values.contact_no || "").trim(),
      email: (values.email || "").trim(),
      category: "General",
      subject: "Grievance / Feedback",
      description: (values.description || "").trim(),
      status: "SUBMITTED",
      created_at: new Date().toISOString(),
    };

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(
        `/api/live-complain-proxy?target=${encodeURIComponent(LIVE_COMPLAIN_URL)}`,
        {
          method: "POST",
          body: formData,
        }
      );
      const data = await res.json();

      if (data.ok && data.status === "success") {
        setTicketRef(ref);
        setLastSubmitted(snapshot);
        setSuccessMessage(
          data.message ||
            "Thank you for reaching out. Your submission has been sent to our administrative office."
        );
        setSubmitted(true);
        onToast?.("Feedback / Complaint submitted successfully.");
        return;
      }

      setErrorMessage(
        data.message || data.error || "Please check the fields below and try again."
      );
    } catch {
      setErrorMessage("Unable to submit your complaint right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Group Email and Contact No. side-by-side to match the original complaint design
  const emailField = visibleFields.find((f) => f.name === "email");
  const contactField = visibleFields.find((f) => f.name === "contact_no");
  const shouldPairEmailContact = !!(emailField && contactField);

  const renderField = (field: ParsedVisibleField) => (
    <div key={field.name}>
      <label
        htmlFor={`asps_complain_${field.name}`}
        className="block font-bold text-[#092F78] mb-1.5 uppercase text-xs tracking-wider"
      >
        {field.label} {field.required && <span className="text-[#0875C9]">*</span>}
      </label>

      {field.kind === "textarea" ? (
        <textarea
          id={`asps_complain_${field.name}`}
          name={field.name}
          rows={4}
          required={field.required}
          placeholder={field.placeholder || "Detail your concern or grievance..."}
          value={values[field.name] ?? ""}
          onChange={(e) => handleFieldChange(field.name, e.target.value)}
          className={`w-full border rounded-lg px-4 py-2.5 bg-white text-slate-800 outline-none focus:ring-2 transition-all resize-none ${
            fieldErrors[field.name]
              ? "border-red-500 focus:ring-red-200"
              : "border-slate-300 focus:ring-[#0875C9] focus:border-transparent"
          }`}
        />
      ) : (
        <input
          id={`asps_complain_${field.name}`}
          name={field.name}
          type={field.type}
          inputMode={field.name === "contact_no" ? "numeric" : undefined}
          maxLength={field.name === "contact_no" ? 10 : undefined}
          pattern={field.name === "contact_no" ? "\\d{10}" : undefined}
          title={
            field.name === "contact_no"
              ? "Please enter a valid 10-digit contact number"
              : undefined
          }
          required={field.required}
          placeholder={field.placeholder}
          autoComplete="off"
          value={values[field.name] ?? ""}
          onKeyDown={(e) => handleFieldKeyDown(field.name, e)}
          onChange={(e) => handleFieldChange(field.name, e.target.value)}
          className={`w-full border rounded-lg px-4 py-2.5 bg-white text-slate-800 outline-none focus:ring-2 transition-all ${
            fieldErrors[field.name]
              ? "border-red-500 focus:ring-red-200"
              : "border-slate-300 focus:ring-[#0875C9] focus:border-transparent"
          }`}
        />
      )}
      {fieldErrors[field.name] && (
        <p className="mt-1 text-xs text-red-600">{fieldErrors[field.name]}</p>
      )}
    </div>
  );

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#D8EAF8] max-w-2xl mx-auto relative z-10">
      {submitted ? (
        <div className="bg-[#EAF6FF] border border-[#D8EAF8] p-6 sm:p-8 rounded-xl text-center">
          <span className="text-4xl block mb-3">📬</span>
          <h2 className="font-serif font-bold text-xl text-[#092F78] mb-2">
            Feedback / Complaint Submitted
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
            {successMessage}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                downloadSingleComplaintPDF(
                  lastSubmitted || {
                    ticket_no: ticketRef,
                    complainant_name: "",
                    phone: "",
                    email: "",
                    category: "General",
                    subject: "Grievance / Feedback",
                    description: "",
                    status: "SUBMITTED",
                    created_at: new Date().toISOString(),
                  }
                )
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0875C9] hover:bg-[#0066B5] text-white px-6 py-2.5 rounded-full text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
              </svg>
              <span>Download Complaint PDF</span>
            </button>

            {isAdmin && onViewRecords && (
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onViewRecords();
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-[#F4FAFF] text-[#092F78] border border-[#0875C9] px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer"
              >
                <span>View in Records &amp; Filter</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setErrorMessage(null);
                setValues({});
              }}
              className="w-full sm:w-auto text-slate-600 hover:text-[#0875C9] px-4 py-2.5 text-xs font-bold transition-all cursor-pointer"
            >
              Submit Another Feedback
            </button>
          </div>
        </div>
      ) : (
        <>
          {errorMessage && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
            {visibleFields.map((field) => {
              if (shouldPairEmailContact && field.name === "email" && contactField) {
                return (
                  <div key="email_contact_pair" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {renderField(field)}
                    {renderField(contactField)}
                  </div>
                );
              }
              if (shouldPairEmailContact && field.name === "contact_no") {
                return null;
              }
              return renderField(field);
            })}

            <div className="pt-2 text-right">
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#0875C9] hover:bg-[#0066B5] disabled:opacity-50 text-white px-8 py-3 rounded-full text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
              >
                {isSubmitting ? "Submitting..." : "Submit Concern \u2192"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
