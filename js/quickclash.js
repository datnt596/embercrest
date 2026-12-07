// EMBERCREST — Instant Pick-Up-and-Play "Quick Clash" Competitive Arena Mode
window.EC = window.EC || {};

EC.QuickClash = (function () {
  const MODES = [
    {
      id: 'beacon',
      name: 'King of the Beacon',
      desc: 'Hold the shifting Beacon to 100% control before Rival Challengers claim it!',
      duration: 120
    },
    {
      id: 'scramble',
      name: 'Aether Scramble',
      desc: 'Smash & secure 5 glowing Aether Crates before the Rivals take them!',
      duration: 110
    },
    {
      id: 'showdown',
      name: 'Rival Showdown',
      desc: 'Outplay 3 escalating waves of Rival Challengers in the Clash Arena!',
      duration: 135
    }
  ];

  let rotationIdx = 0;

  function start(game, forcedModeId) {
    const modeDef = forcedModeId
      ? (MODES.find(m => m.id === forcedModeId) || MODES[0])
      : MODES[rotationIdx % MODES.length];
    rotationIdx++;

    const world = EC.World.createQuickClashWorld();
    game.world = world;
    game.mode = 'quickclash';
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

    const T = EC.TILE_SIZE;
    const cx = world.campX;
    const cy = world.campY;
    game.player = EC.Entities.createPlayer(cx - 190, cy, game.save);
    game.player.surge = 35; // Start energized for instant fun!

    const tier = Math.min(5, Math.max(1, 1 + Math.floor(game.save.level / 3)));

    const qc = {
      modeId: modeDef.id,
      modeName: modeDef.name,
      modeDesc: modeDef.desc,
      timeLeft: modeDef.duration,
      elapsed: 0,
      tier,
      finished: false,
      won: false,
      playerScore: 0,
      rivalScore: 0,
      kills: 0,
      perfectDodges: 0,
      damageDealt: 0,
      respawnTimer: 0,
      spawnTimer: 1.0,
      // Beacon mode
      beacon: modeDef.id === 'beacon' ? { x: cx, y: cy, radius: 105, shiftTimer: 28 } : null,
      // Scramble mode
      crates: [],
      crateTimer: 1.0,
      // Showdown mode
      round: 1,
      maxRounds: 3,
      roundClearedDelay: 0,
      // Arena Power Orbs
      orbs: [],
      orbTimer: 12
    };

    game.quickClash = qc;

    if (modeDef.id === 'beacon') {
      spawnRivalWave(game, 2, true);
    } else if (modeDef.id === 'scramble') {
      spawnCrate(game);
      spawnCrate(game);
      spawnRivalWave(game, 2, true);
    } else if (modeDef.id === 'showdown') {
      spawnShowdownRound(game, 1);
    }

    EC.Audio.setIntensity('action');
    EC.Audio.play('beacon');
    game.showBanner(`⚡ ${modeDef.name}`, modeDef.desc, '#ff9f1c');
  }

  function randomArenaPos(world) {
    const T = EC.TILE_SIZE;
    for (let i = 0; i < 20; i++) {
      const tx = 5 + Math.floor(Math.random() * (world.width - 10));
      const ty = 5 + Math.floor(Math.random() * (world.height - 10));
      if (!EC.SOLID_TILES.has(world.getTile(tx, ty))) {
        return { x: tx * T + T / 2, y: ty * T + T / 2 };
      }
    }
    return { x: world.campX, y: world.campY };
  }

  function spawnRivalWave(game, count, edgeOnly) {
    const qc = game.quickClash;
    const T = EC.TILE_SIZE;
    const W = game.world.width * T;
    const H = game.world.height * T;
    for (let i = 0; i < count; i++) {
      let sx, sy;
      if (edgeOnly) {
        const side = i % 2 === 0 ? W - 150 : 150;
        sx = side;
        sy = 160 + Math.random() * (H - 320);
      } else {
        const pos = randomArenaPos(game.world);
        sx = pos.x; sy = pos.y;
      }
      const kind = i === 0 ? 'rival' : (Math.random() < 0.5 ? 'scout' : 'striker');
      const e = EC.AI.createEnemy(kind, sx, sy, qc.tier, {
        targetObjective: qc.beacon || null
      });
      game.enemies.push(e);
      game.effects.push({ type: 'ring', x: sx, y: sy, radius: 10, maxRadius: 45, color: '#ff4d6d', life: 0.3, maxLife: 0.3 });
    }
  }

  function spawnShowdownRound(game, round) {
    const qc = game.quickClash;
    qc.round = round;
    const T = EC.TILE_SIZE;
    const cx = game.world.campX;
    const cy = game.world.campY;
    const configs = [
      ['rival', 'scout'],
      ['rival', 'striker', 'scout'],
      ['rival', 'rival', 'brute']
    ];
    const list = configs[round - 1] || configs[2];
    list.forEach((kind, idx) => {
      const ang = (Math.PI * 2 * idx) / list.length;
      const sx = cx + Math.cos(ang) * 230;
      const sy = cy + Math.sin(ang) * 165;
      const e = EC.AI.createEnemy(kind, sx, sy, qc.tier + (round === 3 ? 1 : 0));
      game.enemies.push(e);
      game.effects.push({ type: 'ring', x: sx, y: sy, radius: 10, maxRadius: 54, color: '#ff4d6d', life: 0.35, maxLife: 0.35 });
    });
    game.showBanner(`⚔️ ROUND ${round} / ${qc.maxRounds}`, 'Defeat all Rival Challengers!', '#ff4d6d');
    EC.Audio.play('boss_horn');
  }

  function spawnCrate(game) {
    const qc = game.quickClash;
    const pos = randomArenaPos(game.world);
    qc.crates.push({
      x: pos.x,
      y: pos.y,
      hp: 3,
      maxHp: 3,
      rivalProgress: 0,
      opened: false,
      hitFlash: 0
    });
    game.effects.push({ type: 'ring', x: pos.x, y: pos.y, radius: 55, maxRadius: 12, color: '#4cc9f0', life: 0.35, maxLife: 0.35 });
    EC.Audio.play('pickup');
  }

  function claimCrate(game, crate, who) {
    const qc = game.quickClash;
    if (!qc || crate.opened) return;
    crate.opened = true;
    game.spawnParticles(crate.x, crate.y, who === 'player' ? '#4cc9f0' : '#ff4d6d', 16);
    if (who === 'player') {
      qc.playerScore += 1;
      EC.Audio.play('beacon');
      EC.Entities.addSurge(game.player, 24);
      game.addFloatText(crate.x, crate.y - 24, '+1 AETHER CRATE!', '#4cc9f0', 16);
      if (qc.playerScore >= 5) finish(game, true);
    } else {
      qc.rivalScore += 1;
      EC.Audio.play('hurt');
      game.addFloatText(crate.x, crate.y - 24, 'RIVAL SECURED CRATE!', '#ff595e', 14);
      if (qc.rivalScore >= 5) finish(game, false);
    }
  }

  function update(game, dt) {
    const qc = game.quickClash;
    if (!qc || qc.finished) return;

    qc.elapsed += dt;
    qc.timeLeft -= dt;

    // Handle quick respawn if player got KO'd in Beacon/Scramble
    if (qc.respawnTimer > 0) {
      qc.respawnTimer -= dt;
      if (qc.respawnTimer <= 0) {
        game.player.hp = game.player.maxHp;
        game.player.x = game.world.campX - 220;
        game.player.y = game.world.campY;
        game.player.invulnTimer = 1.4;
        game.addFloatText(game.player.x, game.player.y - 28, 'BACK IN ACTION!', '#ffd166');
      }
      return;
    }

    // Power orbs (heal + surge boost) for arcade arena fun
    qc.orbTimer -= dt;
    if (qc.orbTimer <= 0 && qc.orbs.length < 2) {
      qc.orbTimer = 15;
      const pos = randomArenaPos(game.world);
      qc.orbs.push({ x: pos.x, y: pos.y, kind: Math.random() < 0.6 ? 'heal' : 'surge', bob: 0 });
    }
    for (let i = qc.orbs.length - 1; i >= 0; i--) {
      const o = qc.orbs[i];
      o.bob += dt * 4;
      if (Math.hypot(game.player.x - o.x, game.player.y - o.y) < 30) {
        if (o.kind === 'heal') {
          const heal = Math.round(game.player.maxHp * 0.3);
          game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
          game.addFloatText(o.x, o.y - 20, `+${heal} HP`, '#52b788', 15);
        } else {
          EC.Entities.addSurge(game.player, 35);
          game.addFloatText(o.x, o.y - 20, '+35% SURGE', '#ff9f1c', 15);
        }
        EC.Audio.play('pickup');
        qc.orbs.splice(i, 1);
      }
    }

    const aliveEnemies = game.enemies.filter(e => !e.dead);

    if (qc.modeId === 'beacon') {
      const b = qc.beacon;
      b.shiftTimer -= dt;
      if (b.shiftTimer <= 0) {
        b.shiftTimer = 28;
        const pos = randomArenaPos(game.world);
        b.x = pos.x; b.y = pos.y;
        game.addFloatText(b.x, b.y - 34, 'BEACON SHIFTED!', '#ffd166', 15);
        EC.Audio.play('pickup');
      }

      const pIn = Math.hypot(game.player.x - b.x, game.player.y - b.y) <= b.radius;
      const rIn = aliveEnemies.some(e => Math.hypot(e.x - b.x, e.y - b.y) <= b.radius);
      for (const e of aliveEnemies) e.targetObjective = b;

      if (pIn && !rIn) {
        qc.playerScore = Math.min(100, qc.playerScore + dt * 7.8);
      } else if (rIn && !pIn) {
        qc.rivalScore = Math.min(100, qc.rivalScore + dt * 3.4);
      }

      if (qc.playerScore >= 100) return finish(game, true);
      if (qc.rivalScore >= 100) return finish(game, false);

      qc.spawnTimer -= dt;
      if (aliveEnemies.length < 3 && qc.spawnTimer <= 0) {
        spawnRivalWave(game, 2, true);
        qc.spawnTimer = 6.5;
      }
    } else if (qc.modeId === 'scramble') {
      qc.crateTimer -= dt;
      const activeCrates = qc.crates.filter(c => !c.opened);
      if (activeCrates.length < 2 && qc.crateTimer <= 0) {
        spawnCrate(game);
        qc.crateTimer = 4.5;
      }
      // Rivals race toward active crates and contest them
      const targetCrate = activeCrates[0] || null;
      for (const e of aliveEnemies) {
        e.targetObjective = targetCrate;
        if (targetCrate && Math.hypot(e.x - targetCrate.x, e.y - targetCrate.y) < 48) {
          targetCrate.rivalProgress += dt * 32;
          if (targetCrate.rivalProgress >= 100) {
            claimCrate(game, targetCrate, 'rival');
          }
        }
      }
      for (const c of activeCrates) {
        if (c.hitFlash > 0) c.hitFlash -= dt;
      }
      qc.spawnTimer -= dt;
      if (aliveEnemies.length < 3 && qc.spawnTimer <= 0) {
        spawnRivalWave(game, 2, true);
        qc.spawnTimer = 6.0;
      }
    } else if (qc.modeId === 'showdown') {
      if (aliveEnemies.length === 0) {
        if (qc.round >= qc.maxRounds) {
          qc.playerScore = qc.maxRounds;
          return finish(game, true);
        }
        qc.roundClearedDelay += dt;
        if (qc.roundClearedDelay >= 1.6) {
          qc.roundClearedDelay = 0;
          qc.playerScore = qc.round;
          // Small inter-round heal
          game.player.hp = Math.min(game.player.maxHp, game.player.hp + Math.round(game.player.maxHp * 0.35));
          spawnShowdownRound(game, qc.round + 1);
        }
      }
    }

    if (qc.timeLeft <= 0) {
      const won = qc.modeId === 'showdown' ? false : (qc.playerScore >= qc.rivalScore);
      finish(game, won);
    }
  }

  function onPlayerKO(game) {
    const qc = game.quickClash;
    if (!qc || qc.finished) return;
    if (qc.modeId === 'showdown') {
      finish(game, false);
    } else {
      qc.respawnTimer = 1.8;
      EC.Audio.play('ko');
      game.addFloatText(game.player.x, game.player.y - 30, 'RESPAWNING IN 2s...', '#ff9f1c', 15);
    }
  }

  function finish(game, won) {
    const qc = game.quickClash;
    if (!qc || qc.finished) return;
    qc.finished = true;
    qc.won = won;

    const save = game.save;
    save.stats.quickClashesPlayed = (save.stats.quickClashesPlayed || 0) + 1;
    if (won) save.stats.quickClashesWon = (save.stats.quickClashesWon || 0) + 1;

    // Generous rewards even on close defeat so losing never feels frustrating
    const mult = won ? 1.0 : 0.6;
    const reward = {
      wood: Math.round((36 + qc.tier * 10 + qc.kills * 2) * mult),
      iron: Math.round((30 + qc.tier * 10 + qc.kills * 2) * mult),
      shards: Math.round((20 + qc.tier * 8 + qc.perfectDodges * 3) * mult),
      xp: Math.round((135 + qc.tier * 30 + qc.kills * 8) * mult)
    };

    game.grantResources(reward.wood, reward.iron, reward.shards);
    game.grantXp(reward.xp);
    // Also trigger a passive Camp harvest tick!
    const passive = game.triggerPassiveHarvestCycle(true);

    EC.Audio.play(won ? 'victory' : 'ko');
    EC.Audio.setIntensity('calm');
    game.checkAchievements();
    EC.Storage.save(save);

    EC.UI.showQuickClashSummary(game, {
      won,
      modeName: qc.modeName,
      durationSec: Math.round(qc.elapsed),
      kills: qc.kills,
      perfectDodges: qc.perfectDodges,
      reward,
      passive
    });
  }

  return {
    MODES,
    start,
    update,
    claimCrate,
    onPlayerKO
  };
})();
