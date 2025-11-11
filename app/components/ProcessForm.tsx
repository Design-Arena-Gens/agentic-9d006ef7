"use client";

import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { ProcessInput } from '@lib/types';
import historyData from '@data/history.json';
import { buildTrainingRows, predictBurstTimes, trainModel } from '@lib/ml';

const processSchema = z.object({
  id: z.string().min(1),
  arrivalTime: z.coerce.number().min(0),
  burstTime: z.union([z.coerce.number().min(1), z.literal("")]).transform((v) => (v === "" ? undefined : Number(v))),
  priority: z.coerce.number().min(0),
  processType: z.enum(["CPU", "IO"]),
  memoryMB: z.coerce.number().min(1),
});

export type OnProcessesChange = (procs: ProcessInput[]) => void;

export default function ProcessForm({ onChange }: { onChange: OnProcessesChange }) {
  const [rows, setRows] = useState<ProcessInput[]>([
    { id: 'P1', arrivalTime: 0, burstTime: 120, priority: 2, processType: 'CPU', memoryMB: 512 },
    { id: 'P2', arrivalTime: 50, burstTime: 80, priority: 1, processType: 'IO', memoryMB: 256 },
    { id: 'P3', arrivalTime: 110, burstTime: 200, priority: 3, processType: 'CPU', memoryMB: 1024 },
  ]);

  useEffect(() => { onChange(rows); }, [rows, onChange]);

  const rfModel = useMemo(() => {
    const rows = buildTrainingRows(historyData as any);
    return trainModel(rows);
  }, []);

  function updateRow(idx: number, key: keyof ProcessInput, value: any) {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: value } as ProcessInput;
      return next;
    });
  }

  function addRow() {
    const nextIdNum = rows.length + 1;
    setRows((prev) => [...prev, { id: `P${nextIdNum}`, arrivalTime: 0, priority: 0, processType: 'CPU', memoryMB: 256 }]);
  }

  function removeRow(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }

  function predictBursts() {
    const predictions = predictBurstTimes(rfModel, rows);
    setRows((prev) => prev.map((p, i) => ({ ...p, burstTime: Math.round(predictions[i]) })));
  }

  return (
    <div className="card vstack">
      <div className="hstack" style={{ justifyContent: 'space-between' }}>
        <h2>Processes</h2>
        <div className="hstack">
          <button className="btn secondary" onClick={addRow}>Add Process</button>
          <button className="btn" onClick={predictBursts}>Predict Burst (RF)</button>
        </div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Arrival</th>
              <th>Burst</th>
              <th>Priority</th>
              <th>Type</th>
              <th>Memory (MB)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, idx) => (
              <tr key={p.id}>
                <td>
                  <input className="input" value={p.id} onChange={(e) => updateRow(idx, 'id', e.target.value)} />
                </td>
                <td>
                  <input className="number" type="number" value={p.arrivalTime} onChange={(e) => updateRow(idx, 'arrivalTime', Number(e.target.value))} />
                </td>
                <td>
                  <input className="number" type="number" value={p.burstTime ?? ''} placeholder="(predict)" onChange={(e) => updateRow(idx, 'burstTime', e.target.value === '' ? undefined : Number(e.target.value))} />
                </td>
                <td>
                  <input className="number" type="number" value={p.priority} onChange={(e) => updateRow(idx, 'priority', Number(e.target.value))} />
                </td>
                <td>
                  <select className="select" value={p.processType} onChange={(e) => updateRow(idx, 'processType', e.target.value as any)}>
                    <option value="CPU">CPU</option>
                    <option value="IO">IO</option>
                  </select>
                </td>
                <td>
                  <input className="number" type="number" value={p.memoryMB} onChange={(e) => updateRow(idx, 'memoryMB', Number(e.target.value))} />
                </td>
                <td>
                  <button className="btn secondary" onClick={() => removeRow(idx)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="footer">Tip: Leave Burst blank to use AI prediction.</div>
    </div>
  );
}
