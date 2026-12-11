(function (root) {
  'use strict';

  function parseIntegerStrict(value, fieldName) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return { ok: false, error: `${fieldName} is required.` };
    }
    const str = String(value).trim();
    if (!/^-?\d+$/.test(str)) {
      return { ok: false, error: `${fieldName} must be a whole integer (received "${str}").` };
    }
    const num = Number(str);
    if (!Number.isSafeInteger(num)) {
      return { ok: false, error: `${fieldName} is out of safe integer range.` };
    }
    return { ok: true, value: num };
  }

  function validateCPUInput({ algorithm, processes, quantum }) {
    const validAlgorithms = ['fcfs', 'sjf', 'rr', 'priority'];
    if (!validAlgorithms.includes(algorithm)) {
      return { ok: false, error: `Unknown CPU scheduling algorithm: ${algorithm}.` };
    }
    if (!Array.isArray(processes) || processes.length === 0) {
      return { ok: false, error: 'Add at least one process to run the simulation.' };
    }
    if (processes.length > 20) {
      return { ok: false, error: 'Please keep the process count to 20 or fewer for clear visualization.' };
    }

    const seenIds = new Set();
    const normalized = [];

    for (let i = 0; i < processes.length; i++) {
      const row = processes[i];
      const rowLabel = `Row ${i + 1}`;
      const pid = String(row.pid || '').trim();
      if (!pid) {
        return { ok: false, error: `${rowLabel}: Process ID cannot be empty.` };
      }
      if (pid.length > 12) {
        return { ok: false, error: `${rowLabel}: Process ID "${pid}" must be 12 characters or fewer.` };
      }
      if (seenIds.has(pid)) {
        return { ok: false, error: `Duplicate Process ID "${pid}". Process IDs must be unique.` };
      }
      seenIds.add(pid);

      const atRes = parseIntegerStrict(row.arrival, `${pid} Arrival Time`);
      if (!atRes.ok) return atRes;
      if (atRes.value < 0 || atRes.value > 10000) {
        return { ok: false, error: `${pid}: Arrival Time must be between 0 and 10000.` };
      }

      const btRes = parseIntegerStrict(row.burst, `${pid} Burst Time`);
      if (!btRes.ok) return btRes;
      if (btRes.value < 1 || btRes.value > 10000) {
        return { ok: false, error: `${pid}: Burst Time must be a positive integer (1 to 10000).` };
      }

      let priorityVal = 0;
      if (algorithm === 'priority') {
        const prRes = parseIntegerStrict(row.priority, `${pid} Priority`);
        if (!prRes.ok) return prRes;
        if (prRes.value < 0 || prRes.value > 10000) {
          return { ok: false, error: `${pid}: Priority must be a non-negative integer (0 to 10000).` };
        }
        priorityVal = prRes.value;
      }

      normalized.push({
        pid,
        arrival: atRes.value,
        burst: btRes.value,
        priority: priorityVal,
        order: i
      });
    }

    let parsedQuantum = null;
    if (algorithm === 'rr') {
      const qRes = parseIntegerStrict(quantum, 'Time Quantum');
      if (!qRes.ok) return qRes;
      if (qRes.value < 1 || qRes.value > 1000) {
        return { ok: false, error: 'Time Quantum must be an integer between 1 and 1000.' };
      }
      parsedQuantum = qRes.value;
    }

    return { ok: true, processes: normalized, quantum: parsedQuantum };
  }

  function cloneMetrics(metricsMap, processes) {
    return processes.map((p) => {
      const m = metricsMap.get(p.pid);
      return {
        pid: p.pid,
        arrival: p.arrival,
        burst: p.burst,
        priority: p.priority,
        remaining: m ? m.remaining : p.burst,
        completion: m && m.completion !== null ? m.completion : null,
        turnaround: m && m.turnaround !== null ? m.turnaround : null,
        waiting: m && m.waiting !== null ? m.waiting : null
      };
    });
  }

  function computeAverages(metricsList) {
    const completed = metricsList.filter((m) => m.completion !== null);
    if (completed.length === 0) {
      return { avgTurnaround: null, avgWaiting: null, totalTime: 0, cpuUtilization: 0 };
    }
    const sumTat = completed.reduce((acc, m) => acc + m.turnaround, 0);
    const sumWt = completed.reduce((acc, m) => acc + m.waiting, 0);
    return {
      avgTurnaround: Number((sumTat / completed.length).toFixed(2)),
      avgWaiting: Number((sumWt / completed.length).toFixed(2))
    };
  }

  function simulateCPU(input) {
    const validation = validateCPUInput(input);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const { algorithm } = input;
    const processes = validation.processes;
    const quantum = validation.quantum;

    const metricsMap = new Map();
    processes.forEach((p) => {
      metricsMap.set(p.pid, {
        remaining: p.burst,
        completion: null,
        turnaround: null,
        waiting: null
      });
    });

    const gantt = [];
    const steps = [];
    let currentTime = 0;
    let busyTime = 0;

    if (algorithm === 'fcfs') {
      const sorted = [...processes].sort((a, b) => a.arrival - b.arrival || a.order - b.order);

      steps.push({
        stepNumber: 0,
        time: 0,
        activePid: null,
        readyQueue: sorted.filter((p) => p.arrival === 0).map((p) => p.pid),
        gantt: [],
        metrics: cloneMetrics(metricsMap, processes),
        explanation: 'Initial state at t = 0. Processes are ordered by arrival time (ties broken by input order).'
      });

      for (let i = 0; i < sorted.length; i++) {
        const proc = sorted[i];
        if (currentTime < proc.arrival) {
          const idleStart = currentTime;
          const idleEnd = proc.arrival;
          gantt.push({ pid: 'IDLE', start: idleStart, end: idleEnd, isIdle: true });
          currentTime = idleEnd;
          steps.push({
            stepNumber: steps.length,
            time: currentTime,
            activePid: 'IDLE',
            readyQueue: sorted.slice(i).filter((p) => p.arrival <= currentTime).map((p) => p.pid),
            gantt: gantt.map((g) => ({ ...g })),
            metrics: cloneMetrics(metricsMap, processes),
            explanation: `No process is ready at t = ${idleStart}. CPU stays IDLE until t = ${idleEnd} when ${proc.pid} arrives.`
          });
        }

        const start = currentTime;
        const end = start + proc.burst;
        const waitingDuringRun = sorted
          .slice(i + 1)
          .filter((p) => p.arrival <= start)
          .map((p) => p.pid);

        gantt.push({ pid: proc.pid, start, end, isIdle: false });
        busyTime += proc.burst;
        currentTime = end;

        const ct = end;
        const tat = ct - proc.arrival;
        const wt = tat - proc.burst;
        metricsMap.set(proc.pid, { remaining: 0, completion: ct, turnaround: tat, waiting: wt });

        const tieNote = i > 0 && sorted[i - 1].arrival === proc.arrival
          ? ' Selected ahead of later rows by input order tie-break.'
          : '';

        steps.push({
          stepNumber: steps.length,
          time: currentTime,
          activePid: proc.pid,
          readyQueue: waitingDuringRun,
          gantt: gantt.map((g) => ({ ...g })),
          metrics: cloneMetrics(metricsMap, processes),
          explanation: `Dispatch ${proc.pid} (AT=${proc.arrival}, BT=${proc.burst}) from t = ${start} to t = ${end}.${tieNote} Completion = ${ct}, TAT = ${tat}, WT = ${wt}.`
        });
      }
    } else if (algorithm === 'sjf' || algorithm === 'priority') {
      const isSJF = algorithm === 'sjf';
      const completed = new Set();

      steps.push({
        stepNumber: 0,
        time: 0,
        activePid: null,
        readyQueue: processes
          .filter((p) => p.arrival === 0)
          .sort((a, b) => (isSJF ? a.burst - b.burst : a.priority - b.priority) || a.arrival - b.arrival || a.order - b.order)
          .map((p) => p.pid),
        gantt: [],
        metrics: cloneMetrics(metricsMap, processes),
        explanation: isSJF
          ? 'Initial state at t = 0. Non-preemptive SJF selects the arrived process with the shortest burst time.'
          : 'Initial state at t = 0. Non-preemptive Priority selects the arrived process with the lowest priority number (higher priority).'
      });

      while (completed.size < processes.length) {
        let available = processes.filter((p) => !completed.has(p.pid) && p.arrival <= currentTime);

        if (available.length === 0) {
          const remainingProcs = processes.filter((p) => !completed.has(p.pid));
          const nextArrival = Math.min(...remainingProcs.map((p) => p.arrival));
          const idleStart = currentTime;
          gantt.push({ pid: 'IDLE', start: idleStart, end: nextArrival, isIdle: true });
          currentTime = nextArrival;
          available = processes.filter((p) => !completed.has(p.pid) && p.arrival <= currentTime);
          steps.push({
            stepNumber: steps.length,
            time: currentTime,
            activePid: 'IDLE',
            readyQueue: available
              .sort((a, b) => (isSJF ? a.burst - b.burst : a.priority - b.priority) || a.arrival - b.arrival || a.order - b.order)
              .map((p) => p.pid),
            gantt: gantt.map((g) => ({ ...g })),
            metrics: cloneMetrics(metricsMap, processes),
            explanation: `No process has arrived by t = ${idleStart}. CPU stays IDLE until t = ${nextArrival}.`
          });
        }

        available.sort((a, b) => {
          const primary = isSJF ? a.burst - b.burst : a.priority - b.priority;
          return primary || a.arrival - b.arrival || a.order - b.order;
        });

        const chosen = available[0];
        const queuedAfter = available.slice(1).map((p) => p.pid);
        const start = currentTime;
        const end = start + chosen.burst;

        gantt.push({ pid: chosen.pid, start, end, isIdle: false });
        busyTime += chosen.burst;
        currentTime = end;
        completed.add(chosen.pid);

        const ct = end;
        const tat = ct - chosen.arrival;
        const wt = tat - chosen.burst;
        metricsMap.set(chosen.pid, { remaining: 0, completion: ct, turnaround: tat, waiting: wt });

        const tied = available.filter((p) =>
          isSJF ? p.burst === chosen.burst : p.priority === chosen.priority
        );
        const tieNote = tied.length > 1
          ? ` Tie on ${isSJF ? 'burst' : 'priority'} among [${tied.map((p) => p.pid).join(', ')}] broken by earlier arrival / input order.`
          : '';
        const candidatesDesc = available
          .map((p) => `${p.pid}(${isSJF ? 'BT=' + p.burst : 'Pr=' + p.priority})`)
          .join(', ');

        steps.push({
          stepNumber: steps.length,
          time: currentTime,
          activePid: chosen.pid,
          readyQueue: queuedAfter,
          gantt: gantt.map((g) => ({ ...g })),
          metrics: cloneMetrics(metricsMap, processes),
          explanation: `Ready at t = ${start}: [${candidatesDesc}]. Selected ${chosen.pid} (${isSJF ? 'BT=' + chosen.burst : 'Priority=' + chosen.priority}) for t = ${start}..${end}.${tieNote} CT=${ct}, TAT=${tat}, WT=${wt}.`
        });
      }
    } else if (algorithm === 'rr') {
      const sortedByArrival = [...processes].sort((a, b) => a.arrival - b.arrival || a.order - b.order);
      const readyQueue = [];
      const inQueueOrDone = new Set();
      let arrivalCursor = 0;

      function enqueueArrived(upTo) {
        const newlyArrived = [];
        while (arrivalCursor < sortedByArrival.length && sortedByArrival[arrivalCursor].arrival <= upTo) {
          const p = sortedByArrival[arrivalCursor];
          if (!inQueueOrDone.has(p.pid)) {
            readyQueue.push(p);
            inQueueOrDone.add(p.pid);
            newlyArrived.push(p.pid);
          }
          arrivalCursor++;
        }
        return newlyArrived;
      }

      enqueueArrived(0);

      steps.push({
        stepNumber: 0,
        time: 0,
        activePid: null,
        readyQueue: readyQueue.map((p) => p.pid),
        gantt: [],
        metrics: cloneMetrics(metricsMap, processes),
        explanation: `Initial state at t = 0 with Time Quantum q = ${quantum}. Ready queue: [${readyQueue.map((p) => p.pid).join(', ') || 'empty'}].`
      });

      let completedCount = 0;
      while (completedCount < processes.length) {
        if (readyQueue.length === 0) {
          const nextProc = sortedByArrival[arrivalCursor];
          const idleStart = currentTime;
          const idleEnd = nextProc.arrival;
          gantt.push({ pid: 'IDLE', start: idleStart, end: idleEnd, isIdle: true });
          currentTime = idleEnd;
          const arrived = enqueueArrived(currentTime);
          steps.push({
            stepNumber: steps.length,
            time: currentTime,
            activePid: 'IDLE',
            readyQueue: readyQueue.map((p) => p.pid),
            gantt: gantt.map((g) => ({ ...g })),
            metrics: cloneMetrics(metricsMap, processes),
            explanation: `Ready queue empty at t = ${idleStart}. CPU stays IDLE until t = ${idleEnd} when [${arrived.join(', ')}] arrive.`
          });
          continue;
        }

        const proc = readyQueue.shift();
        const state = metricsMap.get(proc.pid);
        const slice = Math.min(quantum, state.remaining);
        const start = currentTime;
        const end = start + slice;

        gantt.push({ pid: proc.pid, start, end, isIdle: false });
        busyTime += slice;
        currentTime = end;
        state.remaining -= slice;

        const newlyArrived = enqueueArrived(currentTime);
        let outcomeText = '';

        if (state.remaining > 0) {
          readyQueue.push(proc);
          outcomeText = `${proc.pid} has ${state.remaining} unit(s) left and re-enters the back of the queue.`;
        } else {
          state.completion = end;
          state.turnaround = end - proc.arrival;
          state.waiting = state.turnaround - proc.burst;
          completedCount++;
          outcomeText = `${proc.pid} finishes at t = ${end} (TAT=${state.turnaround}, WT=${state.waiting}).`;
        }

        const arrivalNote = newlyArrived.length > 0
          ? ` Arrived during slice (queued first): [${newlyArrived.join(', ')}].`
          : '';

        steps.push({
          stepNumber: steps.length,
          time: currentTime,
          activePid: proc.pid,
          readyQueue: readyQueue.map((p) => p.pid),
          gantt: gantt.map((g) => ({ ...g })),
          metrics: cloneMetrics(metricsMap, processes),
          explanation: `Run ${proc.pid} for ${slice} unit(s) (t = ${start}..${end}).${arrivalNote} ${outcomeText}`
        });
      }
    }

    const finalMetrics = cloneMetrics(metricsMap, processes);
    const avgs = computeAverages(finalMetrics);
    const totalTime = gantt.length > 0 ? gantt[gantt.length - 1].end : 0;
    const cpuUtilization = totalTime > 0 ? Number(((busyTime / totalTime) * 100).toFixed(1)) : 0;

    return {
      ok: true,
      algorithm,
      quantum,
      steps,
      final: {
        gantt,
        metrics: finalMetrics,
        avgTurnaround: avgs.avgTurnaround,
        avgWaiting: avgs.avgWaiting,
        totalTime,
        cpuUtilization
      }
    };
  }

  const api = { simulateCPU, validateCPUInput };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.OSLab = root.OSLab || {};
  root.OSLab.cpu = api;
})(typeof window !== 'undefined' ? window : globalThis);
