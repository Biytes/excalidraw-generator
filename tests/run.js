#!/usr/bin/env node
/**
 * Excalidraw Generators — Test Runner
 * 
 * Zero-dependency test runner. Each test file exports an array of { name, fn }.
 * fn() throws on failure.
 */

const fs = require('fs');
const path = require('path');

const testDir = __dirname;
const files = fs.readdirSync(testDir)
  .filter(f => f.startsWith('test-') && f.endsWith('.js'))
  .sort();

let total = 0, passed = 0, failed = 0;
const failures = [];

for (const file of files) {
  const tests = require(path.join(testDir, file));
  const suiteName = file.replace('.js', '');
  
  for (const t of tests) {
    total++;
    const label = `${suiteName} > ${t.name}`;
    try {
      t.fn();
      passed++;
      process.stdout.write(`  ✓ ${label}\n`);
    } catch (err) {
      failed++;
      failures.push({ label, err });
      process.stdout.write(`  ✗ ${label}\n    ${err.message}\n`);
    }
  }
}

console.log(`\n${passed}/${total} passed, ${failed} failed`);

if (failures.length > 0) {
  console.log('\nFailures:');
  for (const f of failures) {
    console.log(`  ${f.label}: ${f.err.message}`);
  }
  process.exit(1);
}
