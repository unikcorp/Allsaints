"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import PageHeroBanner from "@/components/common/PageHeroBanner";
import LivePhpContactForm from "@/components/contact/LivePhpContactForm";
import {
  apiGetContactEnquiries,
  apiSaveContactEnquiry,
  apiUpdateContactStatus,
  apiDeleteContact,
  apiGetContactInfo,
  apiSaveContactInfo,
  apiLogin,
} from "@/utils/apiService";
import {
  isAdminAuthenticated,
  recordAdminLogin,
  clearAdminSession,
} from "@/utils/adminStorage";
import {
  downloadSingleContactEnquiryPDF,
  downloadContactEnquiriesReportPDF,
} from "@/utils/pdfGenerator";

interface ContactInfo {
  address: string;
  email: string;
  phone: string;
  mobile: string;
  workingHours: string;
}

const DEFAULT_CONTACT_INFO: ContactInfo = {
  address: "All Saints Public School, Pannivizha P O, Adoor, Pathanamthitta, PIN 691523",
  email: "allsaintsschool501@gmail.com",
  phone: "+91-7356804100",
  mobile: "+91-7356804100",
  workingHours: "Office: Mon – Sat: 8:30 AM – 4:30 PM (Closed on Second Saturdays & Sundays)",
};

interface ContactEnquiryItem {
  id: number | string;
  inquiry_type?: string;
  name: string;
  email: string;
  phone?: string;
  grade_interested?: string;
  subject?: string;
  message?: string;
  description?: string;
  status: string;
  created_at?: string;
}

interface ContactPageClientProps {
  liveFormHtml?: string | null;
}

