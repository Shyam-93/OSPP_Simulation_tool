(function (root) {
  'use strict';

  function parseNonNegInt(value, label) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return { ok: false, error: `${label} is required.` };
    }
    const str = String(value).trim();
    if (!/^-?\d+$/.test(str)) {
      return { ok: false, error: `${label} must be a non-negative integer (received "${str}").` };
    }
    const num = Number(str);
    if (num < 0 || num > 10000) {
      return { ok: false, error: `${label} must be between 0 and 10000.` };
    }
    return { ok: true, value: num };
  }

  function validateBankerInput({ allocation, max, available }) {
    if (!Array.isArray(allocation) || !Array.isArray(max) || !Array.isArray(available)) {
      return { ok: false, error: 'Allocation, Maximum, and Available data are required.' };
    }
    const n = allocation.length;
    const m = available.length;

    if (n < 1 || n > 10) {
      return { ok: false, error: 'Number of processes must be between 1 and 10.' };
    }
    if (m < 1 || m > 8) {
      return { ok: false, error: 'Number of resource types must be between 1 and 8.' };
    }
    if (max.length !== n) {
      return { ok: false, error: 'Allocation and Maximum matrices must have the same number of process rows.' };
    }

    const normAlloc = [];
    const normMax = [];
    const normAvail = [];

    for (let j = 0; j < m; j++) {
      const avRes = parseNonNegInt(available[j], `Available R${j}`);
      if (!avRes.ok) return avRes;
      normAvail.push(avRes.value);
    }

    for (let i = 0; i < n; i++) {
      if (!Array.isArray(allocation[i]) || allocation[i].length !== m) {
        return { ok: false, error: `Allocation row P${i} must have ${m} resource value(s).` };
      }
      if (!Array.isArray(max[i]) || max[i].length !== m) {
        return { ok: false, error: `Maximum row P${i} must have ${m} resource value(s).` };
      }
      const aRow = [];
      const mRow = [];
      for (let j = 0; j < m; j++) {
        const aRes = parseNonNegInt(allocation[i][j], `Allocation[P${i}][R${j}]`);
        if (!aRes.ok) return aRes;
        const mRes = parseNonNegInt(max[i][j], `Max[P${i}][R${j}]`);
        if (!mRes.ok) return mRes;
        if (aRes.value > mRes.value) {
          return {
            ok: false,
            error: `P${i}, R${j}: Allocation (${aRes.value}) cannot exceed Maximum (${mRes.value}).`
          };
        }
        aRow.push(aRes.value);
        mRow.push(mRes.value);
      }
      normAlloc.push(aRow);
      normMax.push(mRow);
    }

    return { ok: true, allocation: normAlloc, max: normMax, available: normAvail };
  }

  function simulateBanker(input) {
    const val = validateBankerInput(input);
    if (!val.ok) return val;

    const { allocation, max, available } = val;
    const n = allocation.length;
    const m = available.length;

    const need = allocation.map((row, i) =>
      row.map((allocVal, j) => max[i][j] - allocVal)
    );

    const work = [...available];
    const finish = Array(n).fill(false);
    const safeSequence = [];
    const steps = [];

    steps.push({
      stepNumber: 0,
      testedProcess: null,
      passed: null,
      work: [...work],
      finish: [...finish],
      safeSequence: [],
      explanation: `Initial state: Computed Need = Max - Allocation. Work initialized to Available = [${work.join(', ')}]. Scan processes P0..P${n - 1} in ascending order.`
    });

    let progress = true;
    while (safeSequence.length < n && progress) {
      progress = false;
      for (let i = 0; i < n; i++) {
        if (finish[i]) continue;

        const canRun = need[i].every((needVal, j) => needVal <= work[j]);
        if (canRun) {
          const prevWork = [...work];
          for (let j = 0; j < m; j++) {
            work[j] += allocation[i][j];
          }
          finish[i] = true;
          safeSequence.push(`P${i}`);
          progress = true;

          steps.push({
            stepNumber: steps.length,
            testedProcess: i,
            passed: true,
            work: [...work],
            finish: [...finish],
            safeSequence: [...safeSequence],
            explanation: `Check P${i}: Need [${need[i].join(', ')}] <= Work [${prevWork.join(', ')}]. P${i} finishes and releases Allocation [${allocation[i].join(', ')}]. New Work = [${work.join(', ')}].`
          });
        } else {
          steps.push({
            stepNumber: steps.length,
            testedProcess: i,
            passed: false,
            work: [...work],
            finish: [...finish],
            safeSequence: [...safeSequence],
            explanation: `Check P${i}: Need [${need[i].join(', ')}] exceeds Work [${work.join(', ')}]. P${i} must wait.`
          });
        }
      }
    }

    const isSafe = safeSequence.length === n;
    const blockedProcesses = [];
    for (let i = 0; i < n; i++) {
      if (!finish[i]) blockedProcesses.push(`P${i}`);
    }

    return {
      ok: true,
      processCount: n,
      resourceCount: m,
      allocation,
      max,
      available,
      need,
      steps,
      final: {
        isSafe,
        safeSequence,
        blockedProcesses,
        finalWork: [...work]
      }
    };
  }

  const api = { simulateBanker, validateBankerInput };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.OSLab = root.OSLab || {};
  root.OSLab.banker = api;
})(typeof window !== 'undefined' ? window : globalThis);
