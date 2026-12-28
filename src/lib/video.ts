/** Turns a pasted video link into something safe to embed. Unknown links are not embedded. */
export function videoEmbed(url: string): { kind: "file" | "frame"; src: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");
  const yt =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1])
        : undefined;
  if (yt && /^[\w-]{6,20}$/.test(yt))
    return { kind: "frame", src: `https://www.youtube-nocookie.com/embed/${yt}` };
  const vimeo = /(^|\.)vimeo\.com$/.test(host) && u.pathname.match(/(\d{6,12})/)?.[1];
  if (vimeo) return { kind: "frame", src: `https://player.vimeo.com/video/${vimeo}?dnt=1` };
  return /\.(mp4|webm)$/i.test(u.pathname) ? { kind: "file", src: u.href } : null;
}
