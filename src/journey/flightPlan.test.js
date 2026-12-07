import { describe, expect, it } from 'vitest';
import { JOURNEY } from './config';
import { flightPlan, shortTitle, stageEyebrow } from './flightPlan';

const journey = [
  { id: 'home', name: 'Earth', label: 'EARTH', accent: 'blue' },
  { id: 'about', name: 'About', label: 'ABOUT', accent: 'blue', imageSlot: 'about' },
  { id: 'bh', name: 'Certificates', label: 'CERTIFICATES', accent: 'gold', sceneName: 'EVENT HORIZON' },
  { id: 'end', name: 'Contact', label: 'SINGULARITY', accent: 'gold', sceneName: 'THE SINGULARITY' },
];
const gallery = { slots: { about: 'cc' }, images: [{ id: 'cc', title: 'Cosmic Cliffs – Carina Nebula' }] };

describe('shortTitle', () => {
  it.each([
    ['Cosmic Cliffs – Carina Nebula', 'Cosmic Cliffs'],
    ['Cat’s Paw Nebula (NGC 6334)', 'Cat’s Paw Nebula'],
    ['Herbig-Haro 211 – Protostellar Jet', 'Herbig-Haro 211'],
    ['Pillars of Creation', 'Pillars of Creation'],
    [undefined, ''],
  ])('%s -> %s', (title, expected) => {
    expect(shortTitle(title)).toBe(expected);
  });
});

describe('flightPlan', () => {
  it('lists every stop after Earth, numbered, with what it flies past', () => {
    expect(flightPlan(journey, gallery)).toEqual([
      { id: 'about', number: '01', name: 'About', accent: 'blue', destination: 'Cosmic Cliffs' },
      { id: 'bh', number: '02', name: 'Certificates', accent: 'gold', destination: 'EVENT HORIZON' },
      { id: 'end', number: '03', name: 'Contact', accent: 'gold', destination: 'THE SINGULARITY' },
    ]);
  });

  it('follows the gallery when a slot changes', () => {
    const swapped = { slots: { about: 'p' }, images: [{ id: 'p', title: 'Pillars of Creation' }] };
    expect(flightPlan(journey, swapped)[0].destination).toBe('Pillars of Creation');
  });

  it('builds six stops with a destination each from the real data', () => {
    const plan = flightPlan();
    expect(plan).toHaveLength(JOURNEY.length - 1);
    for (const stop of plan) expect(stop.destination, stop.id).not.toBe('');
  });
});

describe('stageEyebrow', () => {
  it('numbers the stages and names the last one', () => {
    expect(stageEyebrow('home', journey)).toBe('STAGE 0 · LIFT-OFF');
    expect(stageEyebrow('about', journey)).toBe('STAGE 1 · ABOUT');
    expect(stageEyebrow('end', journey)).toBe('FINAL STOP · THE SINGULARITY');
    expect(stageEyebrow('nope', journey)).toBe('');
  });
});
