(function (root) {
  'use strict';

  function mountBankerView(container, meta) {
    const { simulateBanker } = root.OSLab.banker;
    const { createStepper, escapeHtml } = root.OSLab.ui.stepper;

    const initialPreset = meta.presets[0];
    let procCount = initialPreset.allocation.length;
    let resCount = initialPreset.available.length;
    let allocation = initialPreset.allocation.map((r) => [...r]);
    let max = initialPreset.max.map((r) => [...r]);
    let available = [...initialPreset.available];
    let activeStepper = null;

    container.innerHTML = `
      <section class="panel" aria-labelledby="banker-input-heading">
        <h2 id="banker-input-heading">Inputs</h2>
        <div class="preset-row">
          <span class="preset-label">Sample inputs:</span>
          ${meta.presets
            .map((preset, idx) => `<button type="button" class="btn btn-sm" data-preset="${idx}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>

        <div class="field-grid">
          <div class="field">
            <label for="banker-procs">Processes (1–10)</label>
            <input id="banker-procs" type="number" min="1" max="10" step="1" value="${procCount}">
          </div>
          <div class="field">
            <label for="banker-res">Resource Types (1–8)</label>
            <input id="banker-res" type="number" min="1" max="8" step="1" value="${resCount}">
          </div>
          <div class="field" style="justify-content: flex-end;">
            <button type="button" class="btn" id="banker-resize-btn">Resize Matrices</button>
          </div>
        </div>

        <div id="banker-matrices-mount"></div>

        <div class="action-bar">
          <button type="button" class="btn btn-primary" id="banker-run-btn">Run Safety Check</button>
          <button type="button" class="btn" id="banker-step-btn">Step Through</button>
          <button type="button" class="btn btn-ghost" id="banker-reset-btn">Try Another Input</button>
        </div>

        <div id="banker-error" class="error-banner" role="alert" hidden></div>
      </section>

      <section id="banker-output-panel" class="panel" aria-labelledby="banker-output-heading" hidden>
        <h2 id="banker-output-heading">Need Matrix &amp; Safety Trace</h2>
        <div id="banker-stepper-mount"></div>
        <div id="banker-stage-mount"></div>
      </section>
    `;

    const procsInput = container.querySelector('#banker-procs');
    const resInput = container.querySelector('#banker-res');
    const matricesMount = container.querySelector('#banker-matrices-mount');
    const errorEl = container.querySelector('#banker-error');
    const outputPanel = container.querySelector('#banker-output-panel');
    const stepperMount = container.querySelector('#banker-stepper-mount');
    const stageMount = container.querySelector('#banker-stage-mount');

    function syncMatricesFromDom() {
      for (let i = 0; i < procCount; i++) {
        for (let j = 0; j < resCount; j++) {
          const aEl = matricesMount.querySelector(`[data-matrix="alloc"][data-r="${i}"][data-c="${j}"]`);
          const mEl = matricesMount.querySelector(`[data-matrix="max"][data-r="${i}"][data-c="${j}"]`);
          if (aEl) allocation[i][j] = aEl.value;
          if (mEl) max[i][j] = mEl.value;
        }
      }
      for (let j = 0; j < resCount; j++) {
        const avEl = matricesMount.querySelector(`[data-matrix="avail"][data-c="${j}"]`);
        if (avEl) available[j] = avEl.value;
      }
    }

    function renderMatrices() {
      const resourceHeaders = Array.from({ length: resCount }, (_, j) => `<th class="center">R${j}</th>`).join('');

      function buildMatrixTable(matrixKey, title, data) {
        return `
          <div>
            <h3 class="sub-section-title" style="margin-top: 0;">${title}</h3>
            <div class="table-wrap">
              <table class="lab-table">
                <thead>
                  <tr>
                    <th>Process</th>
                    ${resourceHeaders}
                  </tr>
                </thead>
                <tbody>
                  ${data
                    .map((row, i) => `
                      <tr>
                        <td class="mono"><strong>P${i}</strong></td>
                        ${row
                          .map((val, j) => `
                            <td class="center">
                              <input class="matrix-cell-input" type="number" min="0" step="1"
                                aria-label="${title} P${i} R${j}"
                                data-matrix="${matrixKey}" data-r="${i}" data-c="${j}"
                                value="${escapeHtml(val)}">
                            </td>
                          `)
                          .join('')}
                      </tr>
                    `)
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }

      matricesMount.innerHTML = `
        <div class="matrix-grid">
          ${buildMatrixTable('alloc', 'Allocation Matrix', allocation)}
          ${buildMatrixTable('max', 'Maximum Demand Matrix', max)}
        </div>
        <div>
          <h3 class="sub-section-title" style="margin-top: 0;">Available Resources Vector</h3>
          <div class="table-wrap">
            <table class="lab-table">
              <thead>
                <tr>${resourceHeaders}</tr>
              </thead>
              <tbody>
                <tr>
                  ${available
                    .map((val, j) => `
                      <td class="center">
                        <input class="matrix-cell-input" type="number" min="0" step="1"
                          aria-label="Available R${j}"
                          data-matrix="avail" data-c="${j}"
                          value="${escapeHtml(val)}">
                      </td>
                    `)
                    .join('')}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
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
      syncMatricesFromDom();
      clearOutput();

      const res = simulateBanker({ allocation, max, available });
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
          const resourceHeaders = Array.from({ length: res.resourceCount }, (_, j) => `<th class="num">R${j}</th>`).join('');

          const verdictHtml = isFinal
            ? (res.final.isSafe
                ? `<div class="verdict-banner is-safe">SAFE STATE — Safe Sequence: <span class="mono">${res.final.safeSequence.join(' -> ')}</span></div>`
                : `<div class="verdict-banner is-unsafe">UNSAFE STATE — No full safe sequence exists. Unfinished processes: <span class="mono">${res.final.blockedProcesses.join(', ')}</span></div>`)
            : '';

          const seqHtml = step.safeSequence.length === 0
            ? '<span class="field-hint">None yet</span>'
            : step.safeSequence.map((pid) => `<span class="pill pill-ok">${escapeHtml(pid)}</span>`).join('');

          const workHtml = step.work
            .map((w, j) => `<span class="pill">R${j}: ${w}</span>`)
            .join('');

          stageMount.innerHTML = `
            ${verdictHtml}

            <div class="queue-strip">
              <span class="queue-title">Current Work Vector:</span>
              ${workHtml}
            </div>

            <div class="queue-strip">
              <span class="queue-title">Safe Sequence So Far:</span>
              ${seqHtml}
            </div>

            <h3 class="sub-section-title">Need Matrix (Max - Allocation) &amp; Process Finish Status</h3>
            <div class="table-wrap">
              <table class="lab-table">
                <thead>
                  <tr>
                    <th>Process</th>
                    ${resourceHeaders}
                    <th>Finish Status</th>
                    <th>Check at Current Step</th>
                  </tr>
                </thead>
                <tbody>
                  ${res.need
                    .map((needRow, i) => {
                      const isTested = step.testedProcess === i;
                      const finished = step.finish[i];
                      let checkLabel = '—';
                      if (isTested) {
                        checkLabel = step.passed
                          ? '<span class="pill pill-ok">Need <= Work (Runs)</span>'
                          : '<span class="pill pill-accent">Need > Work (Waits)</span>';
                      }
                      return `
                        <tr class="${isTested ? 'row-highlight' : ''}">
                          <td class="mono"><strong>P${i}</strong></td>
                          ${needRow.map((val) => `<td class="num">${val}</td>`).join('')}
                          <td>
                            <span class="pill ${finished ? 'pill-ok' : 'pill-warn'}">${finished ? 'Finished (true)' : 'Pending (false)'}</span>
                          </td>
                          <td>${checkLabel}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
        }
      });
    }

    container.querySelector('#banker-resize-btn').addEventListener('click', () => {
      syncMatricesFromDom();
      const newP = Number(procsInput.value);
      const newR = Number(resInput.value);
      if (!Number.isInteger(newP) || newP < 1 || newP > 10) {
        errorEl.textContent = 'Number of processes must be an integer between 1 and 10.';
        errorEl.hidden = false;
        return;
      }
      if (!Number.isInteger(newR) || newR < 1 || newR > 8) {
        errorEl.textContent = 'Number of resource types must be an integer between 1 and 8.';
        errorEl.hidden = false;
        return;
      }
      errorEl.hidden = true;

      const nextAlloc = Array.from({ length: newP }, (_, i) =>
        Array.from({ length: newR }, (__, j) => (allocation[i] && allocation[i][j] !== undefined ? allocation[i][j] : 0))
      );
      const nextMax = Array.from({ length: newP }, (_, i) =>
        Array.from({ length: newR }, (__, j) => (max[i] && max[i][j] !== undefined ? max[i][j] : 0))
      );
      const nextAvail = Array.from({ length: newR }, (_, j) => (available[j] !== undefined ? available[j] : 0));

      procCount = newP;
      resCount = newR;
      allocation = nextAlloc;
      max = nextMax;
      available = nextAvail;
      renderMatrices();
      clearOutput();
    });

    container.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = meta.presets[Number(btn.getAttribute('data-preset'))];
        procCount = preset.allocation.length;
        resCount = preset.available.length;
        allocation = preset.allocation.map((r) => [...r]);
        max = preset.max.map((r) => [...r]);
        available = [...preset.available];
        procsInput.value = procCount;
        resInput.value = resCount;
        renderMatrices();
        clearOutput();
      });
    });

    container.querySelector('#banker-run-btn').addEventListener('click', () => execute(true));
    container.querySelector('#banker-step-btn').addEventListener('click', () => execute(false));
    container.querySelector('#banker-reset-btn').addEventListener('click', () => {
      clearOutput();
      const firstCell = matricesMount.querySelector('input');
      if (firstCell) firstCell.focus();
    });

    renderMatrices();

    return {
      destroy() {
        if (activeStepper) activeStepper.destroy();
      }
    };
  }

  root.OSLab = root.OSLab || {};
  root.OSLab.ui = root.OSLab.ui || {};
  root.OSLab.ui.bankerView = { mountBankerView };
})(window);
