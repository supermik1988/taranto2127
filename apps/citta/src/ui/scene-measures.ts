import type { GameSceneInfo } from '@taranto2127/city-map/gioco/scene';

const DETAIL_NAMES = { pc: 'PC', leggero: 'leggero', telefono: 'telefono' } as const;

/** Le righe sulla scena della città nuova, comuni all'anteprima e al pannello di misura. */
export function measureLines(i: GameSceneInfo): string[] {
  const deg = (r: number) => Math.round((r * 180) / Math.PI);
  return [
    `${(i.triangles / 1e6).toFixed(2)} M triangoli · ${i.calls} disegni`,
    `distanza ${Math.round(i.view.distance)} m · inclinazione ${deg(i.view.tilt)}° · dettaglio ${DETAIL_NAMES[i.detail]}, risoluzione ${Math.round(i.resolution * 100)}%`,
    ...(i.gpu === '' ? [] : [i.gpu.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60)]),
  ];
}
