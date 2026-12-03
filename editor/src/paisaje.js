import relief from './datos/paisaje-relieve.jpg?inline';
import data from './datos/paisaje.json';

export const landscape = {
  bounds: data.bounds,
  blocks: data.manzanas.features,
  relief,
  credit: 'Manzanas censales 2010 · Provincia de Córdoba / OpenDataCordoba',
};

const roads = {
  vialidad_rutas: { ink: '#fffdf3', edge: '#a6aa94', width: 1.02, casing: .30 },
  vialidad_principal: { ink: '#fffbee', edge: '#aeb29c', width: .96, casing: .26 },
  vialidad_secundaria: { ink: '#f9f4e4', edge: '#b3b19b', width: .83, casing: .22 },
  vialidad_calles: { ink: '#faf7ec', edge: '#bab8ae', width: .82, casing: .17 },
  vialidad_sendas: { ink: '#f8f4e3', edge: '#999e87', width: .84, casing: .16 },
};

export function landscapeAppearance(layer, feature, style, existingCasing) {
  const road = roads[layer.key];
  if (road) {
    const rural = feature.properties.class === 'track';
    const foot = ['footway', 'pedestrian', 'steps'].includes(feature.properties.class);
    const trail = layer.key === 'vialidad_sendas' && !foot;
    return {
      style: { ...style, color: rural ? '#ede4cd' : foot ? '#fffdf2' : road.ink,
        width: (style.width ?? 1) * road.width * (foot ? 1.20 : 1),
        casingWidth: road.casing, casingOpacity: foot ? .44 : .52,
        dash: trail || rural || (Boolean(style.dash) && !foot),
        dashUnits: trail ? '.48 .56' : rural ? '1.05 .53' : undefined },
      casing: road.edge,
    };
  }
  if (layer.key === 'hidrografia') {
    const river = ['river', 'canal'].includes(feature.properties.class);
    return {
      style: { ...style, color: river ? '#a6bdc2' : '#a2b0b0',
        width: (style.width ?? .75) * (river ? 1.62 : .77),
        casingWidth: river ? .31 : .13, casingOpacity: .48 },
      casing: '#758e95',
    };
  }
  if (layer.key === 'agua_superficies') {
    return {
      style: { ...style, fill: '#a9bec4', fillOpacity: .94, color: '#7e969b', casingWidth: .36,
        casingOpacity: .66 }, casing: '#e1e6d8',
    };
  }
  if (layer.key === 'relieve') {
    const indexed = feature.properties.elev_m % 100 === 0;
    return { style: { ...style, color: indexed ? '#667462' : '#818773', width: indexed ? .38 : .23,
      opacity: indexed ? .41 : .27 }, casing: undefined };
  }
  if (layer.key === 'limites') {
    return { style: { ...style, color: '#8b897b', opacity: .45, dashUnits: '1.5 .8 .38 .8' },
      casing: undefined };
  }
  return { style, casing: existingCasing };
}
