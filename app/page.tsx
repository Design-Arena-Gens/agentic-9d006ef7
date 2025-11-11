"use client";

import { useMemo, useState } from 'react';
import ProcessForm from '@components/ProcessForm';
import SchedulerControls, { Algorithm } from '@components/SchedulerControls';
import GanttChart from '@components/GanttChart';
import Metrics from '@components/Metrics';
import { Process, ProcessInput } from '@lib/types';
import { scheduleFCFS, schedulePriority, scheduleRR, scheduleSJF, summarizeMetrics, toProcessList } from '@lib/scheduler';

export default function Page() {
  const [inputs, setInputs] = useState<ProcessInput[]>([]);
  const [slices, setSlices] = useState([] as ReturnType<typeof scheduleFCFS>['slices']);
  const [total, setTotal] = useState(0);
  const [metrics, setMetrics] = useState(null as any);

  function run(algo: Algorithm, quantum?: number) {
    const withBurst = inputs.map((p) => ({ ...p, burstTime: p.burstTime ?? 100 }));
    const processes: Process[] = toProcessList(withBurst);

    if (processes.some((p) => !p.burstTime || p.burstTime <= 0)) {
      alert('Please provide or predict burst times for all processes.');
      return;
    }

    let result;
    if (algo === 'FCFS') result = scheduleFCFS(processes);
    else if (algo === 'SJF') result = scheduleSJF(processes);
    else if (algo === 'RR') result = scheduleRR(processes, quantum ?? 50);
    else result = schedulePriority(processes);

    setSlices(result.slices);
    setTotal(result.totalTime);
    setMetrics(summarizeMetrics(result, processes.length));
  }

  const hasSchedule = slices.length > 0;

  return (
    <div className="container vstack" style={{ gap: 20 }}>
      <h1>AI-Based Job Scheduler</h1>

      <ProcessForm onChange={setInputs} />

      <SchedulerControls onRun={run} />

      {hasSchedule && (
        <div className="vstack" style={{ gap: 16 }}>
          <GanttChart slices={slices} total={total} />
          <Metrics m={metrics} />
        </div>
      )}

      <div className="footer">All times are in arbitrary time units.</div>
    </div>
  );
}
