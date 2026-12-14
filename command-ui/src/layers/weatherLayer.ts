import { Cartesian3, CallbackProperty, Color, CustomDataSource, PolylineArrowMaterialProperty, type Viewer } from 'cesium';
import { ZONES } from '../data/zones';
import { destination } from '../sim/geo';
import { windAt } from '../sim/weather';
import { layers } from './layerState';
import { bus } from '../core';

export class WeatherLayer {
  readonly ds = new CustomDataSource('weather');
  constructor(viewer: Viewer) {
    void viewer.dataSources.add(this.ds);
    for (const z of ZONES) {
      const w = () => windAt(z.id); const p = Cartesian3.fromDegrees(z.center.lon, z.center.lat, 50);
      const color = Color.fromCssColorString(z.color);
      this.ds.entities.add({ id: `wind:${z.id}`, position: p, label: { text: new CallbackProperty(() => `WIND ${Math.round(w().speedMs)} m/s ${Math.round(w().dirDeg)}°`, false), font: '600 11px "JetBrains Mono"', fillColor: new CallbackProperty(() => color.withAlpha(layers.opacity('weather')), false), outlineColor: Color.BLACK, outlineWidth: 3, disableDepthTestDistance: 2e6 }, polyline: { positions: new CallbackProperty(() => { const x = w(), tip = destination(z.center, x.dirDeg, 5000); return [p, Cartesian3.fromDegrees(tip.lon, tip.lat, 50)]; }, false), width: 3, material: new PolylineArrowMaterialProperty(new CallbackProperty(() => color.withAlpha(layers.opacity('weather')), false) as any) } });
    }
    const sync = () => { this.ds.show = layers.on('weather'); };
    bus.on('layers', sync); sync();
  }
}
