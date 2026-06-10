/** 技术指标计算 (纯 TypeScript，服务端/客户端均可用) */

type Row = Record<string, number | string | null>;

/** 简单移动平均 */
export function addMA(data: Row[], col: string, periods: number[] = [5, 10, 20, 60]): Row[] {
  const vals = data.map(r => Number(r[col]) || 0);
  for (const p of periods) {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += vals[i];
      if (i >= p) sum -= vals[i - p];
      (data[i] as Record<string, unknown>)[`ma${p}`] = i >= p - 1
        ? Math.round((sum / p) * 1000) / 1000
        : null;
    }
  }
  return data;
}

/** 布林带 */
export function addBollinger(data: Row[], col: string, period = 20, mult = 2): Row[] {
  const vals = data.map(r => Number(r[col]) || 0);
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      Object.assign(data[i], { bb_mid: null, bb_upper: null, bb_lower: null });
      continue;
    }
    const slice = vals.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const std = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period);
    Object.assign(data[i], {
      bb_mid: Math.round(mean * 1000) / 1000,
      bb_upper: Math.round((mean + mult * std) * 1000) / 1000,
      bb_lower: Math.round((mean - mult * std) * 1000) / 1000,
    });
  }
  return data;
}

/** MACD */
export function addMACD(data: Row[], col: string, fast = 12, slow = 26, signal = 9): Row[] {
  const vals = data.map(r => Number(r[col]) || 0);
  let emaFast = vals[0], emaSlow = vals[0];
  const difs: number[] = [];
  const af = 2 / (fast + 1), as2 = 2 / (slow + 1), asig = 2 / (signal + 1);

  for (let i = 0; i < vals.length; i++) {
    emaFast = i === 0 ? vals[0] : vals[i] * af + emaFast * (1 - af);
    emaSlow = i === 0 ? vals[0] : vals[i] * as2 + emaSlow * (1 - as2);
    difs.push(emaFast - emaSlow);
  }

  let dea = difs[0];
  for (let i = 0; i < data.length; i++) {
    dea = i === 0 ? difs[0] : difs[i] * asig + dea * (1 - asig);
    Object.assign(data[i], {
      macd_dif: Math.round(difs[i] * 1000) / 1000,
      macd_dea: Math.round(dea * 1000) / 1000,
      macd_bar: Math.round((difs[i] - dea) * 2 * 1000) / 1000,
    });
  }
  return data;
}

/** RSI */
export function addRSI(data: Row[], col: string, period = 14): Row[] {
  const vals = data.map(r => Number(r[col]) || 0);
  let avgGain = 0, avgLoss = 0;
  const alpha = 1 / period;

  for (let i = 0; i < data.length; i++) {
    if (i === 0) { (data[i] as Record<string, unknown>)[`rsi_${period}`] = null; continue; }
    const change = vals[i] - vals[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i < period) { (data[i] as Record<string, unknown>)[`rsi_${period}`] = null; continue; }
    } else {
      avgGain = gain * alpha + avgGain * (1 - alpha);
      avgLoss = loss * alpha + avgLoss * (1 - alpha);
    }
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    (data[i] as Record<string, unknown>)[`rsi_${period}`] = Math.round(rsi * 100) / 100;
  }
  return data;
}

/** KDJ */
export function addKDJ(data: Row[], period = 9, hCol = 'high_qfq', lCol = 'low_qfq', cCol = 'close_qfq'): Row[] {
  let k = 50, d = 50;
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      Object.assign(data[i], { kdj_k: null, kdj_d: null, kdj_j: null });
      continue;
    }
    let hh = -Infinity, ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      const h = Number(data[j][hCol]) || 0;
      const l = Number(data[j][lCol]) || 0;
      if (h > hh) hh = h;
      if (l < ll) ll = l;
    }
    const c = Number(data[i][cCol]) || 0;
    const rsv = hh === ll ? 50 : ((c - ll) / (hh - ll)) * 100;
    k = (2 / 3) * k + (1 / 3) * rsv;
    d = (2 / 3) * d + (1 / 3) * k;
    const j = 3 * k - 2 * d;
    Object.assign(data[i], {
      kdj_k: Math.round(k * 100) / 100,
      kdj_d: Math.round(d * 100) / 100,
      kdj_j: Math.round(j * 100) / 100,
    });
  }
  return data;
}

/** 一键准备图表数据 */
export function prepareChartData(
  data: Row[],
  opts: { showBB?: boolean; showMACD?: boolean; showRSI?: boolean; showKDJ?: boolean } = {}
): Row[] {
  const col = 'close_qfq';
  addMA(data, col);
  if (opts.showBB) addBollinger(data, col);
  if (opts.showMACD) addMACD(data, col);
  if (opts.showRSI) addRSI(data, col);
  if (opts.showKDJ) addKDJ(data);
  return data;
}
