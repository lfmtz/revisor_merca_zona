import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Lead } from '../types';
import { ResultadoNse, ColoniaNse } from '../services/denueScan';
import { PUNTO_PARTIDA, rutaDesdeTrabajo } from '../services/apifyService';
import { cargarAgebs, perfilZona, Ageb } from '../services/censo';
import { suavizar, detectarClusters, Cluster } from '../utils/clusters';
import { NOMBRE_SEGMENTO } from '../utils/modelos';

// Mapa de la zona con 3 vistas claras:
//  1) Colonias por nivel socioeconómico (círculo por colonia: color = nivel, tamaño = negocios)
//  2) Mapa de calor real (cuadritos de ~275 m coloreados por concentración de negocios)
//  3) Negocios agrupados (burbujas con número que se separan al hacer zoom)

type Vista = 'colonias' | 'calor' | 'negocios' | 'hogares';
type VarHogar = 'nivel' | 'sinauto' | 'adultos';
type CapaCalor = 'total' | 'alto' | 'bajo' | 'carga';
const CAPAS_GENERALES = [['total', 'Todos los negocios'], ['alto', 'Giros de zona alta'], ['bajo', 'Giros populares']] as const;
const CAPAS_CARGA = [['construccion', '🧱 Construcción'], ['reparto', '📦 Reparto y mayoreo'], ['alimentos', '🥖 Abarrotes y alimentos'],
  ['automotriz', '🔧 Talleres'], ['comida', '🍽️ Restaurantes']] as const;
const TODOS_CARGA = CAPAS_CARGA.map(([k]) => k as string);
/** Valor de un cuadro: capa general, o la SUMA de los giros de carga marcados. */
const valorCapa = (d: ResultadoNse['densidad'][number], c: CapaCalor, segs: string[]) =>
  c === 'carga' ? segs.reduce((s, k) => s + (d.seg?.[k] || 0), 0) : d[c];
const nombreCapa = (c: CapaCalor, segs: string[]) =>
  c === 'total' ? 'negocios' : c === 'alto' ? 'giros de zona alta' : c === 'bajo' ? 'giros populares'
    : segs.length === TODOS_CARGA.length ? 'negocios de todos los giros de carga'
    : `negocios de ${segs.map(k => NOMBRE_SEGMENTO[k].toLowerCase()).join(' + ')}`;

const NIVELES = [
  { nivel: 'A/B', color: '#16A34A', texto: 'Alto' },
  { nivel: 'C+', color: '#65A30D', texto: 'Medio alto' },
  { nivel: 'C', color: '#CA8A04', texto: 'Medio' },
  { nivel: 'C-', color: '#EA580C', texto: 'Medio bajo' },
  { nivel: 'D+', color: '#DC2626', texto: 'Bajo' },
  { nivel: 'D/E', color: '#991B1B', texto: 'Muy bajo' },
] as const;
const COLOR_NIVEL: Record<string, string> = Object.fromEntries(NIVELES.map(n => [n.nivel, n.color]));
const SIN_DATOS = '#9CA3AF';

// Escala de calor (de poca a mucha concentración)
const ESCALA_CALOR = ['#FDE68A', '#FDBA74', '#F97316', '#DC2626', '#7F1D1D'];

// Mapas base gratuitos y sin clave (CARTO ya exige API key).
const FONDOS = {
  claro: {
    nombre: 'Mapa claro',
    capas: [
      { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        opts: { maxZoom: 16, attribution: 'Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap' } },
      { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        opts: { maxZoom: 16, pane: 'etiquetas' } },
    ],
  },
  calles: {
    nombre: 'Calles',
    capas: [
      { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        opts: { maxZoom: 19, attribution: '&copy; OpenStreetMap' } },
    ],
  },
} as const;
type Fondo = keyof typeof FONDOS;

