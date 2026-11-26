/**
 * Grapheme-safe initials extractor (break-ui edge-case hardened).
 * Handles multi-word names, non-Latin scripts, emoji-prefixed names,
 * single-letter names ("J"), and strips common generational suffixes.
 */
const SUFFIXES = new Set(["JR", "JR.", "SR", "SR.", "II", "III", "IV", "V", "PHD", "MD"]);

function firstGrapheme(str: string): string {
  if (!str) return "";
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    for (const part of seg.segment(str)) {
      if (part.segment.trim()) return part.segment;
    }
  }
  return Array.from(str)[0] || "";
}

export function formatInitials(name?: string | null, fallback = "RS"): string {
  const cleaned = (name || "")
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return fallback;

  const words = cleaned
    .split(" ")
    .map((w) => w.trim())
    .filter(Boolean)
    .filter((w) => !SUFFIXES.has(w.toUpperCase()));

  if (words.length === 0) return fallback;
  if (words.length === 1) {
    const chars = Array.from(words[0]!);
    return (chars.slice(0, 2).join("") || fallback).toUpperCase();
  }

  const first = firstGrapheme(words[0]!);
  const last = firstGrapheme(words[words.length - 1]!);
  return `${first}${last}`.toUpperCase();
}
