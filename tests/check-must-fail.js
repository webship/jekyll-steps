#!/usr/bin/env node
'use strict';

// Runs the scenarios of tests/must-fail/ and checks that every one of them
// FAILS, at its last step, with the message its description announces
// ("Fails with: ..."), and that the message carries a hint.
//
// A step that cannot fail proves nothing. Each scenario here asserts something
// that is not true of the demo site; the steps before the last one must pass.
// The scenarios only read the site. They carry the tag @must-fail, which the
// default run of cucumber.js leaves out, and run in the lane of the run (LINE,
// as cucumber.js). MUST_FAIL_TAGS narrows the first run: MUST_FAIL_TAGS="@must-fail and not @wip".
//
// Three runs: the scenarios against the site; those tagged @unreachable against
// an address nothing answers (a closed port); and those tagged @other-address
// against the same site under another name (localhost for 127.0.0.1), where the
// addresses the site was built with are not its own.
//
// Usage: node tests/check-must-fail.js   (the demo site of cucumber.js must be up)

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const line = process.env.LINE === '4.3.4' ? '4.3.4' : '4.4.1';
const launchUrl = process.env.LAUNCH_URL || `http://127.0.0.1:${line === '4.3.4' ? 8782 : 8781}`;
const otherName = new URL(launchUrl);
otherName.hostname = otherName.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
// The line in the report's name, so the report of one line's run is never read as another's.
const reportName = `must-fail-${line}`;
const lane = ['@must-fail', 'not @wip'].join(' and ');
const features = fs.readdirSync(path.join(root, 'tests', 'must-fail')).filter((file) => file.endsWith('.feature')).map((file) => `tests/must-fail/${file}`);

// The same site under another name only exists for a site served on this machine (127.0.0.1 and localhost): for one at
// another address the @other-address scenarios are left out, and the summary says so.
const local = ['127.0.0.1', 'localhost'].includes(new URL(launchUrl).hostname);
const runs = [
  [`${process.env.MUST_FAIL_TAGS || lane} and not @unreachable and not @other-address`, reportName, {}],
  [`${lane} and @unreachable`, `${reportName}-unreachable`, { LAUNCH_URL: 'http://127.0.0.1:9' }],
  ...(local ? [[`${lane} and @other-address`, `${reportName}-other-address`, { LAUNCH_URL: otherName.href.replace(/\/$/, '') }]] : []),
];
const reports = runs.map(([, name]) => path.join(root, 'tests', 'reports', `${name}.json`));
for (const r of reports) fs.rmSync(r, { force: true });
for (const [tags, name, env] of runs) {
  spawnSync('npx', ['cucumber-js', '--config', 'cucumber.js'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, LAUNCH_URL: launchUrl, ...env, FEATURES: features.join(','), CUCUMBER_TAGS: tags, REPORT_NAME: name, WEBSHIP_SCREENSHOT_ON_FAILED: 'false' },
  });
}

if (reports.some((r) => !fs.existsSync(r))) {
  console.error('A must-fail run wrote no report: cucumber-js did not start.');
  process.exit(1);
}

const strip = (text) => String(text || '').replace(/\u001b\[[0-9;]*m/g, '');
const problems = [];
let count = 0;
for (const feature of reports.flatMap((r) => JSON.parse(fs.readFileSync(r, 'utf8')))) {
  for (const scenario of feature.elements || []) {
    count += 1;
    const where = `${feature.uri}:${scenario.line} "${scenario.name}"`;
    const wanted = (strip(scenario.description).match(/Fails with:\s*(.+)/) || [])[1];
    const steps = (scenario.steps || []).filter((step) => !step.hidden);
    const last = steps[steps.length - 1];
    const earlier = steps.slice(0, -1).filter((step) => step.result.status !== 'passed');
    if (!wanted) { problems.push(`${where}: no "Fails with:" line in its description.`); continue; }
    if (earlier.length) { problems.push(`${where}: an earlier step did not pass (${earlier[0].keyword}${earlier[0].name}: ${earlier[0].result.status}) ${strip(earlier[0].result.error_message).split('\n')[0]}`); continue; }
    if (!last || last.result.status !== 'failed') { problems.push(`${where}: its last step ${last ? last.result.status : 'is missing'}; it must fail.`); continue; }
    const message = strip(last.result.error_message);
    if (!message.includes(wanted.trim())) { problems.push(`${where}: failed, but not with "${wanted.trim()}":\n      ${message.split('\n').slice(0, 3).join('\n      ')}`); continue; }
    if (!/Hint:/.test(message)) { problems.push(`${where}: the failure carries no hint:\n      ${message.split('\n')[0]}`); continue; }
    console.log(`  fails as it must: ${scenario.name}\n      ${message.split('\n')[0].trim()}`);
  }
}

if (!count) problems.push('No must-fail scenario ran.');
const all = features.reduce((n, f) => n + (fs.readFileSync(path.join(root, f), 'utf8').match(/^\s*Scenario:/gm) || []).length, 0);
const otherAddress = features.reduce((n, f) => n + (fs.readFileSync(path.join(root, f), 'utf8').match(/^\s*@other-address\s*\n\s*Scenario:/gm) || []).length, 0);
const expected = local ? all : all - otherAddress;
if (!process.env.MUST_FAIL_TAGS && count !== expected) problems.push(`${count} must-fail scenario(s) ran, not the ${expected} of tests/must-fail/.`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s) in ${count} must-fail scenario(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`\n${count} must-fail scenarios on Jekyll ${line}: each failed at its last step with the announced message and a hint.${local ? '' : ` The ${otherAddress} @other-address scenario(s) were left out: ${launchUrl} has no second name on this machine.`}`);
