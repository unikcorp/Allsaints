// "use client";

// import { useState, useEffect, useMemo } from "react";
// import Link from "next/link";
// import { apiSubmitAdmission, apiGetAdmissions, apiUpdateAdmissionStatus } from "@/utils/apiService";
// import { isAdminAuthenticated, clearAdminSession } from "@/utils/adminStorage";
// import { downloadSingleAdmissionPDF, downloadAdmissionsReportPDF } from "@/utils/pdfGenerator";
// import PageHeroBanner from "@/components/common/PageHeroBanner";
// import { Select } from "@/components/ui/Select";
// import LivePhpAdmissionForm from "@/components/admissions/LivePhpAdmissionForm";
// import PhpAdmissionForm from "@/components/admissions/PhpAdmissionForm";

// const CLASS_OPTIONS = [
//   { value: "1", label: "LKG" },
//   { value: "2", label: "UKG" },
//   { value: "3", label: "Class 1" },
//   { value: "4", label: "Class 2" },
//   { value: "5", label: "Class 3" },
//   { value: "6", label: "Class 4" },
//   { value: "7", label: "Class 5" },
//   { value: "8", label: "Class 6" },
//   { value: "9", label: "Class 7" },
//   { value: "10", label: "Class 8" },
//   { value: "11", label: "Class 9" },
//   { value: "12", label: "Class 10" },
//   { value: "13", label: "Class 11" },
//   { value: "14", label: "Class 12" },
//   { value: "15", label: "Playschool" },
// ];

// const GENDER_OPTIONS = [
//   { value: "Male", label: "Male" },
//   { value: "Female", label: "Female" },
// ];

// const STATUS_FILTER_OPTIONS = [
//   { value: "All", label: "All Statuses" },
//   { value: "PENDING", label: "Pending" },
//   { value: "VERIFIED", label: "Verified" },
//   { value: "APPROVED", label: "Approved" },
//   { value: "REJECTED", label: "Rejected" },
// ];

// interface AdmissionApplicationItem {
//   id: number | string;
//   application_no?: string;
//   student_name?: string;
//   gender?: string;
//   dob?: string;
//   blood_group?: string;
//   class_applied?: string;
//   academic_year?: string;
//   father_name?: string;
//   father_phone?: string;
//   mother_name?: string;
//   mother_phone?: string;
//   email?: string;
//   residential_address?: string;
//   status?: string;
//   tracking_pin?: string;
//   created_at?: string;
// }

// interface OnlineAdmissionClientProps {
//   liveFormHtml?: string | null;
// }

// export default function OnlineAdmissionClient({
//   liveFormHtml = null,
// }: OnlineAdmissionClientProps) {
//   const [activeTab, setActiveTab] = useState<"apply" | "status" | "records">("apply");
//   const [submitted, setSubmitted] = useState(false);
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const [generatedRef, setGeneratedRef] = useState("");

//   // Admin & Records State (Matching Contacts & Complaints)
//   const [isAdmin, setIsAdmin] = useState(false);
//   const [admissionsList, setAdmissionsList] = useState<AdmissionApplicationItem[]>([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [filterClass, setFilterClass] = useState("All");
//   const [filterStatus, setFilterStatus] = useState("All");
//   const [searchQuery, setSearchQuery] = useState("");
//   const [toastMessage, setToastMessage] = useState<string | null>(null);

//   const showToast = (msg: string) => {
//     setToastMessage(msg);
//     setTimeout(() => setToastMessage(null), 3500);
//   };

