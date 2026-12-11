(function (root) {
  'use strict';

  function parseReferenceString(raw) {
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { ok: false, error: 'Reference string is required. Enter page numbers separated by commas or spaces.' };
    }
    const tokens = String(raw)
      .trim()
      .split(/[\s,]+/)
      .filter((t) => t.length > 0);

    if (tokens.length === 0) {
      return { ok: false, error: 'Reference string cannot be empty.' };
    }
    if (tokens.length > 50) {
      return { ok: false, error: 'Please enter 50 or fewer page references so the frame table remains readable.' };
    }

    const pages = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (!/^-?\d+$/.test(token)) {
        return { ok: false, error: `Invalid page number "${token}" at position ${i + 1}. Use non-negative integers only.` };
      }
      const num = Number(token);
      if (num < 0 || num > 999) {
        return { ok: false, error: `Page number ${num} at position ${i + 1} must be between 0 and 999.` };
      }
      pages.push(num);
    }

    return { ok: true, pages };
  }

  function parseFrameCount(raw) {
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { ok: false, error: 'Frame count is required.' };
    }
    const str = String(raw).trim();
    if (!/^-?\d+$/.test(str)) {
      return { ok: false, error: `Frame count must be a whole integer (received "${str}").` };
    }
    const num = Number(str);
    if (num < 1 || num > 12) {
      return { ok: false, error: 'Frame count must be between 1 and 12.' };
    }
    return { ok: true, frameCount: num };
  }

  function simulatePage({ algorithm, referenceString, frameCount }) {
    if (algorithm !== 'fifo' && algorithm !== 'lru') {
      return { ok: false, error: `Unknown page replacement algorithm: ${algorithm}.` };
    }

    const refRes = parseReferenceString(referenceString);
    if (!refRes.ok) return refRes;

    const frameRes = parseFrameCount(frameCount);
    if (!frameRes.ok) return frameRes;

    const pages = refRes.pages;
    const capacity = frameRes.frameCount;
    const frames = Array(capacity).fill(null);
    const orderQueue = []; // FIFO arrival order or LRU recency order (oldest/least-recent at index 0)

    let faults = 0;
    let hits = 0;
    const steps = [];

    steps.push({
      stepNumber: 0,
      refIndex: -1,
      page: null,
      status: 'INIT',
      frames: [...frames],
      changedSlot: -1,
      evicted: null,
      orderQueue: [],
      faultsSoFar: 0,
      hitsSoFar: 0,
      explanation: `Initial state: ${capacity} empty frame(s). Ready to process ${pages.length} page reference(s) using ${algorithm.toUpperCase()}.`
    });

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const existingSlot = frames.indexOf(page);

      if (existingSlot !== -1) {
        hits++;
        if (algorithm === 'lru') {
          const pos = orderQueue.indexOf(page);
          if (pos !== -1) orderQueue.splice(pos, 1);
          orderQueue.push(page);
        }

        steps.push({
          stepNumber: i + 1,
          refIndex: i,
          page,
          status: 'HIT',
          frames: [...frames],
          changedSlot: existingSlot,
          evicted: null,
          orderQueue: [...orderQueue],
          faultsSoFar: faults,
          hitsSoFar: hits,
          explanation: `Reference ${page}: Page HIT in Frame ${existingSlot + 1}.${algorithm === 'lru' ? ` Moved ${page} to most-recently-used position.` : ' FIFO order unchanged.'}`
        });
      } else {
        faults++;
        const emptySlot = frames.indexOf(null);
        let changedSlot;
        let evicted = null;
        let detail;

        if (emptySlot !== -1) {
          frames[emptySlot] = page;
          orderQueue.push(page);
          changedSlot = emptySlot;
          detail = `Loaded into empty Frame ${emptySlot + 1}.`;
        } else {
          evicted = orderQueue.shift();
          changedSlot = frames.indexOf(evicted);
          frames[changedSlot] = page;
          orderQueue.push(page);
          detail = algorithm === 'fifo'
            ? `All frames full. Evicted oldest page ${evicted} from Frame ${changedSlot + 1} and loaded ${page}.`
            : `All frames full. Evicted least-recently-used page ${evicted} from Frame ${changedSlot + 1} and loaded ${page}.`;
        }

        steps.push({
          stepNumber: i + 1,
          refIndex: i,
          page,
          status: 'FAULT',
          frames: [...frames],
          changedSlot,
          evicted,
          orderQueue: [...orderQueue],
          faultsSoFar: faults,
          hitsSoFar: hits,
          explanation: `Reference ${page}: Page FAULT. ${detail}`
        });
      }
    }

    const totalReferences = pages.length;
    const faultRate = Number(((faults / totalReferences) * 100).toFixed(1));
    const hitRate = Number(((hits / totalReferences) * 100).toFixed(1));

    return {
      ok: true,
      algorithm,
      pages,
      frameCount: capacity,
      steps,
      final: {
        totalReferences,
        totalFaults: faults,
        totalHits: hits,
        faultRate,
        hitRate,
        frames: [...frames]
      }
    };
  }

  const api = { simulatePage, parseReferenceString, parseFrameCount };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.OSLab = root.OSLab || {};
  root.OSLab.page = api;
})(typeof window !== 'undefined' ? window : globalThis);
