"use client";

import { useMemo, useState } from "react";
import { downloadSingleContactEnquiryPDF } from "@/utils/pdfGenerator";

interface SubmittedContactRecord {
  id: number | string;
  inquiry_type?: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message?: string;
  status: string;
  created_at?: string;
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

interface LivePhpContactFormProps {
  formHtml: string;
  isAdmin?: boolean;
  onViewRecords?: () => void;
  onToast?: (msg: string) => void;
}

const LIVE_CONTACT_URL = "https://allsaintspublicschool.com/page/contact-us";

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
    name: "subject",
    type: "text",
    label: "Subject",
    placeholder: "Enter Subject",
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

function parseLiveContactForm(html: string): {
  hiddenFields: ParsedHiddenField[];
  visibleFields: ParsedVisibleField[];
} {
  const hiddenFields: ParsedHiddenField[] = [];
  const visibleFields: ParsedVisibleField[] = [];
  const seenVisible = new Set<string>();

  // Extract label text mapped by `for` attribute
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

  // Extract hidden, visible input, and textarea controls in DOM order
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
        type: type === "email" || type === "tel" || type === "number" ? type : "text",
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

export default function LivePhpContactForm({
  formHtml,
  isAdmin = false,
  onViewRecords,
  onToast,
}: LivePhpContactFormProps) {
  const { hiddenFields, visibleFields } = useMemo(
    () => parseLiveContactForm(formHtml),
    [formHtml]
  );

  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<SubmittedContactRecord | null>(null);

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const handleFieldChange = (name: string, nextValue: string) => {
    let cleaned = nextValue;
    if (name === "name") {
      cleaned = nextValue.replace(/\d/g, "");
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
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      document.getElementById(`asps_contact_${firstKey}`)?.focus();
      return;
    }
    setFieldErrors({});

    const formData = new FormData();
    hiddenFields.forEach((h) => formData.append(h.name, h.value));
    visibleFields.forEach((f) => formData.append(f.name, values[f.name] ?? ""));
    formData.append("submit", "Submit");

    const snapshot: SubmittedContactRecord = {
      id: Date.now().toString().slice(-6),
      inquiry_type: "General Contact",
      name: (values.name || "").trim(),
      email: (values.email || "").trim(),
      phone: "+91-7356804100",
      subject: (values.subject || "").trim(),
      message: (values.description || "").trim(),
      status: "NEW",
      created_at: new Date().toISOString(),
    };

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(
        `/api/live-contact-proxy?target=${encodeURIComponent(LIVE_CONTACT_URL)}`,
        {
          method: "POST",
          body: formData,
        }
      );
      const data = await res.json();

      if (data.ok && data.status === "success") {
        setLastSubmitted(snapshot);
        setSuccessMessage(
          data.message ||
            "Your message has been received by All Saints Public School. Our administrative office will review your inquiry and get back to you promptly at your registered contact details."
        );
        setSent(true);
        return;
      }

      setErrorMessage(
        data.message || data.error || "Please check the fields below and try again."
      );
    } catch {
      setErrorMessage("Unable to submit your query right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-sm border border-[#D8EAF8] max-w-2xl mx-auto mb-14 relative z-10">
      {sent ? (
        <div className="bg-[#EAF6FF] border border-[#D8EAF8] p-8 rounded-xl text-center">
          <span className="text-4xl block mb-3">📬</span>
          <h2 className="font-serif font-bold text-xl text-[#092F78] mb-2">
            Thank You for Your Query
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
            {successMessage}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                downloadSingleContactEnquiryPDF(
                  lastSubmitted || {
                    id: Date.now().toString().slice(-6),
                    name: "",
                    email: "",
                    phone: "+91-7356804100",
                    subject: "",
                    message: "",
                    status: "NEW",
                    created_at: new Date().toISOString(),
                  }
                );
                onToast?.("Downloading query receipt PDF...");
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0875C9] hover:bg-[#0066B5] text-white px-6 py-2.5 rounded-full text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
              </svg>
              <span>Download Query PDF</span>
            </button>

            {isAdmin && onViewRecords && (
              <button
                type="button"
                onClick={() => {
                  setSent(false);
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
                setSent(false);
                setErrorMessage(null);
                setValues({});
              }}
              className="w-full sm:w-auto text-slate-600 hover:text-[#0875C9] px-4 py-2.5 text-xs font-bold transition-all cursor-pointer"
            >
              Send Another Query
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
            {visibleFields.map((field) => (
              <div key={field.name}>
                <label
                  htmlFor={`asps_contact_${field.name}`}
                  className="block font-bold text-slate-700 mb-1"
                >
                  {field.label}
                </label>

                {field.kind === "textarea" ? (
                  <textarea
                    id={`asps_contact_${field.name}`}
                    name={field.name}
                    rows={5}
                    required={field.required}
                    placeholder={field.placeholder}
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
                    id={`asps_contact_${field.name}`}
                    name={field.name}
                    type={field.type}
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
            ))}

            <div className="pt-2 text-right">
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#0875C9] hover:bg-[#0066B5] disabled:opacity-50 text-white px-8 py-3 rounded-full text-xs font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
              >
                {isSubmitting ? "Submitting..." : "Submit \u2192"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
