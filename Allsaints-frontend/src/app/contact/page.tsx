import ContactPageClient from "@/components/contact/ContactPageClient";
import { fetchLiveContactFormHtml } from "@/utils/fetchLiveContactForm";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const liveFormHtml = await fetchLiveContactFormHtml();
  return <ContactPageClient liveFormHtml={liveFormHtml} />;
}
