(function (root) {
  'use strict';

  const { CATEGORIES, ALGORITHMS } = root.OSLab.catalog;
  const { escapeHtml } = root.OSLab.ui.stepper;
  const { mountCPUView } = root.OSLab.ui.cpuView;
  const { mountPageView } = root.OSLab.ui.pageView;
  const { mountMemoryView } = root.OSLab.ui.memoryView;
  const { mountBankerView } = root.OSLab.ui.bankerView;

  const appRoot = document.getElementById('app-root');
  const mainEl = document.getElementById('main-content');
  let activeViewInstance = null;

  function cleanupActiveView() {
    if (activeViewInstance && typeof activeViewInstance.destroy === 'function') {
      activeViewInstance.destroy();
    }
    activeViewInstance = null;
  }

  function updateNavState(routeKey) {
    document.querySelectorAll('.nav-link').forEach((link) => {
      const target = link.getAttribute('data-nav');
      link.classList.toggle('is-active', target === routeKey);
    });
  }

  function renderHome() {
    cleanupActiveView();
    updateNavState('home');
    document.title = 'Operating System Simulation Tools';

    const ledgerItemsHtml = CATEGORIES.map((cat) => {
      const chips = cat.algorithms
        .map((id) => {
          const algo = ALGORITHMS[id];
          return `<a class="algo-chip" href="#/sim/${encodeURIComponent(algo.id)}">${escapeHtml(algo.shortName)}</a>`;
        })
        .join('');
      return `
        <li class="ledger-item">
          <div class="ledger-item-head">
            <span class="ledger-num">${cat.number}</span>
            <span class="ledger-title">${escapeHtml(cat.title)}</span>
          </div>
          <p class="ledger-desc">${escapeHtml(cat.summary)}</p>
          <div class="ledger-tags">${chips}</div>
        </li>
      `;
    }).join('');

    appRoot.innerHTML = `
      <section class="home-grid" aria-labelledby="home-title">
        <div>
          <span class="eyebrow">Operating Systems Interactive Lab</span>
          <h1 id="home-title">Operating System Simulation Tools</h1>
          <p class="home-lead">
            An interactive workbook for running core operating-system algorithms with your own inputs.
            Inspect ready queues, page frames, memory partitions, and safety sequences step by step during study or live demonstration.
          </p>

          <div class="home-actions">
            <a class="btn btn-primary btn-lg" href="#/concepts">Simulation Concepts</a>
          </div>

          <div class="credit-colophon">
            <span class="credit-label">Developed by SHYAM PATEL</span>
          </div>

          <section class="panel" aria-labelledby="how-to-title">
            <h2 id="how-to-title">How to Use This Simulator</h2>
            <ol class="how-to-list">
              <li>
                <strong>Open a concept:</strong> Click <em>Simulation Concepts</em> to browse algorithms grouped by what they do, or select any algorithm chip from the index.
              </li>
              <li>
                <strong>Enter or load inputs:</strong> Edit process rows, reference strings, block sizes, or resource matrices directly, or click a labeled sample preset to start quickly.
              </li>
              <li>
                <strong>Run or step through:</strong> Click <em>Run Simulation</em> to view the complete result, or <em>Step Through</em> to inspect intermediate state and tie-breaking decisions one step at a time.
              </li>
            </ol>
          </section>
        </div>

        <aside class="ledger-panel" aria-labelledby="index-title">
          <div class="ledger-header">
            <h2 id="index-title" style="margin: 0; font-size: 1.25rem;">Available Algorithms</h2>
          </div>
          <ul class="ledger-list">
            ${ledgerItemsHtml}
          </ul>
        </aside>
      </section>
    `;
  }

  function renderConceptsMenu() {
    cleanupActiveView();
    updateNavState('concepts');
    document.title = 'Simulation Concepts — Operating System Simulation Tools';

    const sectionsHtml = CATEGORIES.map((cat) => {
      const cardsHtml = cat.algorithms
        .map((id) => {
          const algo = ALGORITHMS[id];
          return `
            <article class="concept-card">
              <div>
                <h3>${escapeHtml(algo.name)}</h3>
                <p>${escapeHtml(algo.summary)}</p>
                <div class="concept-meta">
                  <div><strong>Inputs:</strong> ${escapeHtml(algo.inputsLabel)}</div>
                  <div><strong>Outputs:</strong> ${escapeHtml(algo.outputsLabel)}</div>
                </div>
              </div>
              <div>
                <a class="btn btn-primary btn-sm" href="#/sim/${encodeURIComponent(algo.id)}">Open Simulator</a>
              </div>
            </article>
          `;
        })
        .join('');

      return `
        <section class="category-section" aria-labelledby="cat-${cat.id}">
          <div class="category-head">
            <div>
              <span class="eyebrow" style="margin-bottom: 0.15rem;">Section ${cat.number}</span>
              <h2 id="cat-${cat.id}" style="margin-bottom: 0;">${escapeHtml(cat.title)}</h2>
            </div>
            <p>${escapeHtml(cat.summary)}</p>
          </div>
          <div class="concept-grid">
            ${cardsHtml}
          </div>
        </section>
      `;
    }).join('');

    appRoot.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="#/">Home</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Simulation Concepts</span>
      </nav>

      <div class="page-bar">
        <div>
          <span class="eyebrow">Concept Menu</span>
          <h1 style="margin-bottom: 0.3rem;">Simulation Concepts</h1>
          <p style="margin: 0; color: var(--ink-muted);">
            Choose an algorithm below. Topics are grouped by the operating-system problem they solve.
          </p>
        </div>
        <div class="page-bar-actions">
          <a class="btn" href="#/">Back to Home</a>
        </div>
      </div>

      ${sectionsHtml}
    `;
  }

  function renderSimulator(algoId) {
    const meta = ALGORITHMS[algoId];
    if (!meta) {
      cleanupActiveView();
      updateNavState('concepts');
      document.title = 'Simulator Not Found — Operating System Simulation Tools';
      appRoot.innerHTML = `
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="#/concepts">Simulation Concepts</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Not Found</span>
        </nav>
        <section class="panel">
          <h1>Simulator Not Found</h1>
          <p>No simulator matches "${escapeHtml(algoId)}". Return to the concept menu to choose an available algorithm.</p>
          <div class="action-bar">
            <a class="btn btn-primary" href="#/concepts">Open Simulation Concepts</a>
            <a class="btn" href="#/">Back to Home</a>
          </div>
        </section>
      `;
      return;
    }

    cleanupActiveView();
    updateNavState('concepts');
    document.title = `${meta.shortName} — Operating System Simulation Tools`;

    appRoot.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="#/">Home</a>
        <span aria-hidden="true">/</span>
        <a href="#/concepts">Simulation Concepts</a>
        <span aria-hidden="true">/</span>
        <span>${escapeHtml(meta.categoryTitle)}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(meta.shortName)}</span>
      </nav>

      <div class="page-bar">
        <div>
          <span class="eyebrow">${escapeHtml(meta.categoryTitle)}</span>
          <h1 style="margin-bottom: 0.25rem;">${escapeHtml(meta.name)}</h1>
        </div>
        <div class="page-bar-actions">
          <a class="btn" href="#/concepts">Back to Concept Menu</a>
          <a class="btn btn-ghost" href="#/">Home</a>
        </div>
      </div>

      <section class="sim-intro" aria-label="Algorithm explanation and rules">
        <div class="panel" style="margin: 0;">
          <h2 style="font-size: 1.08rem; margin-bottom: 0.35rem;">How It Works</h2>
          <p style="margin: 0; font-size: 0.94rem;">${escapeHtml(meta.explanation)}</p>
        </div>
        <div class="tie-box">
          <strong>Deterministic Tie-Breaking</strong>
          <span>${escapeHtml(meta.tieRule)}</span>
        </div>
      </section>

      <div id="sim-mount" class="sim-workspace"></div>
    `;

    const mountEl = document.getElementById('sim-mount');
    if (meta.type === 'cpu') {
      activeViewInstance = mountCPUView(mountEl, meta);
    } else if (meta.type === 'page') {
      activeViewInstance = mountPageView(mountEl, meta);
    } else if (meta.type === 'memory') {
      activeViewInstance = mountMemoryView(mountEl, meta);
    } else if (meta.type === 'banker') {
      activeViewInstance = mountBankerView(mountEl, meta);
    }
  }

  function handleRoute(moveFocus) {
    const hash = window.location.hash || '#/';
    if (hash === '#' || hash === '#/' || hash === '') {
      renderHome();
    } else if (hash === '#/concepts') {
      renderConceptsMenu();
    } else if (hash.startsWith('#/sim/')) {
      const algoId = decodeURIComponent(hash.slice('#/sim/'.length));
      renderSimulator(algoId);
    } else {
      renderHome();
    }

    if (moveFocus) {
      window.scrollTo(0, 0);
      mainEl.focus({ preventScroll: true });
    }
  }

  window.addEventListener('hashchange', () => handleRoute(true));
  document.addEventListener('DOMContentLoaded', () => handleRoute(false));
})(window);
