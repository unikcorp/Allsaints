import ComplainPageClient from "@/components/contact/ComplainPageClient";
import { fetchLiveComplainFormHtml } from "@/utils/fetchLiveComplainForm";

export const dynamic = "force-dynamic";

export default async function GrievancePage() {
  const liveFormHtml = await fetchLiveComplainFormHtml();
  return <ComplainPageClient liveFormHtml={liveFormHtml} />;
}