function esc(t: string): string {
  return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

interface Props {
  nse: ResultadoNse;
  leads: Lead[];
  centroLat: number;
  centroLon: number;
  radioKm?: number;
  municipio?: string;
}

// Escala verde→rojo para porcentajes (0 = bajo, 100 = alto)
const ESCALA_PCT = ['#DBEAFE', '#93C5FD', '#60A5FA', '#3B82F6', '#1D4ED8', '#1E3A8A'];

export const MapaZona: React.FC<Props> = ({ nse, leads, centroLat, centroLon, radioKm = 5, municipio = '' }) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capaDatos = useRef<L.LayerGroup | null>(null);
  const capaBase = useRef<L.LayerGroup | null>(null);
  const [vista, setVista] = useState<Vista>('colonias');
  const [nivelesActivos, setNivelesActivos] = useState<Set<string>>(new Set(NIVELES.map(n => n.nivel)));
  const [capaCalor, setCapaCalor] = useState<CapaCalor>('total');
  const [segsSel, setSegsSel] = useState<string[]>([]);   // giros de carga marcados (uno o varios)
  const alternarSeg = (k: string) => {
    const sig = segsSel.includes(k) ? segsSel.filter(x => x !== k) : [...segsSel, k];
    setSegsSel(sig);
    setCapaCalor(sig.length ? 'carga' : 'total');
  };
  const [filtroGiro, setFiltroGiro] = useState('');
  const [mostrarAnillos, setMostrarAnillos] = useState(true);
  const [zoom, setZoom] = useState(13);
  const [fondo, setFondo] = useState<Fondo>('claro');
  const [agebs, setAgebs] = useState<Ageb[] | null>(null);
  const [censoError, setCensoError] = useState<string | null>(null);
  const [varHogar, setVarHogar] = useState<VarHogar>('nivel');
  const [copiado, setCopiado] = useState<number | null>(null);

  // Rejilla de la capa elegida y sus clusters (concentraciones de negocios)
  const pasoCalor = nse.densidad[0]?.paso || 0.0025;
  const baseCalor = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of nse.densidad) {
      const v = valorCapa(d, capaCalor, segsSel);
      if (v > 0) m.set(`${Math.round(d.lat / pasoCalor)},${Math.round(d.lon / pasoCalor)}`, v);
    }
    return m;
  }, [nse, capaCalor, segsSel, pasoCalor]);
  const clusters = useMemo(() => {
    return detectarClusters(baseCalor, pasoCalor).map(c => {
      // Colonia y C.P. más cercanos al centro del cluster
      // (solo colonias con suficientes negocios: las chicas suelen ser capturas con colonia o C.P. equivocados)
      const confiables = nse.colonias.filter(x => x.total >= 25);
      let mejor: ColoniaNse | null = null, dmin = Infinity;
      for (const col of (confiables.length ? confiables : nse.colonias)) {
        const d = Math.hypot((col.lat - c.lat) * 111, (col.lon - c.lon) * 105);
        if (d < dmin) { dmin = d; mejor = col; }
      }
      const dist = Math.hypot((c.lat - PUNTO_PARTIDA.lat) * 111, (c.lon - PUNTO_PARTIDA.lon) * 105);
      return { ...c, colonia: mejor?.colonia || '', cp: mejor?.cp || '', distKm: Math.round(dist * 10) / 10 };
    });
  }, [baseCalor, pasoCalor, nse]);

  useEffect(() => {
    if (vista !== 'hogares' || agebs) return;
    cargarAgebs()
      .then(t => setAgebs(perfilZona(t, PUNTO_PARTIDA, radioKm, municipio).agebs))
      .catch(e => setCensoError(e?.message || 'Sin datos del censo'));
  }, [vista]);
  const capaFondo = useRef<L.LayerGroup | null>(null);

  const nivelPorColonia = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of nse.colonias) if (c.indice !== null) m.set(c.colonia.toLowerCase(), c.nivel.nivel);
    return m;
  }, [nse]);

  // ── Crear el mapa una sola vez ───────────────────────────
  useEffect(() => {
    if (!contenedor.current || mapa.current) return;
    const m = L.map(contenedor.current, { zoomControl: true, preferCanvas: true })
      .setView([centroLat, centroLon], 13);
    m.attributionControl.addAttribution('Datos: DENUE INEGI');
    // Panel para que los nombres de calles queden ENCIMA de los colores del mapa de calor
    m.createPane('etiquetas');
    const pe = m.getPane('etiquetas')!;
    pe.style.zIndex = '450';
    pe.style.pointerEvents = 'none';
    capaFondo.current = L.layerGroup().addTo(m);
    capaBase.current = L.layerGroup().addTo(m);
    capaDatos.current = L.layerGroup().addTo(m);
    m.on('zoomend', () => setZoom(m.getZoom()));
    mapa.current = m;

    // Encuadrar la zona escaneada
    const pts = nse.colonias.filter(c => c.indice !== null).map(c => L.latLng(c.lat, c.lon));
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts).pad(0.08));
    setZoom(m.getZoom());
    setTimeout(() => m.invalidateSize(), 150);

    return () => { m.remove(); mapa.current = null; };
  }, []);

  // ── Mapa base (con cambio automático si falla) ───────────
  useEffect(() => {
    const g = capaFondo.current;
    if (!g) return;
    g.clearLayers();
    let errores = 0;
    for (const c of FONDOS[fondo].capas) {
      const t = L.tileLayer(c.url, c.opts as L.TileLayerOptions);
      t.on('tileerror', () => {
        errores++;
        if (errores === 6) setFondo(f => (f === 'claro' ? 'calles' : 'claro'));
      });
      t.addTo(g);
    }
  }, [fondo]);

  // ── Tu trabajo + anillos de distancia ────────────────────
  useEffect(() => {
    const g = capaBase.current;
    if (!g) return;
    g.clearLayers();
    const base = L.latLng(PUNTO_PARTIDA.lat, PUNTO_PARTIDA.lon);
    if (mostrarAnillos) {
      for (const km of [2, 5, 10]) {
        L.circle(base, {
          radius: km * 1000, color: '#7C3AED', weight: 1.5, dashArray: '6 6', fill: false, interactive: false,
        }).addTo(g);
        const etiqueta = L.latLng(PUNTO_PARTIDA.lat + km / 111, PUNTO_PARTIDA.lon);
        L.marker(etiqueta, {
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<span style="background:#7C3AED;color:#fff;font:700 10px Poppins,sans-serif;padding:1px 6px;border-radius:8px;white-space:nowrap">${km} km</span>`,
            iconSize: [36, 14], iconAnchor: [18, 7],
          }),
        }).addTo(g);
      }
    }
    L.marker(base, {
      zIndexOffset: 2000,
      icon: L.divIcon({
        className: '',
        html: `<div style="width:30px;height:30px;border-radius:50%;background:#7C3AED;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-size:15px">⭐</div>`,
        iconSize: [30, 30], iconAnchor: [15, 15],
      }),
    }).bindPopup(`<b>${esc(PUNTO_PARTIDA.nombre)}</b><br>${esc(PUNTO_PARTIDA.direccion)}`).addTo(g);
  }, [mostrarAnillos, PUNTO_PARTIDA.lat, PUNTO_PARTIDA.lon]);

  // ── Capa de datos según la vista ─────────────────────────
  useEffect(() => {
    const m = mapa.current, g = capaDatos.current;
    if (!m || !g) return;
    g.clearLayers();

    if (vista === 'colonias') {
      const visibles = nse.colonias.filter(c => c.indice !== null && nivelesActivos.has(c.nivel.nivel));
      const max = Math.max(1, ...visibles.map(c => c.total));
      // Grandes primero para que las chicas queden encima
      [...visibles].sort((a, b) => b.total - a.total).forEach((c: ColoniaNse) => {
        const radio = 7 + 15 * Math.sqrt(c.total / max);
        const color = COLOR_NIVEL[c.nivel.nivel] || SIN_DATOS;
        const mk = L.circleMarker([c.lat, c.lon], {
          radius: radio, color: '#FFFFFF', weight: 2, fillColor: color, fillOpacity: 0.85,
        });
        mk.bindTooltip(`<b>${esc(c.colonia)}</b> · ${c.nivel.nivel}`, {
          direction: 'top', offset: [0, -radio], permanent: zoom >= 15, className: 'tooltip-colonia',
        });
        mk.bindPopup(`
          <div style="font-family:Poppins,sans-serif;min-width:220px">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span style="background:${color};color:#fff;font-weight:800;padding:3px 8px;border-radius:6px">${c.nivel.nivel}</span>
              <b style="font-size:13px">${esc(c.colonia)}</b>
            </div>
            <div style="font-size:12px;color:#334155;line-height:1.5">
              C.P. ${esc(c.cp)} · ${c.total.toLocaleString('es-MX')} negocios<br>
              Índice ${c.indice}/100 · ${c.distancia_km} km de tu trabajo<br>
              <span style="color:#6B21A8">🚗 ${esc(c.nivel.perfilVenta)}</span>
            </div>
            <a href="${rutaDesdeTrabajo(c.lat, c.lon)}" target="_blank" rel="noopener"
               style="display:block;margin-top:8px;text-align:center;background:#16A34A;color:#fff;font-weight:700;padding:6px;border-radius:8px;text-decoration:none">🧭 Cómo llegar</a>
          </div>`);
        mk.addTo(g);
      });
    }

    if (vista === 'calor') {
      // Suavizado 3×3 para ver corredores y no "ruido"
      const paso = pasoCalor;
      const base = baseCalor;
      const suav = suavizar(base);
      const valores = [...suav.values()].sort((x, y) => x - y);
      const n = ESCALA_CALOR.length;
      const cortes = ESCALA_CALOR.map((_, i) => valores[Math.floor((i / n) * (valores.length - 1))] ?? 0);
      const colorDe = (v: number) => {
        let idx = 0;
        for (let i = 0; i < cortes.length; i++) if (v >= cortes[i]) idx = i;
        return idx;
      };
      const etiqueta = nombreCapa(capaCalor, segsSel);
      suav.forEach((v, k) => {
        const [i, j] = k.split(',').map(Number);
        const idx = colorDe(v);
        const r = L.rectangle([[i * paso, j * paso], [(i + 1) * paso, (j + 1) * paso]], {
          stroke: false, fillColor: ESCALA_CALOR[idx], fillOpacity: 0.35 + idx * 0.1,
        });
        const real = base.get(k) || 0;
        r.bindTooltip(`${real.toLocaleString('es-MX')} ${etiqueta} en este cuadro (~275 m)`, { sticky: true });
        r.addTo(g);
      });
      // Clusters: círculo punteado + número
      clusters.forEach((c, idx) => {
        L.circle([c.lat, c.lon], { radius: c.radioKm * 1000, color: '#6B21A8', weight: 2, dashArray: '6 5', fill: false }).addTo(g);
        const mk = L.marker([c.lat, c.lon], {
          icon: L.divIcon({
            className: '',
            html: `<div style="width:28px;height:28px;border-radius:50%;background:#6B21A8;color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)">${idx + 1}</div>`,
            iconSize: [28, 28], iconAnchor: [14, 14],
          }),
          zIndexOffset: 1000,
        });
        mk.bindPopup(`<div style="font-family:Poppins,sans-serif;font-size:12px;min-width:190px">
          <div style="font-weight:800;color:#6B21A8">Cluster #${idx + 1}</div>
          <div><b>${c.negocios.toLocaleString('es-MX')}</b> ${esc(etiqueta)}</div>
          <div>${esc(c.colonia)} ${c.cp ? '· C.P. ' + esc(c.cp) : ''}</div>
          <div style="color:#64748B">Radio ≈ ${c.radioKm} km · ${c.distKm} km de tu punto</div>
          <a href="${rutaDesdeTrabajo(c.lat, c.lon)}" target="_blank" rel="noopener"
             style="display:block;margin-top:6px;text-align:center;background:#16A34A;color:#fff;font-weight:700;padding:5px;border-radius:8px;text-decoration:none">🧭 Cómo llegar</a>
        </div>`);
        mk.addTo(g);
      });
    }

    if (vista === 'hogares' && agebs) {
      for (const a of agebs) {
        let color = SIN_DATOS, etiqueta = '';
        const adultos = a.pob ? Math.round(100 * (((a.p18_24 || 0) + (a.p25_59 || 0)) / a.pob)) : null;
        if (varHogar === 'nivel') { color = COLOR_NIVEL[a.nivel] || SIN_DATOS; etiqueta = `NSE hogares ${a.nivel}`; }
        if (varHogar === 'sinauto' && a.auto != null) {
          const v = 100 - a.auto;
          color = ESCALA_PCT[Math.min(5, Math.floor(v / 100 * 6))]; etiqueta = `${v.toFixed(0)}% de hogares sin auto`;
        }
        if (varHogar === 'adultos' && adultos != null) {
          color = ESCALA_PCT[Math.min(5, Math.max(0, Math.floor((adultos - 45) / 25 * 6)))]; etiqueta = `${adultos}% tiene de 18 a 59 años`;
        }
        L.circleMarker([a.lat, a.lon], {
          radius: 4 + Math.min(10, Math.sqrt((a.viv || 0) / 40)), color: '#FFFFFF', weight: 1, fillColor: color, fillOpacity: 0.85,
        }).bindPopup(`
          <div style="font-family:Poppins,sans-serif;min-width:200px;font-size:12px;line-height:1.5">
            <b>AGEB ${esc(a.cvegeo.slice(-4))} · ${esc(a.mun)}</b><br>
            ${a.pob.toLocaleString('es-MX')} habitantes · ${(a.viv || 0).toLocaleString('es-MX')} viviendas<br>
            NSE hogares: <b>${a.nivel}</b> · escolaridad ${a.esc ?? '—'} años<br>
            Con auto: <b>${a.auto ?? '—'}%</b> · moto ${a.moto ?? '—'}% · internet ${a.internet ?? '—'}%<br>
            18–59 años: ${adultos ?? '—'}% · 60+: ${a.pob && a.p60 != null ? Math.round(100 * a.p60 / a.pob) : '—'}%<br>
            ${a.distancia_km} km del punto de partida
          </div>`).bindTooltip(etiqueta, { direction: 'top' }).addTo(g);
      }
    }

    if (vista === 'negocios') {
      const q = filtroGiro.trim().toLowerCase();
      const visibles = leads.filter(l => {
        if (!l.lat || !l.lng) return false;
        if (q && !(`${l.categoria} ${l.nombre_negocio}`.toLowerCase().includes(q))) return false;
        const nivel = nivelPorColonia.get((l.colonia || '').toLowerCase());
        return !nivel || nivelesActivos.has(nivel);
      });
      // Agrupar: cuadrícula de 64 px y luego unir grupos cuyos centros queden a < 52 px
      const TAM = 64, MIN_SEP = 52;
      const celdasPx = new Map<string, Lead[]>();
      for (const l of visibles) {
        const p = m.project([l.lat!, l.lng!], zoom);
        const k = `${Math.floor(p.x / TAM)},${Math.floor(p.y / TAM)}`;
        (celdasPx.get(k) || celdasPx.set(k, []).get(k)!).push(l);
      }
      const centroPx = (gr: Lead[]) => {
        const xs = gr.map(l => m.project([l.lat!, l.lng!], zoom));
        return L.point(xs.reduce((a, p) => a + p.x, 0) / xs.length, xs.reduce((a, p) => a + p.y, 0) / xs.length);
      };
      const grupos: Lead[][] = [];
      [...celdasPx.values()].sort((a, b) => b.length - a.length).forEach(gr => {
        const c = centroPx(gr);
        const cerca = grupos.find(o => centroPx(o).distanceTo(c) < MIN_SEP);
        if (cerca) cerca.push(...gr); else grupos.push([...gr]);
      });
      grupos.forEach(grupo => {
        if (grupo.length === 1 || zoom >= 18) {
          for (const l of grupo) {
            const nivel = nivelPorColonia.get((l.colonia || '').toLowerCase());
            const color = (nivel && COLOR_NIVEL[nivel]) || '#7C3AED';
            const tel = l.telefono && l.telefono !== 'N/A' ? l.telefono : '';
            L.circleMarker([l.lat!, l.lng!], {
              radius: 6, color: '#FFFFFF', weight: 2, fillColor: color, fillOpacity: 0.95,
            }).bindPopup(`
              <div style="font-family:Poppins,sans-serif;min-width:220px;max-width:260px">
                <div style="font-size:10px;font-weight:700;color:#6B21A8;margin-bottom:3px">${esc(l.categoria)}</div>
                <b style="font-size:13px">${esc(l.nombre_negocio || 'Sin nombre')}</b>
                <div style="font-size:11px;color:#475569;margin:4px 0">${esc(l.direccion_completa)}</div>
                ${tel ? `<div style="font-size:12px">📞 <a href="tel:${esc(tel)}">${esc(tel)}</a></div>` : ''}
                ${nivel ? `<div style="font-size:11px;margin-top:2px">Colonia nivel <b>${nivel}</b></div>` : ''}
                <a href="${esc(l.link_navegacion)}" target="_blank" rel="noopener"
                   style="display:block;margin-top:8px;text-align:center;background:#16A34A;color:#fff;font-weight:700;padding:6px;border-radius:8px;text-decoration:none">🧭 Cómo llegar</a>
              </div>`).addTo(g);
          }
          return;
        }
        const lat = grupo.reduce((s, l) => s + l.lat!, 0) / grupo.length;
        const lon = grupo.reduce((s, l) => s + l.lng!, 0) / grupo.length;
        const n = grupo.length;
        const tam = n < 10 ? 30 : n < 50 ? 38 : 46;
        L.marker([lat, lon], {
          icon: L.divIcon({
            className: '',
            html: `<div style="width:${tam}px;height:${tam}px;border-radius:50%;background:rgba(124,58,237,.92);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);color:#fff;font:800 12px Poppins,sans-serif;display:flex;align-items:center;justify-content:center">${n}</div>`,
            iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2],
          }),
        }).on('click', () => {
          m.fitBounds(L.latLngBounds(grupo.map(l => L.latLng(l.lat!, l.lng!))).pad(0.3), { maxZoom: 18 });
        }).bindTooltip(`${n} negocios · clic para acercar`, { direction: 'top' }).addTo(g);
      });
    }
  }, [vista, nivelesActivos, capaCalor, segsSel, filtroGiro, zoom, nse, leads, nivelPorColonia, agebs, varHogar, clusters, baseCalor]);

  const alternarNivel = (n: string) => {
    setNivelesActivos(prev => {
      const s = new Set(prev);
      if (s.has(n)) s.delete(n); else s.add(n);
      return s.size ? s : new Set(NIVELES.map(x => x.nivel));
    });
  };

  const conteoNivel = useMemo(() => {
    const c: Record<string, number> = {};
    for (const x of nse.colonias) if (x.indice !== null) c[x.nivel.nivel] = (c[x.nivel.nivel] || 0) + 1;
    return c;
  }, [nse]);

  const boton = (v: Vista, txt: string) => (
    <button
      id={`btn-vista-${v}`}
      onClick={() => setVista(v)}
      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${vista === v
        ? 'bg-gradient-to-r from-[#6B21A8] to-[#9333EA] text-white shadow-lg'
        : 'bg-[#1C1433] text-[#E9D5FF] hover:bg-[#2A1D4A]'}`}
    >
      {txt}
    </button>
  );

  return (
    <div className="space-y-3">
      {/* Controles */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {boton('colonias', '🎯 Colonias por nivel')}
          {boton('calor', '🔥 Mapa de calor')}
          {boton('negocios', '📍 Negocios')}
          {boton('hogares', '🏠 Hogares (Censo)')}
        </div>
        <div className="flex items-center gap-3">
        <div className="flex rounded-lg overflow-hidden border border-purple-800/60 text-[11px] font-bold">
          {(Object.keys(FONDOS) as Fondo[]).map(f => (
            <button key={f} id={`btn-fondo-${f}`} onClick={() => setFondo(f)}
              className={`px-2.5 py-1.5 ${fondo === f ? 'bg-[#9333EA] text-white' : 'bg-[#1C1433] text-[#E9D5FF]'}`}>
              {FONDOS[f].nombre}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-[#E9D5FF] cursor-pointer">
          <input type="checkbox" checked={mostrarAnillos} onChange={e => setMostrarAnillos(e.target.checked)} className="accent-purple-500" />
          Anillos de 2, 5 y 10 km desde el punto de partida
        </label>
        </div>
      </div>

      {/* Filtros según vista */}
      {(vista === 'colonias' || vista === 'negocios') && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-gray-400 mr-1">Nivel:</span>
          {NIVELES.map(n => (
            <button
              key={n.nivel}
              onClick={() => alternarNivel(n.nivel)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${nivelesActivos.has(n.nivel) ? 'text-white border-white/30' : 'text-gray-500 border-transparent opacity-40'}`}
              style={{ backgroundColor: nivelesActivos.has(n.nivel) ? `${n.color}CC` : '#1C1433' }}
              title={n.texto}
            >
              {n.nivel} <span className="font-normal opacity-80">({conteoNivel[n.nivel] || 0})</span>
            </button>
          ))}
          {vista === 'negocios' && (
            <input
              value={filtroGiro}
              onChange={e => setFiltroGiro(e.target.value)}
              placeholder="Filtrar giro (ej: consultorio, taller, restaurante)"
              className="ml-auto bg-[#0A0713] border border-[#6B21A8]/50 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-gray-500 focus:outline-none w-full sm:w-72"
            />
          )}
        </div>
      )}
      {vista === 'hogares' && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-gray-400 mr-1">Colorear por:</span>
          {([['nivel', 'Nivel de los hogares'], ['sinauto', '% hogares sin auto'], ['adultos', '% adultos 18–59']] as const).map(([k, t]) => (
            <button key={k} onClick={() => setVarHogar(k)}
              className={`px-2.5 py-1 rounded-lg font-bold ${varHogar === k ? 'bg-[#9333EA] text-white' : 'bg-[#1C1433] text-[#E9D5FF]'}`}>{t}</button>
          ))}
          {censoError && <span className="text-amber-300">{censoError}</span>}
          {!agebs && !censoError && <span className="text-gray-400">Cargando censo…</span>}
        </div>
      )}
      {vista === 'calor' && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-gray-400 mr-1">Mostrar concentración de:</span>
          {CAPAS_GENERALES.map(([k, t]) => (
            <button
              key={k}
              onClick={() => { setCapaCalor(k); setSegsSel([]); }}
              className={`px-2.5 py-1 rounded-lg font-bold ${capaCalor === k ? 'bg-[#9333EA] text-white' : 'bg-[#1C1433] text-[#E9D5FF]'}`}
            >
              {t}
            </button>
          ))}
          <span className="basis-full h-0" />
          <span className="text-gray-400 mr-1">Giros de carga <span className="text-gray-500">(marca uno o varios)</span>:</span>
          {CAPAS_CARGA.map(([k, t]) => (
            <button
              key={k}
              id={`btn-giro-${k}`}
              onClick={() => alternarSeg(k)}
              className={`px-2.5 py-1 rounded-lg font-bold border ${segsSel.includes(k) ? 'bg-[#9333EA] border-[#C084FC] text-white' : 'bg-[#1C1433] border-transparent text-[#E9D5FF]'}`}
            >
              {segsSel.includes(k) ? '✓ ' : ''}{t}
            </button>
          ))}
          <button
            id="btn-giro-todos"
            onClick={() => { const todos = segsSel.length === TODOS_CARGA.length; setSegsSel(todos ? [] : TODOS_CARGA); setCapaCalor(todos ? 'total' : 'carga'); }}
            className="px-2.5 py-1 rounded-lg font-bold bg-emerald-800 hover:bg-emerald-700 text-white"
          >
            {segsSel.length === TODOS_CARGA.length ? 'Quitar todos' : 'Todos los de carga'}
          </button>
        </div>
      )}

      {/* Mapa */}
      <div className="relative rounded-2xl overflow-hidden border border-purple-900/50">
        <div id="mapa-zona" ref={contenedor} style={{ height: 560 }} />

        {/* Leyenda */}
        <div className="absolute bottom-3 left-3 z-[500] bg-white/95 text-slate-800 rounded-xl shadow-lg px-3 py-2 text-[11px] max-w-[260px]">
          {vista === 'colonias' && (
            <>
              <p className="font-bold mb-1">Nivel socioeconómico estimado</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                {NIVELES.map(n => (
                  <span key={n.nivel} className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: n.color }} />
                    <b>{n.nivel}</b> {n.texto}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-slate-500">Tamaño del círculo = número de negocios</p>
            </>
          )}
          {vista === 'calor' && (
            <>
              <p className="font-bold mb-1">{nombreCapa(capaCalor, segsSel).replace(/^./, x => x.toUpperCase())} por cuadro de ~275 m</p>
              <div className="flex h-2.5 rounded overflow-hidden">
                {ESCALA_CALOR.map(c => <span key={c} className="flex-1" style={{ backgroundColor: c }} />)}
              </div>
              <div className="flex justify-between text-slate-500 mt-0.5"><span>Pocos</span><span>Muchos</span></div>
              <p className="mt-1 flex items-center gap-1.5"><span className="w-4 h-4 rounded-full bg-[#6B21A8] text-white text-[9px] font-bold flex items-center justify-center">1</span> Cluster (círculo punteado = radio)</p>
            </>
          )}
          {vista === 'hogares' && (
            <>
              <p className="font-bold mb-1">Censo 2020 · un punto por AGEB</p>
              {varHogar === 'nivel' ? (
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                  {NIVELES.map(n => (
                    <span key={n.nivel} className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: n.color }} /><b>{n.nivel}</b>
                    </span>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex h-2.5 rounded overflow-hidden">{ESCALA_PCT.map(c => <span key={c} className="flex-1" style={{ backgroundColor: c }} />)}</div>
                  <div className="flex justify-between text-slate-500 mt-0.5"><span>Menos</span><span>Más</span></div>
                </>
              )}
              <p className="mt-1 text-slate-500">Tamaño = número de viviendas</p>
            </>
          )}
          {vista === 'negocios' && (
            <>
              <p className="font-bold mb-1">Negocios destacados</p>
              <p className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-[#7C3AED] text-white text-[9px] font-bold flex items-center justify-center">12</span> Grupo: clic para acercar</p>
              <p className="flex items-center gap-1.5 mt-0.5"><span className="w-3 h-3 rounded-full bg-[#16A34A] inline-block" /> Negocio (color = nivel de su colonia)</p>
            </>
          )}
          <p className="flex items-center gap-1.5 mt-1 border-t border-slate-200 pt-1">⭐ {PUNTO_PARTIDA.nombre}</p>
        </div>
      </div>

      {vista === 'calor' && (
        <div id="lista-clusters" className="bg-[#140E24] border border-purple-900/40 rounded-2xl p-4 space-y-2">
          <p className="text-sm font-extrabold text-white">📍 Clusters de {nombreCapa(capaCalor, segsSel)}</p>
          {clusters.length === 0 ? (
            <p className="text-xs text-gray-400">No hay concentraciones claras de este giro en la zona escaneada.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#1A1033] text-[#E9D5FF]"><tr>
                  <th className="py-2 px-3">#</th><th className="py-2 px-3">Colonia</th><th className="py-2 px-3">C.P.</th>
                  <th className="py-2 px-3 text-right">Negocios</th><th className="py-2 px-3 text-right">Radio</th>
                  <th className="py-2 px-3 text-right">Distancia</th><th className="py-2 px-3 text-center">Ruta</th><th className="py-2 px-3 text-center">Meta</th></tr></thead>
                <tbody className="divide-y divide-purple-900/30 text-gray-200">
                  {clusters.map((c, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3"><span className="w-6 h-6 rounded-full bg-[#6B21A8] text-white font-bold inline-flex items-center justify-center">{i + 1}</span></td>
                      <td className="py-2 px-3 font-bold text-white">{c.colonia || '—'}</td>
                      <td className="py-2 px-3 font-mono">{c.cp || '—'}</td>
                      <td className="py-2 px-3 text-right font-mono">{c.negocios.toLocaleString('es-MX')}</td>
                      <td className="py-2 px-3 text-right font-mono">{c.radioKm} km</td>
                      <td className="py-2 px-3 text-right font-mono">{c.distKm} km</td>
                      <td className="py-2 px-3 text-center"><a className="text-emerald-400 font-bold" href={rutaDesdeTrabajo(c.lat, c.lon)} target="_blank" rel="noopener noreferrer">🧭 Ir</a></td>
                      <td className="py-2 px-3 text-center">
                        <button
                          onClick={() => { navigator.clipboard.writeText(`${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`); setCopiado(i); setTimeout(() => setCopiado(null), 1500); }}
                          className="px-2 py-1 rounded-lg bg-[#1C1433] hover:bg-[#2A1D4A] text-[#E9D5FF] font-bold"
                          title="Copia las coordenadas para poner un pin en Meta"
                        >{copiado === i ? '✅' : '📋 Pin'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[11px] text-gray-500">
            Para Meta: en Ubicaciones elige "Soltar pin", pega las coordenadas y usa un radio de 1 km (el mínimo que permite Meta),
            o pauta por el C.P. Para recorrer: los clusters son donde más negocios del giro hay juntos, en orden de tamaño.
          </p>
        </div>
      )}
    </div>
  );
};
