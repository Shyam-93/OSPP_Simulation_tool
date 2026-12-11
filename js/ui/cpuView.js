(function (root) {
  'use strict';

  function mountCPUView(container, meta) {
    const { simulateCPU } = root.OSLab.cpu;
    const { createStepper, escapeHtml } = root.OSLab.ui.stepper;

    const showPriority = meta.algoKey === 'priority';
    const showQuantum = meta.algoKey === 'rr';

    let rows = meta.presets[0].processes.map((p) => ({ ...p }));
    let quantumVal = String(meta.presets[0].quantum || 2);
    let activeStepper = null;

    container.innerHTML = `
      <section class="panel" aria-labelledby="cpu-input-heading">
        <h2 id="cpu-input-heading">Inputs</h2>
        <div class="preset-row">
          <span class="preset-label">Sample inputs:</span>
          ${meta.presets
            .map((preset, idx) => `<button type="button" class="btn btn-sm" data-preset="${idx}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>

        ${showQuantum ? `
          <div class="field-grid">
            <div class="field">
              <label for="cpu-quantum">Time Quantum (q)</label>
              <input id="cpu-quantum" type="number" min="1" max="1000" step="1" value="${escapeHtml(quantumVal)}">
              <span class="field-hint">Positive integer time slice allocated per turn.</span>
            </div>
          </div>
        ` : ''}

        <div class="table-wrap">
          <table class="lab-table">
            <thead>
              <tr>
                <th>Process ID</th>
                <th>Arrival Time</th>
                <th>Burst Time</th>
                ${showPriority ? '<th>Priority (lower = higher)</th>' : ''}
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="cpu-rows-body"></tbody>
          </table>
        </div>

        <div class="action-bar">
          <button type="button" class="btn btn-sm" id="cpu-add-row">Add Process</button>
          <button type="button" class="btn btn-primary" id="cpu-run-btn">Run Simulation</button>
          <button type="button" class="btn" id="cpu-step-btn">Step Through</button>
          <button type="button" class="btn btn-ghost" id="cpu-reset-btn">Try Another Input</button>
        </div>

        <div id="cpu-error" class="error-banner" role="alert" hidden></div>
      </section>

      <section id="cpu-output-panel" class="panel" aria-labelledby="cpu-output-heading" hidden>
        <h2 id="cpu-output-heading">Execution &amp; Results</h2>
        <div id="cpu-stepper-mount"></div>
        <div id="cpu-stage-mount"></div>
      </section>
    `;

    const tbody = container.querySelector('#cpu-rows-body');
    const errorEl = container.querySelector('#cpu-error');
    const outputPanel = container.querySelector('#cpu-output-panel');
    const stepperMount = container.querySelector('#cpu-stepper-mount');
    const stageMount = container.querySelector('#cpu-stage-mount');
    const quantumInput = container.querySelector('#cpu-quantum');

    function syncRowsFromDom() {
      const trs = Array.from(tbody.querySelectorAll('tr'));
      rows = trs.map((tr) => ({
        pid: tr.querySelector('[data-col="pid"]').value,
        arrival: tr.querySelector('[data-col="arrival"]').value,
        burst: tr.querySelector('[data-col="burst"]').value,
        priority: showPriority ? tr.querySelector('[data-col="priority"]').value : 0
      }));
      if (quantumInput) quantumVal = quantumInput.value;
    }

    function renderInputRows() {
      tbody.innerHTML = rows
        .map(
          (row, idx) => `
          <tr>
            <td>
              <input class="table-input" type="text" aria-label="Process ID row ${idx + 1}" data-col="pid" value="${escapeHtml(row.pid)}">
            </td>
            <td>
              <input class="table-input" type="number" min="0" step="1" aria-label="Arrival time row ${idx + 1}" data-col="arrival" value="${escapeHtml(row.arrival)}">
            </td>
            <td>
              <input class="table-input" type="number" min="1" step="1" aria-label="Burst time row ${idx + 1}" data-col="burst" value="${escapeHtml(row.burst)}">
            </td>
            ${showPriority ? `
              <td>
                <input class="table-input" type="number" min="0" step="1" aria-label="Priority row ${idx + 1}" data-col="priority" value="${escapeHtml(row.priority)}">
              </td>
            ` : ''}
            <td>
              <button type="button" class="btn btn-sm btn-ghost" data-remove="${idx}" ${rows.length <= 1 ? 'disabled' : ''}>Remove</button>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('[data-remove]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncRowsFromDom();
          const idx = Number(btn.getAttribute('data-remove'));
          if (rows.length > 1) {
            rows.splice(idx, 1);
            renderInputRows();
          }
        });
      });
    }

    function clearOutput() {
      if (activeStepper) {
        activeStepper.destroy();
        activeStepper = null;
      }
      errorEl.hidden = true;
      errorEl.textContent = '';
      outputPanel.hidden = true;
      stepperMount.innerHTML = '';
      stageMount.innerHTML = '';
    }

    function execute(startAtEnd) {
      syncRowsFromDom();
      clearOutput();

      const res = simulateCPU({
        algorithm: meta.algoKey,
        processes: rows,
        quantum: showQuantum ? quantumVal : 1
      });

      if (!res.ok) {
        errorEl.textContent = res.error;
        errorEl.hidden = false;
        return;
      }

      outputPanel.hidden = false;
      activeStepper = createStepper({
        container: stepperMount,
        steps: res.steps,
        startAtEnd,
        onRenderStep(step, stepIdx, lastIdx) {
          const isFinal = stepIdx === lastIdx;
          const totalDuration = Math.max(1, step.gantt.length > 0 ? step.gantt[step.gantt.length - 1].end : 1);

          const ganttHtml = step.gantt.length === 0
            ? '<p class="field-hint">No CPU slices executed yet at t = 0.</p>'
            : `<div class="gantt-track">
                ${step.gantt
                  .map((seg, i) => {
                    const widthPct = Math.max(8, ((seg.end - seg.start) / totalDuration) * 100);
                    const isLastAdded = i === step.gantt.length - 1;
                    return `
                      <div class="gantt-block ${seg.isIdle ? 'is-idle' : ''} ${isLastAdded ? 'is-active' : ''}" style="flex: ${seg.end - seg.start} 0 ${widthPct.toFixed(1)}%;">
                        <span class="gantt-pid">${escapeHtml(seg.pid)}</span>
                        <span class="gantt-times"><span>${seg.start}</span><span>${seg.end}</span></span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`;

          const queueHtml = step.readyQueue.length === 0
            ? '<span class="field-hint">Empty</span>'
            : step.readyQueue.map((pid) => `<span class="pill">${escapeHtml(pid)}</span>`).join('');

          const completedCount = step.metrics.filter((m) => m.completion !== null).length;
          const doneList = step.metrics.filter((m) => m.completion !== null);
          const avgTat = doneList.length > 0
            ? (doneList.reduce((a, b) => a + b.turnaround, 0) / doneList.length).toFixed(2)
            : '—';
          const avgWt = doneList.length > 0
            ? (doneList.reduce((a, b) => a + b.waiting, 0) / doneList.length).toFixed(2)
            : '—';

          stageMount.innerHTML = `
            <div class="stat-strip">
              <div class="stat-card">
                <span class="stat-label">Clock Time</span>
                <span class="stat-value">${step.time}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Active CPU</span>
                <span class="stat-value">${step.activePid ? escapeHtml(step.activePid) : '—'}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Completed</span>
                <span class="stat-value">${completedCount} / ${step.metrics.length}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">${isFinal ? 'Final Avg TAT' : 'Completed Avg TAT'}</span>
                <span class="stat-value">${avgTat}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">${isFinal ? 'Final Avg WT' : 'Completed Avg WT'}</span>
                <span class="stat-value">${avgWt}</span>
              </div>
            </div>

            <div class="queue-strip">
              <span class="queue-title">Ready Queue:</span>
              ${queueHtml}
            </div>

            <h3 class="sub-section-title">Gantt Chart Timeline</h3>
            <div class="gantt-wrap">${ganttHtml}</div>

            <h3 class="sub-section-title">Process Metrics</h3>
            <div class="table-wrap">
              <table class="lab-table">
                <thead>
                  <tr>
                    <th>PID</th>
                    <th class="num">Arrival (AT)</th>
                    <th class="num">Burst (BT)</th>
                    ${showPriority ? '<th class="num">Priority</th>' : ''}
                    <th class="num">Remaining</th>
                    <th class="num">Completion (CT)</th>
                    <th class="num">Turnaround (CT - AT)</th>
                    <th class="num">Waiting (TAT - BT)</th>
                  </tr>
                </thead>
                <tbody>
                  ${step.metrics
                    .map((m) => `
                      <tr class="${m.pid === step.activePid ? 'row-highlight' : ''}">
                        <td class="mono"><strong>${escapeHtml(m.pid)}</strong></td>
                        <td class="num">${m.arrival}</td>
                        <td class="num">${m.burst}</td>
                        ${showPriority ? `<td class="num">${m.priority}</td>` : ''}
                        <td class="num">${m.remaining}</td>
                        <td class="num">${m.completion !== null ? m.completion : '—'}</td>
                        <td class="num">${m.turnaround !== null ? m.turnaround : '—'}</td>
                        <td class="num">${m.waiting !== null ? m.waiting : '—'}</td>
                      </tr>
                    `)
                    .join('')}
                </tbody>
                ${isFinal ? `
                  <tfoot>
                    <tr>
                      <td colspan="${showPriority ? 6 : 5}">Averages (${res.final.totalTime} total time units, ${res.final.cpuUtilization}% CPU utilization)</td>
                      <td class="num">${res.final.avgTurnaround}</td>
                      <td class="num">${res.final.avgWaiting}</td>
                    </tr>
                  </tfoot>
                ` : ''}
              </table>
            </div>
          `;
        }
      });
    }

    container.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = meta.presets[Number(btn.getAttribute('data-preset'))];
        rows = preset.processes.map((p) => ({ ...p }));
        if (quantumInput) {
          quantumVal = String(preset.quantum || 2);
          quantumInput.value = quantumVal;
        }
        renderInputRows();
        clearOutput();
      });
    });

    container.querySelector('#cpu-add-row').addEventListener('click', () => {
      syncRowsFromDom();
      const nextNum = rows.length + 1;
      rows.push({
        pid: `P${nextNum}`,
        arrival: 0,
        burst: 3,
        priority: 1
      });
      renderInputRows();
    });

    container.querySelector('#cpu-run-btn').addEventListener('click', () => execute(true));
    container.querySelector('#cpu-step-btn').addEventListener('click', () => execute(false));
    container.querySelector('#cpu-reset-btn').addEventListener('click', () => {
      clearOutput();
      const firstInput = tbody.querySelector('input');
      if (firstInput) firstInput.focus();
    });

    renderInputRows();

    return {
      destroy() {
        if (activeStepper) activeStepper.destroy();
      }
    };
  }

  root.OSLab = root.OSLab || {};
  root.OSLab.ui = root.OSLab.ui || {};
  root.OSLab.ui.cpuView = { mountCPUView };
})(window);
