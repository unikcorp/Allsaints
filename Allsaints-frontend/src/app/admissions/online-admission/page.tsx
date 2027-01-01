import PageHeroBanner from "@/components/common/PageHeroBanner";
import LivePhpAdmissionForm from "@/components/admissions/LivePhpAdmissionForm";
import PhpAdmissionForm from "@/components/admissions/PhpAdmissionForm";
import { fetchLiveAdmissionFormHtml } from "@/utils/fetchLiveAdmissionForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Online Admission | All Saints Public School, Adoor",
  description: "Official Online Admission Portal for All Saints Public School, Adoor.",
};

export default async function OnlineAdmissionPage() {
  const liveFormHtml = await fetchLiveAdmissionFormHtml();

  return (
    <div className="min-h-screen bg-[#F4FAFF] font-sans pb-16">
      <PageHeroBanner
        title="ONLINE ADMISSION"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Admissions", href: "/admissions" },
          { label: "Online Admission" },
        ]}
      />

      <div className="py-8 sm:py-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {liveFormHtml ? (
          <LivePhpAdmissionForm formHtml={liveFormHtml} />
        ) : (
          <PhpAdmissionForm />
        )}
      </div>
    </div>
  );
}
