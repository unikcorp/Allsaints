"use client";

import { useState } from "react";

const CLASS_OPTIONS = [
  { value: "1", label: "LKG" },
  { value: "2", label: "UKG" },
  { value: "3", label: "Class 1" },
  { value: "4", label: "Class 2" },
  { value: "5", label: "Class 3" },
  { value: "6", label: "Class 4" },
  { value: "7", label: "Class 5" },
  { value: "8", label: "Class 6" },
  { value: "9", label: "Class 7" },
  { value: "10", label: "Class 8" },
  { value: "11", label: "Class 9" },
  { value: "12", label: "Class 10" },
  { value: "13", label: "Class 11" },
  { value: "14", label: "Class 12" },
  { value: "15", label: "Playschool" },
];

export default function PhpAdmissionForm() {
  const [fatherName, setFatherName] = useState("");
  const [fatherPhone, setFatherPhone] = useState("");
  const [fatherOccupation, setFatherOccupation] = useState("");
  const [motherName, setMotherName] = useState("");
  const [motherPhone, setMotherPhone] = useState("");
  const [motherOccupation, setMotherOccupation] = useState("");

  const [guardianIs, setGuardianIs] = useState<"father" | "mother" | "other" | "">("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelation, setGuardianRelation] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianOccupation, setGuardianOccupation] = useState("");

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("1");
  const [dobInput, setDobInput] = useState("");
  const [studentPreview, setStudentPreview] = useState<string | null>(null);
  const [fatherPreview, setFatherPreview] = useState<string | null>(null);
  const [guardianPreview, setGuardianPreview] = useState<string | null>(null);

  const formattedDob = dobInput
    ? dobInput.split("-").reverse().join("-")
    : "";

  const handlePreview = (
    file: File | undefined,
    setter: (url: string | null) => void
  ) => {
    if (!file) {
      setter(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setter(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleClassChange = async (nextClassId: string) => {
    setClassId(nextClassId);
    if (!nextClassId) {
      setSectionId("");
      return;
    }
    try {
      const res = await fetch(`/api/php-sections?class_id=${encodeURIComponent(nextClassId)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0 && data[0]?.id) {
          setSectionId(String(data[0].id));
          return;
        }
      }
    } catch {
      // Fallback to default section id if network lookup fails
    }
    setSectionId("1");
  };

  const handleGuardianChange = (type: "father" | "mother" | "other") => {
    setGuardianIs(type);
    if (type === "father") {
      setGuardianName(fatherName);
      setGuardianRelation("Father");
      setGuardianPhone(fatherPhone);
      setGuardianOccupation(fatherOccupation);
    } else if (type === "mother") {
      setGuardianName(motherName);
      setGuardianRelation("Mother");
      setGuardianPhone(motherPhone);
      setGuardianOccupation(motherOccupation);
    } else {
      setGuardianName("");
      setGuardianRelation("");
      setGuardianPhone("");
      setGuardianOccupation("");
    }
  };

  const inputClass =
    "w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-800 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20";
  const labelClass = "block text-xs sm:text-sm font-medium text-slate-700 mb-1.5";
  const sectionHeaderClass =
    "bg-slate-100 border-b border-slate-200 px-5 py-3 text-sm sm:text-base font-bold text-[#092F78]";

  return (
    <div className="w-full bg-white border border-[#D8EAF8] rounded-3xl p-5 sm:p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#092F78] m-0">
          Online Admission
        </h2>
        <a
          href="https://allsaintspublicschool.com/online_admission"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center rounded-full bg-slate-600 hover:bg-slate-700 text-white px-5 py-2 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
        >
          Check Your Form Status
        </a>
      </div>

      <form
        action="https://allsaintspublicschool.com/online_admission"
        method="POST"
        encType="multipart/form-data"
        target="_blank"
        className="space-y-6"
      >
        <input type="hidden" name="ci_csrf_token" value="" />
        <input type="hidden" name="section_id" value={sectionId} />

        {/* Basic Details */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className={sectionHeaderClass}>Basic Details</div>
          <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="class_id" className={labelClass}>
                Class <span className="text-red-500">*</span>
              </label>
              <select
                id="class_id"
                name="class_id"
                required
                value={classId}
                onChange={(e) => handleClassChange(e.target.value)}
                className={inputClass}
              >
                <option value="">Select</option>
                {CLASS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="firstname" className={labelClass}>
                First Name <span className="text-red-500">*</span>
              </label>
              <input id="firstname" name="firstname" type="text" required className={inputClass} />
            </div>

            <div>
              <label htmlFor="lastname" className={labelClass}>
                Last Name
              </label>
              <input id="lastname" name="lastname" type="text" className={inputClass} />
            </div>

            <div>
              <label htmlFor="gender" className={labelClass}>
                Gender <span className="text-red-500">*</span>
              </label>
              <select id="gender" name="gender" required className={inputClass}>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>

            <div>
              <label htmlFor="dob_picker" className={labelClass}>
                Date Of Birth <span className="text-red-500">*</span>
              </label>
              <input
                id="dob_picker"
                type="date"
                required
                value={dobInput}
                onChange={(e) => setDobInput(e.target.value)}
                className={inputClass}
              />
              <input type="hidden" name="dob" value={formattedDob} />
            </div>

            <div>
              <label htmlFor="email" className={labelClass}>
                Email <span className="text-red-500">*</span>
              </label>
              <input id="email" name="email" type="email" required className={inputClass} />
            </div>

            <div>
              <label htmlFor="student_photo" className={labelClass}>
                Student Photo
              </label>
              <input
                id="student_photo"
                name="file"
                type="file"
                accept="image/*"
                onChange={(e) => handlePreview(e.target.files?.[0], setStudentPreview)}
                className="w-full rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#EAF6FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#0875C9]"
              />
              {studentPreview && (
                <img
                  src={studentPreview}
                  alt="Student preview"
                  className="mt-2 h-16 w-16 rounded-xl object-cover border border-slate-200"
                />
              )}
            </div>

            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              <div>
                <label htmlFor="religion" className={labelClass}>
                  Religion. <span className="text-red-500">*</span>
                </label>
                <input
                  id="religion"
                  name="custom_fields[students][7]"
                  type="text"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="mobile" className={labelClass}>
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  id="mobile"
                  name="custom_fields[students][1]"
                  type="number"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="blood_group" className={labelClass}>
                  Blood Group <span className="text-red-500">*</span>
                </label>
                <input
                  id="blood_group"
                  name="custom_fields[students][4]"
                  type="text"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="height" className={labelClass}>
                  Height <span className="text-red-500">*</span>
                </label>
                <input
                  id="height"
                  name="custom_fields[students][5]"
                  type="text"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="weight" className={labelClass}>
                  Weight <span className="text-red-500">*</span>
                </label>
                <input
                  id="weight"
                  name="custom_fields[students][6]"
                  type="text"
                  required
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Parent Detail */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className={sectionHeaderClass}>Parent Detail</div>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="father_name" className={labelClass}>
                Father Name
              </label>
              <input
                id="father_name"
                name="father_name"
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="father_phone" className={labelClass}>
                Father Phone
              </label>
              <input
                id="father_phone"
                name="father_phone"
                type="text"
                value={fatherPhone}
                onChange={(e) => setFatherPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="father_occupation" className={labelClass}>
                Father Occupation
              </label>
              <input
                id="father_occupation"
                name="father_occupation"
                type="text"
                value={fatherOccupation}
                onChange={(e) => setFatherOccupation(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="father_pic" className={labelClass}>
                Father Photo
              </label>
              <input
                id="father_pic"
                name="father_pic"
                type="file"
                accept="image/*"
                onChange={(e) => handlePreview(e.target.files?.[0], setFatherPreview)}
                className="w-full rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#EAF6FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#0875C9]"
              />
              {fatherPreview && (
                <img
                  src={fatherPreview}
                  alt="Father preview"
                  className="mt-2 h-16 w-16 rounded-xl object-cover border border-slate-200"
                />
              )}
            </div>

            <div>
              <label htmlFor="mother_name" className={labelClass}>
                Mother Name
              </label>
              <input
                id="mother_name"
                name="mother_name"
                type="text"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="mother_phone" className={labelClass}>
                Mother Phone
              </label>
              <input
                id="mother_phone"
                name="mother_phone"
                type="text"
                value={motherPhone}
                onChange={(e) => setMotherPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="mother_occupation" className={labelClass}>
                Mother Occupation
              </label>
              <input
                id="mother_occupation"
                name="mother_occupation"
                type="text"
                value={motherOccupation}
                onChange={(e) => setMotherOccupation(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Guardian Details */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className={sectionHeaderClass}>Guardian Details</div>
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
              <span className="font-medium">
                If Guardian Is <span className="text-red-500">*</span>
              </span>
              {(["father", "mother", "other"] as const).map((option) => (
                <label key={option} className="inline-flex items-center gap-2 cursor-pointer capitalize">
                  <input
                    type="radio"
                    name="guardian_is"
                    value={option}
                    required
                    checked={guardianIs === option}
                    onChange={() => handleGuardianChange(option)}
                    className="accent-[#0875C9]"
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="guardian_name" className={labelClass}>
                  Guardian Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="guardian_name"
                  name="guardian_name"
                  type="text"
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="guardian_relation" className={labelClass}>
                  Guardian Relation <span className="text-red-500">*</span>
                </label>
                <input
                  id="guardian_relation"
                  name="guardian_relation"
                  type="text"
                  required
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="guardian_email" className={labelClass}>
                  Guardian Email
                </label>
                <input id="guardian_email" name="guardian_email" type="email" className={inputClass} />
              </div>

              <div>
                <label htmlFor="guardian_pic" className={labelClass}>
                  Guardian Photo
                </label>
                <input
                  id="guardian_pic"
                  name="guardian_pic"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePreview(e.target.files?.[0], setGuardianPreview)}
                  className="w-full rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#EAF6FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#0875C9]"
                />
                {guardianPreview && (
                  <img
                    src={guardianPreview}
                    alt="Guardian preview"
                    className="mt-2 h-16 w-16 rounded-xl object-cover border border-slate-200"
                  />
                )}
              </div>

              <div>
                <label htmlFor="guardian_phone" className={labelClass}>
                  Guardian Phone
                </label>
                <input
                  id="guardian_phone"
                  name="guardian_phone"
                  type="text"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="guardian_occupation" className={labelClass}>
                  Guardian Occupation
                </label>
                <input
                  id="guardian_occupation"
                  name="guardian_occupation"
                  type="text"
                  value={guardianOccupation}
                  onChange={(e) => setGuardianOccupation(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="guardian_address" className={labelClass}>
                  Guardian Address
                </label>
                <textarea
                  id="guardian_address"
                  name="guardian_address"
                  rows={2}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-800 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Miscellaneous Details */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className={sectionHeaderClass}>Miscellaneous Details</div>
          <div className="p-5">
            <label htmlFor="note" className={labelClass}>
              Note
            </label>
            <textarea
              id="note"
              name="note"
              rows={2}
              className="w-full md:w-1/2 rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-800 focus:border-[#0875C9] focus:outline-none focus:ring-2 focus:ring-[#0875C9]/20"
            />
          </div>
        </div>

        {/* Upload Documents */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className={sectionHeaderClass}>Upload Documents</div>
          <div className="p-5">
            <label htmlFor="document" className={labelClass}>
              Documents (To Upload Multiple Document Compress It In A Single File Then Upload It)
            </label>
            <input
              id="document"
              name="document"
              type="file"
              className="w-full md:w-1/2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#EAF6FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#0875C9]"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D8EAF8] bg-[#EAF6FF] px-4 py-3 text-xs sm:text-sm text-[#092F78]">
            <strong>Important:</strong> After clicking{" "}
            <strong>Save &amp; Review Application</strong>, you will be redirected to the Review
            page. Your application is <strong>not completed</strong> until you tick{" "}
            <strong>I Agree To The Terms And Conditions</strong> and click the final{" "}
            <strong>Submit</strong> button there.
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-full bg-[#0875C9] hover:bg-[#0066B5] text-white px-8 py-3 text-sm sm:text-base font-serif font-bold tracking-wider shadow-sm hover:shadow-md transition-all cursor-pointer"
          >
            Save &amp; Review Application &rarr;
          </button>
        </div>
      </form>
    </div>
  );
}
