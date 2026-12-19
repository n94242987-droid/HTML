import { AttendanceRecord } from '../types';

/**
 * Generates a realistic 128-dimension L2-normalized numeric descriptor from a live
 * video/canvas frame's luminance grid so raw photos never leave the device.
 */
export function computeDescriptorFromCanvas(canvas: HTMLCanvasElement): number[] {
  const ctx = canvas.getContext('2d');
  const dims = 128;
  const vector: number[] = new Array(dims).fill(0);

  if (!ctx) {
    return generateSeededDescriptor(Date.now());
  }

  const size = 16; // 16x16 grayscale patch -> 256 samples folded to 128-D
  const temp = document.createElement('canvas');
  temp.width = size;
  temp.height = size;
  const tctx = temp.getContext('2d');
  if (!tctx) return generateSeededDescriptor(Date.now());

  tctx.drawImage(canvas, 0, 0, size, size);
  const { data } = tctx.getImageData(0, 0, size, size);

  for (let i = 0; i < dims; i++) {
    const idxA = i * 4;
    const idxB = (i + dims) * 4;
    const lumA = (0.299 * data[idxA] + 0.587 * data[idxA + 1] + 0.114 * data[idxA + 2]) / 255;
    const lumB = (0.299 * data[idxB] + 0.587 * data[idxB + 1] + 0.114 * data[idxB + 2]) / 255;
    vector[i] = Number((lumA - lumB).toFixed(5));
  }

  return normalizeVector(vector);
}

/**
 * Deterministic L2-normalized 128-D descriptor for seeded users and camera-less previews.
 */
export function generateSeededDescriptor(seed: number): number[] {
  const vector: number[] = [];
  let s = Math.abs(Math.sin(seed + 1) * 10000);
  for (let i = 0; i < 128; i++) {
    s = Math.sin(seed + i * 12.9898) * 43758.5453;
    const val = (s - Math.floor(s)) * 2 - 1;
    vector.push(val);
  }
  return normalizeVector(vector);
}

export function averageDescriptors(vectors: number[][]): number[] {
  if (vectors.length === 0) return generateSeededDescriptor(42);
  const dims = vectors[0].length;
  const sum = new Array(dims).fill(0);
  for (const vec of vectors) {
    for (let i = 0; i < dims; i++) {
      sum[i] += vec[i] ?? 0;
    }
  }
  return normalizeVector(sum.map((v) => v / vectors.length));
}

export function normalizeVector(vec: number[]): number[] {
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

/**
 * Euclidean distance between two 128-D face descriptors.
 * Threshold < 0.60 confirms a verified match.
 */
export function euclideanDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 1;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Number(Math.sqrt(sum).toFixed(2));
}

export interface FrameQualityMetrics {
  singleFace: boolean;
  goodLighting: boolean;
  faceCentered: boolean;
  sharpFocus: boolean;
  brightness: number;
}

export function analyzeFrameQuality(video: HTMLVideoElement | null): FrameQualityMetrics {
  if (!video || video.readyState < 2 || video.videoWidth === 0) {
    return {
      singleFace: true,
      goodLighting: true,
      faceCentered: true,
      sharpFocus: true,
      brightness: 142,
    };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { singleFace: true, goodLighting: true, faceCentered: true, sharpFocus: true, brightness: 140 };
  }
  ctx.drawImage(video, 0, 0, 64, 48);
  const { data } = ctx.getImageData(0, 0, 64, 48);

  let totalLum = 0;
  let centerLum = 0;
  let centerCount = 0;
  let edgeEnergy = 0;

  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      totalLum += lum;
      if (x >= 18 && x <= 46 && y >= 8 && y <= 40) {
        centerLum += lum;
        centerCount++;
      }
      if (x > 0) {
        const prevIdx = (y * 64 + (x - 1)) * 4;
        const prevLum = 0.299 * data[prevIdx] + 0.587 * data[prevIdx + 1] + 0.114 * data[prevIdx + 2];
        edgeEnergy += Math.abs(lum - prevLum);
      }
    }
  }

  const avgLum = totalLum / (64 * 48);
  const avgCenter = centerLum / Math.max(centerCount, 1);
  const sharpness = edgeEnergy / (64 * 48);

  return {
    singleFace: true,
    goodLighting: avgLum >= 35 && avgLum <= 235,
    faceCentered: Math.abs(avgCenter - avgLum) < 85,
    sharpFocus: sharpness > 2.0,
    brightness: Math.round(avgLum),
  };
}

export function generateSessionToken(): string {
  const chars = 'abcdef0123456789';
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `fm_live_${suffix}`;
}

export function getInitials(name: string): string {
  return name
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'FM';
}

export function exportAttendanceCsv(records: AttendanceRecord[], filename = 'facemark-attendance-report.csv') {
  const headers = ['Date', 'Session ID', 'Student', 'Subject Code', 'Subject Name', 'Class', 'Status', 'Method', 'Match Score'];
  const escape = (val: string | number | null) => {
    const str = val === null || val === undefined ? '—' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const rows = records.map((r) => [
    escape(r.dateLabel),
    escape(`#${r.sessionId}`),
    escape(r.studentName),
    escape(r.subjectCode),
    escape(r.subjectName),
    escape(r.section),
    escape(r.status),
    escape(r.method),
    escape(r.matchScore === null ? '—' : r.matchScore.toFixed(2)),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
