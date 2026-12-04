// Reject links to the private planning repository, not public jimmysong.io pages.
export function privateSourceLinks(text) {
  let decoded = text.replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_, hex, decimal) => String.fromCodePoint(parseInt(hex || decimal, hex ? 16 : 10)));
  for (let i = 0; i < 3; i++) {
    // Decode each valid byte independently: prose such as "100% done" must
    // not prevent decoding an encoded ASCII repository path elsewhere.
    const next = decoded.replace(/%([0-9a-f]{2})/gi, (_, byte) => String.fromCharCode(parseInt(byte, 16)));
    if (next === decoded) break;
    decoded = next;
  }
  return decoded.match(/(?:https?:)?\/\/(?:www\.github\.com|github\.com|raw\.github\.com|raw\.githubusercontent\.com|media\.githubusercontent\.com|codeload\.github\.com|api\.github\.com)\/(?:(?:repos|media)\/)?rootsongjc\/website(?:\.git)?(?=[/?#\s"'<>)]|$)[^\s"'<>)]*/gi) || [];
}
