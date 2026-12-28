import { z } from "zod";

// Includes the Hangul fillers and the blank Braille cell, which count as letters or symbols but draw nothing.
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Z}\p{M}\u115F\u1160\u3164\uFFA0\u2800]/gu;

// Postgres text columns reject NUL, which would surface as a 500.
export function hasNoNul(value: string): boolean {
  return !value.includes("\0");
}

export const NUL_MESSAGE = "Contains unsupported characters";

// Match ambiguous words at boundaries so Cassidy, Yamashita and Scunthorpe stay valid.
const BLOCKED_WORDS = new Set([
  "ass", "asshole", "arsehole", "bastard", "bitch", "bullshit", "cock", "cunt", "dickhead",
  "dumbass", "fag", "faggot", "fuck", "fucker", "fucking", "motherfucker", "pussy", "shit",
  "shitty", "slut", "whore", "retard", "retarded", "nigga", "nigger", "chink", "kike", "spic",
  "gago", "gaga", "gagu", "tanga", "bobo", "ulol", "olol", "puta", "putangina", "putanginamo",
  "tangina", "tanginamo", "pakyu", "tarantado", "tarantada", "kupal", "punyeta", "pota",
  "puki", "tite", "titi", "kantot", "burat", "yawa", "piste", "pisti",
]);

const MAX_BLOCKED_LENGTH = Math.max(...Array.from(BLOCKED_WORDS, (word) => word.length)) + 1; // include plurals

function folded(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[\p{M}\p{Cf}]/gu, "");
}

function hasBlockedLanguage(value: string) {
  const words = folded(value).match(/[a-z]+/g) ?? [];
  const joined = words.join("");
  if (/f+u+c+k+|n+i+g{2,}(?:a+|e+r+)|f+a+g{2,}o+t+|b+i+t+c+h+|p+u+t+a+n+g+i+n+a+/.test(joined)) {
    return true;
  }
  // Try adjacent words too, including terms split with spaces, dots or hyphens.
  for (let i = 0; i < words.length; i++) {
    let phrase = "";
    for (let j = i; j < words.length && phrase.length < MAX_BLOCKED_LENGTH; j++) {
      phrase += words[j];
      if (BLOCKED_WORDS.has(phrase) || BLOCKED_WORDS.has(phrase.replace(/s$/, ""))) return true;
    }
  }
  return false;
}

function hasKeyboardMash(word: string) {
  // A vowel at either end shouldn't hide a mash. Count common clusters as a
  // single sound so names like Armstrong and Rothschild remain valid.
  const simplified = word.replace(/sch|str|tch|ch|ck|gh|ng|ph|sh|th|tz/g, "c");
  const clusters = simplified.match(/[bcdfghjklmnpqrstvwxz]{4,}/g) ?? [];
  return clusters.length >= 2 || clusters.some((cluster) => cluster.length >= 5);
}

function looksLikeFiller(value: string) {
  const parts = folded(value).split(/[-.'’ ]+/).filter(Boolean);
  const letters = parts.join("");
  // Joining initials and surnames can create long clusters (Mark D. Cruz).
  // Across separators, require an unlikely key pair in the same cluster.
  const joinedClusters = parts.length > 1 ? letters.match(/[bcdfghjklmnpqrstvwxz]{5,}/g) : null;
  return /(\p{L})\1{3,}/u.test(letters)
    || parts.some(hasKeyboardMash)
    || joinedClusters?.some((cluster) => /jk|kj|jf|fj|jd|dj|zx|xz|qw|wq/.test(cluster))
    || [letters, ...parts].some((part) =>
      /^(\p{L})\1{2,}$/u.test(part)
      || /([a-z]{2,4})\1{2,}/.test(part)
      || /^(?:qwe|asd|zxc|abc|xyz|asdasd|zxczxc|testtest)$/.test(part)
      || /^(?:qwer|asdf|zxcv|qazws|qweas|abcd|poiuy|lkjh|hjkl|mnbv)/.test(part)
      || /^[bcdfghjklmnpqrstvwxz]{5,}$/.test(part)
    );
}

export function titleText(max: number) {
  return z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(max, { message: `Name must be ${max} characters or fewer`, abort: true })
    .refine(hasNoNul, NUL_MESSAGE)
    .refine((v) => v.replace(INVISIBLE, "") !== "", "Name is required")
    .refine((v) => !hasBlockedLanguage(v), "Choose a different name without profanity or slurs.");
}

export function nameText(max: number) {
  return titleText(max).pipe(
    z.string()
      .transform((v) => v.normalize("NFC").replace(/\p{Zs}+/gu, " "))
      .refine(
        (v) => !/\p{Default_Ignorable_Code_Point}/u.test(v)
          && /^\p{L}[\p{L}\p{M}]*(?:(?:[ '’\-]|\. ?)\p{L}[\p{L}\p{M}]*)*\.?$/u.test(v),
        "Use a name or nickname without numbers or symbols. Initials, hyphens and apostrophes are OK.",
      )
      .refine((v) => !looksLikeFiller(v), "Enter a name or nickname instead of repeated or random letters."),
  );
}
