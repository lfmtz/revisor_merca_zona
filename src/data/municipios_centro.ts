// Centro aproximado (zona urbana) de alcaldías y municipios: Valle de México, Puebla y Querétaro.
// Se usa para ubicar la cuadrícula del escaneo en el municipio correcto.
export const CENTROS_MUNICIPIO: Record<string, { lat: number; lon: number; radio_km: number }> = {
  // Ciudad de México
  'alvaro obregon': { lat: 19.3590, lon: -99.2030, radio_km: 6 },
  'azcapotzalco': { lat: 19.4870, lon: -99.1840, radio_km: 4 },
  'benito juarez': { lat: 19.3720, lon: -99.1580, radio_km: 3 },
  'coyoacan': { lat: 19.3300, lon: -99.1580, radio_km: 5 },
  'cuajimalpa de morelos': { lat: 19.3570, lon: -99.2990, radio_km: 5 },
  'cuauhtemoc': { lat: 19.4330, lon: -99.1510, radio_km: 3.5 },
  'gustavo a madero': { lat: 19.4930, lon: -99.1110, radio_km: 7 },
  'iztacalco': { lat: 19.3960, lon: -99.0970, radio_km: 3 },
  'iztapalapa': { lat: 19.3570, lon: -99.0580, radio_km: 8 },
  'la magdalena contreras': { lat: 19.3180, lon: -99.2330, radio_km: 4 },
  'miguel hidalgo': { lat: 19.4240, lon: -99.2000, radio_km: 5 },
  'milpa alta': { lat: 19.1920, lon: -99.0230, radio_km: 6 },
  'tlahuac': { lat: 19.2860, lon: -99.0150, radio_km: 5 },
  'tlalpan': { lat: 19.2850, lon: -99.1700, radio_km: 6 },
  'venustiano carranza': { lat: 19.4300, lon: -99.1000, radio_km: 4 },
  'xochimilco': { lat: 19.2570, lon: -99.1030, radio_km: 5 },
  // Estado de México (zona metropolitana)
  'nezahualcoyotl': { lat: 19.4006, lon: -99.0148, radio_km: 5 },
  'ecatepec de morelos': { lat: 19.6010, lon: -99.0500, radio_km: 8 },
  'naucalpan de juarez': { lat: 19.4780, lon: -99.2380, radio_km: 6 },
  'tlalnepantla de baz': { lat: 19.5400, lon: -99.1950, radio_km: 6 },
  'chimalhuacan': { lat: 19.4210, lon: -98.9540, radio_km: 5 },
  'la paz': { lat: 19.3600, lon: -98.9800, radio_km: 4 },
  'ixtapaluca': { lat: 19.3180, lon: -98.8820, radio_km: 6 },
  'valle de chalco solidaridad': { lat: 19.2900, lon: -98.9400, radio_km: 4 },
  'chalco': { lat: 19.2640, lon: -98.8970, radio_km: 5 },
  'chicoloapan': { lat: 19.4160, lon: -98.9020, radio_km: 4 },
  'texcoco': { lat: 19.5130, lon: -98.8820, radio_km: 5 },
  'atenco': { lat: 19.5390, lon: -98.9180, radio_km: 4 },
  'acolman': { lat: 19.6380, lon: -98.9140, radio_km: 4 },
  'tecamac': { lat: 19.7130, lon: -98.9680, radio_km: 7 },
  'coacalco de berriozabal': { lat: 19.6280, lon: -99.1100, radio_km: 4 },
  'tultitlan': { lat: 19.6450, lon: -99.1690, radio_km: 5 },
  'tultepec': { lat: 19.6850, lon: -99.1280, radio_km: 4 },
  'cuautitlan': { lat: 19.6700, lon: -99.1790, radio_km: 3 },
  'cuautitlan izcalli': { lat: 19.6470, lon: -99.2460, radio_km: 6 },
  'atizapan de zaragoza': { lat: 19.5590, lon: -99.2670, radio_km: 5 },
  'nicolas romero': { lat: 19.6220, lon: -99.3130, radio_km: 5 },
  'huixquilucan': { lat: 19.3900, lon: -99.2900, radio_km: 5 },
  'zumpango': { lat: 19.7970, lon: -99.0990, radio_km: 5 },
  'toluca': { lat: 19.2920, lon: -99.6570, radio_km: 7 },
  'metepec': { lat: 19.2510, lon: -99.6040, radio_km: 4 },
  // Puebla (centro urbano ponderado por población, Censo 2020)
  'puebla': { lat: 19.0327, lon: -98.2012, radio_km: 8.3 },
  'tehuacan': { lat: 18.4615, lon: -97.3976, radio_km: 3.8 },
  'san andres cholula': { lat: 19.0419, lon: -98.2979, radio_km: 2.9 },
  'san martin texmelucan': { lat: 19.2851, lon: -98.4375, radio_km: 2 },
  'san pedro cholula': { lat: 19.0724, lon: -98.3083, radio_km: 3.1 },
  'cuautlancingo': { lat: 19.0975, lon: -98.2727, radio_km: 2 },
  'amozoc': { lat: 19.0454, lon: -98.0614, radio_km: 3.4 },
  'atlixco': { lat: 18.9094, lon: -98.4398, radio_km: 3.1 },
  'teziutlan': { lat: 19.8170, lon: -97.3607, radio_km: 2.2 },
  'huauchinango': { lat: 20.1729, lon: -98.0575, radio_km: 2 },
  'huejotzingo': { lat: 19.1599, lon: -98.4077, radio_km: 2 },
  'izucar de matamoros': { lat: 18.6008, lon: -98.4682, radio_km: 2 },
  'acajete': { lat: 19.1103, lon: -97.9534, radio_km: 2 },
  'tepeaca': { lat: 18.9677, lon: -97.9024, radio_km: 2 },
  'tecamachalco': { lat: 18.8822, lon: -97.7336, radio_km: 2 },
  'acatzingo': { lat: 18.9829, lon: -97.7817, radio_km: 2 },
  'xicotepec': { lat: 20.2755, lon: -97.9612, radio_km: 2 },
  'zacatlan': { lat: 19.9408, lon: -97.9613, radio_km: 2.3 },
  'quecholac': { lat: 18.9549, lon: -97.6591, radio_km: 2 },
  'coronango': { lat: 19.1226, lon: -98.3068, radio_km: 2 },
  'palmar de bravo': { lat: 18.8356, lon: -97.5469, radio_km: 2 },
  // Querétaro (centro urbano ponderado por población, Censo 2020)
  'queretaro': { lat: 20.6172, lon: -100.4213, radio_km: 6.7 },
  'san juan del rio': { lat: 20.3912, lon: -99.9747, radio_km: 3.7 },
  'corregidora': { lat: 20.5411, lon: -100.4284, radio_km: 3.4 },
  'el marques': { lat: 20.6120, lon: -100.3277, radio_km: 2 },
  'pedro escobedo': { lat: 20.5002, lon: -100.1425, radio_km: 2 },
  'tequisquiapan': { lat: 20.5251, lon: -99.8928, radio_km: 2 },
  'santiago de queretaro': { lat: 20.6172, lon: -100.4213, radio_km: 6.7 },
};

function normalizar(t: string): string {
  return (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function centroMunicipio(municipio: string): { lat: number; lon: number; radio_km: number } | null {
  const m = normalizar(municipio);
  if (!m) return null;
  if (CENTROS_MUNICIPIO[m]) return CENTROS_MUNICIPIO[m];
  // "Ecatepec" → "ecatepec de morelos", "Neza" no (muy corto)
  if (m.length >= 5) {
    const k = Object.keys(CENTROS_MUNICIPIO).find(k => k.startsWith(m) || m.startsWith(k));
    if (k) return CENTROS_MUNICIPIO[k];
  }
  return null;
}
