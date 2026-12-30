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

      <div className="py-7 sm:py-9 container-custom font-sans max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="w-full rounded-3xl overflow-hidden bg-white shadow-sm border border-[#D8EAF8]">
            <iframe
              src="https://allsaintspublicschool.com/online_admission?embed=1"
              title="All Saints Public School Online Admission Portal"
              className="w-full border-0 block rounded-3xl min-h-[1650px] sm:min-h-[1500px]"
              loading="lazy"
              allow="payment"
            />
          </div>

          <div className="mt-4 text-center">
            <a
              href="https://allsaintspublicschool.com/online_admission"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0875C9] hover:text-[#092F78] hover:underline"
            >
              If the form does not load above, open https://allsaintspublicschool.com/online_admission directly &rarr;
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
