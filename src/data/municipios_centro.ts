// Centro aproximado (zona urbana) de alcaldías y municipios: Valle de México, Puebla, Querétaro,
// Hidalgo, Tlaxcala, Morelos y Guanajuato.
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
  // Estado de México: resto de municipios de 50 mil habitantes o más (Censo 2020)
  'zinacantepec': { lat: 19.2856, lon: -99.7282, radio_km: 2 },
  'huehuetoca': { lat: 19.8261, lon: -99.2039, radio_km: 2 },
  'lerma': { lat: 19.2964, lon: -99.5210, radio_km: 2.3 },
  'san mateo atenco': { lat: 19.2687, lon: -99.5382, radio_km: 2.7 },
  'ixtlahuaca': { lat: 19.5709, lon: -99.7637, radio_km: 2 },
  'tepotzotlan': { lat: 19.7227, lon: -99.2194, radio_km: 2 },
  'almoloya de juarez': { lat: 19.3704, lon: -99.7586, radio_km: 2 },
  'tenango del valle': { lat: 19.1051, lon: -99.5884, radio_km: 2 },
  'melchor ocampo': { lat: 19.7076, lon: -99.1405, radio_km: 2 },
  'teoloyucan': { lat: 19.7530, lon: -99.1774, radio_km: 2 },
  'ocoyoacac': { lat: 19.2717, lon: -99.4582, radio_km: 2 },
  'atlacomulco': { lat: 19.7995, lon: -99.8741, radio_km: 2 },
  'tianguistenco': { lat: 19.1784, lon: -99.4686, radio_km: 2 },
  'tenancingo': { lat: 18.9632, lon: -99.5942, radio_km: 2 },
  'nextlalpan': { lat: 19.7426, lon: -99.0755, radio_km: 2 },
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
  // Hidalgo (centro urbano ponderado por población, Censo 2020)
  'pachuca de soto': { lat: 20.1001, lon: -98.7632, radio_km: 5.1 },
  'mineral de la reforma': { lat: 20.0730, lon: -98.6968, radio_km: 2 },
  'tizayuca': { lat: 19.8370, lon: -98.9797, radio_km: 2 },
  'tulancingo de bravo': { lat: 20.0869, lon: -98.3602, radio_km: 2.4 },
  'tula de allende': { lat: 20.0523, lon: -99.3443, radio_km: 2 },
  'tepeji del rio de ocampo': { lat: 19.9090, lon: -99.3425, radio_km: 2 },
  'huejutla de reyes': { lat: 21.1408, lon: -98.4135, radio_km: 2 },
  'tepeapulco': { lat: 19.7874, lon: -98.5525, radio_km: 2 },
  'atotonilco de tula': { lat: 20.0081, lon: -99.2209, radio_km: 2 },
  'ixmiquilpan': { lat: 20.4826, lon: -99.2190, radio_km: 2 },
  'actopan': { lat: 20.2729, lon: -98.9451, radio_km: 2 },
  // Tlaxcala (centro urbano ponderado por población, Censo 2020)
  'tlaxcala': { lat: 19.3156, lon: -98.2407, radio_km: 2 },
  'san pablo del monte': { lat: 19.1229, lon: -98.1646, radio_km: 2 },
  'huamantla': { lat: 19.3153, lon: -97.9246, radio_km: 2 },
  'apizaco': { lat: 19.4091, lon: -98.1408, radio_km: 2 },
  'chiautempan': { lat: 19.3130, lon: -98.1921, radio_km: 2 },
  'zacatelco': { lat: 19.2062, lon: -98.2421, radio_km: 2 },
  'calpulalpan': { lat: 19.5872, lon: -98.5683, radio_km: 2 },
  // Morelos (centro urbano ponderado por población, Censo 2020)
  'cuernavaca': { lat: 18.9370, lon: -99.2251, radio_km: 4.5 },
  'jiutepec': { lat: 18.9008, lon: -99.1751, radio_km: 3.0 },
  'cuautla': { lat: 18.8302, lon: -98.9417, radio_km: 3.6 },
  'temixco': { lat: 18.8452, lon: -99.2372, radio_km: 3.0 },
  'emiliano zapata': { lat: 18.8439, lon: -99.1880, radio_km: 2 },
  'yautepec': { lat: 18.8835, lon: -99.0661, radio_km: 2 },
  'xochitepec': { lat: 18.8021, lon: -99.2372, radio_km: 2.4 },
  'ayala': { lat: 18.7638, lon: -98.9835, radio_km: 2 },
  'jojutla': { lat: 18.6146, lon: -99.1805, radio_km: 2 },
  // Guanajuato (centro urbano ponderado por población, Censo 2020)
  'leon': { lat: 21.1252, lon: -101.6679, radio_km: 8.2 },
  'irapuato': { lat: 20.6732, lon: -101.3564, radio_km: 4.2 },
  'celaya': { lat: 20.5319, lon: -100.8199, radio_km: 4.2 },
  'salamanca': { lat: 20.5691, lon: -101.1993, radio_km: 2.8 },
  'guanajuato': { lat: 21.0185, lon: -101.2586, radio_km: 2 },
  'silao de la victoria': { lat: 20.9475, lon: -101.4269, radio_km: 2 },
  'san francisco del rincon': { lat: 21.0179, lon: -101.8539, radio_km: 2 },
  'apaseo el grande': { lat: 20.5483, lon: -100.6833, radio_km: 2 },
  'valle de santiago': { lat: 20.3899, lon: -101.1942, radio_km: 2 },
  'san miguel de allende': { lat: 20.9125, lon: -100.7477, radio_km: 3.0 },
  'cortazar': { lat: 20.4786, lon: -100.9592, radio_km: 2 },
  'dolores hidalgo cuna de la independencia nacional': { lat: 21.1547, lon: -100.9332, radio_km: 2.3 },
  'acambaro': { lat: 20.0270, lon: -100.7208, radio_km: 2.3 },
  'salvatierra': { lat: 20.2108, lon: -100.8775, radio_km: 2 },
  'san luis de la paz': { lat: 21.2954, lon: -100.5171, radio_km: 2 },
  'penjamo': { lat: 20.4319, lon: -101.7245, radio_km: 2 },
  'purisima del rincon': { lat: 21.0374, lon: -101.8670, radio_km: 2.1 },
  'santa cruz de juventino rosas': { lat: 20.6424, lon: -100.9913, radio_km: 2 },
  'uriangato': { lat: 20.1402, lon: -101.1786, radio_km: 2 },
  'villagran': { lat: 20.5161, lon: -100.9960, radio_km: 2 },
  'san felipe': { lat: 21.4781, lon: -101.2161, radio_km: 2 },
  'comonfort': { lat: 20.7190, lon: -100.7575, radio_km: 2 },
  'moroleon': { lat: 20.1272, lon: -101.1966, radio_km: 2 },
  // Nombres exactos de la lista de municipios (evita confundir nombres parecidos entre estados)
  'valle de chalco': { lat: 19.2885, lon: -98.9417, radio_km: 2.7 },  // México
  'san felipe del progreso': { lat: 19.7148, lon: -99.9501, radio_km: 2 },  // México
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
