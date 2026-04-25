export type Quality =
  | "maj"
  | "min"
  | "dom"
  | "dim"
  | "halfDim"
  | "aug"
  | "sus";

export type Extension = string;

export type ParsedChord = {
  root: number;
  bass: number;
  quality: Quality;
  extensions: Extension[];
};

const NOTE_TO_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function parseRoot(s: string): { pc: number; rest: string } | null {
  const m = /^([A-G])([#b]?)(.*)$/.exec(s);
  if (!m) return null;
  let pc = NOTE_TO_PC[m[1]];
  if (m[2] === "#") pc = (pc + 1) % 12;
  else if (m[2] === "b") pc = (pc + 11) % 12;
  return { pc, rest: m[3] };
}

function detectQuality(rest: string): {
  quality: Quality;
  rest: string;
  explicit: boolean;
} {
  if (rest.startsWith("m7b5"))
    return { quality: "halfDim", rest: rest.slice(4), explicit: true };
  if (rest.startsWith("ø"))
    return { quality: "halfDim", rest: rest.slice(1), explicit: true };
  if (rest.startsWith("°"))
    return { quality: "dim", rest: rest.slice(1), explicit: true };
  if (rest.startsWith("dim"))
    return { quality: "dim", rest: rest.slice(3), explicit: true };
  if (rest.startsWith("aug"))
    return { quality: "aug", rest: rest.slice(3), explicit: true };
  if (rest.startsWith("+"))
    return { quality: "aug", rest: rest.slice(1), explicit: true };
  if (rest.startsWith("maj"))
    return { quality: "maj", rest: rest.slice(3), explicit: true };
  if (rest.startsWith("M") && !rest.startsWith("Min"))
    return { quality: "maj", rest: rest.slice(1), explicit: true };
  if (rest.startsWith("min"))
    return { quality: "min", rest: rest.slice(3), explicit: true };
  if (rest.startsWith("m") && !rest.startsWith("maj"))
    return { quality: "min", rest: rest.slice(1), explicit: true };
  if (rest.startsWith("-"))
    return { quality: "min", rest: rest.slice(1), explicit: true };
  if (/^sus[24]?/.test(rest)) {
    const m = /^sus([24]?)/.exec(rest)!;
    return { quality: "sus", rest: rest.slice(m[0].length), explicit: true };
  }
  return { quality: "maj", rest, explicit: false };
}

function parseExtensionsAndBass(
  rest: string,
  quality: Quality,
): { extensions: Extension[]; bassRaw: string | null; promotedDom: boolean } {
  let bassRaw: string | null = null;
  const slashIdx = rest.indexOf("/");
  let body = rest;
  if (slashIdx >= 0) {
    bassRaw = rest.slice(slashIdx + 1).trim();
    body = rest.slice(0, slashIdx);
  }
  const extensions: Extension[] = [];
  // Tokenise: groups of optional alteration + number, optionally inside parens.
  body = body.replace(/[()]/g, "");
  const tokenRe = /([#b]?)(13|11|9|7|6|5|4|2)/g;
  let m: RegExpExecArray | null;
  let sawSeven = false;
  while ((m = tokenRe.exec(body)) !== null) {
    const tok = `${m[1]}${m[2]}`;
    extensions.push(tok);
    if (m[2] === "7") sawSeven = true;
  }
  const promotedDom = quality === "maj" && sawSeven;
  return { extensions, bassRaw, promotedDom };
}

export function parseChord(symbol: string): ParsedChord | null {
  const trimmed = symbol.trim();
  if (!trimmed) return null;
  const r = parseRoot(trimmed);
  if (!r) return null;
  const { quality, rest, explicit } = detectQuality(r.rest);
  const { extensions, bassRaw, promotedDom } = parseExtensionsAndBass(
    rest,
    quality,
  );
  const finalQuality: Quality = promotedDom && !explicit ? "dom" : quality;
  let bass = r.pc;
  if (bassRaw) {
    const b = parseRoot(bassRaw);
    if (b) bass = b.pc;
  }
  return { root: r.pc, bass, quality: finalQuality, extensions };
}

export function chordTones(p: ParsedChord): number[] {
  const root = p.root;
  const tones: number[] = [root];
  switch (p.quality) {
    case "maj":
      tones.push(root + 4, root + 7);
      break;
    case "min":
      tones.push(root + 3, root + 7);
      break;
    case "dom":
      tones.push(root + 4, root + 7, root + 10);
      break;
    case "dim":
      tones.push(root + 3, root + 6, root + 9);
      break;
    case "halfDim":
      tones.push(root + 3, root + 6, root + 10);
      break;
    case "aug":
      tones.push(root + 4, root + 8);
      break;
    case "sus":
      tones.push(root + 5, root + 7);
      break;
  }
  // 7s. For explicit-major chords (e.g. "Cmaj7"), the parser keeps quality
  // as "maj" with "7" in extensions — that means major-7th, not dominant-7.
  if (p.quality !== "dim" && p.quality !== "halfDim" && p.quality !== "dom") {
    if (p.quality === "maj" && p.extensions.includes("7")) {
      tones.push(root + 11);
    } else if (p.extensions.includes("7")) {
      tones.push(root + 10);
    }
    if (p.extensions.includes("maj7") || p.extensions.includes("M7"))
      tones.push(root + 11);
  }
  // 6
  if (p.extensions.includes("6")) tones.push(root + 9);
  // 9 / b9 / #9
  if (p.extensions.includes("9")) tones.push(root + 14);
  if (p.extensions.includes("b9")) tones.push(root + 13);
  if (p.extensions.includes("#9")) tones.push(root + 15);
  // 11 / #11
  if (p.extensions.includes("11")) tones.push(root + 17);
  if (p.extensions.includes("#11")) tones.push(root + 18);
  // 13 / b13
  if (p.extensions.includes("13")) tones.push(root + 21);
  if (p.extensions.includes("b13")) tones.push(root + 20);
  return tones.map((n) => ((n % 12) + 12) % 12);
}
