const MAX_DEPTH = 32;
const MAX_ENTRIES = 200_000;

export function hasLoneSurrogate(text: string): boolean {
  return /[\uD800-\uDFFF]/u.test(text);
}

function isExactSafeInteger(token: string): boolean {
  const number = Number(token);
  if (!Number.isSafeInteger(number) || Object.is(number, -0)) return false;
  if (!/[.eE]/.test(token)) return true;

  const [mantissa, exponent = "0"] = token.toLowerCase().split("e");
  const [integer, fraction = ""] = mantissa.replace(/^-/, "").split(".");
  const digits = (integer + fraction).replace(/^0+/, "");
  if (!digits) return true;
  const places = Number(exponent) - fraction.length;
  if (!Number.isSafeInteger(places) || digits.length + places < 1 || digits.length + places > 16) return false;
  // Compare exact decimal digits before trusting the rounded JavaScript number.
  if (places < 0 && /[1-9]/.test(digits.slice(places))) return false;
  const exact = places < 0 ? digits.slice(0, places) : digits + "0".repeat(places);
  return exact === String(Math.abs(number));
}

export function parseStrictJson(text: string, subject: string): unknown {
  const whitespace = /[ \t\r\n]*/y;
  const atom = /true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
  let position = 0;
  let remaining = MAX_ENTRIES;

  function invalid() { return new Error(`Choose a valid JSON ${subject}.`); }

  function checkUnicode(value: string) {
    if (hasLoneSurrogate(value)) throw new Error(`Use valid Unicode in the ${subject}.`);
  }

  function skipWhitespace() {
    whitespace.lastIndex = position;
    whitespace.exec(text);
    position = whitespace.lastIndex;
  }

  function take(character: string): boolean {
    if (text[position] !== character) return false;
    position++;
    return true;
  }

  function countEntry() {
    if (--remaining < 0) throw new Error(`The ${subject} has too many JSON entries. Choose a smaller artifact.`);
  }

  function readString(): string {
    const start = position;
    if (!take('"')) throw invalid();
    while (position < text.length) {
      const character = text[position++];
      if (character === '"') {
        let decoded: string;
        try { decoded = JSON.parse(text.slice(start, position)); }
        catch { throw invalid(); }
        checkUnicode(decoded);
        return decoded;
      }
      if (character === "\\") position++;
    }
    throw invalid();
  }

  function readContainer(depth: number, object: boolean) {
    if (depth > MAX_DEPTH) throw new Error(`Use at most ${MAX_DEPTH} JSON nesting levels in the ${subject}.`);
    position++;
    const close = object ? "}" : "]";
    const keys = object ? new Set<string>() : null;
    skipWhitespace();
    if (take(close)) return;

    do {
      if (keys) {
        countEntry();
        const key = readString();
        if (keys.has(key)) throw new Error(`Remove duplicate object keys from the ${subject}.`);
        keys.add(key);
        skipWhitespace();
        if (!take(":")) throw invalid();
      }
      readValue(depth);
      skipWhitespace();
      if (take(close)) return;
      if (!take(",")) throw invalid();
      skipWhitespace();
    } while (true);
  }

  function readValue(depth: number) {
    countEntry();
    skipWhitespace();
    const character = text[position];
    if (character === "{" || character === "[") {
      readContainer(depth + 1, character === "{");
      return;
    }
    if (character === '"') {
      readString();
      return;
    }

    atom.lastIndex = position;
    const token = atom.exec(text)?.[0];
    if (!token) throw invalid();
    position = atom.lastIndex;
    if (token === "true" || token === "false" || token === "null") return;
    if (!isExactSafeInteger(token)) {
      throw new Error(`Use exact safe integers in the ${subject}. Write zero without a minus sign.`);
    }
  }

  // The source keeps decoded object names and number spellings available for validation.
  checkUnicode(text);
  readValue(0);
  skipWhitespace();
  if (position !== text.length) throw invalid();
  return JSON.parse(text);
}
