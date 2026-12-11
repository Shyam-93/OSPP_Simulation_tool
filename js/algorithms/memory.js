(function (root) {
  'use strict';

  function parsePositiveList(raw, label, maxItems) {
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { ok: false, error: `${label} cannot be empty. Enter positive integers separated by commas or spaces.` };
    }
    const tokens = String(raw)
      .trim()
      .split(/[\s,]+/)
      .filter((t) => t.length > 0);

    if (tokens.length === 0) {
      return { ok: false, error: `${label} cannot be empty.` };
    }
    if (tokens.length > maxItems) {
      return { ok: false, error: `Please enter at most ${maxItems} values for ${label}.` };
    }

    const values = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (!/^-?\d+$/.test(token)) {
        return { ok: false, error: `${label}: "${token}" at position ${i + 1} is not a valid integer.` };
      }
      const num = Number(token);
      if (num < 1 || num > 100000) {
        return { ok: false, error: `${label}: value ${num} at position ${i + 1} must be between 1 and 100000.` };
      }
      values.push(num);
    }

    return { ok: true, values };
  }

  function cloneBlocks(blocks) {
    return blocks.map((b) => ({
      id: b.id,
      index: b.index,
      originalSize: b.originalSize,
      remainingSize: b.remainingSize,
      allocations: b.allocations.map((a) => ({ ...a }))
    }));
  }

  function simulateMemory({ algorithm, blocksInput, processesInput, mode = 'fixed' }) {
    const validAlgorithms = ['first_fit', 'best_fit', 'worst_fit'];
    if (!validAlgorithms.includes(algorithm)) {
      return { ok: false, error: `Unknown memory allocation algorithm: ${algorithm}.` };
    }
    if (mode !== 'fixed' && mode !== 'split') {
      return { ok: false, error: `Unknown partition mode: ${mode}.` };
    }

    const blocksRes = parsePositiveList(blocksInput, 'Memory Block Sizes', 15);
    if (!blocksRes.ok) return blocksRes;

    const procsRes = parsePositiveList(processesInput, 'Process Sizes', 15);
    if (!procsRes.ok) return procsRes;

    const blocks = blocksRes.values.map((size, idx) => ({
      id: `B${idx + 1}`,
      index: idx,
      originalSize: size,
      remainingSize: size,
      allocations: []
    }));

    const processes = procsRes.values.map((size, idx) => ({
      pid: `P${idx + 1}`,
      index: idx,
      size
    }));

    const allocations = [];
    const unallocated = [];
    const steps = [];

    const modeLabel = mode === 'fixed'
      ? 'Fixed partitions (one process per block)'
      : 'Dynamic splitting (remaining block space stays available)';

    steps.push({
      stepNumber: 0,
      processIndex: -1,
      currentProcess: null,
      selectedBlockId: null,
      blocks: cloneBlocks(blocks),
      allocations: [],
      unallocated: [],
      explanation: `Initial state: ${blocks.length} free memory block(s). Mode: ${modeLabel}.`
    });

    for (let i = 0; i < processes.length; i++) {
      const proc = processes[i];
      const candidates = blocks.filter((b) => {
        const hasRoom = b.remainingSize >= proc.size;
        return mode === 'fixed' ? hasRoom && b.allocations.length === 0 : hasRoom;
      });

      let chosen = null;
      if (candidates.length > 0) {
        if (algorithm === 'first_fit') {
          chosen = candidates[0];
        } else if (algorithm === 'best_fit') {
          chosen = candidates.reduce((best, curr) =>
            curr.remainingSize < best.remainingSize ? curr : best
          );
        } else if (algorithm === 'worst_fit') {
          chosen = candidates.reduce((worst, curr) =>
            curr.remainingSize > worst.remainingSize ? curr : worst
          );
        }
      }

      if (chosen) {
        const beforeSpace = chosen.remainingSize;
        chosen.allocations.push({ pid: proc.pid, size: proc.size });
        chosen.remainingSize -= proc.size;

        allocations.push({
          pid: proc.pid,
          processSize: proc.size,
          blockId: chosen.id,
          blockSizeBefore: beforeSpace,
          remainingAfter: chosen.remainingSize,
          status: 'Allocated'
        });

        const candidateDesc = candidates
          .map((c) => `${c.id}(${c.remainingSize})`)
          .join(', ');
        const tieCandidates = candidates.filter((c) => c.remainingSize === beforeSpace);
        const tieNote = algorithm !== 'first_fit' && tieCandidates.length > 1
          ? ` Tie among [${tieCandidates.map((c) => c.id).join(', ')}] broken by earliest block index.`
          : '';

        steps.push({
          stepNumber: i + 1,
          processIndex: i,
          currentProcess: { ...proc },
          selectedBlockId: chosen.id,
          blocks: cloneBlocks(blocks),
          allocations: allocations.map((a) => ({ ...a })),
          unallocated: unallocated.map((u) => ({ ...u })),
          explanation: `${proc.pid} (size ${proc.size}): Eligible blocks [${candidateDesc}]. Selected ${chosen.id} (free ${beforeSpace}), leaving ${chosen.remainingSize} remaining.${tieNote}`
        });
      } else {
        unallocated.push({ pid: proc.pid, size: proc.size });
        allocations.push({
          pid: proc.pid,
          processSize: proc.size,
          blockId: null,
          blockSizeBefore: null,
          remainingAfter: null,
          status: 'Unallocated'
        });

        steps.push({
          stepNumber: i + 1,
          processIndex: i,
          currentProcess: { ...proc },
          selectedBlockId: null,
          blocks: cloneBlocks(blocks),
          allocations: allocations.map((a) => ({ ...a })),
          unallocated: unallocated.map((u) => ({ ...u })),
          explanation: `${proc.pid} (size ${proc.size}): No available block has at least ${proc.size} units free. ${proc.pid} remains unallocated.`
        });
      }
    }

    const totalBlockMemory = blocks.reduce((acc, b) => acc + b.originalSize, 0);
    const totalAllocatedMemory = allocations
      .filter((a) => a.status === 'Allocated')
      .reduce((acc, a) => acc + a.processSize, 0);
    const totalRemainingSpace = blocks.reduce((acc, b) => acc + b.remainingSize, 0);

    return {
      ok: true,
      algorithm,
      mode,
      blocks,
      processes,
      steps,
      final: {
        blocks: cloneBlocks(blocks),
        allocations,
        unallocated,
        allocatedCount: processes.length - unallocated.length,
        unallocatedCount: unallocated.length,
        totalBlockMemory,
        totalAllocatedMemory,
        totalRemainingSpace
      }
    };
  }

  const api = { simulateMemory, parsePositiveList };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.OSLab = root.OSLab || {};
  root.OSLab.memory = api;
})(typeof window !== 'undefined' ? window : globalThis);
