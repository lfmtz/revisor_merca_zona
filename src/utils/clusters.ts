// Detección de clusters (concentraciones) de negocios sobre la rejilla del mapa de calor.
// 1) Se suaviza la rejilla (3×3) para unir cuadros vecinos de un mismo corredor.
// 2) Se toman los cuadros "calientes" (los más densos) y se agrupan los que se tocan.
// 3) Cada grupo es un cluster: se mide cuántos negocios tiene, su centro y su radio.

export interface Cluster {
  lat: number;
  lon: number;
  negocios: number;     // negocios reales dentro del cluster
  cuadros: number;      // cuadros de ~275 m que abarca
  radioKm: number;      // radio que lo cubre (para pautar con un pin en Meta)
  densidad: number;     // negocios por km²
}

const kmLon = (lat: number) => 111 * Math.cos((lat * Math.PI) / 180);

/** Suavizado 3×3 (centro 4, lados 2, esquinas 1). Claves "i,j" de la rejilla. */
export function suavizar(base: Map<string, number>): Map<string, number> {
  const suav = new Map<string, number>();
  base.forEach((_, k) => {
    const [i, j] = k.split(',').map(Number);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const kk = `${i + di},${j + dj}`;
      if (suav.has(kk)) continue;
      let sum = 0, peso = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const w = (a === 0 ? 2 : 1) * (b === 0 ? 2 : 1);
        sum += (base.get(`${i + di + a},${j + dj + b}`) || 0) * w;
        peso += w;
      }
      if (sum > 0) suav.set(kk, sum / peso);
    }
  });
  return suav;
}

export function detectarClusters(base: Map<string, number>, paso: number, max = 5): Cluster[] {
  const total = [...base.values()].reduce((s, v) => s + v, 0);
  if (total < 10) return [];
  const suav = suavizar(base);
  const vals = [...suav.values()].sort((a, b) => a - b);
  // Umbral: el 15% de cuadros más densos (y al menos el doble del promedio)
  const prom = vals.reduce((s, v) => s + v, 0) / vals.length;
  const umbral = Math.max(vals[Math.floor(vals.length * 0.85)] ?? 0, prom * 2);
  const calientes = new Set([...suav.entries()].filter(([, v]) => v >= umbral).map(([k]) => k));

  const vistos = new Set<string>();
  const grupos: string[][] = [];
  for (const k of calientes) {
    if (vistos.has(k)) continue;
    const cola = [k], grupo: string[] = [];
    vistos.add(k);
    while (cola.length) {
      const c = cola.pop()!;
      grupo.push(c);
      const [i, j] = c.split(',').map(Number);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const n = `${i + a},${j + b}`;
        if (calientes.has(n) && !vistos.has(n)) { vistos.add(n); cola.push(n); }
      }
    }
    grupos.push(grupo);
  }

  const clusters: Cluster[] = grupos.map(g => {
    let n = 0, la = 0, lo = 0;
    for (const k of g) {
      const [i, j] = k.split(',').map(Number);
      const v = base.get(k) || 0;
      n += v; la += (i + 0.5) * paso * v; lo += (j + 0.5) * paso * v;
    }
    if (!n) return null;
    const lat = la / n, lon = lo / n;
    let r = 0;
    for (const k of g) {
      const [i, j] = k.split(',').map(Number);
      const d = Math.hypot(((i + 0.5) * paso - lat) * 111, ((j + 0.5) * paso - lon) * kmLon(lat));
      if ((base.get(k) || 0) > 0) r = Math.max(r, d);
    }
    const areaKm2 = g.length * (paso * 111) * (paso * kmLon(lat));
    return {
      lat, lon, negocios: n, cuadros: g.length,
      radioKm: Math.max(0.5, Math.round((r + (paso * 111) / 2) * 10) / 10),
      densidad: Math.round(n / areaKm2),
    };
  }).filter((c): c is Cluster => !!c && c.negocios >= 5);

  return clusters.sort((a, b) => b.negocios - a.negocios).slice(0, max);
}
