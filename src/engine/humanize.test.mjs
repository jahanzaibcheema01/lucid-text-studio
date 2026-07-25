/**
 * Engine test suite. Run with:  node --test src/engine/humanize.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  humanize,
  analyze,
  splitSentences,
  countWords,
  countSyllables,
  readability,
  findPassive,
  findCliches,
  findHedges,
  findRepetition,
  rhythmScore,
  roboticScore,
  diffWords,
} from './humanize.js';

test('countWords handles punctuation and hyphens', () => {
  assert.equal(countWords('Hello, world!'), 2);
  assert.equal(countWords('state-of-the-art tools'), 2);
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
});

test('countSyllables approximates common words', () => {
  assert.equal(countSyllables('cat'), 1);
  assert.equal(countSyllables('running'), 2);
  assert.equal(countSyllables('beautiful'), 3);
  assert.equal(countSyllables(''), 0);
});

test('splitSentences respects abbreviations', () => {
  const s = splitSentences('Dr. Smith went home. He was tired! Was he? Yes.');
  assert.equal(s.length, 4);
  assert.equal(s[0], 'Dr. Smith went home.');
});

test('readability returns sane Flesch values', () => {
  const easy = readability('The cat sat on the mat. The dog ran fast. It was fun.');
  const hard = readability(
    'The utilization of multifaceted methodological frameworks necessitates comprehensive interdisciplinary consideration.'
  );
  assert.ok(easy.flesch > hard.flesch, 'simple text should score easier than dense text');
  assert.ok(easy.flesch >= 0 && easy.flesch <= 100);
  assert.ok(hard.flesch >= 0 && hard.flesch <= 100);
});

test('empty input never throws', () => {
  const r = humanize('', 'natural');
  assert.equal(r.output, '');
  assert.equal(r.changes.length, 0);
  const a = analyze('');
  assert.equal(a.words, 0);
  assert.equal(a.robotic.score, 0);
});

test('AI clichés are replaced in every mode', () => {
  const input = 'It is important to note that we must delve into the realm of data.';
  for (const mode of ['natural', 'casual', 'formal', 'simplify', 'concise', 'confident']) {
    const { output } = humanize(input, mode);
    assert.ok(!/delve into/i.test(output), `${mode}: "delve into" should be gone`);
    assert.ok(!/important to note/i.test(output), `${mode}: throat-clearing should be gone`);
    assert.ok(!/in the realm of/i.test(output), `${mode}: inflated phrasing should be gone`);
  }
});

test('casing is preserved when replacing', () => {
  const { output } = humanize('Utilize the tool. Furthermore, it works.', 'natural');
  assert.ok(/^Use the tool\./.test(output), `expected leading capital, got: ${output}`);
  assert.ok(/Also/.test(output), `expected capitalized connector, got: ${output}`);
});

test('casual mode adds contractions', () => {
  const { output } = humanize('It is ready and we are happy. Do not worry.', 'casual');
  assert.match(output, /it's/i);
  assert.match(output, /we're/i);
  assert.match(output, /don't/i);
});

test('formal mode expands contractions and avoids slang', () => {
  const { output } = humanize("It's ready and we've gotta handle lots of requests.", 'formal');
  assert.ok(!/it's/i.test(output), `contraction should be expanded: ${output}`);
  assert.match(output, /It is/i);
  assert.ok(!/lots of/i.test(output), `slang should be replaced: ${output}`);
  assert.ok(!/gotta/i.test(output), `slang should be replaced: ${output}`);
});

test('formal mode leaves context-dependent words alone', () => {
  // "many material" / "obtain up" style breakage must not happen
  const { output } = humanize('We got a lot of stuff and big things to get done. Okay?', 'formal');
  assert.ok(!/many (material|item)\b/i.test(output), `ungrammatical swap: ${output}`);
  assert.match(output, /stuff/i, 'context-dependent word should be left as-is');
  assert.match(output, /many/i, 'safe swap should still apply');
});

test('concise mode shortens the text', () => {
  const input =
    'I think we should very carefully consider the fact that it is really quite important. ' +
    'Basically, in order to succeed we must utilize a wide range of resources.';
  const { output, before, after } = humanize(input, 'concise');
  assert.ok(after.words < before.words, `expected fewer words: ${before.words} -> ${after.words}`);
  assert.ok(!/\bvery\b/i.test(output));
  assert.ok(!/in order to/i.test(output));
});

test('confident mode strips hedges', () => {
  const { output } = humanize('I think this is maybe the best option. Perhaps we should go.', 'confident');
  assert.ok(!/i think/i.test(output), output);
  assert.ok(!/\bmaybe\b/i.test(output), output);
  assert.ok(!/\bperhaps\b/i.test(output), output);
});

test('simplify mode breaks up long sentences', () => {
  const input =
    'The implementation of the new methodology was completed by the team last quarter, and the stakeholders were subsequently informed of the aggregate results during the review meeting that followed.';
  const { output, before, after } = humanize(input, 'simplify');
  assert.ok(after.sentences >= before.sentences, 'should not merge sentences');
  assert.ok(!/methodology/i.test(output), `jargon should go: ${output}`);
});

test('humanize reduces the robotic score on machine-sounding text', () => {
  const input =
    'In today\'s fast-paced world, it is important to note that organizations must leverage cutting-edge ' +
    'solutions. Furthermore, businesses should utilize a wide range of robust methodologies. ' +
    'Moreover, it is worth noting that stakeholders play a crucial role in the ever-evolving landscape of industry. ' +
    'Additionally, companies must navigate the complexities of the modern marketplace.';
  const { before, after } = humanize(input, 'natural');
  assert.ok(before.robotic.score > 0, 'input should register as robotic');
  assert.ok(
    after.robotic.score < before.robotic.score,
    `score should drop: ${before.robotic.score} -> ${after.robotic.score}`
  );
  assert.ok(after.cliches.length < before.cliches.length, 'cliché count should drop');
});

test('changes are recorded with reasons', () => {
  const { changes } = humanize('We utilize synergy to leverage best practices.', 'natural');
  assert.ok(changes.length >= 3, `expected several changes, got ${changes.length}`);
  for (const c of changes) {
    assert.ok(typeof c.from === 'string' && c.from.length > 0, 'change needs a from');
    assert.ok(typeof c.reason === 'string' && c.reason.length > 0, 'change needs a reason');
  }
});

test('passive voice detection', () => {
  const hits = findPassive('The report was written by the team. The cat sat down.');
  assert.equal(hits.length, 1);
  assert.match(hits[0].text, /was written/i);
});

test('hedge detection', () => {
  assert.ok(findHedges('I think it is maybe fine.').length >= 2);
  assert.equal(findHedges('This is fine.').length, 0);
});

test('cliché detection reports positions and reasons', () => {
  const hits = findCliches('We must delve into this. Furthermore, it matters.');
  assert.ok(hits.length >= 2);
  assert.ok(hits.every((h) => typeof h.index === 'number' && h.reason));
  assert.ok(hits[0].index <= hits[1].index, 'hits should be sorted by position');
});

test('repetition detection ignores stopwords', () => {
  const rep = findRepetition(
    'Marketing is about marketing the marketing message to marketing teams who love marketing.'
  );
  assert.ok(rep.some((r) => r.word === 'marketing'));
  assert.ok(!rep.some((r) => r.word === 'the'));
});

test('rhythm score rewards varied sentence length', () => {
  const uniform = rhythmScore('I like cats a lot. I like dogs a lot. I like birds a lot. I like fish a lot.');
  const varied = rhythmScore(
    'Cats rule. I have spent the better part of a decade studying exactly why they behave the way they do, and the answer still surprises me. Dogs differ.'
  );
  assert.ok(varied.score > uniform.score, `${varied.score} should exceed ${uniform.score}`);
});

test('roboticScore stays within bounds and ignores tiny input', () => {
  assert.equal(roboticScore('Hi there.').score, 0);
  const r = roboticScore(
    'Furthermore, it is important to note that we must leverage robust methodologies. ' +
      'Moreover, stakeholders play a crucial role. Additionally, we utilize best practices.'
  );
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.ok(r.factors.length > 0);
});

test('output has no doubled spaces or orphaned punctuation', () => {
  const input =
    'It is important to note that, very basically, we should really just utilize this. ' +
    'Furthermore, it is quite simply the best.';
  const { output } = humanize(input, 'concise');
  assert.ok(!/ {2,}/.test(output), `doubled space in: ${JSON.stringify(output)}`);
  assert.ok(!/\s[,.]/.test(output), `space before punctuation in: ${JSON.stringify(output)}`);
  assert.ok(!/^[,.\s]/.test(output), `leading punctuation in: ${JSON.stringify(output)}`);
  assert.ok(!/,\s*,/.test(output), `doubled comma in: ${JSON.stringify(output)}`);
});

test('sentences still start with a capital after edits', () => {
  const { output } = humanize('Furthermore, this works. Moreover, it is good.', 'natural');
  for (const s of splitSentences(output)) {
    assert.match(s[0], /[A-Z"'(\d]/, `sentence should start capitalized: ${s}`);
  }
});

test('diffWords marks additions and removals', () => {
  const d = diffWords('we utilize tools', 'we use tools');
  assert.ok(d.some((p) => p.type === 'removed' && /utilize/.test(p.text)));
  assert.ok(d.some((p) => p.type === 'added' && /use/.test(p.text)));
  assert.ok(d.some((p) => p.type === 'same' && /we/.test(p.text)));
});

test('diff reconstructs the after-text from same+added parts', () => {
  const before = 'It is important to note that we utilize many robust tools daily';
  const after = humanize(before, 'natural').output;
  const rebuilt = diffWords(before, after)
    .filter((p) => p.type !== 'removed')
    .map((p) => p.text)
    .join('');
  assert.equal(rebuilt, after);
});

test('idempotence: a second pass makes no further cliché changes', () => {
  const input = 'Furthermore, we must utilize cutting-edge solutions to leverage synergy.';
  const once = humanize(input, 'natural').output;
  const twice = humanize(once, 'natural');
  assert.equal(twice.changes.filter((c) => c.category === 'cliche').length, 0);
});

test('handles long input without throwing', () => {
  const long = 'It is important to note that we should utilize robust methodologies. '.repeat(300);
  const { output, after } = humanize(long, 'concise');
  assert.ok(output.length > 0);
  assert.ok(after.words > 0);
});

test('preserves paragraph breaks', () => {
  const input = 'Furthermore, this is one paragraph.\n\nMoreover, this is another one.';
  const { output } = humanize(input, 'natural');
  assert.match(output, /\n\n/, `paragraph break lost: ${JSON.stringify(output)}`);
});

test('no comma after a sentence-opening conjunction', () => {
  const { output } = humanize(
    'Moreover, stakeholders matter. Consequently, we act. Furthermore, it works. Additionally, we grow.',
    'natural'
  );
  assert.ok(!/\b(And|But|Or|So|Yet),/.test(output), `stray comma in: ${output}`);
});

test('unicode and emoji survive a round trip', () => {
  const input = 'We utilize résumé data 🚀 and leverage naïve models.';
  const { output } = humanize(input, 'natural');
  assert.match(output, /résumé/);
  assert.match(output, /🚀/);
  assert.match(output, /naïve/);
});
