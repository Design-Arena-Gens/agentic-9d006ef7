import { MetricsSummary, Process, ProcessInput, ScheduleResult, ScheduledSlice } from './types';

function cloneProcesses(processes: Process[]): Process[] {
  return processes.map((p) => ({ ...p }));
}

function computeMetrics(processes: Process[], slices: ScheduledSlice[], completionTimeByProcess: Record<string, number>): ScheduleResult {
  const totalTime = slices.length ? slices[slices.length - 1].end : 0;
  const busyTime = slices.filter((s) => s.processId !== 'IDLE').reduce((acc, s) => acc + (s.end - s.start), 0);

  const burstByProcess: Record<string, number> = {};
  processes.forEach((p) => (burstByProcess[p.id] = p.burstTime));

  const turnaroundTimeByProcess: Record<string, number> = {};
  const waitingTimeByProcess: Record<string, number> = {};

  processes.forEach((p) => {
    const completion = completionTimeByProcess[p.id];
    const tat = completion - p.arrivalTime;
    const wt = tat - p.burstTime;
    turnaroundTimeByProcess[p.id] = tat;
    waitingTimeByProcess[p.id] = wt;
  });

  return { slices, completionTimeByProcess, waitingTimeByProcess, turnaroundTimeByProcess, totalTime, busyTime } as ScheduleResult;
}

export function summarizeMetrics(result: ScheduleResult, nProcesses: number): MetricsSummary {
  const avgWait = Object.values(result.waitingTimeByProcess).reduce((a, b) => a + b, 0) / nProcesses;
  const avgTat = Object.values(result.turnaroundTimeByProcess).reduce((a, b) => a + b, 0) / nProcesses;
  const throughput = nProcesses / (result.totalTime || 1);
  const cpuUtil = (result.busyTime || 0) / (result.totalTime || 1);
  return { averageWaitingTime: avgWait, averageTurnaroundTime: avgTat, throughput, cpuUtilization: cpuUtil };
}

export function scheduleFCFS(processes: Process[]): ScheduleResult {
  const ready = cloneProcesses(processes).sort((a, b) => a.arrivalTime - b.arrivalTime);
  const slices: ScheduledSlice[] = [];
  const completionTimeByProcess: Record<string, number> = {};
  let time = 0;
  for (const p of ready) {
    if (time < p.arrivalTime) {
      slices.push({ processId: 'IDLE', start: time, end: p.arrivalTime });
      time = p.arrivalTime;
    }
    slices.push({ processId: p.id, start: time, end: time + p.burstTime });
    time += p.burstTime;
    completionTimeByProcess[p.id] = time;
  }
  return computeMetrics(processes, slices, completionTimeByProcess);
}

export function scheduleSJF(processes: Process[]): ScheduleResult {
  const procs = cloneProcesses(processes);
  const n = procs.length;
  const completed = new Set<string>();
  const slices: ScheduledSlice[] = [];
  const completion: Record<string, number> = {};
  let time = Math.min(...procs.map((p) => p.arrivalTime));

  while (completed.size < n) {
    const available = procs.filter((p) => !completed.has(p.id) && p.arrivalTime <= time);
    if (available.length === 0) {
      const nextArrival = Math.min(...procs.filter((p) => !completed.has(p.id)).map((p) => p.arrivalTime));
      slices.push({ processId: 'IDLE', start: time, end: nextArrival });
      time = nextArrival;
      continue;
    }
    available.sort((a, b) => a.burstTime - b.burstTime || a.arrivalTime - b.arrivalTime);
    const p = available[0];
    slices.push({ processId: p.id, start: time, end: time + p.burstTime });
    time += p.burstTime;
    completion[p.id] = time;
    completed.add(p.id);
  }
  return computeMetrics(processes, slices, completion);
}

export function schedulePriority(processes: Process[]): ScheduleResult {
  const procs = cloneProcesses(processes);
  const n = procs.length;
  const completed = new Set<string>();
  const slices: ScheduledSlice[] = [];
  const completion: Record<string, number> = {};
  let time = Math.min(...procs.map((p) => p.arrivalTime));

  while (completed.size < n) {
    const available = procs.filter((p) => !completed.has(p.id) && p.arrivalTime <= time);
    if (available.length === 0) {
      const nextArrival = Math.min(...procs.filter((p) => !completed.has(p.id)).map((p) => p.arrivalTime));
      slices.push({ processId: 'IDLE', start: time, end: nextArrival });
      time = nextArrival;
      continue;
    }
    available.sort((a, b) => a.priority - b.priority || a.arrivalTime - b.arrivalTime);
    const p = available[0];
    slices.push({ processId: p.id, start: time, end: time + p.burstTime });
    time += p.burstTime;
    completion[p.id] = time;
    completed.add(p.id);
  }
  return computeMetrics(processes, slices, completion);
}

export function scheduleRR(processes: Process[], quantum: number): ScheduleResult {
  if (quantum <= 0) throw new Error('Quantum must be > 0');
  const procs = cloneProcesses(processes).map((p) => ({ ...p, remaining: p.burstTime }));
  const slices: ScheduledSlice[] = [];
  const completion: Record<string, number> = {};
  const queue: typeof procs = [];
  const byId = new Map(procs.map((p) => [p.id, p] as const));
  const arrivals = [...procs].sort((a, b) => a.arrivalTime - b.arrivalTime);
  let time = arrivals[0]?.arrivalTime ?? 0;
  let i = 0;

  function enqueueArrivals() {
    while (i < arrivals.length && arrivals[i].arrivalTime <= time) {
      queue.push(arrivals[i]);
      i++;
    }
  }

  enqueueArrivals();

  while (completionCount(completion) < procs.length) {
    if (queue.length === 0) {
      // Jump to next arrival
      if (i < arrivals.length) {
        const nextArrival = arrivals[i].arrivalTime;
        slices.push({ processId: 'IDLE', start: time, end: nextArrival });
        time = nextArrival;
        enqueueArrivals();
        continue;
      } else {
        break; // nothing left
      }
    }

    const current = queue.shift()!;
    const runFor = Math.min(quantum, current.remaining);
    slices.push({ processId: current.id, start: time, end: time + runFor });
    time += runFor;
    current.remaining -= runFor;

    enqueueArrivals();

    if (current.remaining > 0) {
      queue.push(current);
    } else {
      completion[current.id] = time;
    }
  }

  return computeMetrics(processes, slices, completion);
}

function completionCount(completion: Record<string, number>): number {
  return Object.keys(completion).length;
}

export function toProcessList(inputs: ProcessInput[]): Process[] {
  return inputs.map((p) => ({
    id: p.id,
    arrivalTime: p.arrivalTime,
    burstTime: p.burstTime ?? 0,
    priority: p.priority,
    processType: p.processType,
    memoryMB: p.memoryMB,
  }));
}
