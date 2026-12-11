(function (root) {
  'use strict';

  function mountPageView(container, meta) {
    const { simulatePage } = root.OSLab.page;
    const { createStepper, escapeHtml } = root.OSLab.ui.stepper;

    const initialPreset = meta.presets[0];
    let activeStepper = null;

    container.innerHTML = `
      <section class="panel" aria-labelledby="page-input-heading">
        <h2 id="page-input-heading">Inputs</h2>
        <div class="preset-row">
          <span class="preset-label">Sample inputs:</span>
          ${meta.presets
            .map((preset, idx) => `<button type="button" class="btn btn-sm" data-preset="${idx}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>

        <div class="field-grid">
          <div class="field">
            <label for="page-ref-input">Reference String</label>
            <input id="page-ref-input" type="text" value="${escapeHtml(initialPreset.referenceString)}">
            <span class="field-hint">Non-negative integers separated by commas or spaces (max 50).</span>
          </div>
          <div class="field">
            <label for="page-frames-input">Number of Frames</label>
            <input id="page-frames-input" type="number" min="1" max="12" step="1" value="${escapeHtml(initialPreset.frameCount)}">
            <span class="field-hint">Integer between 1 and 12.</span>
          </div>
        </div>

        <div class="action-bar">
          <button type="button" class="btn btn-primary" id="page-run-btn">Run Simulation</button>
          <button type="button" class="btn" id="page-step-btn">Step Through</button>
          <button type="button" class="btn btn-ghost" id="page-reset-btn">Try Another Input</button>
        </div>

        <div id="page-error" class="error-banner" role="alert" hidden></div>
      </section>

      <section id="page-output-panel" class="panel" aria-labelledby="page-output-heading" hidden>
        <h2 id="page-output-heading">Execution &amp; Results</h2>
        <div id="page-stepper-mount"></div>
        <div id="page-stage-mount"></div>
      </section>
    `;

    const refInput = container.querySelector('#page-ref-input');
    const framesInput = container.querySelector('#page-frames-input');
    const errorEl = container.querySelector('#page-error');
    const outputPanel = container.querySelector('#page-output-panel');
    const stepperMount = container.querySelector('#page-stepper-mount');
    const stageMount = container.querySelector('#page-stage-mount');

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
      const res = simulatePage({
        algorithm: meta.algoKey,
        referenceString: refInput.value,
        frameCount: framesInput.value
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
          const processedCount = stepIdx;
          const faultPct = processedCount > 0 ? ((step.faultsSoFar / processedCount) * 100).toFixed(1) : '0.0';
          const hitPct = processedCount > 0 ? ((step.hitsSoFar / processedCount) * 100).toFixed(1) : '0.0';

          const refStripHtml = res.pages
            .map((p, idx) => {
              const s = res.steps[idx + 1];
              const isPast = idx < stepIdx - 1;
              const isCurrent = idx === stepIdx - 1;
              const isFuture = idx > stepIdx - 1;
              const tag = (isPast || isCurrent)
                ? `<span class="ref-tag ${s.status === 'HIT' ? 'hit' : 'fault'}">${s.status}</span>`
                : '<span class="ref-tag">—</span>';
              return `
                <div class="ref-token ${isCurrent ? 'is-current' : ''} ${isFuture ? 'is-future' : ''}">
                  <span class="ref-num">${p}</span>
                  ${tag}
                </div>
              `;
            })
            .join('');

          const orderLabel = meta.algoKey === 'fifo' ? 'FIFO Queue (Oldest -> Newest)' : 'Recency Order (LRU -> MRU)';
          const orderHtml = step.orderQueue.length === 0
            ? '<span class="field-hint">Empty</span>'
            : step.orderQueue
                .map((p, i) => `<span class="pill ${i === 0 ? 'pill-accent' : ''}">${p}${i === 0 ? ' (next out)' : ''}</span>`)
                .join('');

          const activeSteps = res.steps.slice(1, stepIdx + 1);
          const frameRowsHtml = Array.from({ length: res.frameCount }, (_, fIdx) => {
            const cells = activeSteps
              .map((s) => {
                const val = s.frames[fIdx];
                let cls = 'center';
                if (s.changedSlot === fIdx) {
                  cls += s.status === 'HIT' ? ' frame-cell-hit' : ' frame-cell-changed';
                }
                return `<td class="${cls}">${val !== null ? val : '—'}</td>`;
              })
              .join('');
            return `<tr><th>Frame ${fIdx + 1}</th>${cells}</tr>`;
          }).join('');

          stageMount.innerHTML = `
            <div class="stat-strip">
              <div class="stat-card">
                <span class="stat-label">${isFinal ? 'Total References' : 'Processed'}</span>
                <span class="stat-value">${processedCount} / ${res.pages.length}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Page Faults</span>
                <span class="stat-value">${step.faultsSoFar}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Page Hits</span>
                <span class="stat-value">${step.hitsSoFar}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Fault Rate</span>
                <span class="stat-value">${faultPct}%</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Hit Rate</span>
                <span class="stat-value">${hitPct}%</span>
              </div>
            </div>

            <div class="queue-strip">
              <span class="queue-title">${orderLabel}:</span>
              ${orderHtml}
            </div>

            <h3 class="sub-section-title">Reference Sequence</h3>
            <div class="ref-strip">${refStripHtml}</div>

            <h3 class="sub-section-title">Frame History Table</h3>
            ${activeSteps.length === 0
              ? '<p class="field-hint">Step forward to observe pages entering the frames.</p>'
              : `
                <div class="table-wrap">
                  <table class="lab-table">
                    <thead>
                      <tr>
                        <th>Step / Page</th>
                        ${activeSteps.map((s) => `<th class="center">#${s.stepNumber}: ${s.page}</th>`).join('')}
                      </tr>
                    </thead>
                    <tbody>
                      ${frameRowsHtml}
                      <tr>
                        <th>Result</th>
                        ${activeSteps
                          .map((s) => `<td class="center"><span class="pill ${s.status === 'HIT' ? 'pill-ok' : 'pill-accent'}">${s.status}</span></td>`)
                          .join('')}
                      </tr>
                      <tr>
                        <th>Evicted</th>
                        ${activeSteps
                          .map((s) => `<td class="center">${s.evicted !== null ? s.evicted : '—'}</td>`)
                          .join('')}
                      </tr>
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
        refInput.value = preset.referenceString;
        framesInput.value = preset.frameCount;
        clearOutput();
      });
    });

    container.querySelector('#page-run-btn').addEventListener('click', () => execute(true));
    container.querySelector('#page-step-btn').addEventListener('click', () => execute(false));
    container.querySelector('#page-reset-btn').addEventListener('click', () => {
      clearOutput();
      refInput.focus();
    });

    return {
      destroy() {
        if (activeStepper) activeStepper.destroy();
      }
    };
  }

  root.OSLab = root.OSLab || {};
  root.OSLab.ui = root.OSLab.ui || {};
  root.OSLab.ui.pageView = { mountPageView };
})(window);
