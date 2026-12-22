const SAVE = 'dreamwick.save.v1', OPTS = 'dreamwick.options.v1';
// Storage can be unavailable (private windows, embedded frames), so the game must run without it.
// The desktop build keeps them in plain files instead, so Steam Cloud can carry them between machines.
const disk = globalThis.desktop;
const read = (key) => { try { return JSON.parse(disk ? disk.read(key) : localStorage.getItem(key)); } catch { return null; } };
const write = (key, v) => { try { const s = JSON.stringify(v); if (disk) disk.write(key, s); else localStorage.setItem(key, s); } catch { /* play on, unsaved */ } };

export const loadSave = () => read(SAVE);
export const writeSave = (data) => write(SAVE, data);
export const loadOptions = () => ({
  sens: 1, vol: 0.7, res: 240,
  calm: !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  ...read(OPTS),
});
export const writeOptions = (o) => write(OPTS, o);
