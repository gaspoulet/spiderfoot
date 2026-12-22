import { MageKit } from './mage.js';

/** Starting classes. Give an entry a Kit (see kit.js) and it becomes selectable on the title screen. */
export const CLASSES = {
  mage: { name: 'Mage', blurb: 'Rapid bolts, a piercing lance, and a wave that throws the dark back.', Kit: MageKit },
  blade: { name: 'Blade', blurb: 'A short sword and a quick step. Still being forged for a later night.', Kit: null },
};
