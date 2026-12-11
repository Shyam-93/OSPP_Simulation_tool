'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { simulateCPU } = require('../js/algorithms/cpu.js');
const { simulatePage } = require('../js/algorithms/page.js');
const { simulateMemory } = require('../js/algorithms/memory.js');
const { simulateBanker } = require('../js/algorithms/banker.js');
const catalog = require('../js/catalog.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. CPU Scheduling tests
test('CPU FCFS with idle gap and tie-break', () => {
  const res = simulateCPU({
    algorithm: 'fcfs',
    processes: [
      { pid: 'P1', arrival: 0, burst: 3 },
      { pid: 'P2', arrival: 5, burst: 4 },
      { pid: 'P3', arrival: 5, burst: 2 }
    ]
  });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual(
    res.final.gantt.map((g) => [g.pid, g.start, g.end]),
    [['P1', 0, 3], ['IDLE', 3, 5], ['P2', 5, 9], ['P3', 9, 11]]
  );
  const p3 = res.final.metrics.find((m) => m.pid === 'P3');
  assert.strictEqual(p3.completion, 11);
  assert.strictEqual(p3.turnaround, 6);
  assert.strictEqual(p3.waiting, 4);
});

test('CPU SJF non-preemptive textbook case', () => {
  const res = simulateCPU({
    algorithm: 'sjf',
    processes: [
      { pid: 'P1', arrival: 0, burst: 7 },
      { pid: 'P2', arrival: 2, burst: 4 },
      { pid: 'P3', arrival: 4, burst: 1 },
      { pid: 'P4', arrival: 5, burst: 4 }
    ]
  });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual(
    res.final.gantt.map((g) => g.pid),
    ['P1', 'P3', 'P2', 'P4']
  );
  assert.strictEqual(res.final.avgWaiting, 4);
});

test('CPU Round Robin q=4 zero arrival', () => {
  const res = simulateCPU({
    algorithm: 'rr',
    quantum: 4,
    processes: [
      { pid: 'P1', arrival: 0, burst: 24 },
      { pid: 'P2', arrival: 0, burst: 3 },
      { pid: 'P3', arrival: 0, burst: 3 }
    ]
  });
  assert.strictEqual(res.ok, true);
  // Silberschatz classic RR average waiting time = (6 + 4 + 7)/3 = 5.67
  assert.strictEqual(res.final.avgWaiting, 5.67);
});

test('CPU Round Robin arrival vs preemption tie rule', () => {
  const res = simulateCPU({
    algorithm: 'rr',
    quantum: 2,
    processes: [
      { pid: 'P1', arrival: 0, burst: 5 },
      { pid: 'P2', arrival: 1, burst: 4 },
      { pid: 'P3', arrival: 2, burst: 2 },
      { pid: 'P4', arrival: 4, burst: 1 }
    ]
  });
  assert.strictEqual(res.ok, true);
  // t=0..2 P1 (arrives P2 at 1, P3 at 2; P1 re-queued after P3)
  assert.deepStrictEqual(
    res.final.gantt.slice(0, 3).map((g) => g.pid),
    ['P1', 'P2', 'P3']
  );
});

test('CPU Priority non-preemptive', () => {
  const res = simulateCPU({
    algorithm: 'priority',
    processes: [
      { pid: 'P1', arrival: 0, burst: 4, priority: 2 },
      { pid: 'P2', arrival: 1, burst: 3, priority: 1 },
      { pid: 'P3', arrival: 2, burst: 1, priority: 4 },
      { pid: 'P4', arrival: 3, burst: 5, priority: 2 }
    ]
  });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual(
    res.final.gantt.map((g) => g.pid),
    ['P1', 'P2', 'P4', 'P3']
  );
});

test('CPU validation catches duplicates, negatives, zero burst, bad quantum', () => {
  assert.strictEqual(
    simulateCPU({ algorithm: 'fcfs', processes: [{ pid: 'P1', arrival: 0, burst: 2 }, { pid: 'P1', arrival: 1, burst: 2 }] }).ok,
    false
  );
  assert.strictEqual(
    simulateCPU({ algorithm: 'fcfs', processes: [{ pid: 'P1', arrival: -1, burst: 2 }] }).ok,
    false
  );
  assert.strictEqual(
    simulateCPU({ algorithm: 'fcfs', processes: [{ pid: 'P1', arrival: 0, burst: 0 }] }).ok,
    false
  );
  assert.strictEqual(
    simulateCPU({ algorithm: 'rr', quantum: 0, processes: [{ pid: 'P1', arrival: 0, burst: 2 }] }).ok,
    false
  );
});

// 2. Page Replacement tests
test('Page FIFO Silberschatz 20-ref 3-frame = 15 faults', () => {
  const res = simulatePage({
    algorithm: 'fifo',
    referenceString: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1',
    frameCount: 3
  });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.final.totalFaults, 15);
  assert.strictEqual(res.final.totalHits, 5);
});

test('Page LRU Silberschatz 20-ref 3-frame = 12 faults', () => {
  const res = simulatePage({
    algorithm: 'lru',
    referenceString: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1',
    frameCount: 3
  });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.final.totalFaults, 12);
  assert.strictEqual(res.final.totalHits, 8);
});

test('Page validation rejects malformed/negative/zero frames', () => {
  assert.strictEqual(simulatePage({ algorithm: 'fifo', referenceString: '1, -2, 3', frameCount: 3 }).ok, false);
  assert.strictEqual(simulatePage({ algorithm: 'fifo', referenceString: '1, abc, 3', frameCount: 3 }).ok, false);
  assert.strictEqual(simulatePage({ algorithm: 'lru', referenceString: '1, 2, 3', frameCount: 0 }).ok, false);
});

