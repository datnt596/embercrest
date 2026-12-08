// EMBERCREST — Persistent Multi-Profile Save System (localStorage + Export/Import)
window.EC = window.EC || {};

EC.LEGACY_SAVE_KEY = 'embercrest_save_v1';
EC.PROFILES_INDEX_KEY = 'embercrest_profiles_v2';
EC.SLOT_KEY_PREFIX = 'embercrest_slot_';
EC.MAX_PROFILE_SLOTS = 6;
EC.PROFILE_BADGES = ['🔥', '💧', '🪨', '🌿', '⚙️', '⚔️', '🛡️', '👑'];

EC.createDefaultSave = function (meta = {}) {
  const buildings = {};
  for (const id of Object.keys(EC.BUILDINGS)) {
    buildings[id] = EC.BUILDINGS[id].startLevel;
  }
  const classId = (meta.classId && EC.CLASSES && EC.CLASSES[meta.classId]) ? meta.classId : 'fire';
  const clsDef = EC.getClassDef ? EC.getClassDef(classId) : { icon: '🔥', defaultSkills: { q: 'lance', e: 'barrier' } };
  const now = Date.now();
  return {
    version: 2,
    profileId: meta.profileId || 'slot_1',
    profileName: meta.profileName || 'Warden 1',
    profileBadge: meta.profileBadge || clsDef.icon || '🔥',
    classId,
    classChosen: meta.classChosen !== undefined ? !!meta.classChosen : false,
    createdAt: meta.createdAt || now,
    lastPlayedAt: now,
    level: 1,
    xp: 0,
    resources: { wood: 30, iron: 20, shards: 10 },
    pendingHarvest: { wood: 0, iron: 0, shards: 0 },
    buildings,
    equippedSkills: { ...(clsDef.defaultSkills || { q: 'lance', e: 'barrier' }) },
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
      survivalPlayed: 0,
      bestSurvivalWave: 0,
      bestSurvivalKills: 0,
      duelsPlayed: 0,
      duelsWon: 0,
      duelWinStreak: 0,
      bestDuelStreak: 0,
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

EC.Storage = (function () {
  function slotKey(slotId) {
    return EC.SLOT_KEY_PREFIX + slotId;
  }

  function sanitizeName(name, fallback = 'Warden') {
    const cleaned = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    return cleaned || fallback;
  }

  function sanitizeBadge(badge) {
    return EC.PROFILE_BADGES.includes(badge) ? badge : EC.PROFILE_BADGES[0];
  }

  function normalizeSave(parsed, fallbackMeta = {}) {
    const def = EC.createDefaultSave(fallbackMeta);
    if (!parsed || typeof parsed !== 'object') return def;

    const merged = {
      ...def,
      ...parsed,
      version: 2,
      profileId: fallbackMeta.profileId || parsed.profileId || def.profileId,
      profileName: sanitizeName(
        fallbackMeta.profileName !== undefined ? fallbackMeta.profileName : parsed.profileName,
        def.profileName
      ),
      profileBadge: sanitizeBadge(
        fallbackMeta.profileBadge !== undefined ? fallbackMeta.profileBadge : parsed.profileBadge
      ),
      classId: (parsed.classId && EC.CLASSES && EC.CLASSES[parsed.classId]) ? parsed.classId : (fallbackMeta.classId || 'fire'),
      classChosen: parsed.classChosen !== undefined ? !!parsed.classChosen : hasMeaningfulProgress(parsed),
      level: Math.max(1, Number(parsed.level) || 1),
      xp: Math.max(0, Number(parsed.xp) || 0),
      resources: { ...def.resources, ...(parsed.resources || {}) },
      pendingHarvest: { ...def.pendingHarvest, ...(parsed.pendingHarvest || {}) },
      buildings: { ...def.buildings, ...(parsed.buildings || {}) },
      equippedSkills: { ...def.equippedSkills, ...(parsed.equippedSkills || {}) },
      discoveredRelics: Array.isArray(parsed.discoveredRelics) ? [...parsed.discoveredRelics] : [],
      equippedRelics: Array.isArray(parsed.equippedRelics) ? [...parsed.equippedRelics] : [],
      claimedBeacons: Array.isArray(parsed.claimedBeacons) ? [...parsed.claimedBeacons] : [],
      defeatedChampions: Array.isArray(parsed.defeatedChampions) ? [...parsed.defeatedChampions] : [],
      achievements: Array.isArray(parsed.achievements) ? [...parsed.achievements] : [],
      stats: { ...def.stats, ...(parsed.stats || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) }
    };
    return merged;
  }

  function readIndex() {
    try {
      const raw = localStorage.getItem(EC.PROFILES_INDEX_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.slots) || parsed.slots.length === 0) return null;
      return parsed;
    } catch (e) {
      console.warn('Embercrest profile index read failed:', e);
      return null;
    }
  }

  function writeIndex(index) {
    try {
      localStorage.setItem(EC.PROFILES_INDEX_KEY, JSON.stringify(index));
      return true;
    } catch (e) {
      console.warn('Embercrest profile index write failed:', e);
      return false;
    }
  }

  function readSlotRaw(slotId) {
    try {
      const raw = localStorage.getItem(slotKey(slotId));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn(`Embercrest slot ${slotId} read failed:`, e);
      return null;
    }
  }

  function writeSlotRaw(slotId, data) {
    try {
      localStorage.setItem(slotKey(slotId), JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn(`Embercrest slot ${slotId} write failed:`, e);
      return false;
    }
  }

  function removeSlotRaw(slotId) {
    try {
      localStorage.removeItem(slotKey(slotId));
    } catch (e) { /* ignore */ }
  }

  function generateSlotId(index) {
    const used = new Set((index.slots || []).map(s => s.id));
    let n = 1;
    while (used.has(`slot_${n}`)) n++;
    return `slot_${n}`;
  }

  function nextDefaultName(index) {
    const used = new Set((index.slots || []).map(s => s.name.toLowerCase()));
    let n = 1;
    while (used.has(`warden ${n}`)) n++;
    return `Warden ${n}`;
  }

  function ensureIndex() {
    let index = readIndex();
    let migratedFromLegacy = false;

    if (!index) {
      // Check for legacy v1 single-slot save and migrate cleanly
      let legacy = null;
      try {
        const legacyRaw = localStorage.getItem(EC.LEGACY_SAVE_KEY);
        if (legacyRaw) legacy = JSON.parse(legacyRaw);
      } catch (e) { /* ignore */ }

      const slotId = 'slot_1';
      const now = Date.now();
      const save = normalizeSave(legacy, {
        profileId: slotId,
        profileName: 'Warden 1',
        profileBadge: '🔥',
        createdAt: legacy && legacy.createdAt ? legacy.createdAt : now
      });

      index = {
        version: 2,
        activeSlotId: slotId,
        slots: [{
          id: slotId,
          name: save.profileName,
          badge: save.profileBadge,
          createdAt: save.createdAt,
          lastPlayedAt: save.lastPlayedAt
        }]
      };

      if (legacy) {
        writeSlotRaw(slotId, save);
        migratedFromLegacy = true;
      }
      writeIndex(index);
    }

    // Ensure activeSlotId points to a valid slot
    if (!index.slots.some(s => s.id === index.activeSlotId)) {
      index.activeSlotId = index.slots[0].id;
      writeIndex(index);
    }

    return { index, migratedFromLegacy };
  }

  function hasMeaningfulProgress(save) {
    if (!save) return false;
    return (
      (save.level || 1) > 1 ||
      (save.xp || 0) > 0 ||
      (save.claimedBeacons && save.claimedBeacons.length > 0) ||
      (save.defeatedChampions && save.defeatedChampions.length > 0) ||
      (save.discoveredRelics && save.discoveredRelics.length > 0) ||
      (save.stats && ((save.stats.playTimeSec || 0) > 5 || (save.stats.kills || 0) > 0 || (save.stats.upgradesBuilt || 0) > 0))
    );
  }

  // Unicode-safe Base64 helpers for compact shareable save codes
  function encodeBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function decodeBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  return {
    init() {
      const { index, migratedFromLegacy } = ensureIndex();
      const activeMeta = index.slots.find(s => s.id === index.activeSlotId) || index.slots[0];
      const raw = readSlotRaw(activeMeta.id);
      const save = normalizeSave(raw, {
        profileId: activeMeta.id,
        profileName: activeMeta.name,
        profileBadge: activeMeta.badge,
        createdAt: activeMeta.createdAt
      });
      const isExisting = !!raw && (migratedFromLegacy || hasMeaningfulProgress(save));
      return { index, save, isExisting, migratedFromLegacy };
    },

    getActiveSlotId() {
      const { index } = ensureIndex();
      return index.activeSlotId;
    },

    getSlots() {
      const { index } = ensureIndex();
      return index.slots.map(meta => {
        const raw = readSlotRaw(meta.id);
        const data = normalizeSave(raw, {
          profileId: meta.id,
          profileName: meta.name,
          profileBadge: meta.badge,
          createdAt: meta.createdAt
        });
        return {
          id: meta.id,
          name: meta.name,
          badge: meta.badge,
          classId: data.classId || 'fire',
          createdAt: meta.createdAt,
          lastPlayedAt: raw ? (data.lastPlayedAt || meta.lastPlayedAt) : meta.lastPlayedAt,
          isActive: meta.id === index.activeSlotId,
          hasSavedData: !!raw,
          level: data.level,
          beacons: data.claimedBeacons.length,
          champions: data.defeatedChampions.length,
          relics: data.discoveredRelics.length,
          playTimeSec: Math.floor((data.stats && data.stats.playTimeSec) || 0),
          wood: Math.floor((data.resources && data.resources.wood) || 0),
          iron: Math.floor((data.resources && data.resources.iron) || 0),
          shards: Math.floor((data.resources && data.resources.shards) || 0)
        };
      });
    },

    load(slotId) {
      const { index } = ensureIndex();
      const targetId = slotId || index.activeSlotId;
      const meta = index.slots.find(s => s.id === targetId);
      if (!meta) return null;
      const raw = readSlotRaw(targetId);
      if (!raw) return null;
      return normalizeSave(raw, {
        profileId: meta.id,
        profileName: meta.name,
        profileBadge: meta.badge,
        createdAt: meta.createdAt
      });
    },

    save(data) {
      if (!data) return false;
      const { index } = ensureIndex();
      const targetId = data.profileId || index.activeSlotId;
      let meta = index.slots.find(s => s.id === targetId);
      if (!meta) {
        meta = {
          id: targetId,
          name: sanitizeName(data.profileName, 'Warden 1'),
          badge: sanitizeBadge(data.profileBadge),
          createdAt: data.createdAt || Date.now(),
          lastPlayedAt: Date.now()
        };
        index.slots.push(meta);
      }

      data.version = 2;
      data.profileId = meta.id;
      data.profileName = sanitizeName(data.profileName, meta.name);
      data.profileBadge = sanitizeBadge(data.profileBadge || meta.badge);
      data.lastPlayedAt = Date.now();

      meta.name = data.profileName;
      meta.badge = data.profileBadge;
      meta.lastPlayedAt = data.lastPlayedAt;

      const ok = writeSlotRaw(meta.id, data);
      if (ok) writeIndex(index);
      return ok;
    },

    createProfile(name, badge, classId = 'fire') {
      const { index } = ensureIndex();
      if (index.slots.length >= EC.MAX_PROFILE_SLOTS) {
        return { ok: false, error: `Maximum of ${EC.MAX_PROFILE_SLOTS} profiles reached.` };
      }

      const id = generateSlotId(index);
      const validClass = (EC.CLASSES && EC.CLASSES[classId]) ? classId : 'fire';
      const clsDef = EC.getClassDef(validClass);
      const cleanName = sanitizeName(name, nextDefaultName(index));
      const cleanBadge = sanitizeBadge(badge || clsDef.icon);
      const save = EC.createDefaultSave({
        profileId: id,
        profileName: cleanName,
        profileBadge: cleanBadge,
        classId: validClass,
        classChosen: true
      });

      index.slots.push({
        id,
        name: cleanName,
        badge: cleanBadge,
        classId: validClass,
        createdAt: save.createdAt,
        lastPlayedAt: save.lastPlayedAt
      });
      index.activeSlotId = id;

      writeSlotRaw(id, save);
      writeIndex(index);
      return { ok: true, save };
    },

    switchProfile(slotId) {
      const { index } = ensureIndex();
      const meta = index.slots.find(s => s.id === slotId);
      if (!meta) return { ok: false, error: 'Profile not found.' };

      index.activeSlotId = meta.id;
      writeIndex(index);

      const raw = readSlotRaw(meta.id);
      const save = normalizeSave(raw, {
        profileId: meta.id,
        profileName: meta.name,
        profileBadge: meta.badge,
        createdAt: meta.createdAt
      });
      return { ok: true, save, isExisting: !!raw && hasMeaningfulProgress(save) };
    },

    renameProfile(slotId, name, badge) {
      const { index } = ensureIndex();
      const meta = index.slots.find(s => s.id === slotId);
      if (!meta) return { ok: false, error: 'Profile not found.' };

      meta.name = sanitizeName(name, meta.name);
      if (badge) meta.badge = sanitizeBadge(badge);
      writeIndex(index);

      const raw = readSlotRaw(slotId);
      if (raw) {
        raw.profileName = meta.name;
        raw.profileBadge = meta.badge;
        writeSlotRaw(slotId, raw);
      }
      return { ok: true, name: meta.name, badge: meta.badge };
    },

    duplicateProfile(slotId) {
      const { index } = ensureIndex();
      if (index.slots.length >= EC.MAX_PROFILE_SLOTS) {
        return { ok: false, error: `Maximum of ${EC.MAX_PROFILE_SLOTS} profiles reached.` };
      }
      const srcMeta = index.slots.find(s => s.id === slotId);
      if (!srcMeta) return { ok: false, error: 'Source profile not found.' };

      const srcRaw = readSlotRaw(slotId);
      const newId = generateSlotId(index);
      const copyName = sanitizeName(`${srcMeta.name} Copy`, nextDefaultName(index));
      const now = Date.now();
      const cloned = normalizeSave(srcRaw, {
        profileId: newId,
        profileName: copyName,
        profileBadge: srcMeta.badge,
        createdAt: now
      });
      cloned.lastPlayedAt = now;

      index.slots.push({
        id: newId,
        name: copyName,
        badge: srcMeta.badge,
        createdAt: now,
        lastPlayedAt: now
      });

      writeSlotRaw(newId, cloned);
      writeIndex(index);
      return { ok: true, save: cloned };
    },

    deleteProfile(slotId) {
      const { index } = ensureIndex();
      const idx = index.slots.findIndex(s => s.id === slotId);
      if (idx < 0) return { ok: false, error: 'Profile not found.' };

      removeSlotRaw(slotId);
      index.slots.splice(idx, 1);

      let activeChanged = false;
      if (index.slots.length === 0) {
        // Always guarantee at least 1 fresh profile
        const fresh = EC.createDefaultSave({
          profileId: 'slot_1',
          profileName: 'Warden 1',
          profileBadge: '🔥'
        });
        index.slots.push({
          id: fresh.profileId,
          name: fresh.profileName,
          badge: fresh.profileBadge,
          createdAt: fresh.createdAt,
          lastPlayedAt: fresh.lastPlayedAt
        });
        index.activeSlotId = fresh.profileId;
        activeChanged = true;
        writeIndex(index);
        return { ok: true, activeChanged, save: fresh, isExisting: false };
      }

      if (index.activeSlotId === slotId) {
        index.activeSlotId = index.slots[0].id;
        activeChanged = true;
      }
      writeIndex(index);

      if (activeChanged) {
        const res = this.switchProfile(index.activeSlotId);
        return { ok: true, activeChanged: true, save: res.save, isExisting: res.isExisting };
      }
      return { ok: true, activeChanged: false };
    },

    reset(slotId) {
      const { index } = ensureIndex();
      const targetId = slotId || index.activeSlotId;
      const meta = index.slots.find(s => s.id === targetId);
      const fresh = EC.createDefaultSave({
        profileId: targetId,
        profileName: meta ? meta.name : 'Warden 1',
        profileBadge: meta ? meta.badge : '🔥'
      });
      removeSlotRaw(targetId);
      if (meta) {
        meta.lastPlayedAt = fresh.lastPlayedAt;
        writeIndex(index);
      }
      return fresh;
    },

    exportSave(slotId, liveSaveData) {
      const { index } = ensureIndex();
      const targetId = slotId || index.activeSlotId;
      const meta = index.slots.find(s => s.id === targetId);
      const source = (liveSaveData && liveSaveData.profileId === targetId)
        ? liveSaveData
        : normalizeSave(readSlotRaw(targetId), meta ? {
            profileId: meta.id,
            profileName: meta.name,
            profileBadge: meta.badge,
            createdAt: meta.createdAt
          } : {});

      const payload = {
        app: 'embercrest',
        schemaVersion: 2,
        exportedAt: Date.now(),
        save: source
      };
      const json = JSON.stringify(payload, null, 2);
      const code = 'EC2:' + encodeBase64(JSON.stringify(payload));
      const safeFile = sanitizeName(source.profileName, 'warden')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'warden';

      return {
        json,
        code,
        filename: `embercrest-${safeFile}-lv${source.level}.json`
      };
    },

    importSave(rawInput, mode = 'new') {
      try {
        const trimmed = String(rawInput || '').trim();
        if (!trimmed) return { ok: false, error: 'Paste a save code or select a .json backup file first.' };

        let parsed;
        if (trimmed.startsWith('EC2:')) {
          parsed = JSON.parse(decodeBase64(trimmed.slice(4)));
        } else {
          parsed = JSON.parse(trimmed);
        }

        const rawSave = (parsed && parsed.app === 'embercrest' && parsed.save) ? parsed.save : parsed;
        if (!rawSave || typeof rawSave !== 'object' || (!rawSave.resources && !rawSave.buildings && !rawSave.level)) {
          return { ok: false, error: 'Invalid Embercrest save format.' };
        }

        const { index } = ensureIndex();
        if (mode === 'new') {
          if (index.slots.length >= EC.MAX_PROFILE_SLOTS) {
            return { ok: false, error: `All ${EC.MAX_PROFILE_SLOTS} profile slots are full. Delete one or choose "Overwrite Active".` };
          }
          const newId = generateSlotId(index);
          const importedName = sanitizeName(rawSave.profileName, nextDefaultName(index));
          const importedBadge = sanitizeBadge(rawSave.profileBadge);
          const save = normalizeSave(rawSave, {
            profileId: newId,
            profileName: importedName,
            profileBadge: importedBadge
          });
          save.lastPlayedAt = Date.now();

          index.slots.push({
            id: newId,
            name: save.profileName,
            badge: save.profileBadge,
            createdAt: save.createdAt,
            lastPlayedAt: save.lastPlayedAt
          });
          index.activeSlotId = newId;
          writeSlotRaw(newId, save);
          writeIndex(index);
          return { ok: true, save, mode: 'new' };
        } else {
          // Overwrite active profile slot
          const activeId = index.activeSlotId;
          const meta = index.slots.find(s => s.id === activeId) || index.slots[0];
          const save = normalizeSave(rawSave, {
            profileId: meta.id,
            profileName: sanitizeName(rawSave.profileName, meta.name),
            profileBadge: sanitizeBadge(rawSave.profileBadge || meta.badge)
          });
          save.lastPlayedAt = Date.now();
          meta.name = save.profileName;
          meta.badge = save.profileBadge;
          meta.lastPlayedAt = save.lastPlayedAt;

          writeSlotRaw(meta.id, save);
          writeIndex(index);
          return { ok: true, save, mode: 'overwrite' };
        }
      } catch (e) {
        console.warn('Embercrest import failed:', e);
        return { ok: false, error: 'Could not read save data. Check that the code or JSON file is complete.' };
      }
    }
  };
})();
