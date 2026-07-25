/**
 * humanize.js — The rewriting + analysis engine.
 *
 * Everything here runs locally in the browser: no text ever leaves the
 * device. The engine is deliberately transparent — every edit it makes is
 * recorded with a reason so the writer can accept it, learn from it, or
 * undo it, rather than trusting a black box.
 */

import {
  AI_CLICHES,
  FILLER_WORDS,
  CONTRACTIONS,
  JARGON,
  INFORMAL_TO_FORMAL,
  HEDGES,
  PARTICIPLES,
} from './rules.js';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Copy the capitalization style of `source` onto `target`. */
function matchCase(source, target) {
  if (!target) return target;
  if (source === source.toUpperCase() && source.length > 1) return target.toUpperCase();
  if (source[0] === source[0].toUpperCase()) return target[0].toUpperCase() + target.slice(1);
  return target;
}

/* ------------------------------------------------------------------ *
 * Text statistics
 * ------------------------------------------------------------------ */

export function splitSentences(text) {
  if (!text.trim()) return [];
  // Protect common abbreviations from being treated as sentence ends
  const guarded = text
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|Inc|Ltd|Co)\./gi, '$1<DOT>')
    .replace(/\b([A-Z])\./g, '$1<DOT>');
  return guarded
    .split(/(?<=[.!?])[\s\n]+/)
    .map((s) => s.replace(/<DOT>/g, '.').trim())
    .filter(Boolean);
}

