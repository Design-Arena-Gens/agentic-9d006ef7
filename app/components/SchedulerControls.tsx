"use client";

import { useState } from 'react';

export type Algorithm = 'FCFS' | 'SJF' | 'RR' | 'PRIORITY';

export default function SchedulerControls({ onRun }: { onRun: (algo: Algorithm, quantum?: number) => void }) {
  const [algo, setAlgo] = useState<Algorithm>('FCFS');
  const [quantum, setQuantum] = useState<number>(50);

  return (
    <div className="card hstack" style={{ justifyContent: 'space-between', alignItems: 'end' }}>
      <div className="vstack" style={{ flex: 1 }}>
        <label>Algorithm</label>
        <select className="select" value={algo} onChange={(e) => setAlgo(e.target.value as Algorithm)}>
          <option value="FCFS">First Come First Served (FCFS)</option>
          <option value="SJF">Shortest Job First (SJF)</option>
          <option value="RR">Round Robin (RR)</option>
          <option value="PRIORITY">Priority Scheduling</option>
        </select>
      </div>
      {algo === 'RR' && (
        <div className="vstack">
          <label>Time Quantum</label>
          <input className="number" type="number" min={1} value={quantum} onChange={(e) => setQuantum(Number(e.target.value))} />
        </div>
      )}
      <button className="btn" onClick={() => onRun(algo, quantum)}>Run Scheduling</button>
    </div>
  );
}
