import PageHeroBanner from "@/components/common/PageHeroBanner";

export const metadata = {
  title: "Online Admission Test | All Saints Public School, Adoor",
  description: "Official Online Admission Test Portal for All Saints Public School, Adoor.",
};

export default function OnlineAdmissionTestPage() {
  return (
    <div className="min-h-screen bg-[#F4FAFF] font-sans pb-16">
      <PageHeroBanner
        title="ONLINE ADMISSION TEST"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Admissions", href: "/admissions" },
          { label: "Online Admission Test" },
        ]}
      />

      <div className="py-10 sm:py-14 container-custom font-sans max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-white border border-[#D8EAF8] rounded-3xl p-8 sm:p-12 shadow-sm text-center">
          <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#092F78] mb-3">
            Online Admission Portal
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-8">
            Click below to open the official All Saints Public School Online Admission Portal in a new tab.
          </p>
          <a
            href="https://allsaintspublicschool.com/online_admission"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-[#0875C9] hover:bg-[#0066B5] text-white px-8 py-3.5 rounded-full text-sm sm:text-base font-serif font-bold tracking-wider shadow-sm hover:shadow-md transition-all"
          >
            <span>Open Online Admission Portal</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </div>
  );
}