export function countWords(text) {
  const m = text.trim().match(/[A-Za-z0-9'’-]+/g);
  return m ? m.length : 0;
}

export function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  // Consecutive vowels count as one group ("beau-ti-ful" = 3, not 4)
  const groups = trimmed.match(/[aeiouy]+/g);
  return groups ? groups.length : 1;
}

/** Flesch Reading Ease (0–100, higher = easier) and US grade level. */
export function readability(text) {
  const sentences = splitSentences(text);
  const words = text.match(/[A-Za-z0-9'’-]+/g) || [];
  if (!sentences.length || !words.length) {
    return { flesch: 0, grade: 0, avgWordsPerSentence: 0, avgSyllablesPerWord: 0 };
  }
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const asl = words.length / sentences.length;
  const asw = syllables / words.length;
  const flesch = 206.835 - 1.015 * asl - 84.6 * asw;
  const grade = 0.39 * asl + 11.8 * asw - 15.59;
  return {
    flesch: Math.max(0, Math.min(100, Math.round(flesch))),
    grade: Math.max(0, Math.round(grade * 10) / 10),
    avgWordsPerSentence: Math.round(asl * 10) / 10,
    avgSyllablesPerWord: Math.round(asw * 100) / 100,
  };
}

export function fleschLabel(score) {
  if (score >= 90) return 'Very easy';
  if (score >= 80) return 'Easy';
  if (score >= 70) return 'Fairly easy';
  if (score >= 60) return 'Plain English';
  if (score >= 50) return 'Fairly hard';
  if (score >= 30) return 'Hard';
  return 'Very hard';
}

/** Detect likely passive-voice constructions. */
export function findPassive(text) {
  const hits = [];
  const re = new RegExp(
    `\\b(?:am|is|are|was|were|be|been|being)\\s+(?:\\w+ly\\s+)?(\\w+(?:ed|en)|${PARTICIPLES.join('|')})\\b`,
    'gi'
  );
  let m;
  while ((m = re.exec(text)) !== null) hits.push({ text: m[0], index: m.index });
  return hits;
}

/** Find hedge phrases that weaken the writing. */
export function findHedges(text) {
  const hits = [];
  for (const h of HEDGES) {
    const re = new RegExp(`\\b${escapeRe(h)}\\b`, 'gi');
    let m;
    while ((m = re.exec(text)) !== null) hits.push({ text: m[0], index: m.index });
  }
  return hits;
}

/** Find AI-cliché phrases still present in the text. */
export function findCliches(text) {
  const hits = [];
  for (const [phrase, , reason] of AI_CLICHES) {
    const re = new RegExp(`\\b${escapeRe(phrase)}\\b`, 'gi');
    let m;
    while ((m = re.exec(text)) !== null) hits.push({ text: m[0], index: m.index, reason });
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** Words repeated far more often than natural writing would. */
export function findRepetition(text) {
  const stop = new Set(
    ('the a an and or but if of to in on at for with by from as is are was were be been being ' +
      'this that these those it its it\'s you your we our they their he she his her i my me not no ' +
      'do does did have has had will would can could should may might must so than then there here ' +
      'what which who whom when where why how all any both each few more most other some such only ' +
      'own same too very just also about into over after before out up down off again once')
      .split(' ')
  );
  const words = (text.toLowerCase().match(/[a-z']{4,}/g) || []).filter((w) => !stop.has(w));
  const counts = {};
  for (const w of words) counts[w] = (counts[w] || 0) + 1;
  const total = words.length || 1;
  return Object.entries(counts)
    .filter(([, n]) => n >= 3 && n / total > 0.015)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));
}

/**
 * Sentence-rhythm score. Human writing varies sentence length a lot;
 * machine writing tends to produce a monotonous, even cadence.
 * Returns 0–100 where higher = more varied / more human-like rhythm.
 */
export function rhythmScore(text) {
  const lengths = splitSentences(text).map(countWords).filter((n) => n > 0);
  if (lengths.length < 2) return { score: 50, stdev: 0, lengths };
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0) / lengths.length;
  const stdev = Math.sqrt(variance);
  // A stdev of ~8 words is typical of lively human prose
  const score = Math.max(0, Math.min(100, Math.round((stdev / 8) * 100)));
  return { score, stdev: Math.round(stdev * 10) / 10, lengths, mean: Math.round(mean * 10) / 10 };
}

/**
 * Overall "reads like a machine" score, 0–100 (higher = more robotic).
 * This is a readability heuristic for the writer's benefit — it is NOT an
 * AI-detector score and makes no claim about what any detector would say.
 */
export function roboticScore(text) {
  const wordCount = countWords(text);
  if (wordCount < 15) return { score: 0, factors: [] };

  const per100 = (n) => (n / wordCount) * 100;
  const cliches = findCliches(text).length;
  const passive = findPassive(text).length;
  const hedges = findHedges(text).length;
  const rhythm = rhythmScore(text);
  const read = readability(text);

  const factors = [
    { label: 'Clichéd phrasing', weight: Math.min(35, per100(cliches) * 12), detail: `${cliches} found` },
    { label: 'Passive voice', weight: Math.min(20, per100(passive) * 8), detail: `${passive} found` },
    { label: 'Hedging language', weight: Math.min(10, per100(hedges) * 6), detail: `${hedges} found` },
    {
      label: 'Uniform sentence rhythm',
      weight: Math.max(0, Math.min(25, (60 - rhythm.score) * 0.42)),
      detail: `variation ${rhythm.score}/100`,
    },
    {
      label: 'Dense, long sentences',
      weight: Math.max(0, Math.min(10, (read.avgWordsPerSentence - 18) * 1.2)),
      detail: `${read.avgWordsPerSentence} words/sentence`,
    },
  ];

  const score = Math.max(0, Math.min(100, Math.round(factors.reduce((s, f) => s + f.weight, 0))));
  return { score, factors: factors.map((f) => ({ ...f, weight: Math.round(f.weight) })) };
}

export function analyze(text) {
  const sentences = splitSentences(text);
  return {
    words: countWords(text),
    characters: text.length,
    sentences: sentences.length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    readTimeMin: Math.max(1, Math.round(countWords(text) / 220)),
    readability: readability(text),
    rhythm: rhythmScore(text),
    robotic: roboticScore(text),
    cliches: findCliches(text),
    passive: findPassive(text),
    hedges: findHedges(text),
    repetition: findRepetition(text),
    longSentences: sentences
      .map((s, i) => ({ text: s, words: countWords(s), index: i }))
      .filter((s) => s.words > 30),
  };
}

/* ------------------------------------------------------------------ *
 * Rewriting
 * ------------------------------------------------------------------ */

function applyRules(text, rules, changes, category) {
  let out = text;
  for (const [pattern, replacement, reason] of rules) {
    const re = new RegExp(`\\b${escapeRe(pattern)}\\b`, 'gi');
    out = out.replace(re, (match) => {
      const rep = replacement ? matchCase(match, replacement) : '';
      changes.push({ from: match, to: rep, reason: reason || category, category });
      return rep;
    });
  }
  return out;
}

/** Collapse whitespace and fix punctuation left behind by deletions. */
function tidy(text) {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=\S)/g, '$1 ')
    .replace(/,\s*,/g, ',')
    .replace(/\.\s*\./g, '.')
    // A coordinating conjunction opening a sentence takes no comma
    // ("And, stakeholders…" → "And stakeholders…")
    .replace(/(^|[.!?]\s+)(And|But|Or|So|Yet)\s*,\s*/g, '$1$2 ')
    .replace(/^\s*[,;:]\s*/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => {
      const t = line.trimStart();
      // Re-capitalize sentence starts disturbed by a deletion
      return t.replace(/(^|[.!?]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase());
    })
    .join('\n')
    .trim();
}

function toContractions(text, changes) {
  let out = text;
  for (const [full, short] of CONTRACTIONS) {
    const re = new RegExp(`\\b${escapeRe(full)}\\b`, 'gi');
    out = out.replace(re, (match) => {
      const rep = matchCase(match, short);
      changes.push({ from: match, to: rep, reason: 'Contraction sounds more natural', category: 'tone' });
      return rep;
    });
  }
  return out;
}

function expandContractions(text, changes) {
  let out = text;
  for (const [full, short] of CONTRACTIONS) {
    const re = new RegExp(escapeRe(short).replace(/'/g, "['’]"), 'gi');
    out = out.replace(re, (match) => {
      const rep = matchCase(match, full);
      changes.push({ from: match, to: rep, reason: 'Formal register avoids contractions', category: 'tone' });
      return rep;
    });
  }
  return out;
}

/**
 * Run `fn` over each paragraph independently so blank-line structure
 * survives transformations that re-join sentences.
 */
function perParagraph(text, fn) {
  return text
    .split(/(\n\s*\n)/)
    .map((chunk) => (/^\n\s*\n$/.test(chunk) ? chunk : fn(chunk)))
    .join('');
}

/** Break sentences longer than `limit` words at a natural conjunction. */
function splitLongSentences(text, changes, limit = 28) {
  return perParagraph(text, (para) => splitLongInParagraph(para, changes, limit));
}

function splitLongInParagraph(text, changes, limit) {
  if (!text.trim()) return text;
  const sentences = splitSentences(text);
  if (!sentences.length) return text;
  const rebuilt = sentences.map((s) => {
    if (countWords(s) <= limit) return s;
    const re = /,\s+(and|but|so|which|while|although|because|however)\s+/i;
    const m = s.match(re);
    if (!m || m.index < 25) return s;
    const head = s.slice(0, m.index).trim().replace(/[,;]$/, '');
    let tail = s.slice(m.index + m[0].length).trim();
    if (!tail) return s;
    tail = tail[0].toUpperCase() + tail.slice(1);
    const connector = /^(however|although|because|while)$/i.test(m[1]) ? `${m[1][0].toUpperCase()}${m[1].slice(1)}, ` : '';
    const result = `${head}. ${connector}${connector ? tail[0].toLowerCase() + tail.slice(1) : tail}`;
    changes.push({
      from: `${s.slice(0, 40)}…`,
      to: `${result.slice(0, 40)}…`,
      reason: 'Split an overlong sentence for readability',
      category: 'rhythm',
    });
    return result;
  });
  return rebuilt.join(' ');
}

function removeHedges(text, changes) {
  let out = text;
  for (const h of HEDGES) {
    const re = new RegExp(`\\b${escapeRe(h)}[,]?\\s+`, 'gi');
    out = out.replace(re, (match) => {
      changes.push({ from: match.trim(), to: '', reason: 'Hedging weakens the point', category: 'concise' });
      return '';
    });
  }
  return out;
}

export const MODES = {
  natural: {
    label: 'Natural',
    icon: '🌿',
    blurb: 'Strip AI clichés and stiff connectors. The everyday default.',
  },
  casual: {
    label: 'Casual',
    icon: '💬',
    blurb: 'Conversational: contractions, plain words, shorter sentences.',
  },
  formal: {
    label: 'Formal',
    icon: '🎩',
    blurb: 'Professional register: no contractions or slang, precise wording.',
  },
  simplify: {
    label: 'Simplify',
    icon: '🔍',
    blurb: 'Plain English. Kills jargon and breaks up long sentences.',
  },
  concise: {
    label: 'Concise',
    icon: '✂️',
    blurb: 'Cut filler, hedges and padding. Say it in fewer words.',
  },
  confident: {
    label: 'Confident',
    icon: '💪',
    blurb: 'Cut hedging and filler so your claims land directly.',
  },
};

/**
 * Rewrite `text` according to `mode`.
 * Returns { output, changes, before, after } where before/after are analyses.
 */
export function humanize(text, mode = 'natural') {
  const changes = [];
  if (!text.trim()) return { output: '', changes, before: analyze(''), after: analyze('') };

  let out = text;

  // Every mode clears the AI-cliché layer — that is the core of the tool
  out = applyRules(out, AI_CLICHES, changes, 'cliche');

  switch (mode) {
    case 'casual':
      out = toContractions(out, changes);
      out = applyRules(out, JARGON, changes, 'jargon');
      out = splitLongSentences(out, changes, 24);
      break;
    case 'formal':
      out = expandContractions(out, changes);
      out = applyRules(out, INFORMAL_TO_FORMAL, changes, 'register');
      break;
    case 'simplify':
      out = applyRules(out, JARGON, changes, 'jargon');
      out = applyRules(out, FILLER_WORDS, changes, 'filler');
      out = splitLongSentences(out, changes, 20);
      break;
    case 'concise':
      out = applyRules(out, FILLER_WORDS, changes, 'filler');
      out = removeHedges(out, changes);
      out = applyRules(out, JARGON, changes, 'jargon');
      break;
    case 'confident':
      out = removeHedges(out, changes);
      out = applyRules(out, FILLER_WORDS, changes, 'filler');
      break;
    case 'natural':
    default:
      out = applyRules(out, FILLER_WORDS.slice(0, 8), changes, 'filler');
      out = splitLongSentences(out, changes, 30);
      break;
  }

  out = tidy(out);
  return { output: out, changes, before: analyze(text), after: analyze(out) };
}

/** Word-level diff for the change highlighter. */
export function diffWords(before, after) {
  const a = before.split(/(\s+)/);
  const b = after.split(/(\s+)/);
  const m = a.length;
  const n = b.length;
  // Guard against pathological input sizes
  if (m * n > 4_000_000) return [{ type: 'same', text: after }];

  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  const push = (type, text) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push('removed', a[i]);
      i++;
    } else {
      push('added', b[j]);
      j++;
    }
  }
  while (i < m) push('removed', a[i++]);
  while (j < n) push('added', b[j++]);
  return out;
}
