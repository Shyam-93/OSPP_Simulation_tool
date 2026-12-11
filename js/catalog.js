(function (root) {
  'use strict';

  const CATEGORIES = [
    {
      id: 'cpu',
      number: '01',
      title: 'CPU scheduling',
      summary: 'Decides which ready process uses the processor next and tracks waiting, turnaround, and completion times.',
      algorithms: ['cpu-fcfs', 'cpu-sjf', 'cpu-rr', 'cpu-priority']
    },
    {
      id: 'page',
      number: '02',
      title: 'Memory management — page replacement',
      summary: 'Chooses which page to evict from physical frames when a referenced page is missing from memory.',
      algorithms: ['page-fifo', 'page-lru']
    },
    {
      id: 'memory',
      number: '03',
      title: 'Memory management — allocation',
      summary: 'Assigns incoming processes to free memory partitions and tracks leftover space and unallocated jobs.',
      algorithms: ['mem-first-fit', 'mem-best-fit', 'mem-worst-fit']
    },
    {
      id: 'deadlock',
      number: '04',
      title: 'Deadlock handling',
      summary: 'Checks whether current resource allocations leave at least one safe execution sequence for all processes.',
      algorithms: ['banker']
    }
  ];

  const ALGORITHMS = {
    'cpu-fcfs': {
      id: 'cpu-fcfs',
      categoryId: 'cpu',
      categoryTitle: 'CPU scheduling',
      type: 'cpu',
      algoKey: 'fcfs',
      name: 'First-Come, First-Served (FCFS)',
      shortName: 'FCFS',
      summary: 'Runs processes non-preemptively in the order they arrive in the ready queue.',
      explanation: 'FCFS assigns the CPU to whichever process arrived earliest and lets it run until completion. If the CPU becomes free before the next process arrives, the timeline shows an IDLE gap.',
      tieRule: 'Ties in arrival time are broken by the row order in the process table.',
      inputsLabel: 'Process IDs, Arrival Times, Burst Times',
      outputsLabel: 'Ready queue, Gantt chart, CT, TAT, WT & averages',
      presets: [
        {
          label: 'Textbook Standard',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 5, priority: 2 },
            { pid: 'P2', arrival: 1, burst: 3, priority: 1 },
            { pid: 'P3', arrival: 2, burst: 8, priority: 3 },
            { pid: 'P4', arrival: 3, burst: 6, priority: 4 }
          ]
        },
        {
          label: 'With Idle Gap & Tie',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 3, priority: 1 },
            { pid: 'P2', arrival: 5, burst: 4, priority: 2 },
            { pid: 'P3', arrival: 5, burst: 2, priority: 1 },
            { pid: 'P4', arrival: 9, burst: 5, priority: 3 }
          ]
        }
      ]
    },
    'cpu-sjf': {
      id: 'cpu-sjf',
      categoryId: 'cpu',
      categoryTitle: 'CPU scheduling',
      type: 'cpu',
      algoKey: 'sjf',
      name: 'Shortest Job First (SJF)',
      shortName: 'SJF',
      summary: 'Non-preemptively dispatches the arrived process with the smallest CPU burst.',
      explanation: 'Whenever the CPU is free, SJF inspects all processes that have already arrived and picks the one with the shortest burst time. Once started, a process runs to completion.',
      tieRule: 'Equal burst times are broken by earlier arrival time, then input table order.',
      inputsLabel: 'Process IDs, Arrival Times, Burst Times',
      outputsLabel: 'Ready queue, Gantt chart, CT, TAT, WT & averages',
      presets: [
        {
          label: 'Textbook Standard',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 7, priority: 2 },
            { pid: 'P2', arrival: 2, burst: 4, priority: 1 },
            { pid: 'P3', arrival: 4, burst: 1, priority: 3 },
            { pid: 'P4', arrival: 5, burst: 4, priority: 4 }
          ]
        },
        {
          label: 'Burst Tie & Idle Gap',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 1, burst: 4, priority: 2 },
            { pid: 'P2', arrival: 1, burst: 4, priority: 1 },
            { pid: 'P3', arrival: 2, burst: 2, priority: 3 },
            { pid: 'P4', arrival: 12, burst: 3, priority: 2 }
          ]
        }
      ]
    },
    'cpu-rr': {
      id: 'cpu-rr',
      categoryId: 'cpu',
      categoryTitle: 'CPU scheduling',
      type: 'cpu',
      algoKey: 'rr',
      name: 'Round Robin (RR)',
      shortName: 'Round Robin',
      summary: 'Cycles through the ready queue giving each process up to one fixed time quantum.',
      explanation: 'Round Robin removes the front process from the ready queue and runs it for at most one time quantum q. If burst time remains, the process returns to the back of the queue.',
      tieRule: 'If new process(es) arrive at the exact time a quantum expires, newly arrived processes join the ready queue before the preempted process is re-queued. Simultaneous arrivals follow input order.',
      inputsLabel: 'Process IDs, Arrival, Burst, Time Quantum',
      outputsLabel: 'Ready queue, Gantt chart, CT, TAT, WT & averages',
      presets: [
        {
          label: 'Quantum q = 2',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 5, priority: 1 },
            { pid: 'P2', arrival: 1, burst: 4, priority: 2 },
            { pid: 'P3', arrival: 2, burst: 2, priority: 3 },
            { pid: 'P4', arrival: 4, burst: 1, priority: 4 }
          ]
        },
        {
          label: 'Quantum q = 4 (Zero Arrival)',
          quantum: 4,
          processes: [
            { pid: 'P1', arrival: 0, burst: 24, priority: 1 },
            { pid: 'P2', arrival: 0, burst: 3, priority: 2 },
            { pid: 'P3', arrival: 0, burst: 3, priority: 3 }
          ]
        }
      ]
    },
    'cpu-priority': {
      id: 'cpu-priority',
      categoryId: 'cpu',
      categoryTitle: 'CPU scheduling',
      type: 'cpu',
      algoKey: 'priority',
      name: 'Priority Scheduling',
      shortName: 'Priority Scheduling',
      summary: 'Non-preemptively runs the arrived process with the highest priority (lowest number).',
      explanation: 'Each process carries an integer priority where a smaller number indicates higher priority (for example, priority 1 runs before priority 3). When the CPU is free, the highest-priority ready process runs to completion.',
      tieRule: 'Equal priorities are broken by earlier arrival time, then input table order.',
      inputsLabel: 'Process IDs, Arrival, Burst, Priority',
      outputsLabel: 'Ready queue, Gantt chart, CT, TAT, WT & averages',
      presets: [
        {
          label: 'Mixed Arrivals',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 4, priority: 2 },
            { pid: 'P2', arrival: 1, burst: 3, priority: 1 },
            { pid: 'P3', arrival: 2, burst: 1, priority: 4 },
            { pid: 'P4', arrival: 3, burst: 5, priority: 2 },
            { pid: 'P5', arrival: 4, burst: 2, priority: 3 }
          ]
        },
        {
          label: 'Priority Tie Case',
          quantum: 2,
          processes: [
            { pid: 'P1', arrival: 0, burst: 6, priority: 3 },
            { pid: 'P2', arrival: 2, burst: 4, priority: 1 },
            { pid: 'P3', arrival: 2, burst: 2, priority: 1 },
            { pid: 'P4', arrival: 3, burst: 3, priority: 2 }
          ]
        }
      ]
    },
    'page-fifo': {
      id: 'page-fifo',
      categoryId: 'page',
      categoryTitle: 'Memory management — page replacement',
      type: 'page',
      algoKey: 'fifo',
      name: 'First-In, First-Out (FIFO)',
      shortName: 'FIFO',
      summary: 'Evicts the page that has been resident in memory frames the longest.',
      explanation: 'FIFO treats allocated frames as a queue. When a page fault occurs and all frames are occupied, the oldest loaded page is replaced regardless of how often it was accessed.',
      tieRule: 'Eviction order strictly follows first-load time; page hits do not change queue order.',
      inputsLabel: 'Reference String, Frame Count',
      outputsLabel: 'Step-by-step frames, Hit/Fault log, total faults',
      presets: [
        {
          label: 'Silberschatz Classic (3 Frames)',
          referenceString: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1',
          frameCount: 3
        },
        {
          label: "Belady's Anomaly (4 Frames)",
          referenceString: '1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5',
          frameCount: 4
        }
      ]
    },
    'page-lru': {
      id: 'page-lru',
      categoryId: 'page',
      categoryTitle: 'Memory management — page replacement',
      type: 'page',
      algoKey: 'lru',
      name: 'Least Recently Used (LRU)',
      shortName: 'LRU',
      summary: 'Evicts the page whose last access occurred furthest back in time.',
      explanation: 'LRU tracks recency of use. Every page hit moves the referenced page to the most-recently-used position. When a fault occurs with full frames, the least-recently-used page is replaced.',
      tieRule: 'Because each reference occurs at a distinct step, recency timestamps are always unique.',
      inputsLabel: 'Reference String, Frame Count',
      outputsLabel: 'Step-by-step frames, Hit/Fault log, total faults',
      presets: [
        {
          label: 'Silberschatz Classic (3 Frames)',
          referenceString: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1',
          frameCount: 3
        },
        {
          label: 'Short Trace (4 Frames)',
          referenceString: '1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5',
          frameCount: 4
        }
      ]
    },
    'mem-first-fit': {
      id: 'mem-first-fit',
      categoryId: 'memory',
      categoryTitle: 'Memory management — allocation',
      type: 'memory',
      algoKey: 'first_fit',
      name: 'First Fit',
      shortName: 'First Fit',
      summary: 'Allocates each process to the first memory block large enough to hold it.',
      explanation: 'First Fit scans memory blocks in order from the beginning and assigns the process to the earliest eligible block that meets its size requirement.',
      tieRule: 'Always selects the lowest-indexed block with sufficient free space.',
      inputsLabel: 'Memory Block Sizes, Process Sizes',
      outputsLabel: 'Block assignments, remaining space, unallocated list',
      presets: [
        {
          label: 'Classic 5-Block Exercise',
          blocksInput: '100, 500, 200, 300, 600',
          processesInput: '212, 417, 112, 426',
          mode: 'fixed'
        },
        {
          label: 'Tight Fit & Unallocated',
          blocksInput: '150, 300, 120, 400',
          processesInput: '100, 350, 250, 200',
          mode: 'fixed'
        }
      ]
    },
    'mem-best-fit': {
      id: 'mem-best-fit',
      categoryId: 'memory',
      categoryTitle: 'Memory management — allocation',
      type: 'memory',
      algoKey: 'best_fit',
      name: 'Best Fit',
      shortName: 'Best Fit',
      summary: 'Allocates each process to the smallest eligible block, minimizing leftover space in that block.',
      explanation: 'Best Fit inspects all eligible blocks and chooses the one whose available size is closest to (but at least as large as) the process size.',
      tieRule: 'If two or more blocks tie for smallest sufficient size, the earliest block (lowest index) is chosen.',
      inputsLabel: 'Memory Block Sizes, Process Sizes',
      outputsLabel: 'Block assignments, remaining space, unallocated list',
      presets: [
        {
          label: 'Classic 5-Block Exercise',
          blocksInput: '100, 500, 200, 300, 600',
          processesInput: '212, 417, 112, 426',
          mode: 'fixed'
        },
        {
          label: 'Equal-Block Tie Case',
          blocksInput: '250, 100, 250, 400',
          processesInput: '200, 180, 90',
          mode: 'fixed'
        }
      ]
    },
    'mem-worst-fit': {
      id: 'mem-worst-fit',
      categoryId: 'memory',
      categoryTitle: 'Memory management — allocation',
      type: 'memory',
      algoKey: 'worst_fit',
      name: 'Worst Fit',
      shortName: 'Worst Fit',
      summary: 'Allocates each process to the largest eligible block to leave the biggest leftover space.',
      explanation: 'Worst Fit scans all eligible blocks and picks the one with the largest available capacity, leaving a larger leftover hole when dynamic splitting is used.',
      tieRule: 'If two or more blocks tie for largest available size, the earliest block (lowest index) is chosen.',
      inputsLabel: 'Memory Block Sizes, Process Sizes',
      outputsLabel: 'Block assignments, remaining space, unallocated list',
      presets: [
        {
          label: 'Classic 5-Block Exercise',
          blocksInput: '100, 500, 200, 300, 600',
          processesInput: '212, 417, 112, 426',
          mode: 'fixed'
        },
        {
          label: 'Dynamic Splitting Demo',
          blocksInput: '100, 500, 200, 300, 600',
          processesInput: '212, 417, 112, 426',
          mode: 'split'
        }
      ]
    },
    banker: {
      id: 'banker',
      categoryId: 'deadlock',
      categoryTitle: 'Deadlock handling',
      type: 'banker',
      algoKey: 'banker',
      name: "Banker's Algorithm",
      shortName: "Banker's Algorithm",
      summary: 'Computes the Need matrix and verifies whether all processes can finish without deadlock.',
      explanation: "Banker's Algorithm calculates Need = Max - Allocation for every process and resource. Starting with Work = Available, it repeatedly finds an unfinished process whose Need is at most Work, runs it to completion, and reclaims its Allocation into Work.",
      tieRule: 'In each pass, unfinished processes are checked in ascending index order (P0, P1, ...). The first eligible process found is executed next.',
      inputsLabel: 'Allocation, Maximum, Available matrices',
      outputsLabel: 'Need matrix, Work trace, safe/unsafe state & sequence',
      presets: [
        {
          label: 'Safe State (5 Processes, 3 Resources)',
          allocation: [
            [0, 1, 0],
            [2, 0, 0],
            [3, 0, 2],
            [2, 1, 1],
            [0, 0, 2]
          ],
          max: [
            [7, 5, 3],
            [3, 2, 2],
            [9, 0, 2],
            [2, 2, 2],
            [4, 3, 3]
          ],
          available: [3, 3, 2]
        },
        {
          label: 'Unsafe State (Deadlock Risk)',
          allocation: [
            [0, 1, 0],
            [2, 0, 0],
            [3, 0, 2],
            [2, 1, 1],
            [0, 0, 2]
          ],
          max: [
            [7, 5, 3],
            [3, 2, 2],
            [9, 0, 2],
            [2, 2, 2],
            [4, 3, 3]
          ],
          available: [1, 0, 0]
        }
      ]
    }
  };

  const api = { CATEGORIES, ALGORITHMS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.OSLab = root.OSLab || {};
  root.OSLab.catalog = api;
})(typeof window !== 'undefined' ? window : globalThis);
