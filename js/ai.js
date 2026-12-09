// EMBERCREST — Smart Telegraphed Enemy, Rival Challenger & Champion AI
window.EC = window.EC || {};

EC.AI = (function () {
  let nextEnemyId = 1;

  function createEnemy(kind, x, y, tier = 1, extra = {}) {
    const scale = 1 + (tier - 1) * 0.36;
    const base = {
      id: nextEnemyId++,
      kind, // 'scout' | 'striker' | 'brute' | 'rival' | 'champion'
      name: extra.name || '',
      x, y,
      homeX: x, homeY: y,
      vx: 0, vy: 0,
      knockVx: 0, knockVy: 0,
      radius: kind === 'brute' ? 17 : (kind === 'champion' ? 19 : 13),
      facing: 1,
      tier,
      sectorId: extra.sectorId || null,
      dead: false,
      hitFlash: 0,
      stunTimer: 0,
      vulnTimer: 0,
      slowTimer: 0,
      rootTimer: 0,
      rootImmuneTimer: 0,
      scorchTimer: 0,
      scorchTickCd: 0,
      spikeTickCd: 0,
      wallSlamReady: 0,
      state: 'idle', // 'idle' | 'chase' | 'windup' | 'dash' | 'cooldown'
      stateTimer: 0.4 + Math.random() * 0.6,
      attackCd: 0.7 + Math.random() * 0.7,
      moveAngle: Math.random() * Math.PI * 2,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      walkPhase: Math.random() * 6,
      windupAction: null,
      windupAngle: 0,
      windupX: 0,
      windupY: 0,
      phase2: false,
      isBoss: kind === 'champion',
      championId: extra.championId || null,
      targetObjective: extra.targetObjective || null
    };

    if (kind === 'scout') {
      base.maxHp = Math.round(88 * scale);
      base.speed = 148 + tier * 7;
      base.damage = Math.round(17 * scale);
      base.xp = Math.round(28 * scale);
    } else if (kind === 'striker') {
      base.maxHp = Math.round(78 * scale);
      base.speed = 118 + tier * 5;
      base.damage = Math.round(19 * scale);
      base.xp = Math.round(32 * scale);
    } else if (kind === 'brute') {
      base.maxHp = Math.round(185 * scale);
      base.speed = 98 + tier * 4;
      base.damage = Math.round(28 * scale);
      base.xp = Math.round(48 * scale);
    } else if (kind === 'rival') {
      base.maxHp = Math.round(175 * scale);
      base.speed = 162 + tier * 6;
      base.damage = Math.round(22 * scale);
      base.xp = Math.round(62 * scale);
      base.name = extra.name || ['Kira', 'Zane', 'Riven', 'Nyx', 'Taro', 'Sora'][base.id % 6];
    } else if (kind === 'champion') {
      const ch = EC.CHAMPIONS[extra.championId];
      base.maxHp = ch.hp;
      base.speed = ch.speed;
      base.damage = ch.damage;
      base.style = ch.style;
      base.color = ch.color;
      base.name = ch.name;
      base.title = ch.title;
      base.xp = ch.reward.xp;
    }

    base.hp = base.maxHp;
    return base;
  }

  // Clear all active-area enemies cleanly when leaving a sector or returning to Camp
  function clearActiveArea(game) {
    game.enemies = [];
    game.telegraphs = [];
    game.projectiles = game.projectiles.filter(pr => pr.team === 'player');
    game.turrets = game.turrets.filter(t => t.team === 'player');
    if (game.activeBoss) {
      game.activeBoss = null;
    }
    if (game.world && game.world.arenas) {
      for (const a of game.world.arenas) {
        if (!a.defeated) a.bossActive = false;
      }
    }
    if (game.world && game.world.beacons) {
      for (const b of game.world.beacons) {
        if (!b.claimed) b.guardSpawned = false;
      }
    }
  }

  // Spawn enemies strictly for the single sector the player just entered
  function spawnSectorEnemies(game, sectorId) {
    clearActiveArea(game);
    const sec = EC.SECTORS.find(s => s.id === sectorId);
    if (!sec) return;
    const T = EC.TILE_SIZE;

    if (game.save.claimedBeacons.includes(sec.id)) {
      // Reclaimed area: light optional patrol away from entry edge
      spawnSquadNear(game, sec.center.tx * T, sec.center.ty * T, sec.tier, sec.id, ['scout', 'striker']);
    } else {
      // Contested area: beacon guards + sector patrol
      spawnSquadNear(game, sec.beacon.tx * T, sec.beacon.ty * T, sec.tier, sec.id, ['scout', 'striker', sec.tier >= 2 ? 'brute' : 'scout']);
      spawnSquadNear(game, sec.center.tx * T, sec.center.ty * T, sec.tier, sec.id, ['rival', 'scout']);
    }

    // Spawn guardians only for unopened relic chests inside this sector
    for (const c of game.world.relicChests) {
      if (!c.opened && c.relic.sector === sec.id) {
        const gx = c.x + 36;
        const gy = c.y + 18;
        const e = createEnemy(sec.tier >= 3 ? 'brute' : 'scout', gx, gy, sec.tier, { sectorId: sec.id });
        game.enemies.push(e);
      }
    }

    // Subtle materialize ring on each enemy in the entered area
    for (const e of game.enemies) {
      game.effects.push({
        type: 'ring', x: e.x, y: e.y,
        radius: 8, maxRadius: 34, color: sec.color,
        life: 0.28, maxLife: 0.28
      });
    }
  }

  function spawnSquadNear(game, cx, cy, tier, sectorId, kinds) {
    const p = game.player;
    kinds.forEach((k, i) => {
      const ang = (Math.PI * 2 * i) / kinds.length + 0.5;
      let ex = cx + Math.cos(ang) * 86;
      let ey = cy + Math.sin(ang) * 86;
      // Avoid popping an enemy right on top of the player when crossing the border
      if (p && Math.hypot(ex - p.x, ey - p.y) < 175) {
        const away = Math.atan2(cy - p.y, cx - p.x);
        ex = cx + Math.cos(away) * 110;
        ey = cy + Math.sin(away) * 110;
      }
      if (game.world.isSolidAt(ex, ey)) { ex = cx; ey = cy; }
      game.enemies.push(createEnemy(k, ex, ey, tier, { sectorId }));
    });
  }

  function spawnChampion(game, arena) {
    if (arena.bossActive || arena.defeated) return;
    arena.bossActive = true;
    const ch = EC.CHAMPIONS[arena.championId];
    const sec = EC.SECTORS.find(s => s.id === arena.sectorId);
    const boss = createEnemy('champion', arena.x, arena.y - 40, sec.tier, {
      sectorId: arena.sectorId,
      championId: arena.championId
    });
    game.enemies.push(boss);
    game.activeBoss = boss;
    EC.Audio.play('boss_horn');
    EC.Audio.setIntensity('boss');
    game.showBanner(`⚔️ ${ch.name}`, ch.title, ch.color);
    game.effects.push({
      type: 'ring', x: boss.x, y: boss.y,
      radius: 18, maxRadius: 115, color: ch.color,
      life: 0.45, maxLife: 0.45
    });
  }

  function updateEnemies(game, dt) {
    const p = game.player;
    const world = game.world;
    const obstacles = game.hazards.filter(h => h.kind === 'earth_wall' || h.kind === 'mountain');

    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.vulnTimer > 0) e.vulnTimer -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.rootTimer > 0) e.rootTimer -= dt;
      if (e.rootImmuneTimer > 0) e.rootImmuneTimer -= dt;
      if (e.spikeTickCd > 0) e.spikeTickCd -= dt;
      if (e.scorchTimer > 0) {
        e.scorchTimer -= dt;
        e.scorchTickCd = (e.scorchTickCd || 0) - dt;
        if (e.scorchTickCd <= 0) {
          e.scorchTickCd = 0.50;
          const burnDmg = Math.max(4, Math.round((p ? p.stats.attack : 22) * 0.34));
          game.spawnParticles(e.x, e.y, '#ff6b35', 4);
          game.damageEnemy(e, burnDmg, { label: '🔥' });
          if (e.dead) continue;
        }
      }
      if (e.wallSlamReady > 0) e.wallSlamReady -= dt;
      if (e.attackCd > 0) e.attackCd -= dt;

      // Apply knockback decay (and check Earth WALL SLAM combo!)
      const knockSpd = Math.hypot(e.knockVx, e.knockVy);
      if (knockSpd > 5) {
        const hitObs = EC.Entities.moveWithCollision(e, e.knockVx * dt, e.knockVy * dt, world, obstacles);
        if (hitObs && hitObs.kind === 'earth_wall' && (e.wallSlamReady > 0 || knockSpd > 190)) {
          e.wallSlamReady = 0;
          e.knockVx *= -0.2;
          e.knockVy *= -0.2;
          game.addShake(7);
          game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 10, maxRadius: 68, color: '#e0aaff', life: 0.3, maxLife: 0.3 });
          game.damageEnemy(e, Math.round(p.stats.attack * 1.25), {
            crit: true, stun: 1.15, label: '🧱 WALL SLAM!'
          });
        }
        e.knockVx *= Math.pow(0.002, dt);
        e.knockVy *= Math.pow(0.002, dt);
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      // Boss phase 2 transition at 50% HP
      if (e.isBoss && !e.phase2 && e.hp <= e.maxHp * 0.5) {
        e.phase2 = true;
        EC.Audio.play('boss_horn');
        game.addShake(7);
        game.effects.push({
          type: 'ring', x: e.x, y: e.y,
          radius: 14, maxRadius: 130, color: e.color,
          life: 0.4, maxLife: 0.4
        });
        game.addFloatText(e.x, e.y - 36, 'PHASE II — OVERDRIVE!', e.color, 15);
      }

      const dxP = p.x - e.x;
      const dyP = p.y - e.y;
      const dPlayer = Math.hypot(dxP, dyP);
      const angToPlayer = Math.atan2(dyP, dxP);
      const speedMult = (e.slowTimer > 0 ? 0.52 : 1.0) * (e.phase2 ? 1.18 : 1.0);

      // Keep regular enemies from camping inside Hearth Camp safe center (except raiders near edge)
      if (world.mode === 'frontier' && !e.isBoss) {
        const dCamp = Math.hypot(e.x - world.campX, e.y - world.campY);
        if (dCamp < 245) {
          const pushAng = Math.atan2(e.y - world.campY, e.x - world.campX);
          EC.Entities.moveWithCollision(e, Math.cos(pushAng) * 180 * dt, Math.sin(pushAng) * 180 * dt, world);
          continue;
        }
      }

      // Active Dash Execution
      if (e.state === 'dash') {
        if (e.rootTimer > 0) {
          e.state = 'chase';
          e.stateTimer = 0;
          continue;
        }
        e.stateTimer -= dt;
        const hitObs = EC.Entities.moveWithCollision(e, e.vx * dt, e.vy * dt, world, obstacles);
        if (hitObs) {
          e.state = 'chase';
          e.stateTimer = 0;
          e.stunTimer = Math.max(e.stunTimer, 0.35);
          game.spawnParticles(e.x, e.y, '#c77dff', 8);
          continue;
        }
        // Check contact damage with player
        if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius + 8) {
          EC.Entities.damagePlayer(game, e.damage, e.x, e.y);
        }
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.attackCd = e.phase2 ? 0.85 : 1.2;
        }
        continue;
      }

      // Active Telegraph Windup
      if (e.state === 'windup') {
        e.stateTimer -= dt;
        // Track slight aim only for early portion of windup so dodging feels super crisp!
        if (e.windupAction === 'bolt' && e.stateTimer > 0.22) {
          e.windupAngle = angToPlayer;
        }
        if (e.stateTimer <= 0) {
          executeWindupAction(game, e);
        }
        continue;
      }

      // Aggro & Target Selection
      const aggroRange = (world.mode === 'quickclash' || world.mode === 'sector_arena') ? 1400 : (e.isBoss ? 520 : 370);
      if (dPlayer > aggroRange && !e.targetObjective) {
        // Gentle idle patrol around home
        const dHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
        if (dHome > 90) {
          const a = Math.atan2(e.homeY - e.y, e.homeX - e.x);
          EC.Entities.moveWithCollision(e, Math.cos(a) * e.speed * 0.55 * dt, Math.sin(a) * e.speed * 0.55 * dt, world);
          e.facing = Math.cos(a) >= 0 ? 1 : -1;
          e.walkPhase += dt * 5;
        }
        continue;
      }

      // If rival is racing for an objective (Quick Clash beacon/crate or Frontier Supply Drop)
      let goalX = p.x, goalY = p.y;
      let prioritizingObj = false;
      if (e.kind === 'rival' && e.targetObjective && dPlayer > 170) {
        goalX = e.targetObjective.x;
        goalY = e.targetObjective.y;
        prioritizingObj = true;
      }

      const dGoal = Math.hypot(goalX - e.x, goalY - e.y);
      const angGoal = Math.atan2(goalY - e.y, goalX - e.x);
      e.facing = Math.cos(angToPlayer) >= 0 ? 1 : -1;
      e.walkPhase += dt * 7;

      // Movement by archetype
      let moveVx = 0, moveVy = 0;
      if (prioritizingObj) {
        if (dGoal > 26) {
          moveVx = Math.cos(angGoal) * e.speed * speedMult;
          moveVy = Math.sin(angGoal) * e.speed * speedMult;
        }
      } else if (e.kind === 'striker' || (e.isBoss && (e.style === 'arcanist' || e.style === 'gunner'))) {
        // Keep tactical mid-range and strafe!
        const pref = e.isBoss ? 210 : 195;
        const perp = angToPlayer + (Math.PI / 2) * e.strafeDir;
        if (dPlayer < pref - 45) {
          moveVx = -Math.cos(angToPlayer) * e.speed * 0.85 * speedMult;
          moveVy = -Math.sin(angToPlayer) * e.speed * 0.85 * speedMult;
        } else if (dPlayer > pref + 45) {
          moveVx = Math.cos(angToPlayer) * e.speed * 0.9 * speedMult;
          moveVy = Math.sin(angToPlayer) * e.speed * 0.9 * speedMult;
        } else {
          moveVx = Math.cos(perp) * e.speed * 0.72 * speedMult;
          moveVy = Math.sin(perp) * e.speed * 0.72 * speedMult;
        }
      } else if (e.kind === 'rival') {
        // Smart strafe + close-in competitive movement
        const perp = angToPlayer + (Math.PI / 2) * e.strafeDir;
        if (Math.random() < dt * 0.8) e.strafeDir *= -1;
        const closeFactor = dPlayer > 140 ? 0.85 : (dPlayer < 80 ? -0.5 : 0.15);
        moveVx = (Math.cos(angToPlayer) * closeFactor + Math.cos(perp) * 0.65) * e.speed * speedMult;
        moveVy = (Math.sin(angToPlayer) * closeFactor + Math.sin(perp) * 0.65) * e.speed * speedMult;
      } else {
        // Melee chase
        if (dPlayer > e.radius + p.radius + 10) {
          moveVx = Math.cos(angToPlayer) * e.speed * speedMult;
          moveVy = Math.sin(angToPlayer) * e.speed * speedMult;
        }
      }

      // Mild separation from sibling enemies so they don't stack into one blob
      for (const o of game.enemies) {
        if (o === e || o.dead) continue;
        const sdx = e.x - o.x;
        const sdy = e.y - o.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd > 0.1 && sd < 32) {
          moveVx += (sdx / sd) * 70;
          moveVy += (sdy / sd) * 70;
        }
      }

      if (e.rootTimer > 0) {
        moveVx = 0;
        moveVy = 0;
      } else {
        EC.Entities.moveWithCollision(e, moveVx * dt, moveVy * dt, world, obstacles);
      }

      // Trigger telegraphed attacks when off cooldown!
      if (e.attackCd <= 0 && dPlayer < 410) {
        startEnemyTelegraph(game, e, dPlayer, angToPlayer);
      }
    }
  }

  function startEnemyTelegraph(game, e, dPlayer, ang) {
    const p = game.player;
    const fast = e.phase2 ? 0.72 : 0.9;

    if (e.kind === 'scout') {
      if (dPlayer > 195) return;
      e.state = 'windup';
      e.windupAction = 'lunge';
      e.windupAngle = ang;
      e.stateTimer = 0.35;
      game.telegraphs.push({
        kind: 'line', owner: e,
        x: e.x, y: e.y, angle: ang, length: 155, width: 24,
        life: 0.35, maxLife: 0.35, color: '#ff595e'
      });
    } else if (e.kind === 'striker') {
      e.state = 'windup';
      e.windupAction = 'bolt';
      e.windupAngle = ang;
      e.stateTimer = 0.44;
      game.telegraphs.push({
        kind: 'line', owner: e, trackOwnerAngle: true,
        x: e.x, y: e.y, angle: ang, length: 340, width: 10,
        life: 0.44, maxLife: 0.44, color: '#c77dff'
      });
    } else if (e.kind === 'brute') {
      if (dPlayer > 140) return;
      e.state = 'windup';
      e.windupAction = 'slam';
      e.windupX = e.x;
      e.windupY = e.y;
      e.stateTimer = 0.56;
      game.telegraphs.push({
        kind: 'circle', owner: e,
        x: e.x, y: e.y, radius: 108,
        life: 0.56, maxLife: 0.56, color: '#ff9f1c'
      });
    } else if (e.kind === 'rival') {
      if (dPlayer < 165 && Math.random() < 0.55) {
        e.state = 'windup';
        e.windupAction = 'lunge';
        e.windupAngle = ang;
        e.stateTimer = 0.33;
        game.telegraphs.push({
          kind: 'line', owner: e,
          x: e.x, y: e.y, angle: ang, length: 185, width: 28,
          life: 0.33, maxLife: 0.33, color: '#ff4d6d'
        });
      } else {
        e.state = 'windup';
        e.windupAction = 'fan';
        e.windupAngle = ang;
        e.stateTimer = 0.42;
        game.telegraphs.push({
          kind: 'line', owner: e,
          x: e.x, y: e.y, angle: ang, length: 270, width: 34,
          life: 0.42, maxLife: 0.42, color: '#ff9f1c'
        });
      }
    } else if (e.kind === 'champion') {
      const roll = Math.random();
      if (e.style === 'dasher') {
        if (roll < 0.58) {
          e.state = 'windup'; e.windupAction = 'lunge'; e.windupAngle = ang; e.stateTimer = 0.36 * fast;
          game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: ang, length: 235, width: 32, life: e.stateTimer, maxLife: e.stateTimer, color: e.color });
        } else {
          e.state = 'windup'; e.windupAction = 'fan'; e.windupAngle = ang; e.stateTimer = 0.44 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: e.x, y: e.y, radius: 80, life: e.stateTimer, maxLife: e.stateTimer, color: e.color });
        }
      } else if (e.style === 'arcanist') {
        if (roll < 0.58) {
          e.state = 'windup'; e.windupAction = 'rune_burst'; e.windupX = p.x; e.windupY = p.y; e.stateTimer = 0.64 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: p.x, y: p.y, radius: 90, life: e.stateTimer, maxLife: e.stateTimer, color: '#48cae4' });
        } else {
          e.state = 'windup'; e.windupAction = 'fan'; e.windupAngle = ang; e.stateTimer = 0.42 * fast;
          game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: ang, length: 300, width: 24, life: e.stateTimer, maxLife: e.stateTimer, color: '#48cae4' });
        }
      } else if (e.style === 'juggernaut') {
        if (roll < 0.54) {
          e.state = 'windup'; e.windupAction = 'slam'; e.windupX = e.x; e.windupY = e.y; e.stateTimer = 0.6 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: e.x, y: e.y, radius: 136, life: e.stateTimer, maxLife: e.stateTimer, color: '#c77dff' });
        } else {
          e.state = 'windup'; e.windupAction = 'lunge'; e.windupAngle = ang; e.stateTimer = 0.46 * fast;
          game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: ang, length: 250, width: 40, life: e.stateTimer, maxLife: e.stateTimer, color: '#c77dff' });
        }
      } else if (e.style === 'gunner') {
        const enemyTurrets = game.turrets.filter(t => t.team === 'enemy').length;
        if (enemyTurrets < (e.phase2 ? 3 : 2) && roll < 0.36) {
          e.state = 'windup'; e.windupAction = 'deploy_turret'; e.stateTimer = 0.48 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: e.x, y: e.y, radius: 48, life: e.stateTimer, maxLife: e.stateTimer, color: '#f77f00' });
        } else if (roll < 0.68) {
          e.state = 'windup'; e.windupAction = 'rune_burst'; e.windupX = p.x; e.windupY = p.y; e.stateTimer = 0.6 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: p.x, y: p.y, radius: 96, life: e.stateTimer, maxLife: e.stateTimer, color: '#f77f00' });
        } else {
          e.state = 'windup'; e.windupAction = 'fan'; e.windupAngle = ang; e.stateTimer = 0.4 * fast;
          game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: ang, length: 300, width: 30, life: e.stateTimer, maxLife: e.stateTimer, color: '#f77f00' });
        }
      } else {
        // Sovereign Lord Malrik — master hybrid kit!
        if (roll < 0.32) {
          e.state = 'windup'; e.windupAction = 'lunge'; e.windupAngle = ang; e.stateTimer = 0.38 * fast;
          game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: ang, length: 265, width: 36, life: e.stateTimer, maxLife: e.stateTimer, color: '#e63946' });
        } else if (roll < 0.66) {
          e.state = 'windup'; e.windupAction = 'nova'; e.windupX = e.x; e.windupY = e.y; e.stateTimer = 0.64 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: e.x, y: e.y, radius: 148, life: e.stateTimer, maxLife: e.stateTimer, color: '#e63946' });
        } else {
          e.state = 'windup'; e.windupAction = 'rune_burst'; e.windupX = p.x; e.windupY = p.y; e.stateTimer = 0.58 * fast;
          game.telegraphs.push({ kind: 'circle', owner: e, x: p.x, y: p.y, radius: 100, life: e.stateTimer, maxLife: e.stateTimer, color: '#ffd166' });
        }
      }
    }
  }

  function executeWindupAction(game, e) {
    const p = game.player;
    const act = e.windupAction;
    e.state = 'chase';
    e.attackCd = e.isBoss ? (e.phase2 ? 0.68 : 0.98) : (0.95 + Math.random() * 0.42);

    if (act === 'lunge') {
      e.state = 'dash';
      e.stateTimer = 0.25;
      const spd = e.isBoss ? 750 : 580;
      e.vx = Math.cos(e.windupAngle) * spd;
      e.vy = Math.sin(e.windupAngle) * spd;
      EC.Audio.play('dash');
      game.spawnParticles(e.x, e.y, e.color || '#ff595e', 6);
    } else if (act === 'bolt') {
      const spd = 400;
      const offsets = e.tier >= 2 ? [-0.1, 0.1] : [0];
      for (const off of offsets) {
        const a = e.windupAngle + off;
        game.projectiles.push({
          team: 'enemy', kind: 'bolt',
          x: e.x, y: e.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          angle: a,
          radius: 8, damage: e.damage,
          color: '#c77dff', life: 1.5
        });
      }
      EC.Audio.play('turret_shot');
    } else if (act === 'fan') {
      const count = e.isBoss ? (e.phase2 ? 9 : 6) : 5;
      const spread = e.isBoss ? 1.25 : 0.72;
      for (let i = 0; i < count; i++) {
        const a = e.windupAngle - spread / 2 + (spread * i) / Math.max(1, count - 1);
        game.projectiles.push({
          team: 'enemy', kind: 'bolt',
          x: e.x, y: e.y,
          vx: Math.cos(a) * 355,
          vy: Math.sin(a) * 355,
          angle: a, radius: 8, damage: Math.round(e.damage * 0.9),
          color: e.color || '#ff9f1c', life: 1.6
        });
      }
      EC.Audio.play('lance');
    } else if (act === 'slam' || act === 'nova') {
      const rad = act === 'nova' ? 148 : (e.isBoss ? 136 : 108);
      EC.Audio.play('slam');
      game.addShake(6);
      game.effects.push({
        type: 'ring', x: e.x, y: e.y,
        radius: 16, maxRadius: rad, color: e.color || '#ff9f1c',
        life: 0.3, maxLife: 0.3
      });
      game.spawnParticles(e.x, e.y, e.color || '#ff9f1c', 14);
      if (Math.hypot(p.x - e.x, p.y - e.y) <= rad + p.radius) {
        EC.Entities.damagePlayer(game, Math.round(e.damage * 1.25), e.x, e.y);
      }
      if (act === 'nova' || (e.isBoss && e.phase2 && act === 'slam')) {
        const orbs = e.phase2 ? 12 : 8;
        for (let i = 0; i < orbs; i++) {
          const a = (Math.PI * 2 * i) / orbs;
          game.projectiles.push({
            team: 'enemy', kind: 'bolt',
            x: e.x, y: e.y,
            vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
            angle: a, radius: 8, damage: Math.round(e.damage * 0.82),
            color: e.color || '#ffd166', life: 1.7
          });
        }
      }
    } else if (act === 'rune_burst') {
      const rad = 96;
      EC.Audio.play('slam');
      game.effects.push({
        type: 'ring', x: e.windupX, y: e.windupY,
        radius: 12, maxRadius: rad, color: e.color || '#48cae4',
        life: 0.3, maxLife: 0.3
      });
      game.spawnParticles(e.windupX, e.windupY, e.color || '#48cae4', 12);
      if (Math.hypot(p.x - e.windupX, p.y - e.windupY) <= rad + p.radius) {
        EC.Entities.damagePlayer(game, Math.round(e.damage * 1.2), e.windupX, e.windupY);
      }
      // Phase II rune burst also sends out 4 cross bolts from the blast center!
      if (e.isBoss && e.phase2) {
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI / 2) * i + 0.4;
          game.projectiles.push({
            team: 'enemy', kind: 'bolt',
            x: e.windupX, y: e.windupY,
            vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
            angle: a, radius: 8, damage: Math.round(e.damage * 0.78),
            color: e.color || '#48cae4', life: 1.3
          });
        }
      }
    } else if (act === 'deploy_turret') {
      EC.Audio.play('turret_deploy');
      game.turrets.push({
        team: 'enemy',
        x: e.x + 28, y: e.y,
        hp: 105, maxHp: 105,
        damage: Math.round(e.damage * 0.65),
        range: 295,
        fireCd: 0.45,
        fireInterval: 0.82,
        life: 18, maxLife: 18,
        angle: 0, hitFlash: 0
      });
      game.addFloatText(e.x, e.y - 28, 'FLAME TURRET!', '#f77f00');
    }
  }

  return {
    createEnemy,
    clearActiveArea,
    spawnSectorEnemies,
    spawnSquadNear,
    spawnChampion,
    updateEnemies
  };
})();
