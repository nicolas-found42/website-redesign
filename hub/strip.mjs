/**
 * The strip every published version page carries: a way back to the hub and
 * the name of the version being viewed. The build injects it into each built
 * HTML file, so no version has to remember to include it, it works with
 * scripts off, and it disappears with the version's folder. It is deliberately
 * neutral (system font, dark bar) so it does not borrow any version's design.
 */
import { statusNames } from "../scripts/versions.mjs";

const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export const stripMarker = 'id="found42-hub-strip"';
export const hubHref = "/website-redesign/";

const css = `#found42-hub-strip{position:relative;z-index:2147482000;display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;margin:0;padding:6px 16px;min-height:32px;background:#1a1a1a;color:#f0f0f0;font:0.8125rem/1.4 system-ui,sans-serif;text-align:start;overflow-wrap:anywhere}
#found42-hub-strip a{color:#9ec1ff;font-weight:600;text-decoration:underline;min-height:24px;display:inline-flex;align-items:center}
#found42-hub-strip a:focus-visible{outline:3px solid #fff;outline-offset:2px}
#found42-hub-strip code{font:0.75rem ui-monospace,monospace;background:#333;border-radius:4px;padding:1px 5px}
#found42-hub-strip .hub-strip-compact{display:none}
#found42-hub-strip .hub-strip-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (max-width:480px) and (max-height:420px){
  #found42-hub-strip{gap:4px 8px;padding-inline:8px}
  #found42-hub-strip .hub-strip-full{display:none}
  #found42-hub-strip .hub-strip-compact{display:inline}
}
@media print{#found42-hub-strip{display:none}}`;

// Immersive versions leave space for the strip, including when its text wraps.
const measure = `<script>{
  const strip = document.getElementById("found42-hub-strip");
  const update = () => document.documentElement.style.setProperty(
    "--found42-hub-height", Math.ceil(strip.getBoundingClientRect().height) + "px"
  );
  update();
  new ResizeObserver(update).observe(strip);
}</script>`;

export function hubStrip(version) {
  const { slug, title, status, baseline } = version;
  const name = title && title !== slug ? `${escape(title)} ` : "";
  const statusLabel = escape(statusNames[status] ?? status);
  return `<nav ${stripMarker} aria-label="Redesign hub"><style>${css}</style><a href="${hubHref}"><span class="hub-strip-full"><span aria-hidden="true">←</span> All versions</span><span class="hub-strip-compact">Hub<span class="hub-strip-sr">for all versions</span></span></a><span class="hub-strip-full">Viewing ${name}<code>${escape(slug)}</code>${baseline ? " · Baseline" : ""} · ${statusLabel}</span><span class="hub-strip-compact"><code>${escape(slug)}</code> · ${statusLabel}</span></nav>${measure}`;
}

/** Adds the strip right after `<body>`; running it twice changes nothing. */
export function injectStrip(html, version) {
  if (html.includes(stripMarker)) return html;
  return html.replace(/<body[^>]*>/i, (open) => `${open}${hubStrip(version)}`);
}
