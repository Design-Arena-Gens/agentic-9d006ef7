export type ProcessType = 'CPU' | 'IO';

export interface ProcessInput {
  id: string;
  arrivalTime: number; // ms or time units
  burstTime?: number; // optional if predicted
  priority: number; // lower number => higher priority
  processType: ProcessType;
  memoryMB: number;
}

export interface Process extends Required<Omit<ProcessInput, 'burstTime'>> {
  burstTime: number;
}

export interface ScheduledSlice {
  processId: string | 'IDLE';
  start: number;
  end: number;
}

export interface ScheduleResult {
  slices: ScheduledSlice[];
  completionTimeByProcess: Record<string, number>;
  waitingTimeByProcess: Record<string, number>;
  turnaroundTimeByProcess: Record<string, number>;
  totalTime: number;
  busyTime: number;
}

export interface MetricsSummary {
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  throughput: number; // processes per unit time
  cpuUtilization: number; // 0..1
}
