/**
 * Le etichette dei lotti sopra la mappa, in HTML: testo nitido a ogni risoluzione della tela. Il
 * tocco lo decide la scena, così chi inizia a trascinare da un'etichetta sposta la mappa lo stesso.
 */
import * as THREE from 'three';
import type { Area } from '../iso/vista.js';
import { visibleLabels, type LabelBox } from './framing.js';

export interface LotLabel {
  title: string;
  /** Lo stato del lotto in due parole. */
  note: string;
}

/** Quanto l'etichetta sta sopra il suolo, in metri. */
const LABEL_HEIGHT = 40;

interface Entry {
  id: string;
  el: HTMLElement;
  title: HTMLElement;
  note: HTMLElement;
  point: THREE.Vector3;
  box: LabelBox;
  shown: boolean;
}

export class LotLabels {
  private readonly entries: Entry[] = [];
  private readonly v = new THREE.Vector3();
  private selected: string | null = null;

  constructor(
    private readonly layer: HTMLElement,
    private readonly pointOf: (id: string) => [number, number, number] | null,
  ) {}

  set(labels: Readonly<Record<string, LotLabel>>): void {
    for (const [id, { title, note }] of Object.entries(labels)) {
      let e = this.entries.find((x) => x.id === id);
      if (e === undefined) {
        const p = this.pointOf(id);
        if (p === null) continue;
        const el = document.createElement('div');
        el.className = 'lot-label';
        el.dataset['testid'] = `etichetta-${id}`;
        el.style.visibility = 'hidden';
        const [strong, span] = [document.createElement('strong'), document.createElement('span')];
        el.append(strong, span);
        this.layer.append(el);
        e = { id, el, title: strong, note: span, point: new THREE.Vector3(p[0], p[2] + LABEL_HEIGHT, -p[1]), box: { x: 0, y: 0, width: 0, height: 0, depth: Infinity, first: false }, shown: false };
        this.entries.push(e);
      }
      e.title.textContent = title;
      e.note.textContent = note;
      e.box.width = e.el.offsetWidth;
      e.box.height = e.el.offsetHeight;
    }
  }

  select(id: string | null): void {
    this.selected = id;
    for (const e of this.entries) e.el.classList.toggle('lot-label-selected', e.id === id);
  }

  update(camera: THREE.Camera, width: number, height: number, covered: readonly Area[] = []): void {
    for (const e of this.entries) {
      this.v.copy(e.point).project(camera);
      e.box.x = ((this.v.x + 1) / 2) * width;
      e.box.y = ((1 - this.v.y) / 2) * height;
      e.box.depth = this.v.z < 1 ? camera.position.distanceTo(e.point) : Infinity;
      e.box.first = e.id === this.selected;
    }
    const shown = visibleLabels(this.entries.map((e) => e.box), width, height, covered);
    this.entries.forEach((e, i) => {
      if (shown[i]!) e.el.style.transform = `translate(${e.box.x.toFixed(1)}px, ${e.box.y.toFixed(1)}px) translate(-50%, -50%)`;
      if (shown[i] === e.shown) return;
      e.shown = shown[i]!;
      e.el.style.visibility = e.shown ? 'visible' : 'hidden';
    });
  }

  /** L'etichetta visibile sotto un punto della tela, in pixel. */
  at(x: number, y: number): string | null {
    return this.entries.find((e) => e.shown && Math.abs(x - e.box.x) <= e.box.width / 2 && Math.abs(y - e.box.y) <= e.box.height / 2)?.id ?? null;
  }

  dispose(): void {
    for (const e of this.entries) e.el.remove();
    this.entries.length = 0;
  }
}
