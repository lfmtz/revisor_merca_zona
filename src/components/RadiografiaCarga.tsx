import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { llamarApi } from '../services/apiCliente';
import { PUNTO_PARTIDA, rutaDesdeTrabajo } from '../services/apifyService';
import { ESTADOS_CON_DATOS, CLAVE_ENTIDAD, nombreEstado } from '../data/mexico_geo';
import {
  GIROS_RADIOGRAFIA, GiroRadiografia, NOMBRE_GIRO_RADIOGRAFIA, EmpresaRadiografia, Agrupacion,
  agruparEmpresas, esGrande,
} from '../utils/radiografia';

// Apartado independiente: dónde están los negocios e industria de carga en todo un estado,
// para decidir dónde pautar. No toca la prospección de calle.

interface Municipio { ent: string; mun: string; nombre: string; lat: number; lon: number; pob: number }
interface Conteo { total: number; grandes: number; grandesPrivadas: number; giros: Record<GiroRadiografia, number>; girosGrandes: Record<GiroRadiografia, number> }
type Metrica = 'negocios' | 'grandes';

const COLOR_GIRO: Record<GiroRadiografia, string> = {
  industria: '#7C3AED', construccion: '#EA580C', reparto: '#2563EB', alimentos: '#16A34A', automotriz: '#64748B', comida: '#DB2777',
};
const ESCALA = ['#FDE68A', '#FDBA74', '#F97316', '#DC2626', '#7F1D1D'];
const NIVEL_ESCALA = ['Bajo', 'Medio bajo', 'Medio', 'Alto', 'Muy alto'];
const kmA = (lat: number, lon: number) =>
  Math.round(Math.hypot((lat - PUNTO_PARTIDA.lat) * 111, (lon - PUNTO_PARTIDA.lon) * 111 * Math.cos((lat * Math.PI) / 180)));
const esc = (t: string) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fmt = (n: number) => n.toLocaleString('es-MX');

let cacheMunicipios: Promise<Municipio[]> | null = null;
const cargarMunicipios = () => (cacheMunicipios ||= fetch('/censo/municipios.json').then(r => r.json())
  .then(d => d.municipios.map(([ent, mun, nombre, lat, lon, pob]: any[]) => ({ ent, mun, nombre, lat, lon, pob }))));

