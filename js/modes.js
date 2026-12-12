// EMBERCREST — Endless Survival & 1v1 Duel Game Modes
window.EC = window.EC || {};

// ============================================================================
// ENDLESS SURVIVAL MODE
// ============================================================================
EC.Survival = (function () {
  const BOSS_ROTATION = ['vex', 'lyra', 'bram', 'kael', 'malrik'];
  const MAX_WAVE_ENEMIES = 1000;
  const MAX_PICKER_WAVE = 100;
  const STAGES = [
    { id: 'wastes', name: 'Cinder Colosseum', icon: '🔥', color: '#f77f00', desc: 'Classic scorched arena with 4 corner pillars.' },
    { id: 'meadow', name: 'Sunlit Glade', icon: '🌿', color: '#52b788', desc: 'Wide open meadow ideal for kiting & AoE.' },
    { id: 'ruins', name: 'Flooded Court', icon: '💧', color: '#48cae4', desc: 'Twin water pools & stone cover pillars.' },
    { id: 'quarry', name: 'Crystal Ridge', icon: '🪨', color: '#c77dff', desc: 'Shattered quarry with heavy cliff cover.' },
    { id: 'bastion', name: 'Iron Bastion', icon: '🏰', color: '#e63946', desc: 'Tight fortress lanes with twin flank walls.' }
  ];

  function bossCountForWave(waveNum) {
    if (waveNum % 5 !== 0) return 0;
    if (waveNum >= 90) return 5;
    if (waveNum >= 80) return 4;
    if (waveNum >= 70) return 3;
    if (waveNum >= 60) return 2;
    return 1;
  }

  function bossIdsForWave(waveNum) {
    const count = bossCountForWave(waveNum);
    if (count <= 0) return [];
    const startIdx = (Math.floor(waveNum / 5) - 1) % BOSS_ROTATION.length;
    const ids = [];
    for (let i = 0; i < count; i++) {
      ids.push(BOSS_ROTATION[(startIdx + i) % BOSS_ROTATION.length]);
    }
    return ids;
  }

  function arenaSizeForCount(count) {
    if (count > 650) return { tier: 3, w: 96, h: 74, label: 'Colossal' };
    if (count > 300) return { tier: 2, w: 78, h: 60, label: 'Large' };
    if (count > 80) return { tier: 1, w: 60, h: 46, label: 'Expanded' };
    return { tier: 0, w: 42, h: 32, label: 'Standard' };
  }

  function totalEnemiesForWave(waveNum) {
    const w = Math.max(1, Math.floor(waveNum || 1));
    if (w >= 100) return MAX_WAVE_ENEMIES;
    const t = (w - 1) / 99;
    return Math.min(MAX_WAVE_ENEMIES, Math.round(4 + (MAX_WAVE_ENEMIES - 4) * Math.pow(t, 1.85)));
  }

  function wavePreview(waveNum) {
    const w = Math.max(1, Math.floor(waveNum || 1));
    const isBoss = w % 5 === 0;
    const tier = Math.min(8, 1 + Math.floor((w - 1) / 2));
    const count = totalEnemiesForWave(w);
    if (isBoss) {
      const bossIds = bossIdsForWave(w);
      const bossCount = bossIds.length;
      const bossNames = bossIds.map(id => (EC.CHAMPIONS[id] ? EC.CHAMPIONS[id].name : 'Champion'));
      const finalCount = Math.max(bossCount, count);
      return {
        wave: w,
        isBoss: true,
        tier,
        bossCount,
        bossIds,
        bossNames,
        bossName: bossNames.join(' + '),
        count: finalCount,
        arenaSize: arenaSizeForCount(finalCount)
      };
    }
    return {
      wave: w,
      isBoss: false,
      tier,
      bossCount: 0,
      bossIds: [],
      bossNames: [],
      bossName: null,
      count,
      arenaSize: arenaSizeForCount(count)
    };
  }

  function randomArenaPos(world) {
    const T = EC.TILE_SIZE;
    for (let i = 0; i < 24; i++) {
      const tx = 5 + Math.floor(Math.random() * (world.width - 10));
      const ty = 5 + Math.floor(Math.random() * (world.height - 10));
      if (!EC.SOLID_TILES.has(world.getTile(tx, ty))) {
        return { x: tx * T + T / 2, y: ty * T + T / 2 };
      }
    }
    return { x: world.campX, y: world.campY };
  }

  function edgeSpawnPos(world, idx, total) {
    const T = EC.TILE_SIZE;
    const W = world.width * T;
    const H = world.height * T;
    const pad = 110;
    const side = idx % 4;
    const frac = ((idx / Math.max(1, total)) + Math.random() * 0.25) % 1;
    let sx, sy;
    if (side === 0) { sx = pad + frac * (W - pad * 2); sy = pad; }
    else if (side === 1) { sx = W - pad; sy = pad + frac * (H - pad * 2); }
    else if (side === 2) { sx = pad + frac * (W - pad * 2); sy = H - pad; }
    else { sx = pad; sy = pad + frac * (H - pad * 2); }
    if (world.isSolidAt(sx, sy)) return randomArenaPos(world);
    return { x: sx, y: sy };
  }

  function arenaSpawnPos(world, centerX, centerY, minCenterDist = 260) {
    const T = EC.TILE_SIZE;
    for (let i = 0; i < 32; i++) {
      const tx = 3 + Math.floor(Math.random() * (world.width - 6));
      const ty = 3 + Math.floor(Math.random() * (world.height - 6));
      if (EC.SOLID_TILES.has(world.getTile(tx, ty))) continue;
      const sx = tx * T + T / 2;
      const sy = ty * T + T / 2;
      if (Math.hypot(sx - centerX, sy - centerY) >= minCenterDist) {
        return { x: sx, y: sy };
      }
    }
    return edgeSpawnPos(world, Math.floor(Math.random() * 4), 4);
  }

  function bossCornerSpawnPos(world, idx, total, waveNum = 5) {
    const T = EC.TILE_SIZE;
    const pad = 5 * T;
    const W = world.width * T;
    const H = world.height * T;
    const corners = [
      { x: pad, y: pad },         // Top-Left
      { x: W - pad, y: H - pad }, // Bottom-Right (diagonal pair for 2 bosses!)
      { x: W - pad, y: pad },     // Top-Right
      { x: pad, y: H - pad },     // Bottom-Left
      { x: W / 2, y: pad }        // Far Top-Center (5th boss on Wave 90/100)
    ];
    // Rotate starting corner on single-boss waves so it isn't always the same corner
    const slot = total === 1
      ? (Math.floor(waveNum / 5) % 4)
      : (idx % corners.length);
    const base = corners[slot];
    if (!world.isSolidAt(base.x, base.y)) return base;
    for (let r = T; r <= 4 * T; r += T) {
      for (let a = 0; a < 8; a++) {
        const ang = (Math.PI * 2 * a) / 8;
        const sx = Math.max(3 * T, Math.min(W - 3 * T, base.x + Math.cos(ang) * r));
        const sy = Math.max(3 * T, Math.min(H - 3 * T, base.y + Math.sin(ang) * r));
        if (!world.isSolidAt(sx, sy)) return { x: sx, y: sy };
      }
    }
    return edgeSpawnPos(world, idx, Math.max(total, 4));
  }

  function start(game, opts = {}) {
    const startWave = Math.max(1, Math.min(MAX_PICKER_WAVE, Math.floor((opts && opts.startWave) || 1)));
    const stageId = (opts && opts.stageId && STAGES.some(s => s.id === opts.stageId)) ? opts.stageId : 'wastes';
    const stageInfo = STAGES.find(s => s.id === stageId) || STAGES[0];
    const initPreview = wavePreview(startWave);
    const world = EC.World.createSurvivalWorld(stageId, initPreview.arenaSize);
    game.world = world;
    game.mode = 'survival';
    game.quickClash = null;
    game.sectorArena = null;
    game.duel = null;
    game.enemies = [];
    game.projectiles = [];
    game.turrets = [];
    game.hazards = [];
    game.effects = [];
    game.telegraphs = [];
    game.particles = [];
    game.loot = [];
    game.floatTexts = [];
    game.activeBoss = null;

    const cx = world.campX;
    const cy = world.campY;
    game.player = EC.Entities.createPlayer(cx, cy, game.save);
    game.player.surge = 30;
    game.camX = cx;
    game.camY = cy;

    game.survival = {
      startWave,
      stageId,
      stageName: stageInfo.name,
      arenaTier: initPreview.arenaSize.tier,
      wave: startWave - 1,
      waveTotal: 0,
      kills: 0,
      perfectDodges: 0,
      damageDealt: 0,
      elapsed: 0,
      intermission: 1.0,
      waveClearPending: false,
      bossWave: false,
      finished: false,
      orbs: [],
      orbTimer: 10
    };

    EC.Audio.setIntensity('action');
    EC.Audio.play('beacon');
    game.showBanner(`🔥 SURVIVAL • ${stageInfo.name.toUpperCase()}`, `Starting at Stage ${startWave}! Bosses every 5 waves (up to 5 bosses & 1000 foes).`, stageInfo.color);
  }

  function expandArenaIfNeeded(game, targetSize) {
    const sv = game.survival;
    if (!sv || !targetSize || targetSize.tier <= (sv.arenaTier || 0)) return false;
    const oldWorld = game.world;
    const newWorld = EC.World.createSurvivalWorld(sv.stageId, targetSize);
    const dx = newWorld.campX - oldWorld.campX;
    const dy = newWorld.campY - oldWorld.campY;

    game.world = newWorld;
    sv.arenaTier = targetSize.tier;

    if (game.player) {
      game.player.x = newWorld.campX;
      game.player.y = newWorld.campY;
      game.player.vx = 0;
      game.player.vy = 0;
    }
    game.camX = newWorld.campX;
    game.camY = newWorld.campY;

    if (sv.orbs) {
      for (const o of sv.orbs) { o.x += dx; o.y += dy; }
    }
    if (game.turrets) {
      for (const t of game.turrets) { t.x += dx; t.y += dy; }
    }
    game.addFloatText(game.player.x, game.player.y - 48, `🗺️ ARENA EXPANDED (${targetSize.label.toUpperCase()})!`, '#48cae4', 16);
    return true;
  }

  function spawnWave(game, waveNum) {
    const sv = game.survival;
    sv.wave = waveNum;
    sv.waveClearPending = false;
    const pv = wavePreview(waveNum);
    const tier = pv.tier;
    const isBossWave = pv.isBoss;
    sv.bossWave = isBossWave;

    expandArenaIfNeeded(game, pv.arenaSize);

    if (isBossWave) {
      const bossIds = pv.bossIds;
      const bossCount = bossIds.length;
      const bossScale = 1 + Math.max(0, waveNum - 5) * 0.07;
      const dmgScale = 1 + Math.max(0, waveNum - 5) * 0.04;
      let primaryBoss = null;
      let primaryColor = '#e63946';

      for (let b = 0; b < bossCount; b++) {
        const champId = bossIds[b];
        const ch = EC.CHAMPIONS[champId];
        const spawnPos = bossCornerSpawnPos(game.world, b, bossCount, waveNum);
        const boss = EC.AI.createEnemy('champion', spawnPos.x, spawnPos.y, tier, { championId: champId });
        boss.provoked = false;
        // Scale boss for deeper waves beyond Wave 5
        boss.maxHp = Math.round(boss.maxHp * bossScale);
        boss.hp = boss.maxHp;
        boss.damage = Math.round(boss.damage * dmgScale);
        game.enemies.push(boss);
        if (!primaryBoss) {
          primaryBoss = boss;
          primaryColor = ch ? ch.color : '#e63946';
        }
        game.effects.push({ type: 'ring', x: boss.x, y: boss.y, radius: 16, maxRadius: 110, color: ch ? ch.color : '#e63946', life: 0.45, maxLife: 0.45 });
      }
      game.activeBoss = primaryBoss;

      const addCount = pv.count - bossCount;
      const addRingStep = Math.max(1, Math.ceil(addCount / 40));
      const addPool = waveNum >= 60 ? ['scout', 'striker', 'brute', 'rival'] : ['scout', 'striker'];
      for (let i = 0; i < addCount; i++) {
        const p = arenaSpawnPos(game.world, game.world.campX, game.world.campY, 270);
        const kind = addPool[i % addPool.length];
        const e = EC.AI.createEnemy(kind, p.x, p.y, tier);
        e.provoked = false;
        if (waveNum > 10) {
          const lateScale = 1 + (waveNum - 10) * 0.06;
          e.maxHp = Math.round(e.maxHp * lateScale);
          e.hp = e.maxHp;
        }
        game.enemies.push(e);
        if (i % addRingStep === 0) {
          game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 44, color: '#ff4d6d', life: 0.3, maxLife: 0.3 });
        }
      }
      sv.waveTotal = pv.count;
      EC.Audio.play('boss_horn');
      EC.Audio.setIntensity('boss');
      if (bossCount === 1) {
        const ch = EC.CHAMPIONS[bossIds[0]];
        game.showBanner(`💀 BOSS WAVE ${waveNum}: ${ch.name.toUpperCase()}`, `${ch.title} • ${pv.count} Hostiles`, primaryColor);
      } else {
        game.showBanner(
          `💀 BOSS WAVE ${waveNum}: ${bossCount} CHAMPIONS!`,
          `${pv.bossNames.join(' • ')} — ${pv.count} Total Hostiles`,
          '#e63946'
        );
      }
    } else {
      const count = pv.count;
      const ringStep = Math.max(1, Math.ceil(count / 40));
      const pool = ['scout', 'striker'];
      if (waveNum >= 2) pool.push('brute');
      if (waveNum >= 3) pool.push('rival');

      for (let i = 0; i < count; i++) {
        const p = arenaSpawnPos(game.world, game.world.campX, game.world.campY, 270);
        let kind;
        if (i === 0 && waveNum >= 3) kind = 'rival';
        else if (i === 1 && waveNum >= 2) kind = 'brute';
        else kind = pool[Math.floor(Math.random() * pool.length)];

        const e = EC.AI.createEnemy(kind, p.x, p.y, tier);
        e.provoked = false;
        // Keep wave 1 brisk and punchy, scale cleanly in later waves
        if (waveNum > 10) {
          const lateScale = 1 + (waveNum - 10) * 0.06;
          e.maxHp = Math.round(e.maxHp * lateScale);
          e.hp = e.maxHp;
        }
        game.enemies.push(e);
        if (i % ringStep === 0) {
          game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 44, color: '#ff4d6d', life: 0.3, maxLife: 0.3 });
        }
      }
      sv.waveTotal = count;
      EC.Audio.play('beacon');
      EC.Audio.setIntensity('action');
      game.showBanner(`🔥 WAVE ${waveNum}`, `${count} Hostiles incoming — Tier ${tier}`, '#ff9f1c');
    }
  }

  function update(game, dt) {
    const sv = game.survival;
    if (!sv || sv.finished) return;

    sv.elapsed += dt;

    // Power orbs (Heal, Surge, Fury Overdrive) — scale cap with expanded arenas
    const maxOrbs = 2 + (sv.arenaTier || 0);
    sv.orbTimer -= dt;
    if (sv.orbTimer <= 0 && sv.orbs.length < maxOrbs) {
      sv.orbTimer = Math.max(8, 13 - (sv.arenaTier || 0) * 1.5);
      const pos = randomArenaPos(game.world);
      const roll = Math.random();
      const kind = roll < 0.55 ? 'heal' : (roll < 0.85 ? 'surge' : 'fury');
      sv.orbs.push({ x: pos.x, y: pos.y, kind, bob: 0 });
    }
    for (let i = sv.orbs.length - 1; i >= 0; i--) {
      const o = sv.orbs[i];
      o.bob += dt * 4;
      if (Math.hypot(game.player.x - o.x, game.player.y - o.y) < 30) {
        if (o.kind === 'heal') {
          const heal = Math.round(game.player.maxHp * 0.32);
          game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
          game.addFloatText(o.x, o.y - 20, `+${heal} HP`, '#52b788', 15);
        } else if (o.kind === 'surge') {
          EC.Entities.addSurge(game.player, 35);
          game.addFloatText(o.x, o.y - 20, '+35% SURGE', '#ff9f1c', 15);
        } else {
          game.player.overdriveTimer = Math.max(game.player.overdriveTimer, 4.5);
          game.addFloatText(o.x, o.y - 20, '🔥 FURY OVERDRIVE!', '#e63946', 15);
        }
        EC.Audio.play('pickup');
        sv.orbs.splice(i, 1);
      }
    }

    const alive = game.enemies.filter(e => !e.dead);
    if (alive.length === 0) {
      if (sv.wave >= sv.startWave && !sv.waveClearPending) {
        sv.waveClearPending = true;
        sv.intermission = 2.0;
        // Reset hero cleanly to the middle of the arena when the wave is done
        if (game.player) {
          game.player.x = game.world.campX;
          game.player.y = game.world.campY;
          game.player.vx = 0;
          game.player.vy = 0;
          game.player.dashTimer = 0;
          game.camX = game.world.campX;
          game.camY = game.world.campY;
          game.effects.push({ type: 'ring', x: game.world.campX, y: game.world.campY, radius: 14, maxRadius: 72, color: '#52b788', life: 0.4, maxLife: 0.4 });
        }
        const heal = Math.round(game.player.maxHp * 0.25);
        game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
        EC.Entities.addSurge(game.player, 15);
        game.addFloatText(game.player.x, game.player.y - 34, `WAVE ${sv.wave} CLEARED! +${heal} HP`, '#52b788', 15);
        EC.Audio.play('beacon');
      }
      sv.intermission -= dt;
      if (sv.intermission <= 0) {
        spawnWave(game, sv.wave + 1);
      }
    }
  }

  function onEnemyKilled(game, e) {
    const sv = game.survival;
    if (!sv || sv.finished) return;
    sv.kills++;
    if (e.isBoss) {
      const remainingBosses = game.enemies.filter(x => !x.dead && x.isBoss && x !== e);
      if (remainingBosses.length > 0) {
        // Switch HUD bar to the closest surviving boss
        let closest = remainingBosses[0];
        let bestD = Infinity;
        for (const b of remainingBosses) {
          const d = Math.hypot(b.x - game.player.x, b.y - game.player.y);
          if (d < bestD) { bestD = d; closest = b; }
        }
        game.activeBoss = closest;
      } else {
        game.activeBoss = null;
        EC.Audio.setIntensity('action');
      }
      EC.Audio.play('victory');
      game.hitstop = 0.08;
      game.addShake(10);
      const heal = Math.round(game.player.maxHp * 0.3);
      game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
      EC.Entities.addSurge(game.player, 35);
      const suffix = remainingBosses.length > 0 ? ` (${remainingBosses.length} LEFT)` : '';
      game.addFloatText(e.x, e.y - 28, `BOSS SLAIN!${suffix} +${heal} HP`, '#ffd166', 16);
    }
  }

  function onPlayerKO(game) {
    const sv = game.survival;
    if (!sv || sv.finished) return;
    sv.finished = true;

    const save = game.save;
    const prevBestWave = save.stats.bestSurvivalWave || 0;
    const isNewRecord = sv.wave > prevBestWave;
    save.stats.survivalPlayed = (save.stats.survivalPlayed || 0) + 1;
    save.stats.bestSurvivalWave = Math.max(prevBestWave, sv.wave);
    save.stats.bestSurvivalKills = Math.max(save.stats.bestSurvivalKills || 0, sv.kills);

    const wavesCleared = Math.max(0, sv.wave - sv.startWave);
    const reward = {
      wood: Math.round(24 + wavesCleared * 16 + sv.kills * 2),
      iron: Math.round(20 + wavesCleared * 14 + sv.kills * 2),
      shards: Math.round(14 + wavesCleared * 10 + sv.perfectDodges * 3),
      xp: Math.round(90 + wavesCleared * 45 + sv.kills * 9)
    };

    game.grantResources(reward.wood, reward.iron, reward.shards);
    game.grantXp(reward.xp);
    const passive = game.triggerPassiveHarvestCycle(true);

    EC.Audio.play('ko');
    EC.Audio.setIntensity('calm');
    game.checkAchievements();
    EC.Storage.save(save);

    EC.UI.showSurvivalSummary(game, {
      wave: sv.wave,
      startWave: sv.startWave,
      stageId: sv.stageId,
      stageName: sv.stageName,
      bestWave: save.stats.bestSurvivalWave,
      isNewRecord,
      durationSec: Math.round(sv.elapsed),
      kills: sv.kills,
      perfectDodges: sv.perfectDodges,
      reward,
      passive
    });
  }

  return {
    STAGES,
    wavePreview,
    start,
    update,
    onEnemyKilled,
    onPlayerKO
  };
})();

