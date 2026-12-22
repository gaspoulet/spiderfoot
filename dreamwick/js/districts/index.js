import { ForestOfEyes } from './forest.js';
import { sealed } from './sealed.js';

/** Every nightmare on the map. To open one, write a District (see district.js) and swap it in here. */
export const DISTRICTS = [
  ForestOfEyes,
  sealed({ id: 'manor', villager: 'mirabel', name: 'The Twisted Manor', gate: 90, color: 0xd06cff, deep: 0x2a0c48, glimpse: 'Corridors, folded like paper. A table laid for twelve. Someone is still waiting to eat.' }),
  sealed({ id: 'shore', villager: 'bram', name: 'The Black Sea Shore', gate: 225, color: 0x4f86ff, deep: 0x06103a, glimpse: 'I can hear waves. They are breaking upward.' }),
];
