(function (root) {
  'use strict';

  function createStepper({ container, steps, startAtEnd = true, onRenderStep }) {
    let currentIndex = startAtEnd ? steps.length - 1 : 0;
    let timerId = null;

    function stopAuto() {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function render() {
      const step = steps[currentIndex];
      const isPlaying = timerId !== null;
      const atStart = currentIndex <= 0;
      const atEnd = currentIndex >= steps.length - 1;

      container.innerHTML = `
        <div class="stepper-bar">
          <div class="stepper-controls">
            <button type="button" class="btn btn-sm" data-action="first" ${atStart ? 'disabled' : ''}>Reset to Step 0</button>
            <button type="button" class="btn btn-sm" data-action="prev" ${atStart ? 'disabled' : ''}>Prev Step</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="next" ${atEnd ? 'disabled' : ''}>Next Step</button>
            <button type="button" class="btn btn-sm" data-action="play" ${atEnd && !isPlaying ? 'disabled' : ''}>${isPlaying ? 'Pause' : 'Auto-Step'}</button>
            <button type="button" class="btn btn-sm" data-action="last" ${atEnd ? 'disabled' : ''}>Final Result</button>
          </div>
          <span class="step-counter" aria-live="polite">Step ${currentIndex} of ${steps.length - 1}</span>
        </div>
        <div class="narration-box" aria-live="polite">
          ${escapeHtml(step.explanation)}
        </div>
      `;

      container.querySelector('[data-action="first"]').addEventListener('click', () => {
        stopAuto();
        currentIndex = 0;
        render();
      });

      container.querySelector('[data-action="prev"]').addEventListener('click', () => {
        stopAuto();
        if (currentIndex > 0) {
          currentIndex--;
          render();
        }
      });

      container.querySelector('[data-action="next"]').addEventListener('click', () => {
        stopAuto();
        if (currentIndex < steps.length - 1) {
          currentIndex++;
          render();
        }
      });

      container.querySelector('[data-action="last"]').addEventListener('click', () => {
        stopAuto();
        currentIndex = steps.length - 1;
        render();
      });

      container.querySelector('[data-action="play"]').addEventListener('click', () => {
        if (timerId !== null) {
          stopAuto();
          render();
          return;
        }
        if (currentIndex >= steps.length - 1) {
          currentIndex = 0;
        }
        timerId = setInterval(() => {
          if (currentIndex < steps.length - 1) {
            currentIndex++;
            render();
          } else {
            stopAuto();
            render();
          }
        }, 850);
        render();
      });

      onRenderStep(step, currentIndex, steps.length - 1);
    }

    render();

    return {
      destroy: stopAuto,
      goTo(idx) {
        stopAuto();
        currentIndex = Math.max(0, Math.min(steps.length - 1, idx));
        render();
      }
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  root.OSLab = root.OSLab || {};
  root.OSLab.ui = root.OSLab.ui || {};
  root.OSLab.ui.stepper = { createStepper, escapeHtml };
})(window);
