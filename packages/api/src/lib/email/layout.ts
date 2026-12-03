import { urls } from "./config"
import { esc, Lang } from "./format"

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const INK = "#111111"
const SOFT = "#555555"
const LINE = "#e5e5e5"

/** Builds an HTML email (table layout, inline styles, 600px) and its plain-text twin together. */
export class EmailBuilder {
  private html: string[] = []
  private text: string[] = []

  heading(t: string) {
    this.html.push(`<tr><td style="padding:24px 0 8px;font-family:${FONT};font-size:22px;line-height:28px;font-weight:700;color:${INK};">${esc(t)}</td></tr>`)
    this.text.push(t, "=".repeat(Math.min(t.length, 60)), "")
    return this
  }
  subheading(t: string) {
    this.html.push(`<tr><td style="padding:20px 0 6px;font-family:${FONT};font-size:16px;line-height:22px;font-weight:700;color:${INK};">${esc(t)}</td></tr>`)
    this.text.push("", t, "-".repeat(Math.min(t.length, 60)))
    return this
  }
  para(t: string, opts: { soft?: boolean; small?: boolean } = {}) {
    const size = opts.small ? 13 : 15
    this.html.push(`<tr><td style="padding:6px 0;font-family:${FONT};font-size:${size}px;line-height:${size + 7}px;color:${opts.soft ? SOFT : INK};">${esc(t)}</td></tr>`)
    this.text.push(t, "")
    return this
  }
  button(label: string, url: string) {
    this.html.push(
      `<tr><td style="padding:16px 0 8px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>` +
        `<td bgcolor="${INK}" style="background:${INK};border-radius:2px;">` +
        `<a href="${esc(url)}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)}</a>` +
        `</td></tr></table></td></tr>`
    )
    this.html.push(`<tr><td style="padding:4px 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:${SOFT};word-break:break-all;"><a href="${esc(url)}" style="color:${SOFT};">${esc(url)}</a></td></tr>`)
    this.text.push(`${label}: ${url}`, "")
    return this
  }
  divider() {
    this.html.push(`<tr><td style="padding:12px 0;"><div style="border-top:1px solid ${LINE};font-size:0;line-height:0;">&nbsp;</div></td></tr>`)
    this.text.push("----------------------------------------")
    return this
  }
  /** Rows of [left, right]. Bold rows for totals. */
  rows(rows: Array<{ left: string; sub?: string; right: string; bold?: boolean }>) {
    const tr = rows
      .map(
        (r) =>
          `<tr><td style="padding:6px 12px 6px 0;font-family:${FONT};font-size:14px;line-height:20px;color:${INK};${r.bold ? "font-weight:700;" : ""}vertical-align:top;">${esc(r.left)}` +
          (r.sub ? `<br><span style="font-size:13px;color:${SOFT};font-weight:400;">${esc(r.sub)}</span>` : "") +
          `</td><td align="right" style="padding:6px 0;font-family:${FONT};font-size:14px;line-height:20px;color:${INK};${r.bold ? "font-weight:700;" : ""}white-space:nowrap;vertical-align:top;">${esc(r.right)}</td></tr>`
      )
      .join("")
    this.html.push(`<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${tr}</table></td></tr>`)
    for (const r of rows) this.text.push(`${r.left}${r.sub ? ` (${r.sub})` : ""}: ${r.right}`)
    this.text.push("")
    return this
  }
  lines(lines: string[]) {
    this.html.push(`<tr><td style="padding:4px 0;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};">${lines.map(esc).join("<br>")}</td></tr>`)
    this.text.push(...lines, "")
    return this
  }

  render(opts: { lang: Lang; subject: string; preheader?: string; footer: string[] }) {
    const html =
      `<!DOCTYPE html><html lang="${opts.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(opts.subject)}</title></head>` +
      `<body style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%;">` +
      (opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(opts.preheader)}</div>` : "") +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff"><tr><td align="center" style="padding:24px 16px;">` +
      `<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">` +
      // The logo is an image served by the storefront (public/logo-email.png, 440x113 = 220x57 shown). With images off the
      // alt text shows instead, styled like the old text header, so the name still reads as "CarsiPazar".
      `<tr><td style="padding:0 0 14px;border-bottom:2px solid ${INK};font-family:${FONT};font-size:24px;line-height:28px;font-weight:800;letter-spacing:-0.5px;color:${INK};">` +
      `<img src="${esc(`${urls().storefront}/logo-email.png`)}" alt="CarsiPazar" width="220" height="57" style="display:block;border:0;outline:none;text-decoration:none;width:220px;height:57px;font-family:${FONT};font-size:24px;line-height:28px;font-weight:800;letter-spacing:-0.5px;color:${INK};">` +
      `</td></tr>` +
      this.html.join("") +
      `<tr><td style="padding:28px 0 0;"><div style="border-top:1px solid ${LINE};font-size:0;line-height:0;">&nbsp;</div></td></tr>` +
      opts.footer.map((f) => `<tr><td style="padding:6px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:${SOFT};">${esc(f)}</td></tr>`).join("") +
      `</table></td></tr></table></body></html>`
    const text = ["CarsiPazar", "", ...this.text, "--", ...opts.footer].join("\n").replace(/\n{3,}/g, "\n\n")
    return { subject: opts.subject, html, text }
  }
}
