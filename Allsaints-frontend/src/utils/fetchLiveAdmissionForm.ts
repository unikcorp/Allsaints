export async function fetchLiveAdmissionFormHtml(): Promise<string | null> {
  try {
    const res = await fetch("https://allsaintspublicschool.com/online_admission", {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/<form\b[^>]*id=["']form1["'][^>]*>[\s\S]*?<\/form>/i);
    if (!match) return null;

    // Rewrite relative src/href/action paths if any exist inside the form
    return match[0].replace(
      /\b(src|href|action)=["'](?!https?:\/\/|#|mailto:|tel:|data:)([^"']+)["']/gi,
      (_, attr, path) => `${attr}="https://allsaintspublicschool.com/${path.replace(/^\/+/, "")}"`
    );
  } catch {
    return null;
  }
}
