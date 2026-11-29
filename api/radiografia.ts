// Función serverless: Radiografía de carga (conteos reales por municipio y empresas medianas/grandes).
//
//   GET /api/radiografia?area=EEMMM           → conteo de negocios del municipio por giro de carga
//                                                (todos y de 51+ empleados), con el servicio Cuantificar del DENUE
//   GET /api/radiografia?empresas=EEMMM       → empresas de 31+ empleados del municipio, con su zona o
//                                                corredor industrial (servicio BuscarAreaActEstr del DENUE)
import { claveValida } from './_auth.js';
import { contarGiros, giroDeClase, SECTORES_NO_PROSPECTO } from '../src/utils/radiografia.js';

const BASE = 'https://www.inegi.org.mx/app/api/denue/v1/consulta';
const TOKEN_DENUE_DEFAULT = '39518023-869c-4571-84a3-6a731a853a48';

async function consultar(url: string): Promise<any[]> {
  let ultimo = '';
  for (let intento = 0; intento < 3; intento++) {
    if (intento) await new Promise(r => setTimeout(r, 1200 * intento));
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) { ultimo = `El DENUE respondió ${r.status}.`; if (r.status === 429 || r.status >= 500) continue; throw new Error(ultimo); }
      const texto = (await r.text()).replace(/^﻿/, '').trim();
      if (!texto || /^"?\s*no hay resultados/i.test(texto)) return [];
      let d: unknown = JSON.parse(texto);
      if (typeof d === 'string') d = /^\s*no hay resultados/i.test(d) ? [] : JSON.parse(d);
      return Array.isArray(d) ? d : [];
    } catch (e: any) {
      if (/respondió 4\d\d/.test(e?.message || '') && !/429/.test(e.message)) throw e;
      ultimo = e?.name === 'TimeoutError' ? 'El DENUE tardó demasiado en responder.' : (e?.message || String(e));
    }
  }
  throw new Error(ultimo || 'Sin respuesta del DENUE.');
}

const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export default async function handler(req: any, res: any) {
  const acceso = claveValida(req);
  if (!acceso.ok) return res.status(acceso.status).json({ error: acceso.error, requiereClave: acceso.requiereClave });
  const token = (process.env.INEGI_TOKEN || TOKEN_DENUE_DEFAULT).trim();

  try {
    // ── Conteo del municipio ──────────────────────────────
    const area = String(req.query.area || '');
    if (area) {
      if (!/^\d{5}$/.test(area)) return res.status(400).json({ error: 'Área inválida (EEMMM).' });
      // estrato 0 = todos; 5, 6, 7 = 51–100, 101–250 y 251+ empleados
      const [todos, e5, e6, e7] = await Promise.all(
        [0, 5, 6, 7].map(e => consultar(`${BASE}/Cuantificar/0/${area}/${e}/${token}`)));
      const mapa = (d: any[]) => Object.fromEntries(d.map(x => [String(x.AE), num(x.Total)]));
      const m0 = mapa(todos);
      const grandes: Record<string, number> = {};
      for (const d of [e5, e6, e7]) for (const x of d) grandes[String(x.AE)] = (grandes[String(x.AE)] || 0) + num(x.Total);
      const sectores = (m: Record<string, number>) => Object.entries(m).filter(([k]) => k.length === 2).reduce((s, [, v]) => s + v, 0);
      const noProspecto = (m: Record<string, number>) => [...SECTORES_NO_PROSPECTO].reduce((s, k) => s + (m[k] || 0), 0);
      res.setHeader('Cache-Control', 'private, max-age=86400'); // el DENUE cambia poco; solo caché del navegador (la función pide clave)
      return res.status(200).json({
        area,
        total: sectores(m0),
        grandes: sectores(grandes),
        grandesPrivadas: sectores(grandes) - noProspecto(grandes),
        giros: contarGiros(m0),
        girosGrandes: contarGiros(grandes),
      });
    }

    // ── Empresas medianas y grandes del municipio ─────────
    const emp = String(req.query.empresas || '');
    if (emp) {
      if (!/^\d{5}$/.test(emp)) return res.status(400).json({ error: 'Municipio inválido (EEMMM).' });
      const ent = emp.slice(0, 2), mun = emp.slice(2);
      // estratos 4..7 = 31–50, 51–100, 101–250, 251+ empleados
      const lotes = await Promise.all([4, 5, 6, 7].map(e =>
        consultar(`${BASE}/BuscarAreaActEstr/${ent}/${mun}/0/0/0/0/0/0/0/0/1/5000/0/${e}/${token}`)));
      const items = lotes.flat().map((x: any) => {
        const sector = String(x.SECTOR_ACTIVIDAD_ID || '').trim();
        const clase = String(x.CLASE_ACTIVIDAD_ID || '').trim();
        const nomCorr = String(x.nom_corredor_industrial || '').trim();
        return {
          id: String(x.Id || x.CLEE || ''),
          nombre: String(x.Nombre || x.Razon_social || '').trim(),
          razon: String(x.Razon_social || '').trim(),
          actividad: String(x.Clase_actividad || '').trim(),
          sector, giro: giroDeClase(clase),
          estrato: String(x.Estrato || '').trim(),
          telefono: String(x.Telefono || '').trim(),
          web: String(x.Sitio_internet || '').trim(),
          correo: String(x.Correo_e || '').trim(),
          calle: [String(x.Tipo_vialidad || '').trim(), String(x.Calle || '').trim(), String(x.Num_Exterior || '').trim()].filter(Boolean).join(' '),
          colonia: String(x.Colonia || '').trim(),
          cp: (c => (/^\d{4}$/.test(c) ? '0' + c : c))(String(x.CP || '').trim()),   // "9070" → "09070"
          lat: num(x.Latitud), lon: num(x.Longitud),
          tipoAgrupacion: String(x.tipo_corredor_industrial || '').trim(),
          agrupacion: /^(sin nombre|conglomerado sin nombre|ninguno)$/i.test(nomCorr) ? '' : nomCorr,
          prospecto: !SECTORES_NO_PROSPECTO.has(sector),
        };
      }).filter(x => x.lat && x.lon);
      res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.status(200).json({ municipio: emp, total: items.length, items });
    }

    return res.status(400).json({ error: 'Usa ?area=EEMMM o ?empresas=EEMMM.' });
  } catch (e: any) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: `No se pudo consultar el DENUE: ${e?.message || e}` });
  }
}