//   const fetchAdmissions = async () => {
//     setIsLoading(true);
//     try {
//       const res = await apiGetAdmissions();
//       if (Array.isArray(res)) {
//         setAdmissionsList(res);
//       } else if (res && Array.isArray((res as any).data)) {
//         setAdmissionsList((res as any).data);
//       }
//     } catch (err) {
//       console.error("Fetch Admissions Error:", err);
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   useEffect(() => {
//     const adminLoggedIn = isAdminAuthenticated();
//     setIsAdmin(adminLoggedIn);
//     if (adminLoggedIn) {
//       fetchAdmissions();
//     }
//   }, []);

//   const handleAdminLogout = () => {
//     clearAdminSession();
//     setIsAdmin(false);
//     setActiveTab("apply");
//     setAdmissionsList([]);
//     showToast("Logged out successfully. Switched to public view.");
//   };

//   const handleUpdateStatus = async (id: number | string, newStatus: string) => {
//     try {
//       await apiUpdateAdmissionStatus(Number(id), newStatus);
//       setAdmissionsList((prev) =>
//         prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
//       );
//       showToast(`Application #${id} marked as ${newStatus}.`);
//     } catch {
//       showToast("Failed to update status.");
//     }
//   };

//   const uniqueClasses = useMemo(() => {
//     const set = new Set<string>();
//     admissionsList.forEach((a) => {
//       if (a.class_applied) set.add(a.class_applied);
//     });
//     return Array.from(set);
//   }, [admissionsList]);

//   const filteredAdmissions = useMemo(() => {
//     return admissionsList.filter((item) => {
//       if (filterClass !== "All" && (item.class_applied || "") !== filterClass) return false;
//       if (filterStatus !== "All" && (item.status || "PENDING").toUpperCase() !== filterStatus) return false;
//       if (searchQuery.trim()) {
//         const q = searchQuery.toLowerCase();
//         const haystack = [
//           item.application_no,
//           item.student_name,
//           item.father_name,
//           item.father_phone,
//           item.mother_name,
//           item.email,
//           item.class_applied,
//         ]
//           .filter(Boolean)
//           .join(" ")
//           .toLowerCase();
//         if (!haystack.includes(q)) return false;
//       }
//       return true;
//     });
//   }, [admissionsList, filterClass, filterStatus, searchQuery]);

//   // Form Fields State matching exact live website schema
//   const [formData, setFormData] = useState({
//     // Basic Details
//     class_id: "",
//     section_id: "",
//     firstname: "",
//     lastname: "",
//     gender: "",
//     dob: "",
//     email: "",
//     religion: "",
//     mobile: "",
//     blood_group: "",
//     height: "",
//     weight: "",
    
//     // Parent Detail
//     father_name: "",
//     father_phone: "",
//     father_occupation: "",
//     mother_name: "",
//     mother_phone: "",
//     mother_occupation: "",

//     // Guardian Details
//     guardian_is: "father",
//     guardian_name: "",
//     guardian_relation: "",
//     guardian_email: "",
//     guardian_phone: "",
//     guardian_occupation: "",
//     guardian_address: "",

//     // Miscellaneous
//     note: "",
//   });

//   // Check Status State
//   const [statusRefNo, setStatusRefNo] = useState("");
//   const [statusDob, setStatusDob] = useState("");

//   const [statusResult, setStatusResult] = useState<{
//     status: string;
//     refNo: string;
//     studentName?: string;
//     classApplied?: string;
//     message: string;
//   } | null>(null);

//   const NAME_FIELDS = new Set([
//     "firstname",
//     "lastname",
//     "father_name",
//     "mother_name",
//     "guardian_name",
//     "guardian_relation",
//   ]);
//   const PHONE_FIELDS = new Set([
//     "mobile",
//     "father_phone",
//     "mother_phone",
//     "guardian_phone",
//   ]);

//   const handleInputChange = (
//     e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
//   ) => {
//     const { name, value } = e.target;
//     let nextValue = value;
//     if (NAME_FIELDS.has(name)) {
//       nextValue = value.replace(/[0-9]/g, "");
//     } else if (PHONE_FIELDS.has(name)) {
//       nextValue = value.replace(/\D/g, "").slice(0, 10);
//     }
//     setFormData((prev) => ({ ...prev, [name]: nextValue }));
//   };

//   const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     if (!file.type.startsWith("image/")) {
//       alert("Please select a valid image file (JPG, PNG, WEBP).");
//       e.target.value = "";
//       return;
//     }
//     if (file.size > 5 * 1024 * 1024) {
//       alert("Image size must not exceed 5 MB.");
//       e.target.value = "";
//       return;
//     }
//   };

//   const handleGuardianTypeChange = (type: "father" | "mother" | "other") => {
//     setFormData((prev) => {
//       let gName = prev.guardian_name;
//       let gRelation = prev.guardian_relation;
//       let gPhone = prev.guardian_phone;
//       let gOccupation = prev.guardian_occupation;

//       if (type === "father") {
//         gName = prev.father_name;
//         gRelation = "Father";
//         gPhone = prev.father_phone;
//         gOccupation = prev.father_occupation;
//       } else if (type === "mother") {
//         gName = prev.mother_name;
//         gRelation = "Mother";
//         gPhone = prev.mother_phone;
//         gOccupation = prev.mother_occupation;
//       } else {
//         gName = "";
//         gRelation = "";
//         gPhone = "";
//         gOccupation = "";
//       }

//       return {
//         ...prev,
//         guardian_is: type,
//         guardian_name: gName,
//         guardian_relation: gRelation,
//         guardian_phone: gPhone,
//         guardian_occupation: gOccupation,
//       };
//     });
//   };

//   const handleApplySubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (!/^\d{10}$/.test(formData.mobile)) {
//       alert("Please enter a valid 10-digit mobile number.");
//       return;
//     }
//     for (const [label, phone] of [
//       ["Father Phone", formData.father_phone],
//       ["Mother Phone", formData.mother_phone],
//       ["Guardian Phone", formData.guardian_phone],
//     ] as const) {
//       if (phone && !/^\d{10}$/.test(phone)) {
//         alert(`${label} must be exactly 10 digits.`);
//         return;
//       }
//     }
//     try {
//       const studentName = `${formData.firstname || ""} ${formData.lastname || ""}`.trim() || formData.firstname || "Applicant";
//       const res = await apiSubmitAdmission({
//         student_name: studentName,
//         gender: formData.gender || "Male",
//         dob: formData.dob || "2018-01-01",
//         blood_group: formData.blood_group || null,
//         class_applied: formData.class_id || "Class I",
//         academic_year: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
//         father_name: formData.father_name || "Father",
//         father_phone: formData.father_phone || formData.mobile || "0000000000",
//         mother_name: formData.mother_name || "Mother",
//         mother_phone: formData.mother_phone || null,
//         email: formData.email || "applicant@mail.com",
//         residential_address: formData.guardian_address || "Adoor",
//       });
//       const ref = `ASPS-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
//       setGeneratedRef(res?.application_no || ref);

//       if (isAdmin) {
//         fetchAdmissions();
//       }
//       setSubmitted(true);
//     } catch {
//       const ref = `ASPS-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
//       setGeneratedRef(ref);

//       setSubmitted(true);
//     } finally {
//       setIsSubmitting(false);
//     }

//   };

//   const handleStatusSubmit = (e: React.FormEvent) => {
//     e.preventDefault();
//     if (!statusRefNo.trim()) return;

//     setStatusResult({
//       status: "In Progress / Verification",
//       refNo: statusRefNo.trim().toUpperCase(),
//       message:
//         "Your application has been received and is currently under administrative verification by the All Saints Public School admission board. Please keep your original documents ready for verification.",
//     });
//   };

//   return (
//     <div className="min-h-screen bg-[#F4FAFF] font-sans pb-16">
//       <PageHeroBanner
//         title="ONLINE ADMISSION FORM"
//         breadcrumbs={[
//           { label: "Home", href: "/" },
//           { label: "Admissions", href: "/admissions" },
//           { label: "Online Admission Portal" },
//         ]}
//       />
//       <div className="py-7 sm:py-9 container-custom font-sans max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

//       <div className="max-w-4xl mx-auto mb-6 text-center">
//         <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-sans">
//           Welcome to the official online admission system of <strong>All Saints Public School, Adoor</strong>. 
//           Please fill out all mandatory fields (<span className="text-[#0875C9] font-bold">*</span>) carefully as per the student&apos;s birth certificate and official records.
//         </p>
//       </div>

//       {/* Toast Notification */}
//       {toastMessage && (
//         <div className="fixed bottom-6 right-6 z-50 bg-[#092F78] text-white px-5 py-3 rounded-2xl shadow-2xl border-2 border-[#FFB900] text-xs font-serif font-bold flex items-center gap-3">
//           <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
//           <span>{toastMessage}</span>
//         </div>
//       )}

//       {/* â”€â”€â”€ Navigation Tabs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
//       <div className="flex flex-wrap border-b-2 border-slate-200 mb-3.5 max-w-4xl mx-auto gap-4 sm:gap-8">
//         <button
//           type="button"
//           onClick={() => {
//             setActiveTab("apply");
//             setSubmitted(false);
//           }}
//           className={`pb-3 text-xs sm:text-sm md:text-base font-sans font-bold border-b-4 transition-all cursor-pointer ${
//             activeTab === "apply"
//               ? "border-[#0875C9] text-[#0875C9]"
//               : "border-transparent text-slate-500 hover:text-[#0875C9]"
//           }`}
//         >
//           Online Admission Form
//         </button>
//         <button
//           type="button"
//           onClick={() => setActiveTab("status")}
//           className={`pb-3 text-xs sm:text-sm md:text-base font-sans font-bold border-b-4 transition-all cursor-pointer ${
//             activeTab === "status"
//               ? "border-[#0875C9] text-[#0875C9]"
//               : "border-transparent text-slate-500 hover:text-[#0875C9]"
//           }`}
//         >
//           Check Admission Status
//         </button>
//         {isAdmin && (
//           <button
//             type="button"
//             onClick={() => {
//               setActiveTab("records");
//               fetchAdmissions();
//             }}
//             className={`pb-3 text-xs sm:text-sm md:text-base font-sans font-bold border-b-4 transition-all cursor-pointer flex items-center gap-2 ${
//               activeTab === "records"
//                 ? "border-[#0875C9] text-[#0875C9]"
//                 : "border-transparent text-slate-500 hover:text-[#0875C9]"
//             }`}
//           >
//             <span>ðŸ“‹ Filter &amp; Download PDF</span>
//             <span className="bg-[#FFB900] text-[#092F78] font-sans font-black text-xs px-2 py-0.5 rounded-full">
//               {admissionsList.length}
//             </span>
//           </button>
//         )}
//       </div>

//       {/* â”€â”€â”€ TAB 1: Online Admission Form â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
//       {activeTab === "apply" && (
//         <div className="max-w-5xl mx-auto">
//           {liveFormHtml ? (
//             <LivePhpAdmissionForm formHtml={liveFormHtml} />
//           ) : (
//             <PhpAdmissionForm />
//           )}
//         </div>
//       )}

//       {/* â”€â”€â”€ TAB 2: Check Admission Status (Large Sizing) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
//       {activeTab === "status" && (
//         <div className="max-w-3xl mx-auto bg-white border-2 border-slate-200 rounded-3xl p-8 sm:p-12 shadow-sm font-sans">
//           <div className="mb-3.5">
//             <h2 className="text-lg sm:text-xl font-sans font-bold text-[#092F78] mb-2">
//               Check Admission Status
//             </h2>
//             <p className="text-base text-slate-600">
//               Enter your online application reference number and student date of birth to view current verification status.
//             </p>
//           </div>

//           <form onSubmit={handleStatusSubmit} className="space-y-5">
//             <div>
//               <label className="block text-xs font-bold text-slate-700 mb-1.5">
//                 Enter Your Reference Number <span className="text-[#0875C9]">*</span>
//               </label>
//               <input
//                 id="refno"
//                 name="refno"
//                 type="text"
//                 required
//                 placeholder="e.g. ASPS-2026-104928"
//                 value={statusRefNo}
//                 onChange={(e) => setStatusRefNo(e.target.value)}
//                 className="w-full border border-slate-300 rounded-lg px-3.5 py-2 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0875C9] transition-colors uppercase font-mono"
//               />
//             </div>

//             <div>
//               <label className="block text-xs font-bold text-slate-700 mb-1.5">
//                 Select Your Date of Birth <span className="text-[#0875C9]">*</span>
//               </label>
//               <input
//                 id="student_dob"
//                 name="student_dob"
//                 type="date"
//                 required
//                 value={statusDob}
//                 onChange={(e) => setStatusDob(e.target.value)}
//                 className="w-full border border-slate-300 rounded-lg px-3.5 py-2 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0875C9] transition-colors bg-white"
//               />
//             </div>

//             <div className="pt-2 flex items-center gap-4">
//               <button
//                 type="submit"
//                 className="bg-[#0875C9] hover:bg-[#0066B5] text-white px-8 py-3.5 rounded-full text-base font-serif font-bold transition-all shadow-md hover:shadow-lg cursor-pointer"
//               >
//                 Check Status
//               </button>
//               <button
//                 type="button"
//                 onClick={() => {
//                   setStatusRefNo("");
//                   setStatusDob("");
//                   setStatusResult(null);
//                 }}
//                 className="border-2 border-slate-300 hover:border-slate-400 text-slate-700 px-6 py-3.5 rounded-full text-base font-serif font-medium transition-all cursor-pointer"
//               >
//                 Reset
//               </button>
//             </div>
//           </form>

//           {/* Result Card */}
//           {statusResult && (
//             <div className="mt-10 bg-[#EAF6FF] border-2 border-[#D8EAF8] rounded-3xl p-8 shadow-xs">
//               <div className="flex items-center justify-between mb-4 border-b border-[#D8EAF8] pb-4">
//                 <span className="text-base font-bold text-[#092F78] uppercase font-serif tracking-wider">
//                   Reference: {statusResult.refNo}
//                 </span>
//                 <span className="inline-block bg-[#FFB900] text-slate-900 text-xs font-bold px-4 py-1 rounded-full uppercase">
//                   {statusResult.status}
//                 </span>
//               </div>
//               <p className="text-base text-slate-700 leading-relaxed font-sans mb-4">
//                 {statusResult.message}
//               </p>
//               <div className="text-sm text-slate-600 flex items-center gap-2">
//                 <span>ðŸ“ž Need help? Contact Admission Desk:</span>
//                 <a href="tel:+917356804100" className="text-[#0875C9] font-bold hover:underline">
//                   7356804100
//                 </a>
//               </div>
//             </div>
//           )}
//         </div>
//       )}

//       {/* â”€â”€â”€ TAB 3: ADMIN RECORDS, FILTER & PDF EXPORT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
//       {activeTab === "records" && isAdmin && (
//         <div className="max-w-5xl mx-auto space-y-6">
//           <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#D8EAF8]">
//             <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-5">
//               <div>
//                 <h2 className="font-serif font-bold text-lg text-[#092F78] flex items-center gap-2">
//                   <span>Official Records &amp; PDF Export</span>
//                   <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
//                 </h2>
//                 <p className="text-xs text-slate-500 mt-0.5">
//                   Official applications submitted through the Online Admission Form.
//                 </p>
//               </div>

//               <div className="flex items-center gap-2">
//                 <button
//                   type="button"
//                   onClick={fetchAdmissions}
//                   disabled={isLoading}
//                   className="text-xs font-bold text-[#0875C9] hover:text-[#0066B5] bg-[#EAF6FF] border border-[#D8EAF8] px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5"
//                   title="Refresh records"
//                 >
//                   <span className={isLoading ? "animate-spin" : ""}>ðŸ”„</span>
//                   <span>{isLoading ? "Loading..." : "Refresh"}</span>
//                 </button>

//                 <button
//                   type="button"
//                   onClick={() =>
//                     downloadAdmissionsReportPDF(
//                       filteredAdmissions,
//                       `Class: ${filterClass} | Status: ${filterStatus} | Search: ${searchQuery || "All"}`
//                     )
//                   }
//                   disabled={filteredAdmissions.length === 0}
//                   className="inline-flex items-center gap-1.5 bg-[#0875C9] hover:bg-[#0066B5] disabled:opacity-40 text-white px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow hover:shadow-md cursor-pointer whitespace-nowrap"
//                 >
//                   <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
//                     <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
//                   </svg>
//                   <span>Download Filtered PDF Report</span>
//                 </button>
//               </div>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
//               <div>
//                 <label className="block font-bold text-slate-700 mb-1">
//                   Class Applied Filter
//                 </label>
//                 <Select
//                   value={filterClass}
//                   onChange={setFilterClass}
//                   options={[{ value: "All", label: "All Classes" }, ...uniqueClasses.map((cls) => ({ value: cls, label: cls }))]}
//                 />
//               </div>

//               <div>
//                 <label className="block font-bold text-slate-700 mb-1">
//                   Status Filter
//                 </label>
//                 <Select
//                   value={filterStatus}
//                   onChange={setFilterStatus}
//                   options={STATUS_FILTER_OPTIONS}
//                 />
//               </div>

//               <div>
//                 <label className="block font-bold text-slate-700 mb-1">
//                   Search Student / Parent / App No
//                 </label>
//                 <input
//                   type="text"
//                   placeholder="Search name, app no, phone..."
//                   value={searchQuery}
//                   onChange={(e) => setSearchQuery(e.target.value)}
//                   className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-[#0875C9] transition-all"
//                 />
//               </div>
//             </div>

//             {(filterClass !== "All" || filterStatus !== "All" || searchQuery) && (
//               <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs">
//                 <span className="text-slate-500 font-medium">
//                   Showing <strong>{filteredAdmissions.length}</strong> of <strong>{admissionsList.length}</strong> total records
//                 </span>
//                 <button
//                   type="button"
//                   onClick={() => {
//                     setFilterClass("All");
//                     setFilterStatus("All");
//                     setSearchQuery("");
//                   }}
//                   className="text-[#0875C9] font-bold hover:underline cursor-pointer"
//                 >
//                   Clear Filters
//                 </button>
//               </div>
//             )}
//           </div>

//           {isLoading ? (
//             <div className="bg-white rounded-2xl p-12 text-center border border-[#D8EAF8]">
//               <span className="text-3xl block animate-spin mb-3">ðŸ”„</span>
//               <p className="text-xs font-bold text-slate-600">Loading admission applications...</p>
//             </div>
//           ) : filteredAdmissions.length === 0 ? (
//             <div className="bg-white rounded-2xl p-12 text-center border border-[#D8EAF8]">
//               <span className="text-4xl block mb-3">ðŸ“­</span>
//               <h4 className="font-serif font-bold text-base text-[#092F78] mb-1">
//                 No Admission Applications Match the Selected Filter
//               </h4>
//               <p className="text-xs text-slate-500 mb-4">
//                 Try clearing your search query or selecting &quot;All Classes&quot; and &quot;All Statuses&quot;.
//               </p>
//               <button
//                 type="button"
//                 onClick={() => {
//                   setFilterClass("All");
//                   setFilterStatus("All");
//                   setSearchQuery("");
//                 }}
//                 className="bg-[#0875C9] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
//               >
//                 Reset Filters
//               </button>
//             </div>
//           ) : (
//             <div className="grid grid-cols-1 gap-4">
//               {filteredAdmissions.map((item) => {
//                 const statusColors: Record<string, string> = {
//                   PENDING: "bg-blue-100 text-blue-800 border-blue-200",
//                   VERIFIED: "bg-amber-100 text-amber-800 border-amber-200",
//                   APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
//                   REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
//                 };
//                 const currStatus = (item.status || "PENDING").toUpperCase();
//                 const badgeClass = statusColors[currStatus] || "bg-slate-100 text-slate-800 border-slate-200";

//                 const formattedDate = item.created_at
//                   ? new Date(item.created_at).toLocaleString("en-IN", {
//                       dateStyle: "medium",
//                       timeStyle: "short",
//                     })
//                   : "Recent";

//                 return (
//                   <div
//                     key={item.id}
//                     className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#D8EAF8] hover:border-[#0875C9] transition-all"
//                   >
//                     <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
//                       <div className="flex flex-wrap items-center gap-2">
//                         <span className="font-mono font-bold text-xs bg-[#EAF6FF] text-[#092F78] px-2.5 py-1 rounded-lg border border-[#D8EAF8]">
//                           {item.application_no || `ASPS-#${item.id}`}
//                         </span>
//                         <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${badgeClass}`}>
//                           {currStatus}
//                         </span>
//                         <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
//                           {item.class_applied || "Class I"}{item.academic_year ? ` (${item.academic_year})` : ""}
//                         </span>
//                       </div>

//                       <div className="flex items-center gap-2">
//                         <span className="text-[11px] text-slate-400">{formattedDate}</span>
//                         <button
//                           type="button"
//                           onClick={() => {
//                             downloadSingleAdmissionPDF(item);
//                             showToast(`Downloading PDF for ${item.application_no || `#${item.id}`}...`);
//                           }}
//                           className="inline-flex items-center gap-1 bg-[#EAF6FF] hover:bg-[#0875C9] text-[#0875C9] hover:text-white px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer border border-[#D8EAF8]"
//                           title="Download Official Admission Application PDF Slip"
//                         >
//                           <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
//                             <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
//                           </svg>
//                           <span>Download PDF</span>
//                         </button>
//                       </div>
//                     </div>

//                     <div className="mb-3">
//                       <h4 className="font-serif font-bold text-base text-[#092F78] mb-1.5">
//                         {item.student_name || "Applicant"}
//                       </h4>
//                       <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mb-2">
//                         <span>
//                           <strong>Gender:</strong> {item.gender || "â€”"}
//                         </span>
//                         <span>
//                           <strong>DOB:</strong> {item.dob ? String(item.dob).slice(0, 10) : "â€”"}
//                         </span>
//                         {item.blood_group && (
//                           <span>
//                             <strong>Blood Group:</strong> {item.blood_group}
//                           </span>
//                         )}
//                         {item.tracking_pin && (
//                           <span>
//                             <strong>PIN:</strong> <span className="font-mono">{item.tracking_pin}</span>
//                           </span>
//                         )}
//                       </div>
//                       <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mb-2">
//                         <span>
//                           <strong>Father:</strong> {item.father_name || "â€”"}
//                           {item.father_phone ? ` (${item.father_phone})` : ""}
//                         </span>
//                         <span>
//                           <strong>Mother:</strong> {item.mother_name || "â€”"}
//                           {item.mother_phone ? ` (${item.mother_phone})` : ""}
//                         </span>
//                         <span>
//                           <strong>Email:</strong>{" "}
//                           <a href={`mailto:${item.email}`} className="text-[#0875C9] hover:underline">
//                             {item.email || "â€”"}
//                           </a>
//                         </span>
//                       </div>
//                       {item.residential_address && (
//                         <p className="text-xs text-slate-600 bg-[#F4FAFF] px-3 py-2 rounded-lg border border-[#D8EAF8]">
//                           <strong>Address:</strong> {item.residential_address}
//                         </p>
//                       )}
//                     </div>

//                     <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
//                       <span className="text-slate-500 font-medium">Update Status:</span>
//                       <div className="flex flex-wrap gap-1.5">
//                         {["PENDING", "VERIFIED", "APPROVED", "REJECTED"].map((st) => (
//                           <button
//                             key={st}
//                             type="button"
//                             onClick={() => handleUpdateStatus(item.id, st)}
//                             disabled={currStatus === st}
//                             className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
//                               currStatus === st
//                                 ? "bg-[#092F78] text-white cursor-default"
//                                 : "bg-slate-100 hover:bg-[#EAF6FF] text-slate-700 hover:text-[#0875C9]"
//                             }`}
//                           >
//                             {st}
//                           </button>
//                         ))}
//                       </div>
//                     </div>
//                   </div>
//                 );
//               })}
//             </div>
//           )}
//         </div>
//       )}

//       </div>
//     </div>
//   );
// }
