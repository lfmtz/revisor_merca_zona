// Radiografía de carga: qué actividades (SCIAN, clasificación de INEGI) cuentan para cada giro.
// Se usa en el servidor (api/radiografia.ts) y en el navegador. Los códigos no se enciman entre giros.

export const GIROS_RADIOGRAFIA = ['industria', 'construccion', 'reparto', 'alimentos', 'automotriz', 'comida'] as const;
export type GiroRadiografia = typeof GIROS_RADIOGRAFIA[number];

export const NOMBRE_GIRO_RADIOGRAFIA: Record<GiroRadiografia, string> = {
  industria: '🏭 Industria y manufactura',
  construccion: '🧱 Construcción y materiales',
  reparto: '📦 Mayoreo, transporte y almacenes',
  alimentos: '🥖 Abarrotes, panaderías y tortillerías',
  automotriz: '🔧 Talleres y refacciones',
  comida: '🍽️ Restaurantes y comida',
};

/** Códigos SCIAN que suman a cada giro (y los que se RESTAN para no contar doble). */
export const SCIAN_GIRO: Record<GiroRadiografia, { suma: string[]; resta?: string[] }> = {
  industria: { suma: ['31', '32', '33'], resta: ['3118', '3323'] },   // sin panaderías/tortillerías ni herrerías
  construccion: { suma: ['23', '4342', '4671', '3323'] },              // obra, materiales, ferreterías, herrerías
  reparto: { suma: ['431', '432', '433', '435', '436', '437', '484', '492', '493'] }, // mayoreo, autotransporte, paquetería, almacenes
  alimentos: { suma: ['4611', '3118'] },
  automotriz: { suma: ['8111', '4682'] },
  comida: { suma: ['722'] },
};

/** Sectores que normalmente NO compran unidades de carga para su operación (escuelas, salud, gobierno, bancos). */
export const SECTORES_NO_PROSPECTO = new Set(['52', '61', '62', '92', '93']);

export function contarGiros(porCodigo: Record<string, number>): Record<GiroRadiografia, number> {
  const out = {} as Record<GiroRadiografia, number>;
  for (const g of GIROS_RADIOGRAFIA) {
    const r = SCIAN_GIRO[g];
    out[g] = Math.max(0, r.suma.reduce((s, c) => s + (porCodigo[c] || 0), 0) - (r.resta || []).reduce((s, c) => s + (porCodigo[c] || 0), 0));
  }
  return out;
}

/** Giro de carga de una empresa según su código de clase SCIAN (6 dígitos), o null. */
export function giroDeClase(clase: string): GiroRadiografia | null {
  const c = String(clase || '');
  for (const g of GIROS_RADIOGRAFIA) {
    const r = SCIAN_GIRO[g];
    if ((r.resta || []).some(x => c.startsWith(x))) continue;
    if (r.suma.some(x => c.startsWith(x))) return g;
  }
  return null;
}

// ── Agrupaciones de empresas (zonas industriales, centrales de abasto, corredores) ──

export interface EmpresaRadiografia {
  id: string; nombre: string; razon: string; actividad: string; sector: string; giro: GiroRadiografia | null;
  estrato: string; telefono: string; web: string; correo: string; calle: string; colonia: string; cp: string;
  lat: number; lon: number; tipoAgrupacion: string; agrupacion: string; prospecto: boolean;
}

export interface Agrupacion {
  nombre: string;          // nombre registrado en INEGI (p. ej. "CIVAC") o "Concentración en <colonia>"
  tipo: string;            // ZONA INDUSTRIAL, CENTRAL DE ABASTO, … o "Sin nombre"
  conNombre: boolean;
  lat: number; lon: number; radioKm: number;
  empresas: EmpresaRadiografia[];
  grandes: number;         // 51+ empleados
  colonia: string; cp: string;
  giros: [GiroRadiografia, number][];
}