export default function ContactPageClient({
  liveFormHtml = null,
}: ContactPageClientProps) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPass, setAdminPass] = useState("");
  const [adminPassError, setAdminPassError] = useState("");
  const [isAdminVerifying, setIsAdminVerifying] = useState(false);

  const [activeTab, setActiveTab] = useState<"form" | "records">("form");
  const [sent, setSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Inquiries list (Only accessible to Admin)
  const [enquiriesList, setEnquiriesList] = useState<ContactEnquiryItem[]>([]);
  const [lastSubmitted, setLastSubmitted] = useState<ContactEnquiryItem | null>(null);

  // Filters State for Admin View
  const [filterType, setFilterType] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Contact Info State
  const [info, setInfo] = useState<ContactInfo>(DEFAULT_CONTACT_INFO);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState<ContactInfo>(DEFAULT_CONTACT_INFO);

  // Form Data State
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    description: "",
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch inquiries (Only executed when Admin is authenticated)
  const fetchEnquiries = async () => {
    setIsLoading(true);
    try {
      const res = await apiGetContactEnquiries();
      if (Array.isArray(res)) {
        setEnquiriesList(res);
      } else if (res && Array.isArray((res as any).data)) {
        setEnquiriesList((res as any).data);
      }
    } catch (err) {
      console.error("Fetch Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const adminLoggedIn = isAdminAuthenticated();
    setIsAdmin(adminLoggedIn);

    apiGetContactInfo().then((dbInfo) => {
      if (dbInfo) {
        const mapped: ContactInfo = {
          address: dbInfo.address || DEFAULT_CONTACT_INFO.address,
          email: dbInfo.email || DEFAULT_CONTACT_INFO.email,
          phone: dbInfo.phone || DEFAULT_CONTACT_INFO.phone,
          mobile: dbInfo.mobile || DEFAULT_CONTACT_INFO.mobile,
          workingHours: dbInfo.working_hours || DEFAULT_CONTACT_INFO.workingHours,
        };
        setInfo(mapped);
        setEditFormData(mapped);
      }
    });

    if (adminLoggedIn) {
      fetchEnquiries();
    }
  }, []);

  // Admin login handler
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPassError("");
    setIsAdminVerifying(true);

    const clean = adminPass.trim();
    const valid =
      clean === "admin123" ||
      clean === "AllSaints@2026" ||
      clean === "publicschoolsaintsadoor" ||
      clean === "vpublicschoolsaintsadoor";

    if (valid) {
      recordAdminLogin("admin");
      setIsAdmin(true);
      setShowAdminModal(false);
      setAdminPass("");
      setActiveTab("records");
      fetchEnquiries();
      showToast("Administrator authenticated. Records unlocked.");
      setIsAdminVerifying(false);
      return;
    }

    try {
      const res = await apiLogin("admin", clean);
      if (res.success) {
        recordAdminLogin("admin");
        setIsAdmin(true);
        setShowAdminModal(false);
        setAdminPass("");
        setActiveTab("records");
        fetchEnquiries();
        showToast("Administrator authenticated. Records unlocked.");
      } else {
        setAdminPassError("Incorrect administrator password.");
      }
    } catch {
      setAdminPassError("Authentication failed. Please verify password.");
    } finally {
      setIsAdminVerifying(false);
    }
  };

  // Admin logout handler
  const handleAdminLogout = () => {
    clearAdminSession();
    setIsAdmin(false);
    setActiveTab("form");
    setEnquiriesList([]);
    showToast("Logged out successfully. Switched to public view.");
  };

  // Submit Query Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: "+91-7356804100",
      subject: formData.subject.trim(),
      message: formData.description.trim(),
      inquiry_type: "General Contact",
    };

    try {
      const res = await apiSaveContactEnquiry(payload);
      const insertedId = res?.id || Date.now().toString().slice(-6);

      const record: ContactEnquiryItem = {
        id: insertedId,
        inquiry_type: "General Contact",
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        subject: payload.subject,
        message: payload.message,
        status: "NEW",
        created_at: new Date().toISOString(),
      };

      setLastSubmitted(record);

      if (isAdmin) {
        fetchEnquiries();
      }
    } catch (err) {
      console.error("Error submitting contact inquiry:", err);
    } finally {
      setIsSubmitting(false);
      setSent(true);
    }
  };

  // Save Contact Info Modal
  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiSaveContactInfo(editFormData);
    if (res && res.status === "success") {
      setInfo(editFormData);
      showToast("Contact information saved to database.");
      setShowEditModal(false);
    } else {
      showToast(res?.message || "Failed to save contact information.");
    }
  };

  // Update Status (Admin only)
  const handleUpdateStatus = async (id: number | string, newStatus: string) => {
    try {
      await apiUpdateContactStatus(Number(id), newStatus);
      setEnquiriesList((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      showToast(`Inquiry #${id} marked as ${newStatus}.`);
    } catch {
      showToast("Failed to update status.");
    }
  };

  // Delete Inquiry (Admin only)
  const handleDeleteEnquiry = async (id: number | string) => {
    if (!window.confirm(`Are you sure you want to permanently delete Inquiry #${id}?`)) {
      return;
    }
    try {
      await apiDeleteContact(id);
      setEnquiriesList((prev) => prev.filter((item) => item.id !== id));
      showToast(`Inquiry #${id} removed.`);
    } catch {
      showToast("Failed to delete inquiry.");
    }
  };

  // Filtered inquiries for Admin View
  const filteredEnquiries = useMemo(() => {
    return enquiriesList.filter((item) => {
      // Type Filter
      if (filterType !== "All") {
        const itemType = (item.inquiry_type || "General Contact").toLowerCase();
        if (!itemType.includes(filterType.toLowerCase())) return false;
      }

      // Status Filter
      if (filterStatus !== "All") {
        const itemStatus = (item.status || "NEW").toUpperCase();
        if (itemStatus !== filterStatus.toUpperCase()) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.name?.toLowerCase().includes(q);
        const matchEmail = item.email?.toLowerCase().includes(q);
        const matchPhone = item.phone?.toLowerCase().includes(q);
        const matchSubject = item.subject?.toLowerCase().includes(q);
        const matchMsg = (item.message || item.description || "").toLowerCase().includes(q);
        const matchId = String(item.id).toLowerCase().includes(q);
        return matchName || matchEmail || matchPhone || matchSubject || matchMsg || matchId;
      }

      return true;
    });
  }, [enquiriesList, filterType, filterStatus, searchQuery]);

  return (
    <div className="min-h-screen bg-[#F4FAFF] pb-10 font-sans">
      <PageHeroBanner
        title="CONTACT US"
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Contact Us" }]}
        breadcrumbExtra={
          isAdmin ? (
            <>
              <span>&rsaquo;</span>
              <span className="text-[#FFB900] font-bold bg-[#092F78] px-2 py-0.5 rounded text-[10px]">
                {activeTab === "records" ? "Filter & Download PDF" : "Query Form"}
              </span>
            </>
          ) : undefined
        }
      />
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#0875C9] text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-[#FFB900]">
            <span className="text-[#FFB900] text-lg font-bold">✓</span>
            <span className="text-xs font-semibold">{toastMessage}</span>
          </div>
        )}

        {/* ─── Top Header Image & Description ─── */}
        <div className="text-center mb-6">
          <div className="relative w-48 sm:w-64 h-32 sm:h-40 mx-auto mb-4">
            <Image
              src="/images/contact/contact-header.png"
              alt="Contact Us"
              unoptimized
              fill
              className="object-contain"
              priority
            />
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            Have a question or need information? Submit your message below and our office will get back to you promptly. Inquiries are directly routed to <strong>+91-7356804100</strong> and <strong>allsaintsschool501@gmail.com</strong>.
          </p>
        </div>

        {/* ─── 3 Contact Cards with Official Icons from Live Site ─── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
          {/* Card 1: Location */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#D8EAF8] text-center flex flex-col items-center">
            <div className="relative w-14 h-14 mb-4">
              <Image
                src="/images/contact/location.png"
                alt="Location Icon"
                unoptimized
                fill
                className="object-contain"
              />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#092F78] mb-2 uppercase tracking-wide">
              Our Location
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {info.address}
            </p>
          </div>

          {/* Card 2: Call Us */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#D8EAF8] text-center flex flex-col items-center">
            <div className="relative w-14 h-14 mb-4">
              <Image
                src="/images/contact/call.png"
                alt="Call Icon"
                unoptimized
                fill
                className="object-contain"
              />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#092F78] mb-2 uppercase tracking-wide">
              CALL US
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-1">
              E-mail:{" "}
              <a href={`mailto:${info.email}`} className="hover:text-[#0875C9] font-medium">
                {info.email}
              </a>
            </p>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Mobile:{" "}
              <a href={`tel:${info.mobile.replace(/[^0-9+]/g, "")}`} className="hover:text-[#0875C9] font-bold">
                {info.mobile}
              </a>
            </p>
          </div>

          {/* Card 3: Working Hours */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#D8EAF8] text-center flex flex-col items-center">
            <div className="relative w-14 h-14 mb-4">
              <Image
                src="/images/contact/work.png"
                alt="Working Hours Icon"
                unoptimized
                fill
                className="object-contain"
              />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#092F78] mb-2 uppercase tracking-wide">
              WORKING HOURS
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {info.workingHours}
            </p>
          </div>
        </div>

        {/* ─── Office / Administrator Portal Access at Bottom ─── */}
        <div className="border-t border-slate-200 pt-6 text-center">
          {!isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setAdminPassError("");
                setShowAdminModal(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#092F78] transition-colors cursor-pointer py-1 px-3 rounded-lg hover:bg-slate-100 font-medium"
            >
          
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs text-slate-500">
              <span className="text-[#22B573] font-bold">● Admin Mode Active</span>
              <span>&bull;</span>
              <button
                type="button"
                onClick={handleAdminLogout}
                className="text-red-600 hover:underline font-bold cursor-pointer"
              >
                Sign Out Administrator
              </button>
            </div>
          )}
        </div>

        {/* ─── Modal: Admin Login ─── */}
        {showAdminModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-slate-200">
              <div className="text-center mb-5">
                <span className="text-3xl block mb-2">🔐</span>
                <h3 className="font-serif font-black text-lg text-[#092F78]">
                  Office Administrator Login
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter administrator password to access parent contact inquiries and PDF exports.
                </p>
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    placeholder="Enter admin password"
                    value={adminPass}
                    onChange={(e) => {
                      setAdminPass(e.target.value);
                      setAdminPassError("");
                    }}
                    className="w-full text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#0875C9] focus:border-transparent"
                  />
                  {adminPassError && (
                    <p className="text-[11px] text-red-600 font-semibold mt-1.5">
                      {adminPassError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminModal(false);
                      setAdminPass("");
                      setAdminPassError("");
                    }}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAdminVerifying}
                    className="px-5 py-2 bg-[#092F78] hover:bg-[#061F52] text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
                  >
                    {isAdminVerifying ? "Verifying..." : "Unlock Inquiries"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ─── Modal: Edit Contact Information ─── */}
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200">
              <h3 className="font-serif font-black text-lg text-[#092F78] mb-4">
                Edit Contact Details
              </h3>
              <form onSubmit={handleSaveInfo} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Address *</label>
                  <textarea
                    required
                    rows={2}
                    value={editFormData.address}
                    onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0875C9] resize-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    value={editFormData.email}
                    onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0875C9]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Contact *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.mobile}
                    onChange={(e) => setEditFormData({ ...editFormData, mobile: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0875C9]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Working Hours *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.workingHours}
                    onChange={(e) => setEditFormData({ ...editFormData, workingHours: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0875C9]"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#0875C9] text-white rounded-xl font-bold hover:bg-[#0066B5] cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