function descargarCsv(nombre: string, enc: string[], filas: (string | number)[][]) {
  const csv = '﻿' + [enc, ...filas].map(f => f.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a'); a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

export const RadiografiaCarga: React.FC = () => {
  const [estado, setEstado] = useState('México');
  const [giros, setGiros] = useState<GiroRadiografia[]>(['industria', 'construccion', 'reparto']);
  const [metrica, setMetrica] = useState<Metrica>('negocios');
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [conteos, setConteos] = useState<Record<string, Conteo>>({});
  const [progreso, setProgreso] = useState<{ hechos: number; total: number; errores: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelar = useRef(false);

  const [sel, setSel] = useState<Municipio | null>(null);
  const [empresas, setEmpresas] = useState<EmpresaRadiografia[] | null>(null);
  const [cargandoEmp, setCargandoEmp] = useState(false);
  const [soloProspectos, setSoloProspectos] = useState(true);
  const [incluirPlazas, setIncluirPlazas] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  const alternarGiro = (g: GiroRadiografia) =>
    setGiros(gs => (gs.includes(g) ? (gs.length > 1 ? gs.filter(x => x !== g) : gs) : [...gs, g]));

  // ── Paso 1: conteo de todos los municipios del estado ──
  const analizar = async () => {
    setError(null); setConteos({}); setSel(null); setEmpresas(null); cancelar.current = false;
    const todos = (await cargarMunicipios()).filter(m => m.ent === CLAVE_ENTIDAD[estado]);
    setMunicipios(todos);
    setProgreso({ hechos: 0, total: todos.length, errores: 0 });
    const cola = [...todos];
    let hechos = 0, errores = 0;
    const trabajador = async () => {
      while (cola.length && !cancelar.current) {
        const m = cola.shift()!;
        try {
          const d = await llamarApi(`/api/radiografia?area=${m.ent}${m.mun}`);
          setConteos(c => ({ ...c, [m.ent + m.mun]: d }));
        } catch (e: any) {
          errores++;
          if (e?.requiereClave) { cancelar.current = true; setError(e.message); }
        }
        hechos++;
        setProgreso({ hechos, total: todos.length, errores });
      }
    };
    await Promise.all(Array.from({ length: 4 }, trabajador));
    if (errores && !cancelar.current) setError(`${errores} municipios no respondieron (INEGI). Vuelve a analizar para completarlos.`);
  };

  const valor = (c?: Conteo) => !c ? 0 : giros.reduce((s, g) => s + (metrica === 'negocios' ? c.giros[g] : c.girosGrandes[g]) || 0, 0);
  const ranking = useMemo(() => municipios
    .map(m => ({ m, c: conteos[m.ent + m.mun], v: valor(conteos[m.ent + m.mun]) }))
    .filter(x => x.c)
    .sort((a, b) => b.v - a.v), [municipios, conteos, giros, metrica]);
  const totalEstado = ranking.reduce((s, x) => s + x.v, 0) || 1;

  // ── Paso 2: empresas e industria de un municipio ──
  const verMunicipio = async (m: Municipio) => {
    mapaMun.current?.remove(); mapaMun.current = null;   // el contenedor del mapa se vuelve a crear
    setSel(m); setEmpresas(null); setCargandoEmp(true);
    try {
      const d = await llamarApi(`/api/radiografia?empresas=${m.ent}${m.mun}`);
      setEmpresas(d.items || []);
    } catch (e: any) { setError(e?.message || 'No se pudieron traer las empresas.'); setEmpresas([]); }
    finally { setCargandoEmp(false); }
    setTimeout(() => document.getElementById('radiografia-municipio')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const empresasFiltradas = useMemo(() => (empresas || []).filter(e =>
    (!soloProspectos || e.prospecto) &&
    (incluirPlazas || !/CENTRO Y PLAZA COMERCIAL|EDIFICIO COMERCIAL|HOSPITAL/i.test(e.tipoAgrupacion))), [empresas, soloProspectos, incluirPlazas]);
  const empresasGiro = useMemo(() => empresasFiltradas.filter(e => e.giro && giros.includes(e.giro)), [empresasFiltradas, giros]);
  const agrupaciones = useMemo(() => agruparEmpresas(empresasFiltradas), [empresasFiltradas]);

  // ── Mapas ──
  const divEstado = useRef<HTMLDivElement>(null), mapaEstado = useRef<L.Map | null>(null), capaEstado = useRef<L.LayerGroup | null>(null);
  const divMun = useRef<HTMLDivElement>(null), mapaMun = useRef<L.Map | null>(null), capaMun = useRef<L.LayerGroup | null>(null);
  const crearMapa = (div: HTMLDivElement) => {
    const m = L.map(div, { preferCanvas: true }).setView([PUNTO_PARTIDA.lat, PUNTO_PARTIDA.lon], 9);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 16, attribution: 'Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap · Datos: DENUE INEGI' }).addTo(m);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }).addTo(m);
    L.marker([PUNTO_PARTIDA.lat, PUNTO_PARTIDA.lon], {
      icon: L.divIcon({ className: '', html: '<div style="font-size:20px;line-height:20px">⭐</div>', iconSize: [20, 20], iconAnchor: [10, 10] }),
    }).bindTooltip(PUNTO_PARTIDA.nombre).addTo(m);
    return m;
  };

  useEffect(() => {
    if (!divEstado.current || mapaEstado.current || !municipios.length) return;
    mapaEstado.current = crearMapa(divEstado.current);
    capaEstado.current = L.layerGroup().addTo(mapaEstado.current);
    setTimeout(() => mapaEstado.current?.invalidateSize(), 150);
  }, [municipios.length]);

  useEffect(() => {
    const m = mapaEstado.current, g = capaEstado.current;
    if (!m || !g) return;
    g.clearLayers();
    const max = Math.max(1, ...ranking.map(x => x.v));
    ranking.forEach((x, i) => {
      if (!x.v) return;
      const idx = Math.min(4, Math.floor((x.v / max) * 5));
      const c = L.circleMarker([x.m.lat, x.m.lon], {
        radius: 5 + 28 * Math.sqrt(x.v / max), color: '#fff', weight: 1, fillColor: ESCALA[idx], fillOpacity: 0.8,
      });
      c.bindTooltip(`${i + 1}. ${esc(x.m.nombre)}: ${fmt(x.v)} · ${NIVEL_ESCALA[idx]}`);
      c.on('click', () => verMunicipio(x.m));
      c.addTo(g);
    });
    if (ranking.length && progreso && progreso.hechos === progreso.total) {
      m.fitBounds(L.latLngBounds(ranking.map(x => [x.m.lat, x.m.lon] as [number, number])).pad(0.1));
    }
  }, [ranking, progreso?.hechos === progreso?.total]);

  useEffect(() => {
    if (!sel || !divMun.current) return;
    if (!mapaMun.current) {
      mapaMun.current = crearMapa(divMun.current);
      capaMun.current = L.layerGroup().addTo(mapaMun.current);
    }
    const m = mapaMun.current, g = capaMun.current!;
    g.clearLayers();
    setTimeout(() => m.invalidateSize(), 100);
    for (const e of empresasFiltradas) {
      const enGiro = e.giro && giros.includes(e.giro);
      L.circleMarker([e.lat, e.lon], {
        radius: esGrande(e.estrato) ? 6 : 4, weight: 1, color: '#fff',
        fillColor: enGiro ? COLOR_GIRO[e.giro!] : '#A1A1AA', fillOpacity: enGiro ? 0.9 : 0.45,
      }).bindTooltip(`${esc(e.nombre)} · ${esc(e.estrato)}`).addTo(g);
    }
    agrupaciones.slice(0, 15).forEach((a, i) => {
      L.circle([a.lat, a.lon], { radius: a.radioKm * 1000, color: '#6B21A8', weight: 2, dashArray: '6 5', fill: false }).addTo(g);
      L.marker([a.lat, a.lon], {
        icon: L.divIcon({ className: '', html: `<div style="width:26px;height:26px;border-radius:50%;background:#6B21A8;color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)">${i + 1}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
        zIndexOffset: 1000,
      }).bindTooltip(`${i + 1}. ${esc(a.nombre)} · ${a.empresas.length} empresas`).addTo(g);
    });
    const pts = empresasFiltradas.map(e => [e.lat, e.lon] as [number, number]);
    if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.05));
    else m.setView([sel.lat, sel.lon], 12);
  }, [sel, empresasFiltradas, agrupaciones, giros]);

  useEffect(() => () => { mapaEstado.current?.remove(); mapaMun.current?.remove(); }, []);

  const copiar = (t: string, id: string) => { navigator.clipboard.writeText(t); setCopiado(id); setTimeout(() => setCopiado(null), 1500); };
  const nombreGiros = giros.length === GIROS_RADIOGRAFIA.length ? 'todos los giros de carga' : giros.map(g => NOMBRE_GIRO_RADIOGRAFIA[g].replace(/^\S+\s/, '')).join(' + ');

  return (
    <div id="view-radiografia" className="space-y-5 text-xs">
      {/* Configuración */}
      <div className="bg-[#140E24] border border-purple-900/40 rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-[#C084FC] font-bold uppercase">Radiografía de carga</p>
          <h2 className="text-lg font-extrabold text-white">¿Dónde están los negocios e industria que compran unidades de carga?</h2>
          <p className="text-gray-400 mt-1">Cuenta TODOS los negocios de cada municipio del estado (INEGI) para decidir dónde pautar. Después entra a un municipio para ver sus zonas industriales, centrales de abasto y empresas grandes.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1"><span className="block text-gray-400">Estado</span>
            <select id="rad-estado" value={estado} onChange={e => setEstado(e.target.value)} className="bg-[#0A0713] border border-[#6B21A8]/60 rounded-lg px-3 py-2 text-white text-sm">
              {ESTADOS_CON_DATOS.map(e => <option key={e} value={e}>{nombreEstado(e)}</option>)}
            </select></label>
          <div className="space-y-1"><span className="block text-gray-400">Medir</span>
            <div className="flex gap-1 bg-[#0A0713] p-1 rounded-lg border border-purple-900/40">
              {([['negocios', 'Todos los negocios del giro'], ['grandes', 'Solo empresas de 51+ empleados']] as const).map(([k, t]) => (
                <button key={k} onClick={() => setMetrica(k)} className={`px-3 py-1.5 rounded-md font-bold ${metrica === k ? 'bg-[#9333EA] text-white' : 'text-[#E9D5FF]'}`}>{t}</button>
              ))}
            </div></div>
          <button id="btn-analizar-estado" onClick={analizar} disabled={!!progreso && progreso.hechos < progreso.total}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6B21A8] to-[#9333EA] disabled:opacity-50 text-white font-extrabold text-sm">
            {progreso && progreso.hechos < progreso.total ? `Analizando ${progreso.hechos}/${progreso.total}…` : `Analizar ${nombreEstado(estado)}`}
          </button>
          {progreso && progreso.hechos < progreso.total && (
            <button onClick={() => { cancelar.current = true; }} className="px-3 py-2 rounded-lg bg-[#1C1433] text-gray-300 font-bold">Detener</button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-gray-400 mr-1">Giros <span className="text-gray-500">(marca uno o varios)</span>:</span>
          {GIROS_RADIOGRAFIA.map(g => (
            <button key={g} id={`rad-giro-${g}`} onClick={() => alternarGiro(g)}
              className={`px-2.5 py-1 rounded-lg font-bold border ${giros.includes(g) ? 'bg-[#9333EA] border-[#C084FC] text-white' : 'bg-[#1C1433] border-transparent text-[#E9D5FF]'}`}>
              {giros.includes(g) ? '✓ ' : ''}{NOMBRE_GIRO_RADIOGRAFIA[g]}
            </button>
          ))}
          <button onClick={() => setGiros([...GIROS_RADIOGRAFIA])} className="px-2.5 py-1 rounded-lg font-bold bg-emerald-800 hover:bg-emerald-700 text-white">Todos</button>
        </div>
        {progreso && (
          <div className="h-1.5 bg-[#1C1433] rounded-full overflow-hidden">
            <div className="h-full bg-[#9333EA] transition-all" style={{ width: `${(100 * progreso.hechos) / progreso.total}%` }} />
          </div>
        )}
        {error && <p className="text-amber-300">⚠️ {error}</p>}
      </div>

      {/* Resultado del estado */}
      {municipios.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
          <div className="xl:col-span-3 bg-[#140E24] border border-purple-900/40 rounded-2xl overflow-hidden">
            <p className="px-4 pt-3 font-bold text-white">🗺️ {nombreEstado(estado)}: {metrica === 'grandes' ? 'empresas de 51+ empleados' : 'negocios'} de {nombreGiros}</p>
            <p className="px-4 text-gray-400">Cada círculo es un municipio: el color y el tamaño dicen cuánto hay (ver leyenda). Toca uno para ver su industria.</p>
            <div className="relative mt-2">
              <div ref={divEstado} style={{ height: 520 }} />
              {ranking.length > 0 && (() => {
                const max = Math.max(1, ...ranking.map(x => x.v));
                const corte = (i: number) => Math.ceil((i / 5) * max);
                return (
                  <div id="leyenda-radiografia" className="absolute bottom-3 left-3 z-[500] bg-white/95 text-slate-800 rounded-xl shadow-lg px-3 py-2 text-[11px] max-w-[250px]">
                    <p className="font-bold mb-1">{metrica === 'grandes' ? 'Empresas de 51+ empleados' : 'Negocios del giro'} por municipio</p>
                    {ESCALA.map((c, i) => ({ c, i })).reverse().map(({ c, i }) => (
                      <p key={c} className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-full inline-block border border-white shadow" style={{ backgroundColor: c }} />
                        <b className="w-16">{NIVEL_ESCALA[i]}</b>
                        <span className="font-mono text-slate-600">{i === 4 ? `${fmt(corte(4))} o más` : `${fmt(i === 0 ? 1 : corte(i))} – ${fmt(Math.max(corte(i + 1) - 1, i === 0 ? 1 : corte(i)))}`}</span>
                      </p>
                    ))}
                    <p className="mt-1 text-slate-500 border-t border-slate-200 pt-1">Tamaño del círculo = cantidad (más grande, más negocios). ⭐ = tu punto de partida.</p>
                  </div>
                );
              })()}
            </div>
          </div>
          <div className="xl:col-span-2 bg-[#140E24] border border-purple-900/40 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-white">🏆 Municipios con más {metrica === 'grandes' ? 'empresas grandes' : 'negocios'} del giro</p>
              {ranking.length > 0 && (
                <button onClick={() => descargarCsv(`radiografia_${nombreEstado(estado).replace(/\s+/g, '_')}.csv`,
                  ['Municipio', 'Negocios del giro', 'Empresas 51+ del giro', 'Total negocios', 'Empresas 51+ privadas', '% del estado', 'Distancia a mi trabajo (km)'],
                  ranking.map(x => [x.m.nombre, giros.reduce((s, g) => s + x.c.giros[g], 0), giros.reduce((s, g) => s + x.c.girosGrandes[g], 0),
                    x.c.total, x.c.grandesPrivadas, ((100 * x.v) / totalEstado).toFixed(1), kmA(x.m.lat, x.m.lon)]))}
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold">📥 Excel</button>
              )}
            </div>
            <div className="overflow-y-auto max-h-[470px] border border-purple-900/40 rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-[#1A1033] text-[#E9D5FF] sticky top-0"><tr>
                  <th className="py-2 px-2">#</th><th className="py-2 px-2">Municipio</th>
                  <th className="py-2 px-2 text-right">Del giro</th><th className="py-2 px-2 text-right">51+</th>
                  <th className="py-2 px-2 text-right">%</th><th className="py-2 px-2 text-right">Km</th><th className="py-2 px-2" /></tr></thead>
                <tbody className="divide-y divide-purple-900/30 text-gray-200">
                  {ranking.slice(0, 60).map((x, i) => (
                    <tr key={x.m.mun} className={sel?.mun === x.m.mun ? 'bg-purple-900/40' : ''}>
                      <td className="py-1.5 px-2 font-mono text-gray-500">{i + 1}</td>
                      <td className="py-1.5 px-2 font-bold text-white">{x.m.nombre}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{fmt(giros.reduce((s, g) => s + x.c.giros[g], 0))}</td>
                      <td className="py-1.5 px-2 text-right font-mono text-amber-300">{fmt(giros.reduce((s, g) => s + x.c.girosGrandes[g], 0))}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{((100 * x.v) / totalEstado).toFixed(1)}</td>
                      <td className="py-1.5 px-2 text-right font-mono text-gray-400">{kmA(x.m.lat, x.m.lon)}</td>
                      <td className="py-1.5 px-2"><button onClick={() => verMunicipio(x.m)} className="px-2 py-1 rounded-lg bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold whitespace-nowrap">🏭 Ver</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-gray-500">"Del giro" = todos los negocios registrados del giro en el municipio. "51+" = empresas de más de 50 empleados (las que suelen tener flotilla). "%" = parte del estado.</p>
          </div>
        </div>
      )}

      {/* Detalle del municipio */}
      {sel && (
        <div id="radiografia-municipio" className="bg-[#140E24] border border-purple-800/60 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-white">🏭 Industria y empresas de {sel.nombre}, {nombreEstado(estado)}</p>
              <p className="text-gray-400">Empresas de 31 o más empleados registradas en INEGI, agrupadas por zona industrial, central de abasto o corredor.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-gray-300">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={soloProspectos} onChange={e => setSoloProspectos(e.target.checked)} className="accent-purple-500" /> Sin escuelas, hospitales, gobierno ni bancos</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={incluirPlazas} onChange={e => setIncluirPlazas(e.target.checked)} className="accent-purple-500" /> Incluir plazas comerciales</label>
            </div>
          </div>
          {cargandoEmp && <p className="text-gray-400">Consultando empresas en INEGI…</p>}
          {empresas && (
            <>
              <div className="flex flex-wrap gap-4 text-gray-300">
                <span>🏢 <b className="text-white">{fmt(empresasFiltradas.length)}</b> empresas de 31+ empleados</span>
                <span>🏭 <b className="text-amber-300">{fmt(empresasFiltradas.filter(e => esGrande(e.estrato)).length)}</b> de 51+</span>
                <span>🎯 <b className="text-emerald-400">{fmt(empresasGiro.length)}</b> de {nombreGiros}</span>
                <span>📍 <b className="text-white">{agrupaciones.length}</b> agrupaciones</span>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
                <div className="xl:col-span-3 rounded-xl overflow-hidden border border-purple-900/40">
                  <div ref={divMun} style={{ height: 480 }} />
                  <div className="bg-white/95 text-slate-700 px-3 py-1.5 flex flex-wrap gap-3 text-[11px]">
                    {GIROS_RADIOGRAFIA.filter(g => giros.includes(g)).map(g => (
                      <span key={g} className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLOR_GIRO[g] }} />{NOMBRE_GIRO_RADIOGRAFIA[g].replace(/^\S+\s/, '')}</span>
                    ))}
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full inline-block bg-zinc-400" />Otros giros</span>
                    <span className="basis-full text-slate-500">Color del punto = giro de la empresa · punto grande = 51+ empleados, chico = 31 a 50 · círculo morado punteado con número = agrupación (zona industrial, central o corredor) · ⭐ = tu punto de partida</span>
                  </div>
                </div>
                <div className="xl:col-span-2 space-y-2">
                  <p className="font-bold text-white">📍 Agrupaciones (zonas industriales, centrales, corredores)</p>
                  <div className="overflow-y-auto max-h-[440px] border border-purple-900/40 rounded-xl">
                    <table id="tabla-agrupaciones" className="w-full text-left">
                      <thead className="bg-[#1A1033] text-[#E9D5FF] sticky top-0"><tr>
                        <th className="py-2 px-2">#</th><th className="py-2 px-2">Agrupación</th><th className="py-2 px-2 text-right">Emp.</th>
                        <th className="py-2 px-2 text-right">51+</th><th className="py-2 px-2 text-center">Ir</th><th className="py-2 px-2 text-center">Meta</th></tr></thead>
                      <tbody className="divide-y divide-purple-900/30 text-gray-200">
                        {agrupaciones.slice(0, 15).map((a, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-2"><span className="w-5 h-5 rounded-full bg-[#6B21A8] text-white font-bold inline-flex items-center justify-center text-[10px]">{i + 1}</span></td>
                            <td className="py-1.5 px-2">
                              <p className={`font-bold ${a.conNombre ? 'text-white' : 'text-gray-300'}`}>{a.nombre}</p>
                              <p className="text-[10px] text-gray-500">{a.tipo.toLowerCase()} · {a.colonia} {a.cp && `· C.P. ${a.cp}`} · {a.radioKm} km</p>
                              <p className="text-[10px] text-gray-400">{a.giros.slice(0, 3).map(([g, n]) => `${NOMBRE_GIRO_RADIOGRAFIA[g].split(' ')[0]} ${n}`).join('  ')}</p>
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono">{a.empresas.length}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-amber-300">{a.grandes}</td>
                            <td className="py-1.5 px-2 text-center"><a className="text-emerald-400 font-bold" href={rutaDesdeTrabajo(a.lat, a.lon)} target="_blank" rel="noopener noreferrer">🧭</a></td>
                            <td className="py-1.5 px-2 text-center">
                              <button onClick={() => copiar(`${a.lat.toFixed(5)}, ${a.lon.toFixed(5)}`, `a${i}`)} title="Copiar coordenadas para un pin en Meta"
                                className="px-1.5 py-0.5 rounded bg-[#1C1433] hover:bg-[#2A1D4A] font-bold">{copiado === `a${i}` ? '✅' : '📋'}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {agrupaciones.length === 0 && <p className="text-center py-6 text-gray-400">Sin agrupaciones claras de empresas medianas y grandes.</p>}
                  </div>
                </div>
              </div>

              {/* Empresas del giro */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-white">🎯 Empresas de {nombreGiros} ({fmt(empresasGiro.length)})</p>
                  <button onClick={() => descargarCsv(`empresas_${sel.nombre.replace(/\s+/g, '_')}.csv`,
                    ['Empresa', 'Razón social', 'Actividad', 'Empleados', 'Agrupación', 'Teléfono', 'Correo', 'Web', 'Dirección', 'Colonia', 'C.P.', 'Ruta'],
                    empresasGiro.map(e => [e.nombre, e.razon, e.actividad, e.estrato, e.agrupacion, e.telefono, e.correo, e.web, e.calle, e.colonia, e.cp, rutaDesdeTrabajo(e.lat, e.lon)]))}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold">📥 Excel de empresas</button>
                </div>
                <div className="overflow-auto max-h-80 border border-purple-900/40 rounded-xl">
                  <table className="w-full text-left">
                    <thead className="bg-[#1A1033] text-[#E9D5FF] sticky top-0"><tr>
                      <th className="py-2 px-2">Empresa</th><th className="py-2 px-2">Actividad</th><th className="py-2 px-2">Empleados</th>
                      <th className="py-2 px-2">Agrupación</th><th className="py-2 px-2">Teléfono</th><th className="py-2 px-2">Colonia</th><th className="py-2 px-2 text-center">Ruta</th></tr></thead>
                    <tbody className="divide-y divide-purple-900/30 text-gray-200">
                      {[...empresasGiro].sort((a, b) => Number(esGrande(b.estrato)) - Number(esGrande(a.estrato))).slice(0, 300).map(e => (
                        <tr key={e.id}>
                          <td className="py-1.5 px-2 font-bold text-white">{e.nombre}</td>
                          <td className="py-1.5 px-2 text-gray-400">{e.actividad}</td>
                          <td className={`py-1.5 px-2 ${esGrande(e.estrato) ? 'text-amber-300 font-bold' : ''}`}>{e.estrato}</td>
                          <td className="py-1.5 px-2 text-gray-300">{e.agrupacion || '—'}</td>
                          <td className="py-1.5 px-2 font-mono">{e.telefono || '—'}</td>
                          <td className="py-1.5 px-2 text-gray-300">{e.colonia}</td>
                          <td className="py-1.5 px-2 text-center"><a className="text-emerald-400 font-bold" href={rutaDesdeTrabajo(e.lat, e.lon)} target="_blank" rel="noopener noreferrer">🧭</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-gray-500">
                  Para pautar: usa el 📋 de una agrupación para soltar un pin en Meta (radio 1 km). INEGI registra empresas medianas y grandes
                  por domicilio: los negocios chicos del giro cuentan en el conteo del municipio, pero aquí se listan solo los de 31+ empleados.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
