import { ProcessInput } from './types';

export interface TrainingRow {
  features: number[];
  burstTime: number;
}

export interface RFModel {
  trees: { tree: TreeNode; featureIdx: number[] }[];
}

function featureize(p: ProcessInput): number[] {
  // Normalize simple features for demo
  const typeCode = p.processType === 'CPU' ? 1 : 0;
  const mem = p.memoryMB / 4096; // assume up to ~4GB
  const priorityInv = 1 / (1 + p.priority);
  const arrival = p.arrivalTime / 1000; // scale seconds
  const burstKnown = (p.burstTime ?? 0) / 1000;
  return [typeCode, mem, priorityInv, arrival, burstKnown];
}

export function trainModel(rows: TrainingRow[]): RFModel {
  const nTrees = Math.min(50, Math.max(10, Math.floor(rows.length / 2)));
  if (rows.length < 5) return { trees: [] };
  const X = rows.map((r) => r.features);
  const y = rows.map((r) => r.burstTime);

  const numFeatures = X[0].length;
  const trees: { tree: TreeNode; featureIdx: number[] }[] = [];
  function sampleWithReplacement<T>(arr: T[], n: number): T[] {
    const out: T[] = [];
    for (let i = 0; i < n; i++) out.push(arr[Math.floor(Math.random() * arr.length)]);
    return out;
  }
  function pickFeatureIdx(): number[] {
    const k = Math.max(1, Math.floor(Math.sqrt(numFeatures)));
    const idx = Array.from({ length: numFeatures }, (_, i) => i);
    // shuffle and pick first k
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx.slice(0, k);
  }
  for (let t = 0; t < nTrees; t++) {
    const bootIdx = sampleWithReplacement(X.map((_, i) => i), X.length);
    const featIdx = pickFeatureIdx();
    const Xb = bootIdx.map((i) => featIdx.map((f) => X[i][f]));
    const yb = bootIdx.map((i) => y[i]);
    const tree = trainTree(Xb, yb, { maxDepth: 8, minSamples: 3 });
    trees.push({ tree, featureIdx: featIdx });
  }
  return { trees };
}

export function predictBurstTimes(model: RFModel, inputs: ProcessInput[]): number[] {
  const X = inputs.map(featureize);
  if (!model.trees || model.trees.length === 0) {
    // Fallback: exponential averaging heuristic from known burst if present
    return X.map((f) => Math.max(10, f[4] > 0 ? f[4] * 800 : 200));
  }
  const preds = X.map((x) => {
    const votes = model.trees.map(({ tree, featureIdx }) => predictTree(tree, featureIdx.map((f) => x[f])));
    const avg = votes.reduce((a, b) => a + b, 0) / votes.length;
    return avg;
  });
  return preds.map((p) => Math.max(1, p));
}

export function buildTrainingRows(history: Array<ProcessInput & { actualBurstTime: number }>): TrainingRow[] {
  return history.map((h) => ({ features: featureize(h), burstTime: h.actualBurstTime }));
}

// --- Minimal regression tree implementation ---
type TreeNode =
  | { kind: 'leaf'; value: number }
  | { kind: 'node'; feature: number; threshold: number; left: TreeNode; right: TreeNode };

function variance(values: number[]): number {
  const n = values.length;
  if (n === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  return values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
}

function trainTree(X: number[][], y: number[], opts: { maxDepth: number; minSamples: number }): TreeNode {
  if (opts.maxDepth <= 0 || X.length <= opts.minSamples) {
    return { kind: 'leaf', value: y.reduce((a, b) => a + b, 0) / Math.max(1, y.length) };
  }
  const nFeatures = X[0].length;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestScore = Infinity;
  let bestLeftIdx: number[] = [];
  let bestRightIdx: number[] = [];

  for (let f = 0; f < nFeatures; f++) {
    const pairs = X.map((row, i) => ({ x: row[f], idx: i })).sort((a, b) => a.x - b.x);
    for (let i = 1; i < pairs.length; i++) {
      if (pairs[i].x === pairs[i - 1].x) continue;
      const thr = (pairs[i].x + pairs[i - 1].x) / 2;
      const leftIdx = pairs.filter((p) => p.x <= thr).map((p) => p.idx);
      const rightIdx = pairs.filter((p) => p.x > thr).map((p) => p.idx);
      if (leftIdx.length < opts.minSamples || rightIdx.length < opts.minSamples) continue;
      const leftVar = variance(leftIdx.map((i2) => y[i2]));
      const rightVar = variance(rightIdx.map((i2) => y[i2]));
      const score = (leftVar * leftIdx.length + rightVar * rightIdx.length) / (leftIdx.length + rightIdx.length);
      if (score < bestScore) {
        bestScore = score;
        bestFeature = f;
        bestThreshold = thr;
        bestLeftIdx = leftIdx;
        bestRightIdx = rightIdx;
      }
    }
  }

  if (bestFeature === -1) {
    return { kind: 'leaf', value: y.reduce((a, b) => a + b, 0) / Math.max(1, y.length) };
  }

  const XL = bestLeftIdx.map((i) => X[i]);
  const yL = bestLeftIdx.map((i) => y[i]);
  const XR = bestRightIdx.map((i) => X[i]);
  const yR = bestRightIdx.map((i) => y[i]);

  const left = trainTree(XL, yL, { maxDepth: opts.maxDepth - 1, minSamples: opts.minSamples });
  const right = trainTree(XR, yR, { maxDepth: opts.maxDepth - 1, minSamples: opts.minSamples });
  return { kind: 'node', feature: bestFeature, threshold: bestThreshold, left, right };
}

function predictTree(tree: TreeNode, x: number[]): number {
  let node = tree;
  while (node.kind === 'node') {
    node = x[node.feature] <= node.threshold ? node.left : node.right;
  }
  return node.value;
}
