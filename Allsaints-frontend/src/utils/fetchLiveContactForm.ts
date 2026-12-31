export async function fetchLiveContactFormHtml(): Promise<string | null> {
  try {
    const res = await fetch("https://allsaintspublicschool.com/page/contact-us", {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/<form\b[^>]*id=["']open["'][^>]*>[\s\S]*?<\/form>/i);
    if (!match) return null;

    return match[0].replace(
      /\b(src|href|action)=["'](?!https?:\/\/|#|mailto:|tel:|data:)([^"']+)["']/gi,
      (_, attr, path) => `${attr}="https://allsaintspublicschool.com/${path.replace(/^\/+/, "")}"`
    );
  } catch {
    return null;
  }
}
