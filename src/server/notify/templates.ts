/** Plain, table-free email layout with a text alternative. All values are escaped here. */
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\r?\n/g, "<br>");

export type EmailContent = {
  heading: string;
  paragraphs: string[];
  rows?: { label: string; value: string }[];
  action?: { label: string; url: string };
  footer?: string;
};

export function renderEmail(c: EmailContent): { text: string; html: string } {
  const rows = (c.rows ?? []).filter((r) => r.value);
  const text = [
    c.heading,
    ...c.paragraphs,
    rows.map((r) => `${r.label}: ${r.value}`).join("\n"),
    c.action ? `${c.action.label}: ${c.action.url}` : "",
    c.footer ?? "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const p = (s: string, extra = "") =>
    `<p style="margin:0 0 16px;line-height:1.6;${extra}">${esc(s)}</p>`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f5f1ea;color:#2e2a26;font:15px/1.6 Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
<p style="margin:0 0 32px;letter-spacing:.3em;font-size:13px">VYORA</p>
<h1 style="margin:0 0 20px;font:400 26px/1.25 Georgia,serif">${esc(c.heading)}</h1>
${c.paragraphs.map((x) => p(x)).join("\n")}
${
  rows.length
    ? `<dl style="margin:24px 0;border-top:1px solid #d8cfc2">${rows
        .map(
          (r) =>
            `<div style="padding:10px 0;border-bottom:1px solid #d8cfc2"><dt style="font-size:12px;color:#75695c">${esc(r.label)}</dt><dd style="margin:2px 0 0">${esc(r.value)}</dd></div>`,
        )
        .join("")}</dl>`
    : ""
}
${c.action ? `<p style="margin:28px 0"><a href="${esc(c.action.url)}" style="display:inline-block;background:#2e2a26;color:#f5f1ea;padding:13px 24px;text-decoration:none">${esc(c.action.label)}</a></p>` : ""}
${c.footer ? p(c.footer, "font-size:12px;color:#75695c;margin-top:32px") : ""}
</div></body></html>`;
  return { text, html };
}
