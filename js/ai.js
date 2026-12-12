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
      stunImmuneTimer: 0,
      vulnTimer: 0,
      slowTimer: 0,
      rootTimer: 0,
      rootImmuneTimer: 0,
      scorchTimer: 0,
      scorchTickCd: 0,
      spikeTickCd: 0,
      wallSlamReady: 0,
      reactCheckCd: 0,
      fightElapsed: 0,
      burrowTimer: 0,
      invulnTimer: 0,
      duelDiff: extra.duelDiff || 'normal',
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
      chargeCueTimer: 0,
      chargeCueMax: 0,
      chargeCueColor: '#c77dff',
      phase2: false,
      team: extra.team || 'enemy',
      isBoss: (extra.team === 'player') ? false : (kind === 'champion' || kind === 'elemental_duelist'),
      isElementalDuelist: kind === 'elemental_duelist',
      classId: extra.classId || null,
      championId: extra.championId || null,
      targetObjective: extra.targetObjective || null,
      // Elemental Duelist combat timers
      cdQ: 1.5,
      cdE: 2.8,
      cdShift: 2.0,
      shield: 0,
      shieldTimer: 0,
      transformTimer: 0,
      transformDur: 6.5,
      transformCd: 0,
      transparentTimer: 0,
      counterStanceTimer: 0,
      blockTimer: 0,
      sprintTimer: 0,
      armorBuffTimer: 0,
      inSanctuary: false,
      comboStep: 0,
      trailCd: 0,
      regenTick: 0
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
    } else if (kind === 'elemental_duelist') {
      const cid = extra.classId || 'fire';
      const cls = EC.getClassDef(cid);
      const diffCfg = (EC.Duel && EC.Duel.DIFFICULTIES && EC.Duel.DIFFICULTIES[extra.duelDiff]) || { dmgMult: 1.0, reactChance: 0.35, cdMult: 1.0 };
      const mirrorSave = extra.playerSave
        ? { ...extra.playerSave, classId: cid }
        : { classId: cid, level: extra.playerLevel || 1, buildings: { forge: 1, tactics: 0, condenser: 0, shrine: 1 }, equippedRelics: [] };
      const pStats = (EC.Entities && EC.Entities.computePlayerStats)
        ? EC.Entities.computePlayerStats(mirrorSave)
        : { maxHp: 135, attack: 22, speed: 198, critChance: 0.1, cdr: 0, atkSpeed: 1, skillDmg: 1, dmgReduce: 0, dashCd: 1.35, overdriveDur: 6.0 };
      base.stats = pStats;
      base.maxHp = pStats.maxHp;
      base.speed = pStats.speed;
      base.damage = pStats.attack;
      base.dmgReduce = pStats.dmgReduce || 0;
      base.surge = 25; // Same 25% starting Surge as player in 1v1 Duel!
      base.empoweredCounter = false;
      base.leadFactor = extra.duelDiff === 'hard' ? 0.85 : (extra.duelDiff === 'easy' ? 0.25 : 0.60);
      base.reactChance = diffCfg.reactChance;
      base.cdMult = diffCfg.cdMult;
      base.color = cls.color;
      base.name = `${cls.icon} ${cls.name}`;
      base.title = `${cls.element.toUpperCase()} WARDEN • ${(extra.duelDiff || 'normal').toUpperCase()}`;
      base.xp = 360;
      base.radius = 13;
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

    // Build a lightweight spatial hash grid for O(N) separation on large hordes (up to 1000 enemies)
    const SEP_CELL = 36;
    const useGrid = game.enemies.length > 24;
    let sepGrid = null;
    if (useGrid) {
      sepGrid = new Map();
      for (const e of game.enemies) {
        if (e.dead) continue;
        const gx = Math.floor(e.x / SEP_CELL);
        const gy = Math.floor(e.y / SEP_CELL);
        const key = (gx << 16) ^ gy;
        let bucket = sepGrid.get(key);
        if (!bucket) { bucket = []; sepGrid.set(key, bucket); }
        bucket.push(e);
      }
    }

    const units = (game.allies && game.allies.length > 0) ? game.enemies.concat(game.allies) : game.enemies;
    for (const e of units) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.stunImmuneTimer > 0) e.stunImmuneTimer -= dt;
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
          const burnDmg = Math.max(4, Math.round((p ? p.stats.attack : 22) * 0.30));
          game.spawnParticles(e.x, e.y, '#ff6b35', 4);
          game.damageEnemy(e, burnDmg, { label: '🔥', noReact: true });
          if (e.dead) continue;
        }
      }
      if (e.wallSlamReady > 0) e.wallSlamReady -= dt;
      if (e.chargeCueTimer > 0) e.chargeCueTimer -= dt;
      if (e.attackCd > 0) e.attackCd -= dt;

      // Apply knockback decay (and check Earth WALL SLAM combo!)
      const knockSpd = Math.hypot(e.knockVx, e.knockVy);
      if (knockSpd > 5) {
        const eTeam = e.team || 'enemy';
        const hitObs = EC.Entities.moveWithCollision(e, e.knockVx * dt, e.knockVy * dt, world, obstacles.filter(o => o.team !== eTeam));
        if (hitObs && hitObs.kind === 'earth_wall' && (e.wallSlamReady > 0 || knockSpd > 190)) {
          e.wallSlamReady = 0;
          e.knockVx *= -0.2;
          e.knockVy *= -0.2;
          game.addShake(7);
          game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 10, maxRadius: 68, color: '#e0aaff', life: 0.3, maxLife: 0.3 });
          game.damageEnemy(e, Math.round((p ? p.stats.attack : 22) * 1.25), {
            crit: true, stun: 1.15, label: '🧱 WALL SLAM!'
          });
        }
        e.knockVx *= Math.pow(0.002, dt);
        e.knockVy *= Math.pow(0.002, dt);
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.chargeCueTimer = 0;
        continue;
      }

      // Elemental Duelist AI runs its own full 5-element kit!
      if (e.isElementalDuelist) {
        updateElementalDuelist(game, e, dt, obstacles);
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

      // Survival mode: enemies stay still at their posts until provoked (proximity or hit)
      if (world.mode === 'survival') {
        if (!e.provoked) {
          const wakeRange = e.isBoss ? 270 : 210;
          if (dPlayer <= wakeRange) {
            e.provoked = true;
          } else {
            continue;
          }
        }
      }

      // Aggro & Target Selection
      const aggroRange = world.mode === 'survival'
        ? 4500
        : ((world.mode === 'quickclash' || world.mode === 'sector_arena') ? 1400 : (e.isBoss ? 520 : 370));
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
      if (useGrid) {
        const gx = Math.floor(e.x / SEP_CELL);
        const gy = Math.floor(e.y / SEP_CELL);
        let pushed = 0;
        for (let oy = -1; oy <= 1 && pushed < 8; oy++) {
          for (let ox = -1; ox <= 1 && pushed < 8; ox++) {
            const bucket = sepGrid.get(((gx + ox) << 16) ^ (gy + oy));
            if (!bucket) continue;
            for (let bi = 0; bi < bucket.length; bi++) {
              const o = bucket[bi];
              if (o === e || o.dead) continue;
              const sdx = e.x - o.x;
              const sdy = e.y - o.y;
              const d2 = sdx * sdx + sdy * sdy;
              if (d2 > 0.01 && d2 < 1024) {
                const sd = Math.sqrt(d2);
                moveVx += (sdx / sd) * 70;
                moveVy += (sdy / sd) * 70;
                if (++pushed >= 8) break;
              }
            }
          }
        }
      } else {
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
      // Normal ranged enemy: NO ground line — crisp on-enemy charge glow/flash + cue sound!
      e.state = 'windup';
      e.windupAction = 'bolt';
      e.windupAngle = ang;
      e.stateTimer = 0.44;
      e.chargeCueTimer = 0.44;
      e.chargeCueMax = 0.44;
      e.chargeCueColor = '#c77dff';
      EC.Audio.play('charge_cue');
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
        // Dash keeps full ground line warning!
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
        // Normal ranged volley: NO ground line — on-enemy charge glow/flash + cue sound!
        e.state = 'windup';
        e.windupAction = 'fan';
        e.windupAngle = ang;
        e.stateTimer = 0.42;
        e.chargeCueTimer = 0.42;
        e.chargeCueMax = 0.42;
        e.chargeCueColor = '#ff9f1c';
        EC.Audio.play('charge_cue');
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
      // Slower, clearly visible bolts so players dodge on sight after watching the shooter!
      const spd = 250;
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
          color: '#c77dff', life: 2.1
        });
      }
      EC.Audio.play('turret_shot');
    } else if (act === 'fan') {
      const count = e.isBoss ? (e.phase2 ? 9 : 6) : 5;
      const spread = e.isBoss ? 1.25 : 0.78;
      const spd = e.isBoss ? 355 : 240;
      const life = e.isBoss ? 1.6 : 2.1;
      for (let i = 0; i < count; i++) {
        const a = e.windupAngle - spread / 2 + (spread * i) / Math.max(1, count - 1);
        game.projectiles.push({
          team: 'enemy', kind: 'bolt',
          x: e.x, y: e.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          angle: a, radius: 8, damage: Math.round(e.damage * 0.9),
          color: e.color || '#ff9f1c', life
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

  // Exact player-equivalent damage formula (with skillDmg, critChance & reactive counter parity!)
  function duelistDmg(e, mult, opts = {}) {
    const skillScale = opts.isSkill ? ((e.stats && e.stats.skillDmg) || 1.0) : 1.0;
    const useCounter = !opts.noCounter && e.empoweredCounter;
    if (useCounter) e.empoweredCounter = false;
    const critChance = (opts.forceCrit || useCounter) ? 1.0 : ((e.stats && e.stats.critChance) || 0.1) + (opts.extraCrit || 0);
    const crit = opts.noCrit ? false : (Math.random() < critChance);
    const critMult = opts.critMult || 1.45;
    const counterBoost = useCounter ? 1.55 : 1.0;
    return Math.round(e.damage * mult * skillScale * counterBoost * (crit ? critMult : 1.0));
  }

  // Predict player position along current velocity for fair human-like leading!
  function leadPos(e, p, leadSec, world) {
    const lf = e.leadFactor !== undefined ? e.leadFactor : 0.60;
    let tx = p.x + (p.vx || 0) * leadSec * lf;
    let ty = p.y + (p.vy || 0) * leadSec * lf;
    if (world && world.isSolidAt && world.isSolidAt(tx, ty)) {
      tx = p.x; ty = p.y;
    }
    return { x: tx, y: ty };
  }

  // ===========================================================================
  // TEAMPLAY HELPERS FOR ELEMENTAL SLASH (1v1 / 3v3 / 5v5)
  // ===========================================================================
  function getDuelistTeam(e) {
    return (e && e.team) ? e.team : 'enemy';
  }

  function getHostiles(game, myTeam) {
    if (myTeam === 'player') {
      return (game.enemies || []).filter(u => u && !u.dead);
    }
    const list = [];
    if (game.player && game.player.hp > 0) list.push(game.player);
    if (game.allies && game.allies.length > 0) {
      for (const a of game.allies) {
        if (a && !a.dead) list.push(a);
      }
    }
    return list;
  }

  function getTeammates(game, myTeam) {
    if (myTeam === 'player') {
      const list = [];
      if (game.player && game.player.hp > 0) list.push(game.player);
      if (game.allies && game.allies.length > 0) {
        for (const a of game.allies) if (a && !a.dead) list.push(a);
      }
      return list;
    }
    return (game.enemies || []).filter(u => u && !u.dead);
  }

  function pickDuelistTarget(game, e) {
    const myTeam = getDuelistTeam(e);
    const hostiles = getHostiles(game, myTeam);
    if (hostiles.length === 0) return null;
    let best = null;
    let bestScore = Infinity;
    for (const h of hostiles) {
      const d = Math.hypot(h.x - e.x, h.y - e.y);
      const stealthPenalty = (h.transparentTimer || 0) > 0 ? 450 : 0;
      const hpPct = h.maxHp > 0 ? (h.hp / h.maxHp) : 1;
      const lowHpBonus = hpPct < 0.35 ? -85 : 0;
      const score = d + stealthPenalty + lowHpBonus;
      if (score < bestScore) { bestScore = score; best = h; }
    }
    return best;
  }

  function hitDuelistTarget(game, attacker, target, amount, srcX, srcY, opts = {}) {
    if (!target || target.dead) return;
    if (target === game.player) {
      EC.Entities.damagePlayer(game, amount, srcX, srcY);
    } else {
      game.damageEnemy(target, amount, {
        ...opts,
        sourceX: srcX,
        sourceY: srcY,
        attacker
      });
    }
  }

  // ===========================================================================
  // REACTIVE AI DEFENSE (triggers when hostile melee/skill/projectile threatens!)
  // ===========================================================================
  function tryDuelistReact(game, e, threatX, threatY, isProjectile = false) {
    if (!e || !e.isElementalDuelist || e.dead || e.stunTimer > 0) return false;
    if (e.invulnTimer > 0 || e.burrowTimer > 0 || e.transparentTimer > 0 || e.counterStanceTimer > 0) return false;
    if (e.reactCheckCd > 0) return false;
    e.reactCheckCd = 0.55; // Roll cleanly once per incoming threat burst

    const chance = e.reactChance !== undefined ? e.reactChance : 0.38;
    if (Math.random() > chance) return false;

    const myTeam = getDuelistTeam(e);
    const cid = e.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    const cdScale = (e.cdMult || 1.0) * (1 - ((e.stats && e.stats.cdr) || 0));
    const dashBaseCd = (e.stats && e.stats.dashCd) || ekit.dashCd || 1.35;
    const angFromThreat = Math.atan2(e.y - threatY, e.x - threatX);
    const sideDir = Math.random() < 0.5 ? 1 : -1;
    const dodgeAng = angFromThreat + (Math.PI / 2) * sideDir * 0.7;

    // Cancel slow windup & reward reactive defense (CD refund + empowered counter + Surge!)
    const onReact = () => {
      if (e.state === 'windup') {
        e.state = 'chase';
        e.stateTimer = 0;
        game.telegraphs = game.telegraphs.filter(t => t.owner !== e);
      }
      e.empoweredCounter = true;
      e.cdQ = Math.max(0, e.cdQ - 0.9);
      e.cdE = Math.max(0, e.cdE - 0.9);
      if (e.transformTimer <= 0) e.surge = Math.min(100, (e.surge || 0) + 14);
    };

    if (cid === 'water') {
      if (e.cdQ <= 0) {
        onReact();
        e.cdQ = (ekit.ballCd || 3.4) * cdScale;
        e.counterStanceTimer = 0.52;
        EC.Audio.play('barrier');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 10, maxRadius: 42, color: '#48cae4', life: 0.28, maxLife: 0.28 });
        game.addFloatText(e.x, e.y - 30, '💧 RIPOSTE!', '#90e0ef', 12);
        return true;
      }
      if (e.cdShift <= 0) {
        onReact();
        e.cdShift = dashBaseCd * (e.cdMult || 1.0);
        e.state = 'dash'; e.stateTimer = 0.16; e.invulnTimer = 0.22; e.dashDamages = false;
        e.vx = Math.cos(dodgeAng) * 580; e.vy = Math.sin(dodgeAng) * 580;
        EC.Audio.play('dash');
        game.addFloatText(e.x, e.y - 26, '💨 EVADE!', '#90e0ef', 11);
        return true;
      }
      if (e.cdE <= 0) {
        onReact();
        e.cdE = (ekit.shieldCd || 7.4) * cdScale;
        e.transparentTimer = 1.8; e.invulnTimer = 0.30;
        EC.Audio.play('dash');
        game.addFloatText(e.x, e.y - 28, '🌫️ MIST VEIL!', '#caf0f8', 12);
        return true;
      }
    } else if (cid === 'earth') {
      if (e.cdShift <= 0 && (e.rootTimer || 0) <= 0) {
        onReact();
        e.cdShift = dashBaseCd * (e.cdMult || 1.0);
        e.burrowTimer = 0.36; e.invulnTimer = 0.38;
        EC.Audio.play('dash');
        game.spawnParticles(e.x, e.y, '#c77dff', 12);
        game.addFloatText(e.x, e.y - 28, '🕳️ BURROW!', '#e0aaff', 12);
        return true;
      }
      if (isProjectile && e.cdE <= 0) {
        onReact();
        e.cdE = (ekit.shieldCd || 5.6) * cdScale;
        const angToP = Math.atan2(threatY - e.y, threatX - e.x);
        const wx = e.x + Math.cos(angToP) * 58;
        const wy = e.y + Math.sin(angToP) * 58;
        const walls = game.hazards.filter(h => h.team === myTeam && h.kind === 'earth_wall');
        if (walls.length >= 2) walls[0].life = 0;
        game.hazards.push({ team: myTeam, kind: 'earth_wall', x: wx, y: wy, angle: angToP + Math.PI / 2, halfLen: 58, halfThick: 14, life: 5.5, maxLife: 5.5 });
        EC.Audio.play('build');
        game.addFloatText(wx, wy - 24, '🧱 WALL BLOCK!', '#e0aaff', 12);
        return true;
      }
    } else if (cid === 'iron') {
      if (e.cdShift <= 0) {
        onReact();
        e.cdShift = dashBaseCd * (e.cdMult || 1.0);
        e.armorBuffTimer = 2.15;
        e.shield = Math.max(e.shield, Math.round(e.maxHp * 0.26));
        e.shieldTimer = Math.max(e.shieldTimer, 2.15);
        e.invulnTimer = 0.24; // Brief Iron Deflect!
        EC.Audio.play('parry');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 12, maxRadius: 92, color: '#4cc9f0', life: 0.28, maxLife: 0.28 });
        game.addFloatText(e.x, e.y - 30, '⚙️ IRON DEFLECT!', '#4cc9f0', 12);
        for (const h of getHostiles(game, myTeam)) {
          if (Math.hypot(h.x - e.x, h.y - e.y) <= 115) {
            hitDuelistTarget(game, e, h, duelistDmg(e, 1.25, { forceCrit: true }), e.x, e.y);
          }
        }
        return true;
      }
    } else if (cid === 'wood') {
      if (e.cdShift <= 0) {
        onReact();
        e.cdShift = dashBaseCd * (e.cdMult || 1.0);
        e.sprintTimer = 1.45; e.invulnTimer = 0.26;
        EC.Audio.play('dash');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 10, maxRadius: 48, color: '#95d5b2', life: 0.26, maxLife: 0.26 });
        game.addFloatText(e.x, e.y - 28, '🍃 SYLVAN EVADE!', '#95d5b2', 12);
        return true;
      }
    } else if (cid === 'fire') {
      if (e.cdShift <= 0) {
        onReact();
        e.cdShift = dashBaseCd * (e.cdMult || 1.0);
        e.state = 'dash'; e.stateTimer = 0.22; e.invulnTimer = 0.28; e.dashDamages = false;
        e.vx = Math.cos(dodgeAng) * 660; e.vy = Math.sin(dodgeAng) * 660;
        EC.Audio.play('dash');
        game.addFloatText(e.x, e.y - 26, '☄️ BLAZE EVADE!', '#ff6b35', 11);
        return true;
      }
      if (e.cdE <= 0) {
        onReact();
        e.cdE = (ekit.shieldCd || 5.15) * cdScale;
        const angToT = Math.atan2(threatY - e.y, threatX - e.x);
        e.state = 'dash'; e.stateTimer = 0.22; e.invulnTimer = 0.26; e.dashDamages = true;
        e.vx = Math.cos(angToT) * 700; e.vy = Math.sin(angToT) * 700;
        EC.Audio.play('slam');
        game.addFloatText(e.x, e.y - 28, '🔥 COUNTER RUSH!', '#ff9f1c', 12);
        return true;
      }
    }
    return false;
  }

  // ===========================================================================
  // ELEMENTAL WARDEN AI (powers 1v1, 3v3 & 5v5 allies & enemies with all 5 kits!)
  // ===========================================================================
  function updateElementalDuelist(game, e, dt, obstacles) {
    const myTeam = getDuelistTeam(e);
    const oppTeam = myTeam === 'player' ? 'enemy' : 'player';
    const world = game.world;
    const cid = e.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    const cdScale = (e.cdMult || 1.0) * (1 - ((e.stats && e.stats.cdr) || 0));
    const dashBaseCd = (e.stats && e.stats.dashCd) || ekit.dashCd || 1.35;
    const atkSpd = (e.stats && e.stats.atkSpeed) || 1.0;

    if (e.cdQ > 0) e.cdQ -= dt;
    if (e.cdE > 0) e.cdE -= dt;
    if (e.cdShift > 0) e.cdShift -= dt;
    if (e.transformCd > 0) e.transformCd -= dt;
    if (e.reactCheckCd > 0) e.reactCheckCd -= dt;
    if (e.invulnTimer > 0) e.invulnTimer -= dt;
    if (e.transparentTimer > 0) e.transparentTimer -= dt;
    if (e.counterStanceTimer > 0) e.counterStanceTimer -= dt;
    if (e.blockTimer > 0) e.blockTimer -= dt;
    if (e.sprintTimer > 0) e.sprintTimer -= dt;
    if (e.armorBuffTimer > 0) e.armorBuffTimer -= dt;
    if (e.shieldTimer > 0) {
      e.shieldTimer -= dt;
      if (e.shieldTimer <= 0) e.shield = 0;
    }
    if (!game.duel || game.duel.roundState === 'fight') {
      e.fightElapsed = (e.fightElapsed || 0) + dt;
    }

    const target = pickDuelistTarget(game, e);
    if (!target) return;

    const dxP = target.x - e.x;
    const dyP = target.y - e.y;
    const dPlayer = Math.hypot(dxP, dyP);
    const angToPlayer = Math.atan2(dyP, dxP);
    e.facing = Math.cos(angToPlayer) >= 0 ? 1 : -1;

    // Reactive defense against incoming hostile projectiles!
    if (e.reactCheckCd <= 0) {
      for (const pr of game.projectiles) {
        if (pr.team !== oppTeam) continue;
        const dPr = Math.hypot(pr.x - e.x, pr.y - e.y);
        if (dPr < 88 + (pr.radius || 10)) {
          const dot = (e.x - pr.x) * pr.vx + (e.y - pr.y) * pr.vy;
          if (dot > 0) {
            if (tryDuelistReact(game, e, pr.x, pr.y, true)) return;
            break;
          }
        }
      }
    }

    // Real 0-100% AI Surge meter (starts at 25%, builds from combat/dodges/trickle just like player!)
    if (e.transformTimer <= 0 && (!game.duel || game.duel.roundState === 'fight')) {
      const sGain = (e.stats && e.stats.surgeGain) || 1.0;
      e.surge = Math.min(100, (e.surge || 0) + dt * 2.5 * sGain);
      if (e.surge >= 100) {
        e.surge = 0;
        triggerDuelistTransform(game, e);
      }
    }

    const transformed = e.transformTimer > 0;
    if (transformed) {
      e.transformTimer -= dt;
      e.trailCd -= dt;
      if (Math.random() < dt * 16) {
        game.spawnParticles(e.x + (Math.random() - 0.5) * 24, e.y + (Math.random() - 0.5) * 24, ekit.beastColor, 1);
      }
      if (cid === 'wood') {
        e.regenTick -= dt;
        if (e.regenTick <= 0) {
          e.regenTick = 0.65;
          const amt = Math.max(1, Math.round(e.maxHp * 0.012 * (e.scorchTimer > 0 ? 0.60 : 1.0)));
          if (e.hp < e.maxHp) {
            e.hp = Math.min(e.maxHp, e.hp + amt);
            game.addFloatText(e.x, e.y - 26, `+${amt}`, '#52b788', 11);
          }
        }
      }
      if (e.transformTimer <= 0) {
        e.phase2 = false;
      }
    }

    const hostiles = getHostiles(game, myTeam);
    const oppObs = obstacles.filter(o => o.team !== myTeam);

    // Earth Burrow underground glide & erupt!
    if (e.burrowTimer > 0) {
      e.burrowTimer -= dt;
      const bSpd = transformed ? 470 : 420;
      EC.Entities.moveWithCollision(e, Math.cos(angToPlayer) * bSpd * dt, Math.sin(angToPlayer) * bSpd * dt, world);
      if (Math.random() < dt * 36) {
        game.spawnParticles(e.x, e.y + 4, '#c77dff', 1);
      }
      if (e.burrowTimer <= 0) {
        const rad = transformed ? 145 : 112;
        EC.Audio.play('slam');
        game.effects.push({ type: 'ring', team: myTeam, x: e.x, y: e.y, radius: 14, maxRadius: rad, color: '#c77dff', life: 0.3, maxLife: 0.3 });
        game.spawnParticles(e.x, e.y, '#c77dff', 14);
        for (const h of hostiles) {
          if (Math.hypot(h.x - e.x, h.y - e.y) <= rad + h.radius) {
            hitDuelistTarget(game, e, h, duelistDmg(e, transformed ? 1.02 : 0.72, { isSkill: true }), e.x, e.y);
          }
        }
      }
      return;
    }

    // Active Dash Execution (Fire Blaze Leap / Fire Inferno Rush / Water Ripple Step)
    if (e.state === 'dash') {
      if (e.rootTimer > 0) { e.state = 'chase'; e.stateTimer = 0; return; }
      e.stateTimer -= dt;
      EC.Entities.moveWithCollision(e, e.vx * dt, e.vy * dt, world, oppObs);
      if (cid === 'fire' && Math.random() < dt * 28) {
        game.hazards.push({
          team: myTeam, kind: 'phoenix_ember', x: e.x, y: e.y,
          radius: 40, life: 1.7, maxLife: 1.7, tickCd: 0.08, damage: Math.round(e.damage * 0.42)
        });
      }
      if (e.dashDamages) {
        for (const h of hostiles) {
          if (Math.hypot(h.x - e.x, h.y - e.y) < h.radius + e.radius + 24) {
            const scorched = (h.scorchTimer || 0) > 0;
            hitDuelistTarget(game, e, h, duelistDmg(e, 1.74 * (transformed ? 1.25 : 1.0), { isSkill: true, forceCrit: scorched }), e.x, e.y);
            if (scorched) {
              h.scorchTimer = 0;
              e.cdE *= 0.60;
              game.effects.push({ type: 'ring', x: h.x, y: h.y, radius: 14, maxRadius: 120, color: '#ffd166', life: 0.34, maxLife: 0.34 });
              game.spawnParticles(h.x, h.y, '#ff6b35', 18);
              game.addFloatText(h.x, h.y - 38, '💥 SCORCH BOOM!', '#ffd166', 14);
              h.invulnTimer = 0;
              hitDuelistTarget(game, e, h, duelistDmg(e, 1.05, { isSkill: true, forceCrit: true }), e.x, e.y);
            }
            e.dashDamages = false;
            break;
          }
        }
      }
      if (e.stateTimer <= 0) {
        e.state = 'chase';
        e.dashDamages = false;
      }
      return;
    }

    // Active Windup Execution
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        executeDuelistAction(game, e);
      }
      return;
    }

    // Movement by elemental playstyle
    let spdMult = (e.slowTimer > 0 ? 0.55 : 1.0);
    if (e.blockTimer > 0) spdMult *= 0.35;
    if (e.sprintTimer > 0) spdMult *= 1.55;
    if (e.transparentTimer > 0) spdMult *= 1.45;
    if (transformed) spdMult *= (cid === 'water' || cid === 'wood' ? 1.25 : 1.18);

    let moveVx = 0, moveVy = 0;
    const perp = angToPlayer + (Math.PI / 2) * e.strafeDir;
    if (Math.random() < dt * 1.1) e.strafeDir *= -1;

    if (cid === 'water') {
      const pref = 215;
      if (dPlayer < pref - 45) { moveVx = -Math.cos(angToPlayer) * 0.9; moveVy = -Math.sin(angToPlayer) * 0.9; }
      else if (dPlayer > pref + 50) { moveVx = Math.cos(angToPlayer) * 0.9; moveVy = Math.sin(angToPlayer) * 0.9; }
      else { moveVx = Math.cos(perp) * 0.85; moveVy = Math.sin(perp) * 0.85; }
    } else if (cid === 'wood') {
      const mySanct = game.hazards.find(h => h.team === myTeam && h.kind === 'sanctuary');
      if (mySanct && Math.hypot(e.x - mySanct.x, e.y - mySanct.y) > mySanct.radius * 0.65) {
        const sa = Math.atan2(mySanct.y - e.y, mySanct.x - e.x);
        moveVx = Math.cos(sa) * 0.9; moveVy = Math.sin(sa) * 0.9;
      } else {
        const pref = 128;
        if (dPlayer < pref - 28) { moveVx = -Math.cos(angToPlayer) * 0.7; moveVy = -Math.sin(angToPlayer) * 0.7; }
        else if (dPlayer > pref + 28) { moveVx = Math.cos(angToPlayer) * 0.88; moveVy = Math.sin(angToPlayer) * 0.88; }
        else { moveVx = Math.cos(perp) * 0.78; moveVy = Math.sin(perp) * 0.78; }
      }
    } else if (cid === 'iron') {
      const pref = 160;
      if (dPlayer < pref - 42) { moveVx = -Math.cos(angToPlayer) * 0.6; moveVy = -Math.sin(angToPlayer) * 0.6; }
      else if (dPlayer > pref + 50) { moveVx = Math.cos(angToPlayer) * 0.82; moveVy = Math.sin(angToPlayer) * 0.82; }
      else { moveVx = Math.cos(perp) * 0.68; moveVy = Math.sin(perp) * 0.68; }
    } else {
      // Fire & Earth: aggressive pressure + strafe
      if (dPlayer > 64) {
        moveVx = Math.cos(angToPlayer) * 0.95 + Math.cos(perp) * 0.25;
        moveVy = Math.sin(angToPlayer) * 0.95 + Math.sin(perp) * 0.25;
      } else {
        moveVx = Math.cos(perp) * 0.65; moveVy = Math.sin(perp) * 0.65;
      }
    }

    // Mild teammate separation so 3v3 / 5v5 squads spread cleanly into readable formations
    const mates = getTeammates(game, myTeam);
    if (mates.length > 1) {
      for (const m of mates) {
        if (m === e) continue;
        const sdx = e.x - m.x, sdy = e.y - m.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd > 0.1 && sd < 38) {
          moveVx += (sdx / sd) * 0.55;
          moveVy += (sdy / sd) * 0.55;
        }
      }
    }

    if (e.rootTimer <= 0) {
      EC.Entities.moveWithCollision(e, moveVx * e.speed * spdMult * dt, moveVy * e.speed * spdMult * dt, world, oppObs);
      e.walkPhase += dt * 7;
      if (transformed && e.trailCd <= 0) {
        if (cid === 'fire') {
          e.trailCd = 0.32;
          game.hazards.push({ team: myTeam, kind: 'phoenix_ember', x: e.x, y: e.y, radius: 42, life: 1.5, maxLife: 1.5, tickCd: 0.1, damage: Math.round(e.damage * 0.48) });
        } else if (cid === 'earth') {
          e.trailCd = 0.64;
          game.effects.push({ type: 'ring', team: myTeam, x: e.x, y: e.y, radius: 14, maxRadius: 96, color: '#c77dff', life: 0.26, maxLife: 0.26 });
          for (const h of hostiles) {
            if (Math.hypot(h.x - e.x, h.y - e.y) <= 96 + h.radius) {
              hitDuelistTarget(game, e, h, Math.round(e.damage * 0.58), e.x, e.y);
            }
          }
        } else if (cid === 'wood') {
          e.trailCd = 0.78;
          game.hazards.push({ team: myTeam, kind: 'root_zone', x: e.x, y: e.y, radius: 52, life: 1.9, maxLife: 1.9, tickCd: 0.15, damage: Math.round(e.damage * 0.34) });
        } else if (cid === 'iron') {
          e.trailCd = 1.3;
          game.hazards.push({ team: myTeam, kind: 'spikes', x: e.x, y: e.y, radius: 46, life: 4.0, maxLife: 4.0, tickCd: 0.1, damage: Math.round(e.damage * 0.42) });
        }
      }
    }

    // Proactive Shift skills (matching player CDs scaled by difficulty!)
    if (e.cdShift <= 0) {
      const shiftCd = dashBaseCd * (e.cdMult || 1.0);
      if (cid === 'fire' && dPlayer > 155) {
        e.cdShift = shiftCd;
        e.state = 'dash'; e.stateTimer = 0.22; e.invulnTimer = 0.26; e.dashDamages = false;
        e.vx = Math.cos(angToPlayer) * 650; e.vy = Math.sin(angToPlayer) * 650;
        EC.Audio.play('dash');
        game.addFloatText(e.x, e.y - 26, '☄️ BLAZE LEAP', '#ff6b35', 11);
        return;
      } else if (cid === 'water' && dPlayer < 130) {
        e.cdShift = shiftCd;
        const away = angToPlayer + Math.PI + (Math.random() - 0.5) * 0.9;
        e.state = 'dash'; e.stateTimer = 0.16; e.invulnTimer = 0.18; e.dashDamages = false;
        e.vx = Math.cos(away) * 580; e.vy = Math.sin(away) * 580;
        EC.Audio.play('dash');
        return;
      } else if (cid === 'earth' && dPlayer > 130 && (e.rootTimer || 0) <= 0) {
        e.cdShift = shiftCd;
        e.burrowTimer = 0.36; e.invulnTimer = 0.36;
        EC.Audio.play('dash');
        game.spawnParticles(e.x, e.y, '#c77dff', 10);
        game.addFloatText(e.x, e.y - 28, '🕳️ EARTH BURROW', '#e0aaff', 11);
        return;
      } else if (cid === 'wood' && dPlayer < 120) {
        e.cdShift = shiftCd;
        e.sprintTimer = 1.45; e.invulnTimer = 0.22;
        EC.Audio.play('dash');
        game.addFloatText(e.x, e.y - 28, '🍃 SYLVAN SPRINT', '#95d5b2', 11);
      } else if (cid === 'iron' && dPlayer < 190) {
        e.cdShift = shiftCd;
        e.armorBuffTimer = 2.15;
        e.shield = Math.max(e.shield, Math.round(e.maxHp * 0.26));
        e.shieldTimer = Math.max(e.shieldTimer, 2.15);
        EC.Audio.play('barrier');
        game.addFloatText(e.x, e.y - 28, '⚙️ IRONCLAD', '#f8f9fa', 11);
      }
    }

    // Cast Q, E, or LMB at player-like tempo (with lead prediction & crisp follow-up!)
    if (e.attackCd > 0) return;
    if (e.cdQ <= 0 && dPlayer < 360) {
      e.cdQ = (ekit.ballCd || 3.8) * cdScale * (transformed ? 0.78 : 1.0);
      if (cid === 'fire') {
        const lp = leadPos(e, target, 0.24 + Math.min(0.32, dPlayer / 410), world);
        const la = Math.atan2(lp.y - e.y, lp.x - e.x);
        e.state = 'windup'; e.windupAction = 'elem_fire_wave'; e.windupAngle = la; e.stateTimer = 0.24;
        game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: la, length: 270, width: 58, life: 0.24, maxLife: 0.24, color: '#ff6b35' });
      } else if (cid === 'water') {
        e.counterStanceTimer = 0.55;
        e.attackCd = 0.20;
        EC.Audio.play('barrier');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 10, maxRadius: 42, color: '#48cae4', life: 0.28, maxLife: 0.28 });
        game.addFloatText(e.x, e.y - 30, '💧 RIPOSTE!', '#90e0ef', 12);
      } else if (cid === 'earth') {
        const lp = leadPos(e, target, 0.34, world);
        e.state = 'windup'; e.windupAction = 'elem_peak'; e.windupX = lp.x; e.windupY = lp.y; e.stateTimer = 0.34;
        game.telegraphs.push({ kind: 'circle', owner: e, x: lp.x, y: lp.y, radius: 112, life: 0.34, maxLife: 0.34, color: '#c77dff' });
      } else if (cid === 'wood') {
        const lp = leadPos(e, target, 0.30, world);
        e.state = 'windup'; e.windupAction = 'elem_roots'; e.windupX = lp.x; e.windupY = lp.y; e.stateTimer = 0.30;
        game.telegraphs.push({ kind: 'circle', owner: e, x: lp.x, y: lp.y, radius: 106, life: 0.30, maxLife: 0.30, color: '#52b788' });
      } else if (cid === 'iron') {
        const lp = leadPos(e, target, 0.28, world);
        e.state = 'windup'; e.windupAction = 'elem_spikes'; e.windupX = lp.x; e.windupY = lp.y; e.stateTimer = 0.28;
        game.telegraphs.push({ kind: 'circle', owner: e, x: lp.x, y: lp.y, radius: 74, life: 0.28, maxLife: 0.28, color: '#adb5bd' });
      }
      return;
    }

    if (e.cdE <= 0 && dPlayer < 360) {
      e.cdE = (ekit.shieldCd || 5.8) * cdScale * (transformed ? 0.78 : 1.0);
      if (cid === 'fire') {
        const lp = leadPos(e, target, 0.22, world);
        const la = Math.atan2(lp.y - e.y, lp.x - e.x);
        e.state = 'windup'; e.windupAction = 'elem_fire_rush'; e.windupAngle = la; e.stateTimer = 0.22;
        game.telegraphs.push({ kind: 'line', owner: e, x: e.x, y: e.y, angle: la, length: 230, width: 34, life: 0.22, maxLife: 0.22, color: '#ff9f1c' });
      } else if (cid === 'water') {
        e.transparentTimer = 1.9;
        e.attackCd = 0.14;
        EC.Audio.play('dash');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 12, maxRadius: 85, color: '#90e0ef', life: 0.3, maxLife: 0.3 });
        game.addFloatText(e.x, e.y - 30, '🌫️ MIST VEIL!', '#caf0f8', 12);
      } else if (cid === 'earth') {
        e.attackCd = 0.14;
        const wx = e.x + Math.cos(angToPlayer) * 72;
        const wy = e.y + Math.sin(angToPlayer) * 72;
        const walls = game.hazards.filter(h => h.team === myTeam && h.kind === 'earth_wall');
        if (walls.length >= 2) walls[0].life = 0;
        game.hazards.push({ team: myTeam, kind: 'earth_wall', x: wx, y: wy, angle: angToPlayer + Math.PI / 2, halfLen: 58, halfThick: 14, life: 5.5, maxLife: 5.5 });
        EC.Audio.play('build');
        game.addFloatText(wx, wy - 24, '🧱 STONE RAMPART!', '#e0aaff', 12);
      } else if (cid === 'wood') {
        e.attackCd = 0.14;
        const old = game.hazards.filter(h => h.team === myTeam && h.kind === 'sanctuary');
        if (old.length >= 1) old[0].life = 0;
        // Drop Canopy on most injured nearby teammate if within reach, else on self!
        let sx = e.x, sy = e.y;
        let lowestPct = e.maxHp > 0 ? (e.hp / e.maxHp) : 1;
        for (const m of mates) {
          if (m === e) continue;
          const pct = m.maxHp > 0 ? (m.hp / m.maxHp) : 1;
          if (pct < lowestPct && Math.hypot(m.x - e.x, m.y - e.y) <= 210) {
            lowestPct = pct; sx = m.x; sy = m.y;
          }
        }
        game.hazards.push({ team: myTeam, kind: 'sanctuary', x: sx, y: sy, radius: 116, life: 5.4, maxLife: 5.4, tickCd: 0.35, dr: 0.33 });
        EC.Audio.play('barrier');
        game.addFloatText(sx, sy - 30, '🌳 SANCTUARY!', '#b7e4c7', 12);
      } else if (cid === 'iron') {
        const myTurrets = game.turrets.filter(t => t.team === myTeam);
        if (myTurrets.length >= 2) myTurrets[0].life = 0;
        e.attackCd = 0.14;
        EC.Audio.play('turret_deploy');
        const tx = e.x + Math.cos(angToPlayer) * 42;
        const ty = e.y + Math.sin(angToPlayer) * 42;
        game.turrets.push({
          team: myTeam, x: world.isSolidAt(tx, ty) ? e.x : tx, y: world.isSolidAt(tx, ty) ? e.y : ty,
          hp: 95, maxHp: 95, damage: duelistDmg(e, transformed ? 0.78 : 0.63, { isSkill: true, noCrit: true }), range: 315,
          fireCd: 0.25, fireInterval: transformed ? 0.31 : 0.40, life: 13.0, maxLife: 13.0, angle: angToPlayer, hitFlash: 0
        });
        game.addFloatText(e.x, e.y - 30, '🎯 AUTO-TURRET!', '#06d6a0', 12);
      }
      return;
    }

    // Exact player-matched Primary LMB Attacks (multipliers, crits, lead aim & attack speed!)
    if (cid === 'water') {
      if (e.transparentTimer > 0.7) return;
      if (e.transparentTimer > 0) e.transparentTimer = 0;
      e.comboStep = (e.comboStep % 3) + 1;
      const isThird = e.comboStep === 3;
      const spdBonus = transformed ? 1.30 : 1.0;
      e.attackCd = ((isThird ? 0.32 : 0.23) * (e.cdMult || 1.0)) / (atkSpd * spdBonus);
      EC.Audio.play(isThird || transformed ? 'lance' : 'turret_shot');
      const offs = transformed ? [-0.22, 0, 0.22] : [0];
      const bSpd = (isThird || transformed) ? 545 : 495;
      const lp = leadPos(e, target, Math.min(0.42, dPlayer / bSpd), world);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      const baseMult = (isThird ? 1.16 : 0.77) * (transformed ? 1.12 : 1.0);
      for (const off of offs) {
        const a = aimA + off;
        game.projectiles.push({
          team: myTeam, owner: e, kind: 'aqua_bolt', x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18,
          vx: Math.cos(a) * bSpd, vy: Math.sin(a) * bSpd, angle: a,
          radius: isThird || transformed ? 13 : 9,
          pierce: 1, hitIds: new Set(),
          damage: duelistDmg(e, baseMult * (transformed && off !== 0 ? 0.58 : 1.0), { critMult: 1.4 }),
          aoeSplash: isThird || transformed, color: '#48cae4', life: 0.65
        });
      }
    } else if (cid === 'earth' && dPlayer < 120) {
      e.comboStep = (e.comboStep % 3) + 1;
      const spdBonus = transformed ? 1.25 : 1.0;
      const lp = leadPos(e, target, 0.24, world);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.state = 'windup'; e.windupAction = 'elem_earth_maul'; e.windupAngle = aimA;
      e.stateTimer = ((e.comboStep === 3 ? 0.36 : 0.28) * (e.cdMult || 1.0)) / (atkSpd * spdBonus);
      game.telegraphs.push({ kind: 'circle', owner: e, x: e.x + Math.cos(aimA) * 34, y: e.y + Math.sin(aimA) * 34, radius: transformed ? 130 : 90, life: e.stateTimer, maxLife: e.stateTimer, color: '#c77dff' });
    } else if (cid === 'wood' && dPlayer < 145) {
      e.comboStep = (e.comboStep % 3) + 1;
      const isThird = e.comboStep === 3;
      const spdBonus = transformed ? 1.34 : 1.0;
      e.attackCd = ((isThird ? 0.31 : 0.21) * (e.cdMult || 1.0)) / (atkSpd * spdBonus);
      EC.Audio.play('slash', e.comboStep);
      const reach = (isThird ? 120 : 106) + (transformed ? 26 : 0);
      game.effects.push({ type: 'slash', team: myTeam, x: e.x + Math.cos(angToPlayer) * 14, y: e.y + Math.sin(angToPlayer) * 14, angle: angToPlayer, radius: reach, arcHalf: 1.21, color: '#52b788', life: 0.16, maxLife: 0.16 });
      let hitAny = false;
      let rootHealUsed = false;
      for (const h of hostiles) {
        if (Math.hypot(h.x - e.x, h.y - e.y) <= reach + h.radius) {
          hitAny = true;
          const rooted = (h.rootTimer || 0) > 0;
          const m = (isThird ? 1.48 : (e.comboStep === 2 ? 1.10 : 1.0)) * 0.96 * (rooted ? 1.58 : 1.0);
          hitDuelistTarget(game, e, h, duelistDmg(e, m), e.x, e.y);
          if (transformed && rooted && !rootHealUsed) {
            rootHealUsed = true;
            const rh = Math.max(1, Math.round(4 * (e.scorchTimer > 0 ? 0.60 : 1.0)));
            e.hp = Math.min(e.maxHp, e.hp + rh);
            game.addFloatText(e.x, e.y - 26, `+${rh}`, '#52b788', 11);
          }
        }
      }
      if (hitAny && isThird && e.stats && e.stats.comboHeal) {
        const healAmt = Math.max(1, Math.round(e.stats.comboHeal * (e.scorchTimer > 0 ? 0.60 : 1.0)));
        e.hp = Math.min(e.maxHp, e.hp + healAmt);
        game.addFloatText(e.x, e.y - 26, `+${healAmt}`, '#52b788', 11);
      }
    } else if (cid === 'fire' && dPlayer < 105) {
      e.comboStep = (e.comboStep % 3) + 1;
      const isThird = e.comboStep === 3;
      const spdBonus = transformed ? 1.35 : 1.0;
      e.attackCd = ((isThird ? 0.34 : 0.22) * (e.cdMult || 1.0)) / (atkSpd * spdBonus);
      EC.Audio.play('slash', e.comboStep);
      const reach = isThird ? 78 : 64;
      game.effects.push({ type: 'slash', team: myTeam, x: e.x + Math.cos(angToPlayer) * 14, y: e.y + Math.sin(angToPlayer) * 14, angle: angToPlayer, radius: reach, arcHalf: isThird ? 1.35 : 1.05, color: '#ff6b35', life: 0.16, maxLife: 0.16 });
      for (const h of hostiles) {
        if (Math.hypot(h.x - e.x, h.y - e.y) <= reach + h.radius + 12) {
          const m = (isThird ? 1.48 : (e.comboStep === 2 ? 1.10 : 1.0)) * (transformed ? 1.22 : 1.0);
          hitDuelistTarget(game, e, h, duelistDmg(e, m, { extraCrit: transformed ? 0.20 : 0 }), e.x, e.y);
        }
      }
      if (isThird) {
        const fx = e.x + Math.cos(angToPlayer) * 44, fy = e.y + Math.sin(angToPlayer) * 44;
        game.effects.push({ type: 'ring', team: myTeam, x: fx, y: fy, radius: 14, maxRadius: 96, color: '#ff6b35', life: 0.26, maxLife: 0.26 });
        for (const h of hostiles) {
          if (Math.hypot(h.x - fx, h.y - fy) <= 96 + h.radius) {
            if (h.classId !== 'water') h.scorchTimer = Math.max(h.scorchTimer || 0, 4.0);
            hitDuelistTarget(game, e, h, Math.round(e.damage * 0.65 * (transformed ? 1.3 : 1.0)), fx, fy);
          }
        }
      }
      if (isThird && transformed) {
        game.projectiles.push({ team: myTeam, owner: e, kind: 'fire_wave', x: e.x, y: e.y, vx: Math.cos(angToPlayer) * 400, vy: Math.sin(angToPlayer) * 400, angle: angToPlayer, radius: 30, maxRadius: 82, pierce: 6, hitIds: new Set(), damage: duelistDmg(e, 2.0 * 0.95, { isSkill: true, noCrit: true }), color: '#ff6b35', life: 0.52, maxLife: 0.52 });
      }
    } else if (cid === 'iron' && (dPlayer < 105 || transformed)) {
      e.comboStep = (e.comboStep % 3) + 1;
      const isThird = e.comboStep === 3;
      const spdBonus = transformed ? 1.15 : 1.0;
      e.attackCd = ((isThird ? 0.34 : 0.23) * (e.cdMult || 1.0)) / (atkSpd * spdBonus);
      EC.Audio.play('slash', e.comboStep);
      const reach = isThird ? 94 : 80;
      let slashed = false;
      for (const h of hostiles) {
        if (Math.hypot(h.x - e.x, h.y - e.y) <= reach + h.radius) {
          if (!slashed) {
            slashed = true;
            game.effects.push({ type: 'slash', team: myTeam, x: e.x + Math.cos(angToPlayer) * 14, y: e.y + Math.sin(angToPlayer) * 14, angle: angToPlayer, radius: reach, arcHalf: isThird ? 1.1 : 0.82, color: '#adb5bd', life: 0.16, maxLife: 0.16 });
          }
          const m = (isThird ? 1.48 : (e.comboStep === 2 ? 1.10 : 1.0)) * 0.72;
          hitDuelistTarget(game, e, h, duelistDmg(e, m), e.x, e.y);
        }
      }
      if (transformed) {
        [-0.12, 0.12].forEach(off => {
          const a = angToPlayer + off;
          game.projectiles.push({ team: myTeam, owner: e, kind: 'flechette', x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18, vx: Math.cos(a) * 610, vy: Math.sin(a) * 610, angle: a, radius: 7, pierce: 1, hitIds: new Set(), damage: Math.round(e.damage * 0.52), color: '#4cc9f0', life: 0.45 });
        });
      }
    }
  }

  function triggerDuelistTransform(game, e) {
    const myTeam = getDuelistTeam(e);
    const cid = e.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    const dur = ekit.beastDur || 6.0;
    e.phase2 = true;
    e.transformDur = dur;
    e.transformTimer = dur;
    e.trailCd = 0.1;
    EC.Audio.play('surge');
    game.addShake(9);
    game.effects.push({ type: 'ring', team: myTeam, x: e.x, y: e.y, radius: 18, maxRadius: 170, color: ekit.beastColor, life: 0.48, maxLife: 0.48 });
    game.spawnParticles(e.x, e.y, ekit.beastColor, 26);
    game.addFloatText(e.x, e.y - 42, `${ekit.beastIcon} ${ekit.beastName}!`, ekit.beastColor, 16);

    let burstMult = 2.1;
    const healScale = e.scorchTimer > 0 ? 0.60 : 1.0;
    if (cid === 'fire') {
      e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.12 * healScale));
      burstMult = 2.35;
    } else if (cid === 'water') {
      e.scorchTimer = 0;
      e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.16));
      burstMult = 1.92;
    } else if (cid === 'earth') {
      e.shield = Math.max(e.shield, Math.round(e.maxHp * 0.37));
      e.shieldTimer = dur;
      burstMult = 2.32;
    } else if (cid === 'iron') {
      e.shield = Math.max(e.shield, Math.round(e.maxHp * 0.35));
      e.shieldTimer = dur;
      burstMult = 2.10;
      game.turrets.push({
        team: myTeam, x: e.x + 38, y: e.y, hp: 105, maxHp: 105,
        damage: duelistDmg(e, 0.78, { isSkill: true, noCrit: true }), range: 300, fireCd: 0.25, fireInterval: 0.31,
        life: 13.0, maxLife: 13.0, angle: 0, overclocked: true, hitFlash: 0
      });
    } else if (cid === 'wood') {
      e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.12 * healScale));
      burstMult = 2.30;
    }

    for (const h of getHostiles(game, myTeam)) {
      if (Math.hypot(h.x - e.x, h.y - e.y) <= 165 + h.radius) {
        hitDuelistTarget(game, e, h, duelistDmg(e, burstMult, { isSkill: true, forceCrit: true }), e.x, e.y);
      }
    }
  }

  function executeDuelistAction(game, e) {
    const myTeam = getDuelistTeam(e);
    const hostiles = getHostiles(game, myTeam);
    const act = e.windupAction;
    e.state = 'chase';
    e.attackCd = (e.transformTimer > 0 ? 0.10 : 0.15) * (e.cdMult || 1.0);

    if (act === 'elem_fire_wave') {
      EC.Audio.play('lance');
      game.projectiles.push({
        team: myTeam, owner: e, kind: 'fire_wave', x: e.x + Math.cos(e.windupAngle) * 18, y: e.y + Math.sin(e.windupAngle) * 18,
        vx: Math.cos(e.windupAngle) * 410, vy: Math.sin(e.windupAngle) * 410, angle: e.windupAngle,
        radius: 30, maxRadius: 86, pierce: 6, hitIds: new Set(),
        damage: duelistDmg(e, 1.88, { isSkill: true, noCrit: true }), trailCd: 0.08,
        color: '#ff6b35', life: 0.58, maxLife: 0.58
      });
    } else if (act === 'elem_fire_rush') {
      e.state = 'dash'; e.stateTimer = 0.24; e.dashDamages = true;
      e.vx = Math.cos(e.windupAngle) * 690; e.vy = Math.sin(e.windupAngle) * 690;
      EC.Audio.play('slam');
      game.addFloatText(e.x, e.y - 28, '🔥 INFERNO RUSH!', '#ff9f1c', 12);
    } else if (act === 'elem_peak') {
      EC.Audio.play('slam');
      const peaks = game.hazards.filter(h => h.team === myTeam && h.kind === 'mountain');
      if (peaks.length >= 2) peaks[0].life = 0;
      game.hazards.push({ team: myTeam, kind: 'mountain', x: e.windupX, y: e.windupY, radius: 112, solidRadius: 30, life: 3.6, maxLife: 3.6 });
      game.effects.push({ type: 'ring', team: myTeam, x: e.windupX, y: e.windupY, radius: 16, maxRadius: 112, color: '#c77dff', life: 0.34, maxLife: 0.34 });
      game.addShake(7);
      for (const h of hostiles) {
        if (Math.hypot(h.x - e.windupX, h.y - e.windupY) <= 112 + h.radius) {
          hitDuelistTarget(game, e, h, duelistDmg(e, 2.05, { isSkill: true, forceCrit: true }), e.windupX, e.windupY);
        }
      }
    } else if (act === 'elem_earth_maul') {
      const tx = e.x + Math.cos(e.windupAngle) * 34;
      const ty = e.y + Math.sin(e.windupAngle) * 34;
      const transformed = e.transformTimer > 0;
      const rad = transformed ? 145 : 90;
      EC.Audio.play('slam');
      game.effects.push({ type: 'ring', team: myTeam, x: tx, y: ty, radius: 16, maxRadius: rad, color: '#c77dff', life: 0.3, maxLife: 0.3 });
      for (const h of hostiles) {
        if (Math.hypot(h.x - tx, h.y - ty) <= rad + h.radius) {
          const maulM = (e.comboStep === 3 ? 2.07 : (e.comboStep === 2 ? 1.66 : 1.49)) * (transformed ? 1.21 : 1.0);
          hitDuelistTarget(game, e, h, duelistDmg(e, maulM), tx, ty);
        }
      }
    } else if (act === 'elem_roots') {
      EC.Audio.play('snare');
      game.hazards.push({ team: myTeam, kind: 'root_zone', x: e.windupX, y: e.windupY, radius: 106, life: 3.2, maxLife: 3.2, tickCd: 0.45, damage: duelistDmg(e, 0.62, { isSkill: true, noCrit: true }) });
      game.effects.push({ type: 'ring', team: myTeam, x: e.windupX, y: e.windupY, radius: 14, maxRadius: 106, color: '#52b788', life: 0.32, maxLife: 0.32 });
      for (const h of hostiles) {
        if (Math.hypot(h.x - e.windupX, h.y - e.windupY) <= 106 + h.radius) {
          hitDuelistTarget(game, e, h, duelistDmg(e, 1.90, { isSkill: true }), e.windupX, e.windupY);
        }
      }
    } else if (act === 'elem_spikes') {
      EC.Audio.play('build');
      const sp = game.hazards.filter(h => h.team === myTeam && h.kind === 'spikes');
      if (sp.length >= 2) sp[0].life = 0;
      game.hazards.push({ team: myTeam, kind: 'spikes', x: e.windupX, y: e.windupY, radius: 74, life: 9.0, maxLife: 9.0, tickCd: 0.1, damage: duelistDmg(e, 0.55, { isSkill: true, noCrit: true }) });
      game.effects.push({ type: 'ring', team: myTeam, x: e.windupX, y: e.windupY, radius: 12, maxRadius: 74, color: '#adb5bd', life: 0.28, maxLife: 0.28 });
    }
  }

  return {
    createEnemy,
    clearActiveArea,
    spawnSectorEnemies,
    spawnSquadNear,
    spawnChampion,
    tryDuelistReact,
    updateEnemies
  };
})();
