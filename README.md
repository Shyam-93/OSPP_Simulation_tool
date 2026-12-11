# Operating System Simulation Tools

An interactive, browser-based Operating Systems algorithm simulator developed by **SHYAM PATEL**. Built with plain HTML, CSS, and JavaScript with zero external dependencies or build steps.

## Included Simulators

1. **CPU Scheduling**
   - First-Come, First-Served (`FCFS`)
   - Shortest Job First (`SJF`, non-preemptive)
   - Round Robin (`RR`)
   - Priority Scheduling (non-preemptive, lower number = higher priority)
2. **Memory Management — Page Replacement**
   - First-In, First-Out (`FIFO`)
   - Least Recently Used (`LRU`)
3. **Memory Management — Allocation**
   - First Fit
   - Best Fit
   - Worst Fit
4. **Deadlock Handling**
   - Banker's Algorithm

## How to Run

### Option 1: Open directly in a browser
Open `index.html` in any modern desktop or mobile web browser (Chrome, Edge, Firefox, Safari).

### Option 2: Serve over a local HTTP server
From the project root directory:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.

### Running the Algorithm Test Suite
With Node.js installed:

```powershell
node tests/algorithms.test.js
```

## Project Structure

```text
.
├── index.html                  # Application shell and script loading order
├── README.md                   # Run instructions and project layout
├── css/
│   └── styles.css              # Dark charcoal & red theme and responsive layout
├── js/
│   ├── algorithms/             # Pure deterministic simulation logic (no DOM code)
│   │   ├── cpu.js
│   │   ├── page.js
│   │   ├── memory.js
│   │   └── banker.js
│   ├── catalog.js              # Topic groupings, explanations, tie-breaking rules, presets
│   ├── ui/                     # Presentation views and step-by-step controllers
│   │   ├── stepper.js
│   │   ├── cpuView.js
│   │   ├── pageView.js
│   │   ├── memoryView.js
│   │   └── bankerView.js
│   └── app.js                  # Hash router, Home page, Concept Menu, Simulator shell
└── tests/
    └── algorithms.test.js      # Automated unit tests for all algorithms & validation
```
