import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'The published page must include the drill generator');

const operations = [
  ['addition', '+', (a, b) => a + b],
  ['subtraction', '-', (a, b) => a - b],
  ['multiplication', '×', (a, b) => a * b],
];

function makeProblems(digits, operation) {
  let seed = 1;
  const math = Object.create(Math);
  math.random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const program = script + '\nArray.from({ length: 40 }, () => createProblem(digits, operation))';
  return runInNewContext(program, {
    window: { addEventListener() {} },
    Math: math,
    digits,
    operation,
  }, { timeout: 500 });
}

function readNumber(line) {
  const digits = [...line.matchAll(/<span class="digit">(\d)<\/span>/g)];
  assert.ok(digits.length);
  return Number(digits.map(match => match[1]).join(''));
}

for (const [operation, sign, solve] of operations) {
  test(operation + ' produces 40 correct problems at each supported digit count', () => {
    for (const digits of [1, 2, 3, 4]) {
      const problems = makeProblems(digits, operation);
      assert.equal(problems.length, 40);
      for (const { problem, answer } of problems) {
        const [first, second] = problem.split('<span class="operator">' + sign + '</span>');
        assert.ok(second, 'The printed operator matches the requested problem');
        const left = readNumber(first);
        const right = readNumber(second);
        assert.ok(left < 10 ** digits && right < 10 ** digits);
        assert.equal(answer, solve(left, right));
        if (operation === 'addition') assert.ok(answer < 10 ** digits);
        if (operation === 'subtraction') assert.ok(answer >= 0);
      }
    }
  });
}