// ============================================================================
// ELEMENTAL SLASH MODE (1v1 BO3 • 3v3 BO5 • 5v5 FULL ELEMENTS BO7)
// ============================================================================
EC.Duel = (function () {
  const CHAMPION_IDS = ['vex', 'lyra', 'bram', 'kael', 'malrik'];
  const DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];
  const DIFFICULTIES = {
    easy:   { id: 'easy',   label: 'EASY',   icon: '🟢', reactChance: 0.15, dmgMult: 1.00, cdMult: 1.25, color: '#52b788', desc: 'Equal stats • 15% react' },
    normal: { id: 'normal', label: 'NORMAL', icon: '🟡', reactChance: 0.35, dmgMult: 1.00, cdMult: 1.00, color: '#ffd166', desc: 'Equal stats • 35% react' },
    hard:   { id: 'hard',   label: 'HARD',   icon: '🔴', reactChance: 0.58, dmgMult: 1.00, cdMult: 0.92, color: '#e63946', desc: 'Equal stats • 58% react' }
  };

  const FORMAT_ORDER = ['1v1', '3v3', '5v5'];
  const FORMATS = {
    '1v1': { id: '1v1', label: '1V1', title: '1v1 Showdown',      icon: '⚔️', teamSize: 1, maxRounds: 3, winsNeeded: 2, boLabel: 'BO3', rewardMult: 1.0, color: '#ffd166', desc: 'Best of 3 • Classic 1v1 showdown' },
    '3v3': { id: '3v3', label: '3V3', title: '3v3 Squad Clash',   icon: '🛡️', teamSize: 3, maxRounds: 5, winsNeeded: 3, boLabel: 'BO5', rewardMult: 1.5, color: '#4cc9f0', desc: 'Best of 5 • 3-element teamplay + tag swap' },
    '5v5': { id: '5v5', label: '5V5', title: '5v5 Full Elements', icon: '🌟', teamSize: 5, maxRounds: 7, winsNeeded: 4, boLabel: 'BO7', rewardMult: 2.1, color: '#e63946', desc: 'Best of 7 • All 5 Elements vs All 5 Elements' }
  };

  function buildDistinctRoster(leadClassId, size, randomizeRest = false) {
    const all = EC.CLASS_ORDER.slice();
    const lead = EC.CLASSES[leadClassId] ? leadClassId : all[0];
    const rest = all.filter(c => c !== lead);
    if (randomizeRest) {
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
      }
    }
    return [lead, ...rest].slice(0, Math.min(size, all.length));
  }

  function sanitizeRoster(list, size, fallbackLead) {
    const out = [];
    if (Array.isArray(list)) {
      for (const cid of list) {
        if (EC.CLASSES[cid] && !out.includes(cid) && out.length < size) {
          out.push(cid);
        }
      }
    }
    if (out.length < size) {
      const fill = buildDistinctRoster(out[0] || fallbackLead || 'fire', size, false);
      for (const cid of fill) {
        if (!out.includes(cid) && out.length < size) out.push(cid);
      }
    }
    return out;
  }

  function formationOffsets(size, sideSign) {
    // sideSign: -1 for left (player team), +1 for right (enemy team)
    if (size === 1) return [{ dx: sideSign * 210, dy: 0 }];
    if (size === 3) {
      return [
        { dx: sideSign * 290, dy: 0 },
        { dx: sideSign * 355, dy: -135 },
        { dx: sideSign * 355, dy: 135 }
      ];
    }
    // 5v5 V-formation with generous breathing room
    return [
      { dx: sideSign * 370, dy: 0 },
      { dx: sideSign * 435, dy: -130 },
      { dx: sideSign * 435, dy: 130 },
      { dx: sideSign * 500, dy: -260 },
      { dx: sideSign * 500, dy: 260 }
    ];
  }

  function start(game, championOrOpts, difficulty = 'normal') {
    const isObj = championOrOpts && typeof championOrOpts === 'object';
    const opts = isObj ? championOrOpts : { format: '1v1', championId: championOrOpts, difficulty };
    const formatId = FORMATS[opts.format] ? opts.format : '1v1';
    const fmt = FORMATS[formatId];
    const diffId = DIFFICULTIES[opts.difficulty] ? opts.difficulty : (DIFFICULTIES[difficulty] ? difficulty : 'normal');
    const myLead = (game.save && game.save.classId && EC.CLASSES[game.save.classId]) ? game.save.classId : 'fire';

    let pickId = opts.championId || 'elem_fire';
    let ch = null;
    let allyRoster = [];
    let enemyRoster = [];

    if (fmt.teamSize === 1) {
      if (pickId && String(pickId).startsWith('elem_')) {
        const ecid = String(pickId).slice(5);
        if (EC.CLASSES[ecid]) {
          const cls = EC.getClassDef(ecid);
          ch = {
            id: pickId,
            classId: ecid,
            isElemental: true,
            name: `${cls.icon} ${cls.name}`,
            title: `${cls.element.toUpperCase()} WARDEN • ${cls.role}`,
            color: cls.color
          };
          enemyRoster = [ecid];
        }
      }
      if (!ch) {
        if (!pickId || pickId === 'random' || !EC.CHAMPIONS[pickId]) {
          pickId = CHAMPION_IDS[Math.floor(Math.random() * CHAMPION_IDS.length)];
        }
        ch = EC.CHAMPIONS[pickId];
      }
      allyRoster = [myLead];
    } else if (fmt.teamSize === 5) {
      allyRoster = opts.noTeammates
        ? [myLead]
        : (Array.isArray(opts.allyRoster) && opts.allyRoster.length > 0
          ? [myLead, ...opts.allyRoster.filter(c => c !== myLead && EC.CLASSES[c])].slice(0, 5)
          : buildDistinctRoster(myLead, 5, false));
      enemyRoster = sanitizeRoster(opts.enemyRoster, 5, 'fire');
      const mLbl = `${allyRoster.length}v5`;
      ch = {
        id: 'team_5v5',
        isElemental: true,
        isTeam: true,
        name: '🌟 FULL ELEMENTS SQUAD',
        title: `${mLbl.toUpperCase()} ELEMENTAL SLASH • BO7`,
        color: '#e63946'
      };
    } else {
      // 3v3 Squad Clash: supports 0, 1, or 2 AI teammates (1v3 / 2v3 / 3v3)
      if (opts.noTeammates) {
        allyRoster = [myLead];
      } else if (Array.isArray(opts.allyRoster) && opts.allyRoster.length > 0) {
        const picked = [myLead];
        for (const c of opts.allyRoster) {
          if (EC.CLASSES[c] && !picked.includes(c) && picked.length < 3) picked.push(c);
        }
        allyRoster = picked;
      } else {
        allyRoster = buildDistinctRoster(myLead, 3, true);
      }
      enemyRoster = sanitizeRoster(
        opts.enemyRoster && opts.enemyRoster.length ? opts.enemyRoster : buildDistinctRoster(EC.CLASS_ORDER[Math.floor(Math.random() * EC.CLASS_ORDER.length)], 3, true),
        3,
        'fire'
      );
      const enemyIcons = enemyRoster.map(c => EC.CLASSES[c].icon).join('');
      const mLbl = `${allyRoster.length}v3`;
      ch = {
        id: 'team_3v3',
        isElemental: true,
        isTeam: true,
        name: `${enemyIcons} ENEMY SQUAD`,
        title: `${mLbl.toUpperCase()} ELEMENTAL SLASH • BO5`,
        color: '#4cc9f0'
      };
    }

    const matchLabel = `${allyRoster.length}v${enemyRoster.length || fmt.teamSize}`;
    const world = EC.World.createDuelWorld(fmt.teamSize);
    game.world = world;
    game.mode = 'duel';
    game.quickClash = null;
    game.sectorArena = null;
    game.survival = null;

    game.duel = {
      format: formatId,
      matchLabel,
      teamSize: fmt.teamSize,
      boLabel: fmt.boLabel,
      championId: pickId,
      champion: ch,
      difficulty: diffId,
      allyRoster,
      enemyRoster,
      allyStatuses: [],
      enemyStatuses: [],
      round: 1,
      maxRounds: fmt.maxRounds,
      winsNeeded: fmt.winsNeeded,
      playerWins: 0,
      rivalWins: 0,
      roundElapsed: 0,
      totalElapsed: 0,
      roundState: 'intro', // 'intro' | 'fight' | 'intermission'
      stateTimer: 1.4,
      perfectDodges: 0,
      damageDealt: 0,
      teamKills: 0,
      swapsUsed: 0,
      orb: null,
      orbSpawned: false,
      finished: false,
      won: false,
      matchOpts: {
        format: formatId,
        difficulty: diffId,
        championId: pickId,
        noTeammates: allyRoster.length === 1 && fmt.teamSize > 1,
        allyRoster: allyRoster.slice(),
        enemyRoster: enemyRoster.slice()
      }
    };

    setupRound(game);
  }

  function setupRound(game) {
    const d = game.duel;
    const ch = d.champion;
    const cx = game.world.campX;
    const cy = game.world.campY;
    const diffCfg = DIFFICULTIES[d.difficulty] || DIFFICULTIES.normal;

    game.allies = [];
    game.enemies = [];
    game.projectiles = [];
    game.turrets = [];
    game.hazards = [];
    game.effects = [];
    game.telegraphs = [];
    game.particles = [];
    game.loot = [];
    game.floatTexts = [];
    game.activeBoss = null;

    const allyPos = formationOffsets(d.teamSize, -1);
    const enemyPos = formationOffsets(d.teamSize, 1);
    const hpMult = d.teamSize > 1 ? 2.6 : 3.0;

    // 1. Spawn Player (Squad Leader = allyRoster[0])
    const leadCid = d.allyRoster[0] || (game.save && game.save.classId) || 'fire';
    const leadSave = { ...game.save, classId: leadCid };
    game.player = EC.Entities.createPlayer(cx + allyPos[0].dx, cy + allyPos[0].dy, leadSave);
    game.player.surge = 25;
    game.player.facing = 1;
    game.player.aimAngle = 0;

    if (ch.isElemental) {
      game.player.maxHp = Math.round(game.player.maxHp * hpMult);
      game.player.hp = game.player.maxHp;
      if (game.player.stats) game.player.stats.maxHp = game.player.maxHp;
    }

    d.allyStatuses = [{ classId: leadCid, alive: true, isPlayer: true }];

    // 2. Spawn AI Allied Elemental Wardens (0 if Solo / No Teammates, up to teamSize - 1)
    for (let i = 1; i < d.allyRoster.length; i++) {
      const acid = d.allyRoster[i];
      const pos = allyPos[i] || allyPos[0];
      const ally = EC.AI.createEnemy('elemental_duelist', cx + pos.dx, cy + pos.dy, 3, {
        classId: acid,
        team: 'player',
        playerSave: game.save,
        playerLevel: (game.save && game.save.level) || 1,
        duelDiff: d.difficulty
      });
      ally.maxHp = Math.round(ally.maxHp * hpMult);
      ally.hp = ally.maxHp;
      if (ally.stats) ally.stats.maxHp = ally.maxHp;
      ally.facing = 1;
      ally.stunTimer = 1.4;
      game.allies.push(ally);
      d.allyStatuses.push({ classId: acid, alive: true, isPlayer: false, unitId: ally.id });
      game.effects.push({ type: 'ring', x: ally.x, y: ally.y, radius: 10, maxRadius: 56, color: '#4cc9f0', life: 0.4, maxLife: 0.4 });
    }

    // 3. Spawn Enemy Team (1v1 Rival/Elemental, or 3v3 / 5v5 Elemental Squad)
    d.enemyStatuses = [];
    if (d.teamSize === 1 && !ch.isElemental) {
      const sec = EC.SECTORS.find(s => s.championId === ch.id);
      const tier = sec ? sec.tier : 3;
      const boss = EC.AI.createEnemy('champion', cx + enemyPos[0].dx, cy + enemyPos[0].dy, tier, { championId: ch.id });
      boss.damage = Math.max(8, Math.round(boss.damage * (d.difficulty === 'easy' ? 0.78 : d.difficulty === 'hard' ? 1.28 : 1.0)));
      boss.facing = -1;
      boss.stunTimer = 1.4;
      game.enemies.push(boss);
      game.activeBoss = boss;
      d.enemyStatuses.push({ classId: null, icon: '👑', alive: true, unitId: boss.id });
      game.effects.push({ type: 'ring', x: boss.x, y: boss.y, radius: 10, maxRadius: 68, color: ch.color, life: 0.4, maxLife: 0.4 });
    } else {
      for (let i = 0; i < d.enemyRoster.length; i++) {
        const ecid = d.enemyRoster[i] || 'fire';
        const pos = enemyPos[i] || enemyPos[0];
        const foe = EC.AI.createEnemy('elemental_duelist', cx + pos.dx, cy + pos.dy, 3, {
          classId: ecid,
          team: 'enemy',
          playerSave: game.save,
          playerLevel: (game.save && game.save.level) || 1,
          duelDiff: d.difficulty
        });
        foe.maxHp = Math.round(foe.maxHp * hpMult);
        foe.hp = foe.maxHp;
        if (foe.stats) foe.stats.maxHp = foe.maxHp;
        foe.facing = -1;
        foe.stunTimer = 1.4;
        game.enemies.push(foe);
        if (i === 0) game.activeBoss = foe;
        d.enemyStatuses.push({ classId: ecid, icon: EC.CLASSES[ecid].icon, alive: true, unitId: foe.id });
        game.effects.push({ type: 'ring', x: foe.x, y: foe.y, radius: 10, maxRadius: 64, color: foe.color, life: 0.4, maxLife: 0.4 });
      }
    }

    game.camX = cx;
    game.camY = cy;

    d.roundElapsed = 0;
    d.roundState = 'intro';
    d.stateTimer = 1.4;
    d.orb = null;
    d.orbSpawned = false;

    game.effects.push({ type: 'ring', x: game.player.x, y: game.player.y, radius: 10, maxRadius: 60, color: '#4cc9f0', life: 0.4, maxLife: 0.4 });

    EC.Audio.play('beacon');
    EC.Audio.setIntensity('boss');
    const sub = d.teamSize > 1
      ? `${d.allyRoster.map(c => EC.CLASSES[c].icon).join(' ')}  VS  ${d.enemyRoster.map(c => EC.CLASSES[c].icon).join(' ')} • ${d.boLabel}`
      : `VS ${ch.name.toUpperCase()} (${ch.title})`;
    game.showBanner(`⚔️ ROUND ${d.round}/${d.maxRounds} — ${(d.matchLabel || d.format).toUpperCase()} [${diffCfg.label}]`, sub, ch.color);
  }

  function update(game, dt) {
    const d = game.duel;
    if (!d || d.finished) return;

    if (d.roundState === 'intro') {
      d.stateTimer -= dt;
      for (const e of game.enemies) if (!e.dead) e.stunTimer = Math.max(0.08, d.stateTimer);
      for (const a of game.allies) if (!a.dead) a.stunTimer = Math.max(0.08, d.stateTimer);
      if (d.stateTimer <= 0) {
        d.roundState = 'fight';
        for (const e of game.enemies) if (!e.dead) e.stunTimer = 0;
        for (const a of game.allies) if (!a.dead) a.stunTimer = 0;
        EC.Audio.play('boss_horn');
        game.addFloatText(game.world.campX, game.world.campY - 36, 'FIGHT!', '#ffd166', 20);
      }
      return;
    }

    if (d.roundState === 'intermission') {
      d.stateTimer -= dt;
      if (d.stateTimer <= 0) {
        d.round++;
        setupRound(game);
      }
      return;
    }

    // Active Elemental Slash combat
    d.roundElapsed += dt;
    d.totalElapsed += dt;

    // Keep activeBoss pointing to a living enemy
    if (!game.activeBoss || game.activeBoss.dead) {
      const nextFoe = game.enemies.find(e => !e.dead);
      game.activeBoss = nextFoe || null;
    }

    // Spawn a contested Center Surge Orb at 22s to spark decisive clashes
    if (!d.orbSpawned && d.roundElapsed >= 22) {
      d.orbSpawned = true;
      d.orb = { x: game.world.campX, y: game.world.campY, kind: 'surge', bob: 0 };
      game.addFloatText(d.orb.x, d.orb.y - 26, '⚡ CENTER ORB SPAWNED!', '#ffd166', 14);
      EC.Audio.play('pickup');
    }
    if (d.orb) {
      d.orb.bob += dt * 4.5;
      // Player, allies, or enemies can contest the center orb!
      const claimants = [game.player, ...(game.allies || []), ...(game.enemies || [])].filter(u => u && !u.dead && u.hp > 0);
      for (const u of claimants) {
        if (Math.hypot(u.x - d.orb.x, u.y - d.orb.y) < 30) {
          const heal = Math.round(u.maxHp * 0.22);
          u.hp = Math.min(u.maxHp, u.hp + heal);
          if (u === game.player) {
            EC.Entities.addSurge(game.player, 40);
          } else if (u.transformTimer <= 0) {
            u.surge = Math.min(100, (u.surge || 0) + 40);
          }
          const isPlayerSide = u === game.player || u.team === 'player';
          game.addFloatText(d.orb.x, d.orb.y - 20, `+${heal} HP & +40% SURGE!`, isPlayerSide ? '#ffd166' : '#ff758f', 15);
          EC.Audio.play('pickup');
          d.orb = null;
          break;
        }
      }
    }
  }

  function onAllyKilled(game, ally) {
    const d = game.duel;
    if (!d || d.finished || d.roundState !== 'fight') return;
    const st = d.allyStatuses.find(s => s.unitId === ally.id);
    if (st) st.alive = false;
    const cls = EC.getClassDef(ally.classId || 'fire');
    game.addFloatText(ally.x, ally.y - 28, `💀 ALLY ${cls.element.toUpperCase()} KO!`, '#ff8fa3', 13);
  }

  function onEnemyKilled(game, e) {
    const d = game.duel;
    if (!d || d.finished || d.roundState !== 'fight') return;
    if (e.team === 'player') return;

    d.teamKills++;
    const st = d.enemyStatuses.find(s => s.unitId === e.id);
    if (st) st.alive = false;

    const remainingEnemies = game.enemies.filter(x => !x.dead);
    if (remainingEnemies.length > 0) {
      // Switch HUD bar to closest surviving enemy
      let closest = remainingEnemies[0];
      let bestD = Infinity;
      for (const foe of remainingEnemies) {
        const dist = Math.hypot(foe.x - game.player.x, foe.y - game.player.y);
        if (dist < bestD) { bestD = dist; closest = foe; }
      }
      game.activeBoss = closest;
      game.hitstop = 0.05;
      game.addShake(6);
      EC.Audio.play('crit');
      const cls = e.classId ? EC.getClassDef(e.classId) : null;
      const lbl = cls ? `${cls.icon} ${cls.element.toUpperCase()}` : e.name.toUpperCase();
      game.addFloatText(e.x, e.y - 30, `⚔️ ${lbl} KO! (${remainingEnemies.length} LEFT)`, '#52b788', 15);
      return;
    }

    // All enemies defeated -> Your team wins the round!
    d.playerWins++;
    game.activeBoss = null;
    game.hitstop = 0.08;
    game.addShake(9);
    EC.Audio.play('victory');

    if (d.playerWins >= d.winsNeeded) {
      finish(game, true);
    } else {
      d.roundState = 'intermission';
      d.stateTimer = 2.0;
      for (const a of game.allies) if (!a.dead) a.stunTimer = 2.2;
      const oppLabel = d.teamSize > 1 ? 'ENEMY' : d.champion.name.replace(/^[^\w]+/, '').split(' ')[0].toUpperCase();
      game.showBanner('ROUND WON!', `Score: YOU ${d.playerWins} - ${d.rivalWins} ${oppLabel} (${d.boLabel})`, '#52b788');
    }
  }

  function swapToSurvivingAlly(game) {
    const d = game.duel;
    const livingAllies = (game.allies || []).filter(a => !a.dead && a.hp > 0);
    if (livingAllies.length === 0) return false;

    // Pick the healthiest surviving teammate to take over!
    livingAllies.sort((a, b) => (b.hp / Math.max(1, b.maxHp)) - (a.hp / Math.max(1, a.maxHp)));
    const nextAlly = livingAllies[0];

    // Mark previous player-controlled element dead, promote nextAlly slot to active player
    const prevSt = d.allyStatuses.find(s => s.isPlayer && s.alive);
    if (prevSt) { prevSt.alive = false; prevSt.isPlayer = false; }
    const nextSt = d.allyStatuses.find(s => s.unitId === nextAlly.id);
    if (nextSt) { nextSt.isPlayer = true; nextSt.unitId = null; }

    // Remove promoted ally from AI list
    game.allies = game.allies.filter(a => a !== nextAlly);

    // Build player controller with the ally's exact element, HP, shield, surge, transform & CDs!
    const swapSave = { ...game.save, classId: nextAlly.classId };
    const newP = EC.Entities.createPlayer(nextAlly.x, nextAlly.y, swapSave);
    newP.maxHp = nextAlly.maxHp;
    newP.hp = Math.max(1, Math.round(nextAlly.hp));
    if (newP.stats) newP.stats.maxHp = nextAlly.maxHp;
    newP.shield = nextAlly.shield || 0;
    newP.shieldTimer = nextAlly.shieldTimer || 0;
    newP.surge = nextAlly.surge || 25;
    newP.transformTimer = nextAlly.transformTimer || 0;
    newP.transformDur = nextAlly.transformDur || 6.5;
    newP.transformType = newP.transformTimer > 0 ? nextAlly.classId : null;
    newP.overdriveTimer = newP.transformTimer;
    newP.cdQ = Math.max(0, nextAlly.cdQ || 0);
    newP.cdE = Math.max(0, nextAlly.cdE || 0);
    newP.dashCd = Math.max(0, nextAlly.cdShift || 0);
    newP.facing = nextAlly.facing || 1;
    newP.invulnTimer = 0.75; // Brief tag-in protection so you can orient immediately!

    game.player = newP;
    game.camX = newP.x;
    game.camY = newP.y;
    d.swapsUsed++;

    const cls = EC.getClassDef(nextAlly.classId);
    EC.Audio.play('beacon');
    game.addShake(6);
    game.effects.push({ type: 'ring', x: newP.x, y: newP.y, radius: 14, maxRadius: 88, color: '#ffd166', life: 0.42, maxLife: 0.42 });
    game.spawnParticles(newP.x, newP.y, cls.color, 20);
    game.addFloatText(newP.x, newP.y - 42, `🔄 SWAPPED TO ${cls.icon} ${cls.element.toUpperCase()}!`, '#ffd166', 16);
    game.showBanner(`🔄 TAG SWAP — ${cls.icon} ${cls.element.toUpperCase()}`, `${livingAllies.length} Teammate${livingAllies.length === 1 ? '' : 's'} remaining on your side!`, cls.color);
    return true;
  }

  function onPlayerKO(game) {
    const d = game.duel;
    if (!d || d.finished || d.roundState !== 'fight') return;

    // In 3v3 / 5v5, swap into a surviving AI teammate if one is still alive!
    if (d.teamSize > 1 && swapToSurvivingAlly(game)) {
      return;
    }

    const prevSt = d.allyStatuses.find(s => s.isPlayer && s.alive);
    if (prevSt) prevSt.alive = false;

    d.rivalWins++;
    EC.Audio.play('ko');
    game.addShake(8);

    if (d.rivalWins >= d.winsNeeded) {
      finish(game, false);
    } else {
      d.roundState = 'intermission';
      d.stateTimer = 2.0;
      game.player.hp = 1;
      game.player.invulnTimer = 2.2;
      for (const e of game.enemies) if (!e.dead) e.stunTimer = 2.2;
      const oppLabel = d.teamSize > 1 ? 'ENEMY' : d.champion.name.replace(/^[^\w]+/, '').split(' ')[0].toUpperCase();
      game.showBanner('ROUND LOST', `Score: YOU ${d.playerWins} - ${d.rivalWins} ${oppLabel} (${d.boLabel})`, '#e63946');
    }
  }

  function finish(game, won) {
    const d = game.duel;
    if (!d || d.finished) return;
    d.finished = true;
    d.won = won;

    const save = game.save;
    save.stats.duelsPlayed = (save.stats.duelsPlayed || 0) + 1;
    if (won) {
      save.stats.duelsWon = (save.stats.duelsWon || 0) + 1;
      save.stats.duelWinStreak = (save.stats.duelWinStreak || 0) + 1;
      save.stats.bestDuelStreak = Math.max(save.stats.bestDuelStreak || 0, save.stats.duelWinStreak);
    } else {
      save.stats.duelWinStreak = 0;
    }

    const fmt = FORMATS[d.format] || FORMATS['1v1'];
    const sec = EC.SECTORS.find(s => s.championId === d.championId);
    const tier = sec ? sec.tier : 3;
    const soloBonus = (d.allyRoster.length === 1 && d.teamSize > 1) ? 1.35 : 1.0;
    const mult = (won ? 1.0 : 0.5) * (fmt.rewardMult || 1.0) * soloBonus;
    const reward = {
      wood: Math.round((30 + tier * 12) * mult),
      iron: Math.round((28 + tier * 14) * mult),
      shards: Math.round((22 + tier * 12 + d.perfectDodges * 3) * mult),
      xp: Math.round((130 + tier * 40 + d.teamKills * 8) * mult)
    };

    game.grantResources(reward.wood, reward.iron, reward.shards);
    game.grantXp(reward.xp);
    const passive = game.triggerPassiveHarvestCycle(true);

    EC.Audio.play(won ? 'victory' : 'ko');
    EC.Audio.setIntensity('calm');
    game.checkAchievements();
    EC.Storage.save(save);

    EC.UI.showDuelSummary(game, {
      won,
      format: d.format,
      matchLabel: d.matchLabel || d.format,
      boLabel: d.boLabel,
      teamSize: d.teamSize,
      champion: d.champion,
      difficulty: d.difficulty || 'normal',
      allyRoster: d.allyRoster,
      enemyRoster: d.enemyRoster,
      matchOpts: d.matchOpts,
      playerWins: d.playerWins,
      rivalWins: d.rivalWins,
      teamKills: d.teamKills,
      swapsUsed: d.swapsUsed,
      durationSec: Math.round(d.totalElapsed),
      perfectDodges: d.perfectDodges,
      winStreak: save.stats.duelWinStreak || 0,
      bestStreak: save.stats.bestDuelStreak || 0,
      reward,
      passive
    });
  }

  return {
    CHAMPION_IDS,
    DIFFICULTY_ORDER,
    DIFFICULTIES,
    FORMAT_ORDER,
    FORMATS,
    buildDistinctRoster,
    start,
    update,
    onAllyKilled,
    onEnemyKilled,
    onPlayerKO
  };
})();
