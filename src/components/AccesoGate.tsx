import React, { useEffect, useState } from 'react';
import { Lock, Loader2, Eye, EyeOff, MapPin, Store } from 'lucide-react';
import { llamarApi, guardarClave, borrarClave, obtenerClaveGuardada, HORAS_SESION, DIAS_RECORDAR } from '../services/apiCliente';

// Pide la clave de acceso (APP_ACCESS_KEY de Vercel) antes de mostrar la app.
export const AccesoGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [estado, setEstado] = useState<'verificando' | 'bloqueado' | 'abierto'>('verificando');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ver, setVer] = useState(false);
  const [sacudir, setSacudir] = useState(0);
  const [saliendo, setSaliendo] = useState(false);

  const verificar = async (animar = false) => {
    if (!obtenerClaveGuardada()) { setEstado('bloqueado'); return false; }
    try {
      await llamarApi('/api/acceso');
      if (animar) { setSaliendo(true); await new Promise(r => setTimeout(r, 650)); setSaliendo(false); }
      setEstado('abierto');
      return true;
    } catch (e: any) {
      setError(e?.status === 401 ? null : (e?.message || 'No se pudo verificar la clave.'));
      setEstado('bloqueado');
      return false;
    }
  };

  useEffect(() => {
    verificar();
    const relock = () => { setEstado('bloqueado'); setError('Tu clave ya no es válida. Escríbela de nuevo.'); };
    const salir = () => { setEstado('bloqueado'); setClave(''); setError(null); setAviso('Sesión cerrada.'); };
    // Si la sesión vence con la app abierta, se bloquea sola.
    const reloj = window.setInterval(() => {
      if (!obtenerClaveGuardada()) setEstado(e => { if (e === 'abierto') setAviso('Tu sesión venció. Vuelve a entrar.'); return e === 'abierto' ? 'bloqueado' : e; });
    }, 60000);
    window.addEventListener('leadscrapper:clave-invalida', relock);
    window.addEventListener('leadscrapper:salir', salir);
    return () => {
      window.clearInterval(reloj);
      window.removeEventListener('leadscrapper:clave-invalida', relock);
      window.removeEventListener('leadscrapper:salir', salir);
    };
  }, []);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clave.trim()) return;
    setEnviando(true);
    setError(null);
    setAviso(null);
    guardarClave(clave, recordar);
    const ok = await verificar(true);
    if (!ok) {
      borrarClave();
      setSacudir(n => n + 1);
      setError(prev => prev || 'Clave incorrecta.');
    }
    setEnviando(false);
  };

  if (estado === 'abierto') return <>{children}</>;

  return (
    <div className="acceso-fondo min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#0B0716]">
      <style>{CSS_ACCESO}</style>
      <FondoCircuito />
      {estado === 'verificando' ? (
        <Loader2 className="relative w-8 h-8 text-[#C084FC] animate-spin" />
      ) : (
        <div
          key={sacudir}
          className={`acceso-tarjeta relative w-full max-w-3xl grid md:grid-cols-2 rounded-3xl overflow-hidden border border-purple-400/25 ${sacudir ? 'acceso-sacudir' : ''} ${saliendo ? 'acceso-salida' : ''}`}
        >
          {/* Panel de bienvenida */}
          <div className="acceso-panel relative p-7 md:p-10 flex flex-col justify-center text-center md:text-left">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center mx-auto md:mx-0 mb-4 md:mb-6 shadow-lg">
              <Store className="w-6 h-6 text-white" />
            </div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-purple-100/80 uppercase">LeadScrapper MX</p>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white mt-1 leading-tight">¡Bienvenido!</h1>
            <p className="text-sm text-purple-100/85 mt-3 max-w-xs mx-auto md:mx-0">
              Prospección territorial Stellantis: negocios reales, nivel socioeconómico y zonas calientes para tu pauta.
            </p>
            <div className="hidden md:flex items-center gap-2 mt-8 text-xs text-purple-100/70">
              <MapPin className="w-3.5 h-3.5" /> INEGI · Censo 2020 · Google Analytics
            </div>
          </div>

          {/* Formulario */}
          <form onSubmit={entrar} className="acceso-form p-7 md:p-10 flex flex-col justify-center space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-white">Entrar</h2>
              <p className="text-xs text-[#E9D5FF]/60 mt-1">Escribe la clave de acceso para continuar</p>
            </div>
            <div className="acceso-campo relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-300/70 pointer-events-none" />
              <input
                type={ver ? 'text' : 'password'}
                autoFocus
                autoComplete="current-password"
                value={clave}
                onChange={e => setClave(e.target.value)}
                placeholder="Clave de acceso"
                aria-label="Clave de acceso"
                className="w-full bg-[#0A0713]/80 border border-purple-500/30 focus:border-[#C084FC] rounded-xl pl-10 pr-11 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none transition"
              />
              <button
                type="button"
                onClick={() => setVer(v => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-purple-300/70 hover:text-white"
                title={ver ? 'Ocultar clave' : 'Mostrar clave'}
                aria-label={ver ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {ver ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#E9D5FF]/80 cursor-pointer select-none">
              <input id="chk-recordar" type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)} className="accent-purple-500 w-3.5 h-3.5" />
              Mantener sesión {DIAS_RECORDAR} días en este dispositivo
            </label>
            {aviso && !error && <p className="text-xs text-emerald-300">{aviso}</p>}
            {error && <p className="text-xs text-red-300">{error}</p>}
            <button
              type="submit"
              disabled={enviando || !clave.trim()}
              className="acceso-boton w-full text-white font-bold rounded-xl py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {enviando && <Loader2 className="w-4 h-4 animate-spin" />} {saliendo ? 'Acceso concedido' : 'Entrar'}
            </button>
            <p className="text-[10px] text-gray-500 leading-relaxed">
              Sin marcar, la sesión se cierra sola a las {HORAS_SESION} horas. Usa "Salir" en una computadora que no sea tuya.
            </p>
          </form>
        </div>
      )}
    </div>
  );
};

// ── Fondo de circuito animado (SVG + CSS, sin librerías) ─────────────────
const RUTAS = [
  'M0 120 H260 V220 H520', 'M1440 160 H1180 V60 H900', 'M0 780 H220 V660 H470 V720',
  'M1440 740 H1210 V840 H960', 'M120 0 V140 H300', 'M1320 0 V190 H1120 V260',
  'M300 900 V760 H600', 'M1140 900 V720 H880', 'M0 420 H140 V520 H360',
  'M1440 470 H1290 V380 H1060', 'M720 0 V70 H860 V150', 'M640 900 V820 H500',
];
const PUNTOS = RUTAS.map(r => { const n = r.match(/-?\d+(\.\d+)?/g)!.map(Number); return n; });

function finRuta(r: string): [number, number] {
  // Recorre la ruta (M x y, H x, V y) para hallar el punto final.
  const t = r.match(/[MHV]\s*-?\d+(?:\s+-?\d+)?/g) || [];
  let x = 0, y = 0;
  for (const c of t) {
    const v = c.slice(1).trim().split(/\s+/).map(Number);
    if (c[0] === 'M') { x = v[0]; y = v[1]; } else if (c[0] === 'H') x = v[0]; else y = v[0];
  }
  return [x, y];
}

const FondoCircuito: React.FC = () => (
  <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="acceso-brillo" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor="#7E22CE" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#0B0716" stopOpacity="0" />
      </radialGradient>
      <pattern id="acceso-rejilla" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M48 0 H0 V48" fill="none" stroke="#A855F7" strokeOpacity="0.06" strokeWidth="1" />
      </pattern>
    </defs>
    <rect width="1440" height="900" fill="url(#acceso-rejilla)" />
    <rect width="1440" height="900" fill="url(#acceso-brillo)" />
    {RUTAS.map((d, i) => {
      const [x0, y0] = [PUNTOS[i][0], PUNTOS[i][1]];
      const [x1, y1] = finRuta(d);
      return (
        <g key={i}>
          <path d={d} fill="none" stroke="#A855F7" strokeOpacity="0.18" strokeWidth="1.5" />
          <path d={d} fill="none" stroke="#E9D5FF" strokeWidth="2" strokeLinecap="round"
            className="acceso-pulso" style={{ animationDelay: `${(i * 0.73) % 6}s`, animationDuration: `${5 + (i % 4)}s` }} />
          <circle cx={x0} cy={y0} r="3" fill="#C084FC" fillOpacity="0.5" />
          <circle cx={x1} cy={y1} r="4" fill="#C084FC" className="acceso-nodo" style={{ animationDelay: `${(i * 0.41) % 3}s` }} />
        </g>
      );
    })}
  </svg>
);

const CSS_ACCESO = `
.acceso-pulso { stroke-dasharray: 70 1600; stroke-dashoffset: 1670; filter: drop-shadow(0 0 4px #C084FC);
  animation-name: acceso-recorrer; animation-timing-function: linear; animation-iteration-count: infinite; }
@keyframes acceso-recorrer { to { stroke-dashoffset: 0; } }
.acceso-nodo { animation: acceso-latido 3s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes acceso-latido { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: 1; transform: scale(1.6); } }
.acceso-tarjeta { background: rgba(20, 14, 36, 0.72); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 30px 80px -20px rgba(147, 51, 234, .45), inset 0 1px 0 rgba(255,255,255,.06);
  animation: acceso-entrada .7s cubic-bezier(.2,.8,.2,1) both; }
@keyframes acceso-entrada { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: none; } }
.acceso-panel { background: linear-gradient(135deg, #6B21A8 0%, #9333EA 55%, #A855F7 100%); }
.acceso-panel::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(circle at 15% 10%, rgba(255,255,255,.22), transparent 45%), radial-gradient(circle at 90% 95%, rgba(14,7,30,.35), transparent 50%); }
.acceso-panel > * { position: relative; z-index: 1; }
.acceso-form > * { animation: acceso-entrada .6s cubic-bezier(.2,.8,.2,1) both; }
.acceso-form > *:nth-child(2) { animation-delay: .08s } .acceso-form > *:nth-child(3) { animation-delay: .14s }
.acceso-form > *:nth-child(4) { animation-delay: .2s } .acceso-form > *:nth-child(5) { animation-delay: .26s }
.acceso-campo input:focus { box-shadow: 0 0 0 3px rgba(192, 132, 252, .18), 0 0 24px rgba(147, 51, 234, .25); }
.acceso-boton { background: linear-gradient(90deg, #7E22CE, #A855F7, #7E22CE); background-size: 200% 100%;
  box-shadow: 0 10px 30px -10px rgba(168, 85, 247, .8); transition: background-position .5s, transform .15s; }
.acceso-boton:not(:disabled):hover { background-position: 100% 0; transform: translateY(-1px); }
.acceso-sacudir { animation: acceso-sacudida .45s ease both; }
@keyframes acceso-sacudida { 0%,100% { transform: none } 20%,60% { transform: translateX(-9px) } 40%,80% { transform: translateX(9px) } }
.acceso-salida { animation: acceso-adios .65s ease forwards; }
@keyframes acceso-adios { to { opacity: 0; transform: scale(1.04); filter: blur(6px); } }
@media (prefers-reduced-motion: reduce) {
  .acceso-pulso, .acceso-nodo, .acceso-tarjeta, .acceso-form > *, .acceso-sacudir, .acceso-salida { animation: none !important; }
  .acceso-pulso { display: none; }
}
`;