// 3. Memory Allocation tests
test('Memory First Fit, Best Fit, Worst Fit classic 5-block fixed mode', () => {
  const blocks = '100, 500, 200, 300, 600';
  const procs = '212, 417, 112, 426';

  const ff = simulateMemory({ algorithm: 'first_fit', blocksInput: blocks, processesInput: procs, mode: 'fixed' });
  assert.strictEqual(ff.ok, true);
  assert.deepStrictEqual(ff.final.allocations.map((a) => a.blockId), ['B2', 'B5', 'B3', null]);
  assert.strictEqual(ff.final.unallocatedCount, 1);

  const bf = simulateMemory({ algorithm: 'best_fit', blocksInput: blocks, processesInput: procs, mode: 'fixed' });
  assert.strictEqual(bf.ok, true);
  assert.deepStrictEqual(bf.final.allocations.map((a) => a.blockId), ['B4', 'B2', 'B3', 'B5']);
  assert.strictEqual(bf.final.unallocatedCount, 0);

  const wf = simulateMemory({ algorithm: 'worst_fit', blocksInput: blocks, processesInput: procs, mode: 'fixed' });
  assert.strictEqual(wf.ok, true);
  assert.deepStrictEqual(wf.final.allocations.map((a) => a.blockId), ['B5', 'B2', 'B4', null]);
  assert.strictEqual(wf.final.unallocatedCount, 1);
});

test('Memory dynamic splitting mode allows reusing remaining space', () => {
  const wfSplit = simulateMemory({
    algorithm: 'worst_fit',
    blocksInput: '100, 500, 200, 300, 600',
    processesInput: '212, 417, 112, 426',
    mode: 'split'
  });
  assert.strictEqual(wfSplit.ok, true);
  // 212 -> B5 (388 left), 417 -> B2 (83 left), 112 -> B5 (276 left), 426 -> null
  assert.deepStrictEqual(wfSplit.final.allocations.map((a) => a.blockId), ['B5', 'B2', 'B5', null]);
});

test('Memory validation rejects zero/negative/non-integer', () => {
  assert.strictEqual(simulateMemory({ algorithm: 'first_fit', blocksInput: '100, 0', processesInput: '50' }).ok, false);
  assert.strictEqual(simulateMemory({ algorithm: 'best_fit', blocksInput: '100', processesInput: '50, x' }).ok, false);
});

// 4. Banker's Algorithm tests
test("Banker's Algorithm safe sequence", () => {
  const res = simulateBanker({
    allocation: [
      [0, 1, 0],
      [2, 0, 0],
      [3, 0, 2],
      [2, 1, 1],
      [0, 0, 2]
    ],
    max: [
      [7, 5, 3],
      [3, 2, 2],
      [9, 0, 2],
      [2, 2, 2],
      [4, 3, 3]
    ],
    available: [3, 3, 2]
  });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.final.isSafe, true);
  assert.deepStrictEqual(res.final.safeSequence, ['P1', 'P3', 'P4', 'P0', 'P2']);
});

test("Banker's Algorithm unsafe state", () => {
  const res = simulateBanker({
    allocation: [
      [0, 1, 0],
      [2, 0, 0],
      [3, 0, 2],
      [2, 1, 1],
      [0, 0, 2]
    ],
    max: [
      [7, 5, 3],
      [3, 2, 2],
      [9, 0, 2],
      [2, 2, 2],
      [4, 3, 3]
    ],
    available: [1, 0, 0]
  });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.final.isSafe, false);
  assert.ok(res.final.blockedProcesses.length > 0);
});

test("Banker's validation rejects Allocation > Max and negative numbers", () => {
  const bad = simulateBanker({
    allocation: [[4, 0]],
    max: [[3, 1]],
    available: [1, 1]
  });
  assert.strictEqual(bad.ok, false);
  assert.ok(bad.error.includes('cannot exceed Maximum'));
});

test('All index.html assets exist on disk', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const matches = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(matches.length >= 9);
  for (const rel of matches) {
    if (rel.startsWith('#')) continue;
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing referenced asset: ${rel}`);
  }
});

test('All 10 catalog simulators and their sample presets execute cleanly without Disk Management', () => {
  const ids = Object.keys(catalog.ALGORITHMS);
  assert.strictEqual(ids.length, 10);
  assert.strictEqual(catalog.CATEGORIES.length, 4);
  assert.ok(!ids.some((id) => id.includes('disk')));
  for (const id of ids) {
    const algo = catalog.ALGORITHMS[id];
    assert.ok(algo.presets.length >= 2, `${id} should have at least 2 presets`);
    for (const preset of algo.presets) {
      let res;
      if (algo.type === 'cpu') {
        res = simulateCPU({ algorithm: algo.algoKey, processes: preset.processes, quantum: preset.quantum });
      } else if (algo.type === 'page') {
        res = simulatePage({ algorithm: algo.algoKey, referenceString: preset.referenceString, frameCount: preset.frameCount });
      } else if (algo.type === 'memory') {
        res = simulateMemory({ algorithm: algo.algoKey, blocksInput: preset.blocksInput, processesInput: preset.processesInput, mode: preset.mode || 'fixed' });
      } else if (algo.type === 'banker') {
        res = simulateBanker({ allocation: preset.allocation, max: preset.max, available: preset.available });
      }
      assert.strictEqual(res.ok, true, `${id} preset "${preset.label}" failed: ${res.error}`);
      assert.ok(Array.isArray(res.steps) && res.steps.length >= 2, `${id} should emit step snapshots`);
    }
  }
});

console.log(`\nAll ${passed} tests passed.`);
