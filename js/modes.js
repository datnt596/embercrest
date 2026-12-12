// EMBERCREST — Endless Survival & 1v1 Duel Game Modes
window.EC = window.EC || {};

// ============================================================================
// ENDLESS SURVIVAL MODE
// ============================================================================
EC.Survival = (function () {
  const BOSS_ROTATION = ['vex', 'lyra', 'bram', 'kael', 'malrik'];
  const MAX_WAVE_ENEMIES = 256;
  const STAGES = [
    { id: 'wastes', name: 'Cinder Colosseum', icon: '🔥', color: '#f77f00', desc: 'Classic scorched arena with 4 corner pillars.' },
    { id: 'meadow', name: 'Sunlit Glade', icon: '🌿', color: '#52b788', desc: 'Wide open meadow ideal for kiting & AoE.' },
    { id: 'ruins', name: 'Flooded Court', icon: '💧', color: '#48cae4', desc: 'Twin water pools & stone cover pillars.' },
    { id: 'quarry', name: 'Crystal Ridge', icon: '🪨', color: '#c77dff', desc: 'Shattered quarry with heavy cliff cover.' },
    { id: 'bastion', name: 'Iron Bastion', icon: '🏰', color: '#e63946', desc: 'Tight fortress lanes with twin flank walls.' }
  ];

  function wavePreview(waveNum) {
    const w = Math.max(1, Math.min(50, Math.floor(waveNum || 1)));
    const isBoss = w % 5 === 0;
    const tier = Math.min(8, 1 + Math.floor((w - 1) / 2));
    if (isBoss) {
      const bossId = BOSS_ROTATION[(Math.floor(w / 5) - 1) % BOSS_ROTATION.length];
      const ch = EC.CHAMPIONS[bossId];
      const adds = Math.min(MAX_WAVE_ENEMIES - 1, Math.round(4 * Math.pow(1.32, w - 4)));
      return { wave: w, isBoss: true, tier, bossName: ch ? ch.name : 'Champion', count: 1 + adds };
    }
    const count = Math.min(MAX_WAVE_ENEMIES, Math.round(4 * Math.pow(1.38, w - 1)));
    return { wave: w, isBoss: false, tier, bossName: null, count };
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

  function start(game, opts = {}) {
    const startWave = Math.max(1, Math.min(50, Math.floor((opts && opts.startWave) || 1)));
    const stageId = (opts && opts.stageId && STAGES.some(s => s.id === opts.stageId)) ? opts.stageId : 'wastes';
    const stageInfo = STAGES.find(s => s.id === stageId) || STAGES[0];
    const world = EC.World.createSurvivalWorld(stageId);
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
    game.showBanner(`🔥 SURVIVAL • ${stageInfo.name.toUpperCase()}`, `Starting at Stage ${startWave}! Boss Champion every 5 waves.`, stageInfo.color);
  }

  function spawnWave(game, waveNum) {
    const sv = game.survival;
    sv.wave = waveNum;
    sv.waveClearPending = false;
    const tier = Math.min(8, 1 + Math.floor((waveNum - 1) / 2));
    const isBossWave = waveNum % 5 === 0;
    sv.bossWave = isBossWave;

    const cx = game.world.campX;
    const cy = game.world.campY;

    if (isBossWave) {
      const bossIdx = (Math.floor(waveNum / 5) - 1) % BOSS_ROTATION.length;
      const champId = BOSS_ROTATION[bossIdx];
      const ch = EC.CHAMPIONS[champId];
      const spawnPos = edgeSpawnPos(game.world, 0, 3);
      const boss = EC.AI.createEnemy('champion', spawnPos.x, spawnPos.y, tier, { championId: champId });
      // Scale boss for deeper waves beyond Wave 5
      const bossScale = 1 + Math.max(0, waveNum - 5) * 0.07;
      boss.maxHp = Math.round(boss.maxHp * bossScale);
      boss.hp = boss.maxHp;
      boss.damage = Math.round(boss.damage * (1 + Math.max(0, waveNum - 5) * 0.04));
      game.enemies.push(boss);
      game.activeBoss = boss;
      game.effects.push({ type: 'ring', x: boss.x, y: boss.y, radius: 16, maxRadius: 110, color: ch.color, life: 0.45, maxLife: 0.45 });

      const addCount = Math.min(MAX_WAVE_ENEMIES - 1, Math.round(4 * Math.pow(1.32, waveNum - 4)));
      const addRingStep = Math.max(1, Math.ceil(addCount / 40));
      for (let i = 0; i < addCount; i++) {
        const p = edgeSpawnPos(game.world, i + 1, addCount + 1);
        const kind = i % 2 === 0 ? 'scout' : 'striker';
        const e = EC.AI.createEnemy(kind, p.x, p.y, tier);
        game.enemies.push(e);
        if (i % addRingStep === 0) {
          game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 44, color: '#ff4d6d', life: 0.3, maxLife: 0.3 });
        }
      }
      sv.waveTotal = 1 + addCount;
      EC.Audio.play('boss_horn');
      EC.Audio.setIntensity('boss');
      game.showBanner(`💀 BOSS WAVE ${waveNum}: ${ch.name.toUpperCase()}`, ch.title, ch.color);
    } else {
      const count = Math.min(MAX_WAVE_ENEMIES, Math.round(4 * Math.pow(1.38, waveNum - 1)));
      const ringStep = Math.max(1, Math.ceil(count / 40));
      const pool = ['scout', 'striker'];
      if (waveNum >= 2) pool.push('brute');
      if (waveNum >= 3) pool.push('rival');

      for (let i = 0; i < count; i++) {
        const p = edgeSpawnPos(game.world, i, count);
        let kind;
        if (i === 0 && waveNum >= 3) kind = 'rival';
        else if (i === 1 && waveNum >= 2) kind = 'brute';
        else kind = pool[Math.floor(Math.random() * pool.length)];

        const e = EC.AI.createEnemy(kind, p.x, p.y, tier);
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

    // Power orbs (Heal, Surge, Fury Overdrive)
    sv.orbTimer -= dt;
    if (sv.orbTimer <= 0 && sv.orbs.length < 2) {
      sv.orbTimer = 13;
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
      game.activeBoss = null;
      EC.Audio.play('victory');
      EC.Audio.setIntensity('action');
      game.hitstop = 0.08;
      game.addShake(10);
      const heal = Math.round(game.player.maxHp * 0.3);
      game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
      EC.Entities.addSurge(game.player, 35);
      game.addFloatText(e.x, e.y - 28, `BOSS SLAIN! +${heal} HP`, '#ffd166', 16);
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
// 1V1 DUEL MODE (BEST OF 3 AGAINST RIVAL CHAMPIONS)
// ============================================================================
EC.Duel = (function () {
  const CHAMPION_IDS = ['vex', 'lyra', 'bram', 'kael', 'malrik'];
  const DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];
  const DIFFICULTIES = {
    easy:   { id: 'easy',   label: 'EASY',   icon: '🟢', reactChance: 0.15, dmgMult: 1.00, cdMult: 1.25, color: '#52b788', desc: 'Equal stats • 15% react' },
    normal: { id: 'normal', label: 'NORMAL', icon: '🟡', reactChance: 0.35, dmgMult: 1.00, cdMult: 1.00, color: '#ffd166', desc: 'Equal stats • 35% react' },
    hard:   { id: 'hard',   label: 'HARD',   icon: '🔴', reactChance: 0.58, dmgMult: 1.00, cdMult: 0.92, color: '#e63946', desc: 'Equal stats • 58% react' }
  };

  function start(game, championId, difficulty = 'normal') {
    const diffId = DIFFICULTIES[difficulty] ? difficulty : 'normal';
    let pickId = championId;
    let ch = null;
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
      }
    }
    if (!ch) {
      if (!pickId || pickId === 'random' || !EC.CHAMPIONS[pickId]) {
        pickId = CHAMPION_IDS[Math.floor(Math.random() * CHAMPION_IDS.length)];
      }
      ch = EC.CHAMPIONS[pickId];
    }

    const world = EC.World.createDuelWorld();
    game.world = world;
    game.mode = 'duel';
    game.quickClash = null;
    game.sectorArena = null;
    game.survival = null;

    game.duel = {
      championId: pickId,
      champion: ch,
      difficulty: diffId,
      round: 1,
      maxRounds: 3,
      winsNeeded: 2,
      playerWins: 0,
      rivalWins: 0,
      roundElapsed: 0,
      totalElapsed: 0,
      roundState: 'intro', // 'intro' | 'fight' | 'intermission'
      stateTimer: 1.4,
      perfectDodges: 0,
      damageDealt: 0,
      orb: null,
      orbSpawned: false,
      finished: false,
      won: false
    };

    setupRound(game);
  }

  function setupRound(game) {
    const d = game.duel;
    const ch = d.champion;
    const cx = game.world.campX;
    const cy = game.world.campY;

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

    game.player = EC.Entities.createPlayer(cx - 210, cy, game.save);
    game.player.surge = 25;
    game.player.facing = 1;
    game.player.aimAngle = 0;

    let boss;
    const diffCfg = DIFFICULTIES[d.difficulty] || DIFFICULTIES.normal;
    if (ch.isElemental) {
      boss = EC.AI.createEnemy('elemental_duelist', cx + 210, cy, 3, {
        classId: ch.classId,
        playerSave: game.save,
        playerLevel: (game.save && game.save.level) || 1,
        duelDiff: d.difficulty
      });
      // Symmetrical 3x Duel Arena HP for BOTH fighters so PvE burst combos (~120-180 dmg)
      // don't one-shot a 135 HP bar while keeping exact 1:1 stat parity!
      const DUEL_HP_MULT = 3.0;
      game.player.maxHp = Math.round(game.player.maxHp * DUEL_HP_MULT);
      game.player.hp = game.player.maxHp;
      if (game.player.stats) game.player.stats.maxHp = game.player.maxHp;
      boss.maxHp = Math.round(boss.maxHp * DUEL_HP_MULT);
      boss.hp = boss.maxHp;
      if (boss.stats) boss.stats.maxHp = boss.maxHp;
    } else {
      const sec = EC.SECTORS.find(s => s.championId === ch.id);
      const tier = sec ? sec.tier : 3;
      boss = EC.AI.createEnemy('champion', cx + 210, cy, tier, { championId: ch.id });
      boss.damage = Math.max(8, Math.round(boss.damage * (d.difficulty === 'easy' ? 0.78 : d.difficulty === 'hard' ? 1.28 : 1.0)));
    }
    boss.facing = -1;
    boss.stunTimer = 1.4;
    game.enemies.push(boss);
    game.activeBoss = boss;

    game.camX = cx;
    game.camY = cy;

    d.roundElapsed = 0;
    d.roundState = 'intro';
    d.stateTimer = 1.4;
    d.orb = null;
    d.orbSpawned = false;

    game.effects.push({ type: 'ring', x: game.player.x, y: game.player.y, radius: 10, maxRadius: 60, color: '#4cc9f0', life: 0.4, maxLife: 0.4 });
    game.effects.push({ type: 'ring', x: boss.x, y: boss.y, radius: 10, maxRadius: 68, color: ch.color, life: 0.4, maxLife: 0.4 });

    EC.Audio.play('beacon');
    EC.Audio.setIntensity('boss');
    game.showBanner(`⚔️ ROUND ${d.round} — ${diffCfg.label} DUEL`, `VS ${ch.name.toUpperCase()} (${ch.title})`, ch.color);
  }

  function update(game, dt) {
    const d = game.duel;
    if (!d || d.finished) return;

    if (d.roundState === 'intro') {
      d.stateTimer -= dt;
      if (game.activeBoss && !game.activeBoss.dead) {
        game.activeBoss.stunTimer = Math.max(0.08, d.stateTimer);
      }
      if (d.stateTimer <= 0) {
        d.roundState = 'fight';
        if (game.activeBoss) game.activeBoss.stunTimer = 0;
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

    // Active 1v1 combat
    d.roundElapsed += dt;
    d.totalElapsed += dt;

    // Spawn a contested Center Surge Orb at 22s to spark decisive clashes
    if (!d.orbSpawned && d.roundElapsed >= 22) {
      d.orbSpawned = true;
      d.orb = { x: game.world.campX, y: game.world.campY, kind: 'surge', bob: 0 };
      game.addFloatText(d.orb.x, d.orb.y - 26, '⚡ CENTER ORB SPAWNED!', '#ffd166', 14);
      EC.Audio.play('pickup');
    }
    if (d.orb) {
      d.orb.bob += dt * 4.5;
      if (Math.hypot(game.player.x - d.orb.x, game.player.y - d.orb.y) < 30) {
        const heal = Math.round(game.player.maxHp * 0.22);
        game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
        EC.Entities.addSurge(game.player, 40);
        game.addFloatText(d.orb.x, d.orb.y - 20, `+${heal} HP & +40% SURGE!`, '#ffd166', 15);
        EC.Audio.play('pickup');
        d.orb = null;
      }
    }
  }

  function onEnemyKilled(game, e) {
    const d = game.duel;
    if (!d || d.finished || d.roundState !== 'fight') return;
    if (!e.isBoss) return;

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
      const shortName = d.champion.name.split(' ')[0].toUpperCase();
      game.showBanner('ROUND WON!', `Score: YOU ${d.playerWins} - ${d.rivalWins} ${shortName}`, '#52b788');
    }
  }

  function onPlayerKO(game) {
    const d = game.duel;
    if (!d || d.finished || d.roundState !== 'fight') return;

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
      if (game.activeBoss) game.activeBoss.stunTimer = 2.2;
      const shortName = d.champion.name.split(' ')[0].toUpperCase();
      game.showBanner('ROUND LOST', `Score: YOU ${d.playerWins} - ${d.rivalWins} ${shortName}`, '#e63946');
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

    const sec = EC.SECTORS.find(s => s.championId === d.championId);
    const tier = sec ? sec.tier : 3;
    const mult = won ? 1.0 : 0.5;
    const reward = {
      wood: Math.round((30 + tier * 12) * mult),
      iron: Math.round((28 + tier * 14) * mult),
      shards: Math.round((22 + tier * 12 + d.perfectDodges * 3) * mult),
      xp: Math.round((130 + tier * 40) * mult)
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
      champion: d.champion,
      difficulty: d.difficulty || 'normal',
      playerWins: d.playerWins,
      rivalWins: d.rivalWins,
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
    start,
    update,
    onEnemyKilled,
    onPlayerKO
  };
})();
