/**
 * Escape a JSON-LD object for `{@html}` inside a `<script type="application/ld+json">` tag.
 * A `<` or `</script>` in any value (an app name, an event title, a product name) would end the
 * script element early and turn the rest of the value into markup; `\u003c` keeps JSON semantics
 * (the browser decodes the escape before parsing) and closes that hole. Escape `>` too: it costs
 * nothing and prevents `<!--` shenanigans inside the block.
 */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}
