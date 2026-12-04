// Reject links to the private planning repository, not public jimmysong.io pages.
export function privateSourceLinks(text) {
  let decoded = text.replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_, hex, decimal) => String.fromCodePoint(parseInt(hex || decimal, hex ? 16 : 10)));
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch { break; }
  }
  return decoded.match(/(?:https?:)?\/\/(?:www\.github\.com|github\.com|raw\.github\.com|raw\.githubusercontent\.com|media\.githubusercontent\.com|codeload\.github\.com|api\.github\.com)\/(?:(?:repos|media)\/)?rootsongjc\/website(?:\.git)?(?=[/?#\s"'<>)]|$)[^\s"'<>)]*/gi) || [];
}
