(function (root) {
  'use strict';

  function mountMemoryView(container, meta) {
    const { simulateMemory } = root.OSLab.memory;
    const { createStepper, escapeHtml } = root.OSLab.ui.stepper;

    const initialPreset = meta.presets[0];
    let activeStepper = null;

    container.innerHTML = `
      <section class="panel" aria-labelledby="mem-input-heading">
        <h2 id="mem-input-heading">Inputs</h2>
        <div class="preset-row">
          <span class="preset-label">Sample inputs:</span>
          ${meta.presets
            .map((preset, idx) => `<button type="button" class="btn btn-sm" data-preset="${idx}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>

        <div class="field-grid">
          <div class="field">
            <label for="mem-blocks-input">Memory Block Sizes</label>
            <input id="mem-blocks-input" type="text" value="${escapeHtml(initialPreset.blocksInput)}">
            <span class="field-hint">Positive integers separated by commas or spaces (max 15 blocks).</span>
          </div>
          <div class="field">
            <label for="mem-procs-input">Process Sizes</label>
            <input id="mem-procs-input" type="text" value="${escapeHtml(initialPreset.processesInput)}">
            <span class="field-hint">Positive integers separated by commas or spaces (assigned P1, P2, ...).</span>
          </div>
        </div>

        <div class="field" style="margin-bottom: 0.75rem;">
          <label>Partition Mode</label>
          <div class="radio-group">
            <label class="radio-option">
              <input type="radio" name="mem-mode" value="fixed" ${initialPreset.mode !== 'split' ? 'checked' : ''}>
              Fixed Partitions (one process per block; leftover space is internal fragmentation)
            </label>
            <label class="radio-option">
              <input type="radio" name="mem-mode" value="split" ${initialPreset.mode === 'split' ? 'checked' : ''}>
              Dynamic Splitting (remaining space stays available for later processes)
            </label>
          </div>
        </div>

        <div class="action-bar">
          <button type="button" class="btn btn-primary" id="mem-run-btn">Run Simulation</button>
          <button type="button" class="btn" id="mem-step-btn">Step Through</button>
          <button type="button" class="btn btn-ghost" id="mem-reset-btn">Try Another Input</button>
        </div>

        <div id="mem-error" class="error-banner" role="alert" hidden></div>
      </section>

      <section id="mem-output-panel" class="panel" aria-labelledby="mem-output-heading" hidden>
        <h2 id="mem-output-heading">Execution &amp; Results</h2>
        <div id="mem-stepper-mount"></div>
        <div id="mem-stage-mount"></div>
      </section>
    `;

    const blocksInput = container.querySelector('#mem-blocks-input');
    const procsInput = container.querySelector('#mem-procs-input');
    const errorEl = container.querySelector('#mem-error');
    const outputPanel = container.querySelector('#mem-output-panel');
    const stepperMount = container.querySelector('#mem-stepper-mount');
    const stageMount = container.querySelector('#mem-stage-mount');

    function getSelectedMode() {
      const checked = container.querySelector('input[name="mem-mode"]:checked');
      return checked ? checked.value : 'fixed';
    }

    function setSelectedMode(mode) {
      const target = container.querySelector(`input[name="mem-mode"][value="${mode}"]`);
      if (target) target.checked = true;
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
      clearOutput();
      const res = simulateMemory({
        algorithm: meta.algoKey,
        blocksInput: blocksInput.value,
        processesInput: procsInput.value,
        mode: getSelectedMode()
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
        onRenderStep(step) {
          const totalBlockMem = step.blocks.reduce((a, b) => a + b.originalSize, 0);
          const remainingMem = step.blocks.reduce((a, b) => a + b.remainingSize, 0);
          const allocatedCount = step.allocations.filter((a) => a.status === 'Allocated').length;

          const blocksHtml = step.blocks
            .map((b) => {
              const used = b.originalSize - b.remainingSize;
              const usedPct = Math.round((used / b.originalSize) * 100);
              const isSelected = b.id === step.selectedBlockId;
              const assignedText = b.allocations.length === 0
                ? 'Free'
                : b.allocations.map((a) => `${a.pid} (${a.size})`).join(', ');
              return `
                <div class="mem-block-card ${isSelected ? 'is-selected' : ''}">
                  <div class="mem-block-head">
                    <span>Block ${escapeHtml(b.id)}</span>
                    <span>${b.originalSize} total</span>
                  </div>
                  <div class="mem-bar" aria-hidden="true">
                    <div class="mem-bar-used" style="width: ${usedPct}%"></div>
                  </div>
                  <div class="mem-block-detail">
                    <span>Assigned: <strong>${escapeHtml(assignedText)}</strong></span>
                    <span class="mono">Remaining: ${b.remainingSize}</span>
                  </div>
                </div>
              `;
            })
            .join('');

          const unallocatedHtml = step.unallocated.length === 0
            ? '<span class="pill pill-ok">None unallocated so far</span>'
            : step.unallocated
                .map((u) => `<span class="pill pill-accent">${escapeHtml(u.pid)} (size ${u.size})</span>`)
                .join('');

          stageMount.innerHTML = `
            <div class="stat-strip">
              <div class="stat-card">
                <span class="stat-label">Processes Checked</span>
                <span class="stat-value">${step.allocations.length} / ${res.processes.length}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Allocated</span>
                <span class="stat-value">${allocatedCount}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Unallocated</span>
                <span class="stat-value">${step.unallocated.length}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Total Remaining Space</span>
                <span class="stat-value">${remainingMem} / ${totalBlockMem}</span>
              </div>
            </div>

            <h3 class="sub-section-title">Memory Partitions</h3>
            <div class="memory-blocks-grid">${blocksHtml}</div>

            <div class="queue-strip">
              <span class="queue-title">Unallocated Processes:</span>
              ${unallocatedHtml}
            </div>

            <h3 class="sub-section-title">Allocation Log</h3>
            ${step.allocations.length === 0
              ? '<p class="field-hint">Step forward to watch each process seek a memory block.</p>'
              : `
                <div class="table-wrap">
                  <table class="lab-table">
                    <thead>
                      <tr>
                        <th>Process</th>
                        <th class="num">Process Size</th>
                        <th>Assigned Block</th>
                        <th class="num">Block Space Before</th>
                        <th class="num">Remaining Space After</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${step.allocations
                        .map((a, idx) => `
                          <tr class="${idx === step.allocations.length - 1 ? 'row-highlight' : ''}">
                            <td class="mono"><strong>${escapeHtml(a.pid)}</strong></td>
                            <td class="num">${a.processSize}</td>
                            <td class="mono">${a.blockId ? escapeHtml(a.blockId) : '—'}</td>
                            <td class="num">${a.blockSizeBefore !== null ? a.blockSizeBefore : '—'}</td>
                            <td class="num">${a.remainingAfter !== null ? a.remainingAfter : '—'}</td>
                            <td>
                              <span class="pill ${a.status === 'Allocated' ? 'pill-ok' : 'pill-accent'}">${a.status}</span>
                            </td>
                          </tr>
                        `)
                        .join('')}
                    </tbody>
                  </table>
                </div>
              `}
          `;
        }
      });
    }

    container.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = meta.presets[Number(btn.getAttribute('data-preset'))];
        blocksInput.value = preset.blocksInput;
        procsInput.value = preset.processesInput;
        setSelectedMode(preset.mode || 'fixed');
        clearOutput();
      });
    });

    container.querySelector('#mem-run-btn').addEventListener('click', () => execute(true));
    container.querySelector('#mem-step-btn').addEventListener('click', () => execute(false));
    container.querySelector('#mem-reset-btn').addEventListener('click', () => {
      clearOutput();
      blocksInput.focus();
    });

    return {
      destroy() {
        if (activeStepper) activeStepper.destroy();
      }
    };
  }

  root.OSLab = root.OSLab || {};
  root.OSLab.ui = root.OSLab.ui || {};
  root.OSLab.ui.memoryView = { mountMemoryView };
})(window);
