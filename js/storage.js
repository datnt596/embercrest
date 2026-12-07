// EMBERCREST — Persistent Save System (localStorage)
window.EC = window.EC || {};

EC.SAVE_KEY = 'embercrest_save_v1';

EC.createDefaultSave = function () {
  const buildings = {};
  for (const id of Object.keys(EC.BUILDINGS)) {
    buildings[id] = EC.BUILDINGS[id].startLevel;
  }
  return {
    version: 1,
    createdAt: Date.now(),
    lastPlayedAt: Date.now(),
    level: 1,
    xp: 0,
    resources: { wood: 30, iron: 20, shards: 10 },
    pendingHarvest: { wood: 0, iron: 0, shards: 0 },
    buildings,
    equippedSkills: { q: 'lance', e: 'barrier' },
    discoveredRelics: [],
    equippedRelics: [],
    claimedBeacons: [],
    defeatedChampions: [],
    achievements: [],
    stats: {
      kills: 0,
      perfectDodges: 0,
      upgradesBuilt: 0,
      quickClashesWon: 0,
      quickClashesPlayed: 0,
      supplyDropsClaimed: 0,
      playTimeSec: 0
    },
    settings: {
      masterVol: 0.7,
      sfxVol: 0.85,
      musicVol: 0.4,
      muted: false,
      touchMode: 'auto', // 'auto' | 'on' | 'off'
      screenShake: true
    }
  };
};

EC.Storage = {
  load() {
    try {
      const raw = localStorage.getItem(EC.SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const def = EC.createDefaultSave();
      // Deep-merge top sections cleanly so new keys never crash older saves
      return {
        ...def,
        ...parsed,
        resources: { ...def.resources, ...(parsed.resources || {}) },
        pendingHarvest: { ...def.pendingHarvest, ...(parsed.pendingHarvest || {}) },
        buildings: { ...def.buildings, ...(parsed.buildings || {}) },
        equippedSkills: { ...def.equippedSkills, ...(parsed.equippedSkills || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
    } catch (e) {
      console.warn('Embercrest save load failed, starting fresh:', e);
      return null;
    }
  },

  save(data) {
    try {
      data.lastPlayedAt = Date.now();
      localStorage.setItem(EC.SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('Embercrest save failed:', e);
      return false;
    }
  },

  reset() {
    try {
      localStorage.removeItem(EC.SAVE_KEY);
    } catch (e) { /* ignore */ }
    return EC.createDefaultSave();
  }
};