export const esGrande = (estrato: string) => /^(51|101|251)/.test(estrato);
const kmEntre = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180));
const moda = (xs: string[]) => {
  const c = new Map<string, number>();
  for (const x of xs) if (x) c.set(x, (c.get(x) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
};
/** Radio que cubre al 80% de las empresas (las sueltas no lo inflan). */
const radio80 = (es: { lat: number; lon: number }[], c: { lat: number; lon: number }) => {
  const d = es.map(e => kmEntre(c, e)).sort((a, b) => a - b);
  return Math.max(0.3, Math.round((d[Math.floor((d.length - 1) * 0.8)] || 0) * 10) / 10);
};
const normal = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/**
 * Une empresas que están a menos de `epsKm` una de otra (cadena de vecinos) y se queda con los grupos de
 * al menos `min` empresas. Cada grupo toma el nombre de agrupación más repetido en INEGI, si lo hay;
 * así "CIVAC" y "Ciudad Industrial del Valle de Cuernavaca" quedan como una sola.
 */
export function agruparEmpresas(empresas: EmpresaRadiografia[], epsKm = 0.6, min = 4): Agrupacion[] {
  const paso = epsKm / 111;
  const celdas = new Map<string, number[]>();
  empresas.forEach((e, i) => {
    const k = `${Math.floor(e.lat / paso)},${Math.floor(e.lon / paso)}`;
    (celdas.get(k) || celdas.set(k, []).get(k)!).push(i);
  });
  const grupo = new Array(empresas.length).fill(-1);
  let g = 0;
  for (let i = 0; i < empresas.length; i++) {
    if (grupo[i] !== -1) continue;
    grupo[i] = g;
    const cola = [i];
    while (cola.length) {
      const a = empresas[cola.pop()!];
      const ci = Math.floor(a.lat / paso), cj = Math.floor(a.lon / paso);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        for (const j of celdas.get(`${ci + di},${cj + dj}`) || []) {
          if (grupo[j] === -1 && kmEntre(a, empresas[j]) <= epsKm) { grupo[j] = g; cola.push(j); }
        }
      }
    }
    g++;
  }
  const porGrupo = new Map<number, EmpresaRadiografia[]>();
  grupo.forEach((k, i) => (porGrupo.get(k) || porGrupo.set(k, []).get(k)!).push(empresas[i]));

  const out: Agrupacion[] = [];
  for (const es of porGrupo.values()) {
    if (es.length < min) continue;
    const lat = es.reduce((s, e) => s + e.lat, 0) / es.length;
    const lon = es.reduce((s, e) => s + e.lon, 0) / es.length;
    const radio = Math.max(...es.map(e => kmEntre({ lat, lon }, e)));
    // Grupo demasiado extendido (zona urbana continua): se divide con una distancia menor
    if (radio > 2.5 && epsKm > 0.2) { out.push(...agruparEmpresas(es, epsKm * 0.6, min)); continue; }
    const nombre = moda(es.map(e => normal(e.agrupacion)));
    const tipo = nombre ? moda(es.filter(e => normal(e.agrupacion) === nombre).map(e => normal(e.tipoAgrupacion))) : '';
    const colonia = moda(es.map(e => e.colonia));
    const conteo = new Map<GiroRadiografia, number>();
    for (const e of es) if (e.giro) conteo.set(e.giro, (conteo.get(e.giro) || 0) + 1);
    out.push({
      nombre: nombre || `Concentración en ${colonia || 'zona sin colonia'}`,
      tipo: tipo || 'Sin nombre en INEGI', conNombre: !!nombre,
      lat, lon, radioKm: radio80(es, { lat, lon }),
      empresas: es, grandes: es.filter(e => esGrande(e.estrato)).length,
      colonia, cp: moda(es.map(e => e.cp)),
      giros: [...conteo.entries()].sort((a, b) => b[1] - a[1]),
    });
  }
  return unirMismoNombre(out).sort((a, b) => b.grandes - a.grandes || b.empresas.length - a.empresas.length);
}

/** Une grupos con el mismo nombre de INEGI que están a menos de 4 km (una misma zona industrial partida). */
function unirMismoNombre(grupos: Agrupacion[]): Agrupacion[] {
  const out: Agrupacion[] = [];
  for (const g of grupos) {
    const otro = g.conNombre ? out.find(o => o.conNombre && o.nombre === g.nombre && kmEntre(o, g) < 4) : undefined;
    if (!otro) { out.push({ ...g, empresas: [...g.empresas] }); continue; }
    const es = [...otro.empresas, ...g.empresas];
    const lat = es.reduce((s, e) => s + e.lat, 0) / es.length, lon = es.reduce((s, e) => s + e.lon, 0) / es.length;
    const conteo = new Map<GiroRadiografia, number>();
    for (const e of es) if (e.giro) conteo.set(e.giro, (conteo.get(e.giro) || 0) + 1);
    Object.assign(otro, {
      empresas: es, lat, lon, grandes: otro.grandes + g.grandes,
      radioKm: radio80(es, { lat, lon }),
      colonia: moda(es.map(e => e.colonia)), cp: moda(es.map(e => e.cp)),
      giros: [...conteo.entries()].sort((a, b) => b[1] - a[1]),
    });
  }
  return out;
}
