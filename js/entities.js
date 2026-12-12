// EMBERCREST — Player Combat System, 5 Elemental Kits, Beast Transforms, Turrets & Effects
window.EC = window.EC || {};

EC.Entities = (function () {

  function computePlayerStats(save) {
    const forgeLv = save.buildings.forge || 1;
    const tacticsLv = save.buildings.tactics || 0;
    const condenserLv = save.buildings.condenser || 0;
    const shrineLv = save.buildings.shrine || 1;
    const cls = EC.getClassDef(save.classId);
    const ekit = EC.getElementKit(save.classId);
    const cb = cls.bonus || {};

    const lv = save.level || 1;
    let maxHp = 135 + (lv - 1) * 14 + [0, 25, 55, 90, 135][tacticsLv] + (cb.maxHp || 0);
    let attack = 22 + (lv - 1) * 2.5;
    attack *= [1, 1, 1.18, 1.36, 1.58][forgeLv];
    if (cb.atkMult) attack *= (1 + cb.atkMult);
    let speed = 198 * (1 + [0, 0.05, 0.10, 0.15, 0.20][tacticsLv] + (cb.speedMult || 0));
    let critChance = 0.10 + (forgeLv >= 4 ? 0.12 : 0) + (cb.critChance || 0);
    let cdr = cb.cdr || 0;
    let atkSpeed = 1.0 + (cb.atkSpeed || 0);
    let skillDmg = 1.0;
    let dmgReduce = cb.dmgReduce || 0;
    let dashCdMult = 1.0; // Base dash CD comes from ekit.dashCd; relics scale this
    let counterMult = 1.8 + [0, 0, 0.2, 0.4, 0.65][tacticsLv];
    let surgeGain = 1.0 + [0, 0.12, 0.24, 0.36, 0.50][condenserLv] + (cb.surgeGain || 0);
    let overdriveDur = ekit.beastDur || 6.0;
    let resourceMult = 1.0 + (cb.resourceMult || 0);
    let pickupRadius = 72 * (1 + (cb.pickupRadius || 0));
    let comboHeal = cb.comboHeal || 0;
    let killHeal = cb.killHeal || 0;
    let dodgeZap = false;

    const synergy = shrineLv >= 3 ? 1.1 : 1.0;
    for (const rid of save.equippedRelics) {
      const r = EC.RELICS.find(x => x.id === rid);
      if (!r) continue;
      const b = r.bonus;
      if (b.speedMult) speed *= (1 + b.speedMult * synergy);
      if (b.dashCdMult) dashCdMult *= (1 + b.dashCdMult);
      if (b.comboHeal) comboHeal += Math.round(b.comboHeal * synergy);
      if (b.killHeal) killHeal += Math.round(b.killHeal * synergy);
      if (b.cdr) cdr += b.cdr * synergy;
      if (b.atkSpeed) atkSpeed += b.atkSpeed * synergy;
      if (b.skillDmg) skillDmg += b.skillDmg * synergy;
      if (b.dodgeZap) dodgeZap = true;
      if (b.maxHp) maxHp += Math.round(b.maxHp * synergy);
      if (b.dmgReduce) dmgReduce += b.dmgReduce * synergy;
      if (b.resourceMult) resourceMult += b.resourceMult * synergy;
      if (b.pickupRadius) pickupRadius *= (1 + b.pickupRadius);
      if (b.surgeGain) surgeGain += b.surgeGain * synergy;
      if (b.overdriveDur) overdriveDur *= (1 + b.overdriveDur * synergy);
      if (b.allDmg) attack *= (1 + b.allDmg * synergy);
      if (b.critChance) critChance += b.critChance * synergy;
    }

    const baseDashCd = ekit.dashCd || 1.35;
    return {
      maxHp: Math.round(maxHp),
      attack: Math.round(attack),
      speed: Math.round(speed),
      critChance: Math.min(0.65, critChance),
      cdr: Math.min(0.45, cdr),
      atkSpeed,
      skillDmg,
      dmgReduce: Math.min(0.45, dmgReduce),
      dashCd: Math.max(0.45, baseDashCd * dashCdMult),
      counterMult,
      surgeGain,
      overdriveDur,
      resourceMult,
      pickupRadius,
      comboHeal,
      killHeal,
      dodgeZap
    };
  }

  function createPlayer(x, y, save) {
    const stats = computePlayerStats(save);
    return {
      classId: (save && save.classId && EC.CLASSES[save.classId]) ? save.classId : 'fire',
      x, y,
      vx: 0, vy: 0,
      radius: 13,
      aimAngle: 0,
      facing: 1,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      shield: 0,
      shieldTimer: 0,
      parryWindow: 0,
      surge: 0,
      overdriveTimer: 0,
      // R Beast Transformation state
      transformTimer: 0,
      transformDur: stats.overdriveDur,
      transformType: null,
      beastTrailCd: 0,
      beastRegenTick: 0,
      // Combo state
      comboStep: 0,
      comboResetTimer: 0,
      atkCd: 0,
      empoweredCounter: false,
      // Dash & Elemental Mobility/Defense Replacements
      dashCd: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      dodgeTriggeredThisDash: false,
      rushDashActive: false,
      rushHitIds: null,
      fireTrailTimer: 0,
      fireTrailDropCd: 0,
      // Water E (Transparent + Speed) & Q (Dodge/Counter Stance)
      transparentTimer: 0,
      counterStanceTimer: 0,
      counterStanceMax: 0.5,
      // Earth Shift (Earth Burrow underground glide + erupt!)
      blockTimer: 0,
      blockPerfectWindow: 0,
      burrowTimer: 0,
      burrowGraceTimer: 0,
      burrowDirX: 1,
      burrowDirY: 0,
      // Wood Shift (Speed Surge replaces Dash) & E (Sanctuary DR)
      sprintTimer: 0,
      sprintGraceTimer: 0,
      inSanctuary: false,
      rootTimer: 0,
      rootImmuneTimer: 0,
      scorchTimer: 0,
      scorchTickCd: 0,
      // Iron Shift (Temp Armor replaces Dash)
      armorBuffTimer: 0,
      armorPerfectWindow: 0,
      // Skill cooldowns
      cdQ: 0,
      cdE: 0,
      // Visual state
      walkPhase: 0,
      hitFlash: 0,
      afterimages: [],
      stats
    };
  }

  function refreshPlayerStats(player, save, healPct = 0) {
    const oldMax = player.maxHp;
    const stats = computePlayerStats(save);
    player.stats = stats;
    player.maxHp = stats.maxHp;
    if (stats.maxHp > oldMax) {
      player.hp += (stats.maxHp - oldMax);
    }
    if (healPct > 0) {
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healPct);
    }
    player.hp = Math.min(player.maxHp, player.hp);
  }

  // Oriented-rectangle collision check for Earth's Stone Rampart wall
  function pointHitsWall(x, y, radius, wall) {
    const dx = x - wall.x;
    const dy = y - wall.y;
    const c = Math.cos(wall.angle);
    const s = Math.sin(wall.angle);
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const cx = Math.max(-wall.halfLen, Math.min(wall.halfLen, lx));
    const cy = Math.max(-wall.halfThick, Math.min(wall.halfThick, ly));
    return Math.hypot(lx - cx, ly - cy) < radius;
  }

  function moveWithCollision(ent, dx, dy, world, obstacles = null) {
    const r = ent.radius || 12;
    const hitsObstacle = (nx, ny) => {
      if (!obstacles || obstacles.length === 0) return false;
      for (const h of obstacles) {
        if (h.kind === 'earth_wall') {
          if (pointHitsWall(nx, ny, r, h)) return h;
        } else if (h.kind === 'mountain') {
          if (Math.hypot(nx - h.x, ny - h.y) < r + (h.solidRadius || 28)) return h;
        }
      }
      return false;
    };
    const check = (nx, ny) => {
      if (
        world.isSolidAt(nx - r, ny - r) ||
        world.isSolidAt(nx + r, ny - r) ||
        world.isSolidAt(nx - r, ny + r) ||
        world.isSolidAt(nx + r, ny + r)
      ) return false;
      return !hitsObstacle(nx, ny);
    };
    let hitObs = null;
    if (dx !== 0) {
      if (check(ent.x + dx, ent.y)) {
        ent.x += dx;
      } else {
        hitObs = hitsObstacle(ent.x + dx, ent.y) || hitObs;
      }
    }
    if (dy !== 0) {
      if (check(ent.x, ent.y + dy)) {
        ent.y += dy;
      } else {
        hitObs = hitsObstacle(ent.x, ent.y + dy) || hitObs;
      }
    }
    // Clamp inside world bounds
    const maxW = world.width * EC.TILE_SIZE - r - 4;
    const maxH = world.height * EC.TILE_SIZE - r - 4;
    ent.x = Math.max(r + 4, Math.min(maxW, ent.x));
    ent.y = Math.max(r + 4, Math.min(maxH, ent.y));
    return hitObs;
  }

  function performPrimaryAttack(game) {
    const p = game.player;
    if (p.burrowTimer > 0) {
      // Clicking LMB while burrowed erupts immediately on demand!
      triggerEarthBurrowErupt(game);
      return true;
    }
    if (p.atkCd > 0 || p.dashTimer > 0) return false;

    // Swinging cancels active Block stance so combat feels crisp
    if (p.blockTimer > 0) {
      p.blockTimer = 0;
      p.blockPerfectWindow = 0;
    }

    const cid = p.classId || 'fire';
    const transformed = p.transformTimer > 0 && p.transformType === cid;
    const isPhoenix = transformed && cid === 'fire';
    const isLeviathan = transformed && cid === 'water';
    const isTortoise = transformed && cid === 'earth';
    const isStag = transformed && cid === 'wood';
    const isTiger = transformed && cid === 'iron';

    const atkSpdBonus = isPhoenix ? 1.35 : (isLeviathan ? 1.30 : (isTortoise ? 1.25 : (isStag ? 1.34 : (transformed ? 1.15 : 1.0))));
    const speedMult = p.stats.atkSpeed * atkSpdBonus;

    p.comboStep = (p.comboResetTimer > 0) ? ((p.comboStep % 3) + 1) : 1;
    p.comboResetTimer = cid === 'earth' ? 1.35 : 0.95;

    const isThird = p.comboStep === 3;
    const isCounter = p.empoweredCounter;
    p.empoweredCounter = false;

    const angle = p.aimAngle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;

    // =========================================================================
    // 💧 WATER (Tide Weaver): Aimed Aqua Bolts (same LMB; Leviathan fires 3-bolt fan!)
    // =========================================================================
    if (cid === 'water') {
      // Attacking breaks Mist Veil stealth early so Water can't turret-fire while invincible!
      if (p.transparentTimer > 0) p.transparentTimer = 0;
      p.atkCd = (isThird ? 0.32 : 0.23) / speedMult;
      let boltDmg = p.stats.attack * (isThird ? 1.16 : 0.77);
      if (isCounter) boltDmg *= p.stats.counterMult;
      if (isLeviathan) boltDmg *= 1.12;
      const crit = isCounter || Math.random() < p.stats.critChance;
      EC.Audio.play(isThird || isLeviathan ? 'lance' : 'turret_shot');

      const offsets = isLeviathan ? [-0.22, 0, 0.22] : [0];
      for (const off of offsets) {
        const a = angle + off;
        game.projectiles.push({
          team: 'player',
          kind: 'aqua_bolt',
          x: p.x + Math.cos(a) * 18,
          y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * (isThird || isLeviathan ? 545 : 495),
          vy: Math.sin(a) * (isThird || isLeviathan ? 545 : 495),
          angle: a,
          radius: isThird || isLeviathan ? 13 : 9,
          damage: Math.round(boltDmg * (isLeviathan && off !== 0 ? 0.58 : 1.0) * (crit ? 1.4 : 1.0)),
          crit,
          pierce: (isThird || isCounter || isLeviathan) ? 4 : 1,
          empowered: isThird || isCounter || isLeviathan,
          aoeSplash: isThird || isCounter || isLeviathan,
          hitIds: new Set(),
          color: isCounter ? '#ffd166' : (isThird || isLeviathan ? '#90e0ef' : '#48cae4'),
          life: 0.65
        });
      }
      harvestAndBreakNearby(game, p, 86, '#48cae4');
      return true;
    }

    // =========================================================================
    // MELEE PROFILES (Fire / Earth / Wood / Iron)
    // =========================================================================
    if (cid === 'earth') {
      // EARTH: Low hit frequency (slow), very high damage!
      p.atkCd = (isThird ? 0.58 : 0.44) / speedMult;
    } else if (cid === 'wood') {
      p.atkCd = (isThird ? 0.31 : 0.21) / speedMult;
    } else if (cid === 'iron') {
      p.atkCd = (isThird ? 0.34 : 0.23) / speedMult;
    } else {
      // FIRE: Same classic crisp 3-hit combo!
      p.atkCd = (isThird ? 0.34 : 0.22) / speedMult;
    }

    const lunge = isCounter ? 24 : (isThird ? 18 : (cid === 'wood' ? 10 : (cid === 'earth' ? 7 : 9)));
    moveWithCollision(p, Math.cos(angle) * lunge, Math.sin(angle) * lunge, game.world);

    let reach = isCounter ? 86 : (isThird ? 78 : 64);
    let arcHalf = isThird ? 1.35 : 1.05;
    let knockMult = 1.0;
    let extraStun = 0;
    let dmgMult = isThird ? 1.48 : (p.comboStep === 2 ? 1.1 : 1.0);
    let slashCol = isCounter ? '#ffd166' : (isPhoenix ? '#ff6b35' : (isThird ? '#ff9f1c' : '#ffd166'));

    if (cid === 'earth') {
      // Slow, devastating hammer blows
      reach += 20;
      arcHalf += 0.38;
      knockMult = 1.65;
      extraStun = isThird ? 0.42 : 0.14;
      dmgMult = isThird ? 2.07 : (p.comboStep === 2 ? 1.66 : 1.49);
      if (isTortoise) dmgMult *= 1.21;
      slashCol = isCounter ? '#ffd166' : (isTortoise ? '#e0aaff' : (isThird ? '#c77dff' : '#b185db'));
    } else if (cid === 'wood') {
      // Further hit range, lower base damage (+58% bonus vs rooted enemies!)
      reach += 42;
      if (isStag) reach += 26;
      arcHalf += 0.16;
      dmgMult *= 0.96;
      slashCol = isCounter ? '#ffd166' : (isStag ? '#d8f3dc' : (isThird ? '#52b788' : '#95d5b2'));
    } else if (cid === 'iron') {
      // Nerfed LMB damage, strong knockback shove on 3rd hit to push foes onto Steel Spikes!
      reach += 16;
      arcHalf = isThird ? 1.1 : 0.82;
      dmgMult *= 0.72;
      knockMult = isThird ? 2.15 : 1.1;
      slashCol = isCounter ? '#ffd166' : (isTiger ? '#4cc9f0' : (isThird ? '#ced4da' : '#adb5bd'));
    } else if (isPhoenix) {
      dmgMult *= 1.22;
    }

    let baseDmg = p.stats.attack * dmgMult;
    if (isCounter) baseDmg *= p.stats.counterMult;

    EC.Audio.play(cid === 'earth' && isThird ? 'slam' : 'slash', isCounter ? 3 : p.comboStep);

    // Visual slash arc
    game.effects.push({
      type: 'slash',
      x: p.x + Math.cos(angle) * 14,
      y: p.y + Math.sin(angle) * 14,
      angle,
      radius: reach,
      arcHalf,
      color: slashCol,
      life: cid === 'earth' ? 0.22 : 0.16,
      maxLife: cid === 'earth' ? 0.22 : 0.16,
      flip: p.comboStep === 2
    });

    // Phoenix Transform: 3rd combo hit fires an extra piercing Fire Wave!
    if (isPhoenix && isThird) {
      spawnFireWave(game, p, angle, 0.95);
    }

    // Siege Automaton Transform: Every LMB fires twin chrome flechettes forward!
    if (isTiger) {
      [-0.12, 0.12].forEach(off => {
        const a = angle + off;
        game.projectiles.push({
          team: 'player',
          kind: 'flechette',
          x: p.x + Math.cos(a) * 18,
          y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 610,
          vy: Math.sin(a) * 610,
          angle: a,
          radius: 7,
          damage: Math.round(p.stats.attack * 0.52),
          pierce: 2,
          hitIds: new Set(),
          color: '#4cc9f0',
          life: 0.45
        });
      });
    }

    // Hit enemies
    let hitAny = false;
    let stagRootHealApplied = false;
    const extraCrit = isPhoenix ? 0.20 : 0;
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > reach + e.radius) continue;
      let diff = Math.atan2(dy, dx) - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= arcHalf || d < 26) {
        hitAny = true;
        const isRootBonus = cid === 'wood' && (e.rootTimer || 0) > 0;
        const crit = isCounter || Math.random() < (p.stats.critChance + extraCrit);
        let dmg = Math.round(baseDmg * (isRootBonus ? 1.58 : 1.0) * (crit ? 1.45 : 1.0));
        if (cid === 'earth') e.wallSlamReady = Math.max(e.wallSlamReady || 0, 0.45);
        if (cid === 'fire' && (isThird || isPhoenix)) {
          e.scorchTimer = Math.max(e.scorchTimer || 0, 4.0);
        }
        game.damageEnemy(e, dmg, {
          crit,
          knockX: Math.cos(angle) * (isThird || isCounter ? 260 : 120) * knockMult,
          knockY: Math.sin(angle) * (isThird || isCounter ? 260 : 120) * knockMult,
          stun: (isCounter ? 0.65 : (isThird ? 0.18 : 0)) + extraStun,
          label: isCounter ? 'COUNTER!' : (isRootBonus ? 'ROOTED!' : (cid === 'iron' && isThird ? 'SHOVE!' : null))
        });
        if (isStag && isRootBonus && !stagRootHealApplied) {
          stagRootHealApplied = true;
          const rootHeal = Math.max(1, Math.round(4 * (p.scorchTimer > 0 ? 0.60 : 1.0)));
          p.hp = Math.min(p.maxHp, p.hp + rootHeal);
          game.addFloatText(p.x, p.y - 26, `+${rootHeal}`, '#52b788', 11);
        }
      }
    }

    // Fire 3rd Combo Hit: Fiery AoE Cleave Splash + Scorch to nearby foes!
    if (cid === 'fire' && isThird) {
      const fx = p.x + Math.cos(angle) * 44;
      const fy = p.y + Math.sin(angle) * 44;
      const rad = 96;
      game.effects.push({ type: 'ring', x: fx, y: fy, radius: 14, maxRadius: rad, color: '#ff6b35', life: 0.26, maxLife: 0.26 });
      game.spawnParticles(fx, fy, '#ff9f1c', 12);
      for (const e of game.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - fx, e.y - fy) <= rad + e.radius) {
          e.scorchTimer = Math.max(e.scorchTimer || 0, 4.0);
          game.damageEnemy(e, Math.round(p.stats.attack * 0.65 * (isPhoenix ? 1.3 : 1.0)), { label: 'EMBER!' });
          hitAny = true;
        }
      }
    }

    // Tectonic Colossus Transform: Every LMB swing erupts a massive 145px armor-shattering tremor!
    if (isTortoise) {
      const tx = p.x + Math.cos(angle) * 48;
      const ty = p.y + Math.sin(angle) * 48;
      const rad = 145;
      game.effects.push({ type: 'ring', x: tx, y: ty, radius: 18, maxRadius: rad, color: '#c77dff', life: 0.34, maxLife: 0.34 });
      game.effects.push({ type: 'ring', x: tx, y: ty, radius: 8, maxRadius: rad * 0.65, color: '#e0aaff', life: 0.26, maxLife: 0.26 });
      game.spawnParticles(tx, ty, '#c77dff', 12);
      game.addShake(7);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - tx, e.y - ty);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(e.y - ty, e.x - tx);
          e.wallSlamReady = Math.max(e.wallSlamReady || 0, 0.55);
          e.vulnTimer = Math.max(e.vulnTimer || 0, 3.0);
          game.damageEnemy(e, Math.round(p.stats.attack * 0.78), {
            crit: true,
            knockX: Math.cos(ang) * 140,
            knockY: Math.sin(ang) * 140,
            stun: 0.48,
            label: 'TREMOR!'
          });
          hitAny = true;
        }
      }
    }

    // Hit enemy turrets
    for (const t of game.turrets) {
      if (t.team !== 'enemy' || t.life <= 0) continue;
      if (Math.hypot(t.x - p.x, t.y - p.y) <= reach + 16) {
        t.hp -= Math.round(baseDmg);
        t.hitFlash = 0.12;
        hitAny = true;
        game.spawnParticles(t.x, t.y, '#ff9f1c', 5);
        if (t.hp <= 0) {
          t.life = 0;
          game.addFloatText(t.x, t.y - 12, 'TURRET DOWN!', '#ffd166');
        }
      }
    }

    harvestAndBreakNearby(game, p, reach + 20, slashCol);

    if (hitAny) {
      if (isCounter || isThird || cid === 'earth') {
        game.hitstop = isCounter ? 0.055 : (cid === 'earth' ? 0.045 : 0.036);
        game.addShake(isCounter ? 7 : (cid === 'earth' ? 6 : 4.5));
      }
      if (isThird && p.stats.comboHeal > 0) {
        p.hp = Math.min(p.maxHp, p.hp + p.stats.comboHeal);
        game.addFloatText(p.x, p.y - 26, `+${p.stats.comboHeal}`, '#52b788');
      }
      addSurge(p, (isThird ? 11 : (cid === 'earth' ? 9 : 6)) * (isCounter ? 1.5 : 1));
    }

    return true;
  }

  function harvestAndBreakNearby(game, p, range, fxColor) {
    for (const n of game.world.resourceNodes) {
      if (n.respawnTimer > 0) continue;
      if (Math.hypot(n.x - p.x, n.y - p.y) <= range) {
        n.hp -= 1; n.hitFlash = 0.14; n.shake = 0.18;
        EC.Audio.play('harvest');
        const col = n.kind === 'wood' ? '#52b788' : (n.kind === 'iron' ? '#adb5bd' : '#4cc9f0');
        game.spawnParticles(n.x, n.y, col, 6);
        if (n.hp <= 0) {
          n.respawnTimer = 42;
          game.spawnLootBurst(n.x, n.y, n.kind, Math.round(n.yieldAmt * p.stats.resourceMult));
        }
      }
    }
    if (game.world.supplyDrop && !game.world.supplyDrop.opened && Math.hypot(game.world.supplyDrop.x - p.x, game.world.supplyDrop.y - p.y) <= range + 4) {
      game.world.supplyDrop.hp -= 1; game.world.supplyDrop.hitFlash = 0.14;
      EC.Audio.play('harvest');
      game.spawnParticles(game.world.supplyDrop.x, game.world.supplyDrop.y, '#4cc9f0', 8);
      if (game.world.supplyDrop.hp <= 0) game.openSupplyDrop(game.world.supplyDrop, 'player');
    }
    if (game.quickClash && game.quickClash.crates) {
      for (const cr of game.quickClash.crates) {
        if (!cr.opened && Math.hypot(cr.x - p.x, cr.y - p.y) <= range + 2) {
          cr.hp -= 1; cr.hitFlash = 0.12;
          EC.Audio.play('harvest');
          game.spawnParticles(cr.x, cr.y, fxColor || '#4cc9f0', 7);
          if (cr.hp <= 0) EC.QuickClash.claimCrate(game, cr, 'player');
        }
      }
    }
  }

  function triggerEarthBurrowErupt(game) {
    const p = game.player;
    p.burrowTimer = 0;
    p.burrowGraceTimer = 0;
    const transformed = p.transformTimer > 0 && p.transformType === 'earth';
    const rad = transformed ? 150 : 115;
    const dmg = Math.round(p.stats.attack * (transformed ? 1.02 : 0.72) * p.stats.skillDmg);

    EC.Audio.play('slam');
    game.addShake(transformed ? 7 : 5);
    game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: rad, color: '#c77dff', life: 0.32, maxLife: 0.32 });
    game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 8, maxRadius: rad * 0.65, color: '#e0aaff', life: 0.24, maxLife: 0.24 });
    game.spawnParticles(p.x, p.y, '#c77dff', 16);
    game.spawnParticles(p.x, p.y, '#adb5bd', 8);
    game.addFloatText(p.x, p.y - 30, transformed ? '⛰️ COLOSSUS ERUPT!' : '🕳️ EARTH ERUPT!', '#e0aaff', 14);

    let hitAny = false;
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d <= rad + e.radius) {
        hitAny = true;
        const ang = d > 1 ? Math.atan2(dy, dx) : p.aimAngle;
        e.wallSlamReady = 0.65;
        game.damageEnemy(e, dmg, {
          crit: transformed,
          knockX: Math.cos(ang) * (transformed ? 350 : 300),
          knockY: Math.sin(ang) * (transformed ? 350 : 300),
          stun: transformed ? 0.40 : 0.27,
          label: 'ERUPT!'
        });
      }
    }
    if (hitAny) addSurge(p, 8);
  }

  // ===========================================================================
  // DASH / SHIFT SLOT — Distinct per Element!
  // ===========================================================================
  function performDash(game, moveX, moveY) {
    const p = game.player;
    if (p.dashCd > 0 || p.dashTimer > 0 || p.burrowTimer > 0) return false;
    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    const transformed = p.transformTimer > 0 && p.transformType === cid;
    const cdMult = transformed ? 0.65 : 1.0;

    // 🪨 EARTH: EARTH BURROW (dive underground, glide freely under swarms & shots, then erupt! Blocked if Rooted!)
    if (cid === 'earth') {
      if (p.rootTimer > 0) {
        game.addFloatText(p.x, p.y - 28, '🌿 ROOTED!', '#95d5b2', 12);
        return false;
      }
      const ang = (moveX !== 0 || moveY !== 0) ? Math.atan2(moveY, moveX) : p.aimAngle;
      p.burrowTimer = 0.36;
      p.burrowGraceTimer = 0.24;
      p.invulnTimer = Math.max(p.invulnTimer, 0.36);
      p.dodgeTriggeredThisDash = false;
      p.burrowDirX = Math.cos(ang);
      p.burrowDirY = Math.sin(ang);
      p.dashCd = p.stats.dashCd * cdMult;
      EC.Audio.play('dash');
      game.spawnParticles(p.x, p.y, '#c77dff', 12);
      game.spawnParticles(p.x, p.y, '#adb5bd', 8);
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 46, color: '#c77dff', life: 0.26, maxLife: 0.26 });
      game.addFloatText(p.x, p.y - 28, '🕳️ BURROW!', '#e0aaff', 13);
      return true;
    }

    // 🌿 WOOD: HUGE MOVEMENT SPEED SURGE REPLACES DASH!
    if (cid === 'wood') {
      p.sprintTimer = 1.55;
      p.sprintGraceTimer = 0.24;
      p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      p.dodgeTriggeredThisDash = false;
      p.dashCd = p.stats.dashCd * cdMult;
      EC.Audio.play('dash');
      game.spawnParticles(p.x, p.y, '#52b788', 12);
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 48, color: '#95d5b2', life: 0.28, maxLife: 0.28 });
      game.addFloatText(p.x, p.y - 28, '🍃 SYLVAN SPRINT!', '#95d5b2', 13);
      return true;
    }

    // ⚙️ IRON: TEMPORARY ARMOR / SHIELD REPLACES DASH!
    if (cid === 'iron') {
      p.armorBuffTimer = 2.15;
      p.armorPerfectWindow = 0.35;
      p.dodgeTriggeredThisDash = false;
      const armorAmt = Math.round(p.maxHp * 0.26);
      p.shield = Math.max(p.shield, armorAmt);
      p.shieldTimer = Math.max(p.shieldTimer, 2.15);
      p.dashCd = p.stats.dashCd * cdMult;
      EC.Audio.play('barrier');
      game.spawnParticles(p.x, p.y, '#ced4da', 12);
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 44, color: '#4cc9f0', life: 0.26, maxLife: 0.26 });
      game.addFloatText(p.x, p.y - 28, '⚙️ IRONCLAD ARMOR!', '#f8f9fa', 13);
      return true;
    }

    // 🔥 FIRE (Longer CD, Longer Distance) & 💧 WATER (Low CD, Snappy Extended Ripple Step)
    const angle = (moveX !== 0 || moveY !== 0) ? Math.atan2(moveY, moveX) : p.aimAngle;
    const isFire = cid === 'fire';
    const dashSpeed = isFire ? 710 : 585;
    const dashDur = isFire ? 0.24 : 0.17;

    p.dashTimer = dashDur;
    p.invulnTimer = isFire ? 0.30 : 0.18;
    p.dodgeTriggeredThisDash = false;
    p.rushDashActive = false;
    p.dashVx = Math.cos(angle) * dashSpeed;
    p.dashVy = Math.sin(angle) * dashSpeed;
    p.dashCd = p.stats.dashCd * cdMult;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    if (isFire) {
      p.fireTrailTimer = 1.25;
      p.fireTrailDropCd = 0.02;
    } else if (cid === 'water') {
      // Organic Wu Xing: Water Ripple Step extinguishes Scorch & nearby enemy fire trails!
      p.scorchTimer = 0;
      for (const h of game.hazards) {
        if (h.team === 'enemy' && h.kind === 'phoenix_ember' && Math.hypot(h.x - p.x, h.y - p.y) <= 95) h.life = 0;
      }
    }

    EC.Audio.play('dash');
    game.spawnParticles(p.x, p.y, ekit.dashColor, isFire ? 14 : 7);
    game.effects.push({
      type: 'ring', x: p.x, y: p.y,
      radius: 8, maxRadius: isFire ? 42 : 28, color: ekit.dashColor,
      life: 0.2, maxLife: 0.2
    });
    return true;
  }

  function triggerPerfectDodge(game, customLabel = null) {
    const p = game.player;
    if (p.dodgeTriggeredThisDash) return;
    p.dodgeTriggeredThisDash = true;
    p.empoweredCounter = true;
    p.cdQ = Math.max(0, p.cdQ - 2.2);
    p.cdE = Math.max(0, p.cdE - 2.2);
    addSurge(p, 22);
    game.hitstop = 0.065;
    game.addShake(6);
    EC.Audio.play('perfect_dodge');
    game.save.stats.perfectDodges = (game.save.stats.perfectDodges || 0) + 1;
    if (game.quickClash) game.quickClash.perfectDodges++;
    if (game.survival) game.survival.perfectDodges++;
    if (game.duel) game.duel.perfectDodges++;

    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    if (cid === 'wood') {
      p.hp = Math.min(p.maxHp, p.hp + 6);
    }

    game.effects.push({
      type: 'ring',
      x: p.x, y: p.y,
      radius: 14, maxRadius: 76,
      color: ekit.dashColor,
      life: 0.32, maxLife: 0.32
    });
    game.addFloatText(p.x, p.y - 34, customLabel || `${ekit.dashIcon} PERFECT DODGE!`, ekit.dashColor, 15);

    // Storm Prism Relic bonus lightning zap!
    if (p.stats.dodgeZap) {
      let nearest = null, bestD = 220;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        game.effects.push({
          type: 'beam', x1: p.x, y1: p.y, x2: nearest.x, y2: nearest.y,
          color: '#4cc9f0', width: 5, life: 0.2, maxLife: 0.2
        });
        game.damageEnemy(nearest, Math.round(p.stats.attack * 1.4), { crit: true, stun: 0.45, label: 'STORM ZAP!' });
      }
    }
    game.checkAchievements();
  }

  function spawnFireWave(game, p, angle, powerScale = 1.0) {
    const transformed = p.transformTimer > 0 && p.transformType === 'fire';
    const dmgScale = p.stats.skillDmg * (transformed ? 1.3 : 1.0) * powerScale;
    game.projectiles.push({
      team: 'player',
      kind: 'fire_wave',
      x: p.x + Math.cos(angle) * 20,
      y: p.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * 475,
      vy: Math.sin(angle) * 475,
      angle,
      radius: 34,
      maxRadius: transformed ? 114 : 96,
      damage: Math.round(p.stats.attack * 1.88 * dmgScale),
      pierce: 18,
      trailCd: 0.06,
      hitIds: new Set(),
      color: '#ff6b35',
      coreColor: '#fff3b0',
      life: 0.58,
      maxLife: 0.58
    });
  }

  // Water Q (Tidal Riposte) counter burst when struck during stance
  function triggerWaterRiposteCounter(game, srcX, srcY) {
    const p = game.player;
    p.counterStanceTimer = 0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.45);
    p.empoweredCounter = true;
    p.cdQ *= 0.45; // Rewarding cooldown refund on successful counter!
    addSurge(p, 24);
    EC.Audio.play('parry');
    game.hitstop = 0.065;
    game.addShake(7);

    const aimAng = (srcX !== undefined && srcY !== undefined)
      ? Math.atan2(srcY - p.y, srcX - p.x)
      : p.aimAngle;
    // Slip gracefully away from the threat
    moveWithCollision(p, -Math.cos(aimAng) * 42, -Math.sin(aimAng) * 42, game.world);
    p.facing = Math.cos(aimAng) >= 0 ? 1 : -1;

    game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: 96, color: '#48cae4', life: 0.34, maxLife: 0.34 });
    game.spawnParticles(p.x, p.y, '#90e0ef', 16);
    game.addFloatText(p.x, p.y - 36, '💧 TIDAL RIPOSTE!', '#90e0ef', 16);

    const dmgScale = p.stats.skillDmg * (p.transformTimer > 0 ? 1.25 : 1.0);
    // Fire massive wide piercing hydro counter-torrent back at attacker!
    game.projectiles.push({
      team: 'player',
      kind: 'hydro_counter',
      x: p.x + Math.cos(aimAng) * 18,
      y: p.y + Math.sin(aimAng) * 18,
      vx: Math.cos(aimAng) * 640,
      vy: Math.sin(aimAng) * 640,
      angle: aimAng,
      radius: 42,
      damage: Math.round(p.stats.attack * 1.85 * dmgScale),
      pierce: 12,
      hitIds: new Set(),
      color: '#48cae4',
      coreColor: '#ffffff',
      life: 0.62
    });
  }

  // Water Q fallback splash if stance ends without getting hit (wide AoE ripple wave!)
  function fireWaterRiposteFallback(game) {
    const p = game.player;
    const ang = p.aimAngle;
    const dmgScale = p.stats.skillDmg * (p.transformTimer > 0 ? 1.2 : 1.0);
    EC.Audio.play('turret_shot');
    game.projectiles.push({
      team: 'player',
      kind: 'hydro_counter',
      x: p.x + Math.cos(ang) * 18,
      y: p.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * 520,
      vy: Math.sin(ang) * 520,
      angle: ang,
      radius: 28,
      damage: Math.round(p.stats.attack * 1.00 * dmgScale),
      pierce: 8,
      hitIds: new Set(),
      color: '#90e0ef',
      coreColor: '#ffffff',
      life: 0.44
    });
  }

  // ===========================================================================
  // Q SKILL — Bespoke per Element (plus optional alt Forge skills)
  // ===========================================================================
  function performSkillQ(game) {
    const p = game.player;
    if (p.cdQ > 0) return false;
    const rawSkillId = game.save.equippedSkills.q || 'lance';
    const cid = p.classId || 'fire';
    const skillId = (game.mode === 'duel' && cid !== game.save.classId) ? 'lance' : rawSkillId;
    const def = EC.SKILLS[skillId] || EC.SKILLS.lance;
    const ekit = EC.getElementKit(cid);
    const transformed = p.transformTimer > 0 && p.transformType === cid;
    const cdFactor = (1 - p.stats.cdr) * (transformed && cid === 'water' ? 0.60 : (transformed ? 0.75 : 1.0));
    const angle = p.aimAngle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const dmgScale = p.stats.skillDmg * (transformed ? 1.25 : 1.0);

    if (skillId === 'lance') {
      p.cdQ = (ekit.ballCd || def.cooldown) * cdFactor;

      // 🔥 FIRE Q: Cinder Wave (wide sweeping crescent fire wave + Scorch mark)
      if (cid === 'fire') {
        EC.Audio.play('lance');
        spawnFireWave(game, p, angle, 1.0);
        game.spawnParticles(p.x + Math.cos(angle) * 16, p.y + Math.sin(angle) * 16, '#ff6b35', 10);
        game.addShake(4);
        return true;
      }

      // 💧 WATER Q: Tidal Riposte (low-CD dodge & counter stance + extinguishes Scorch!)
      if (cid === 'water') {
        p.counterStanceTimer = 0.50;
        p.counterStanceMax = 0.50;
        p.scorchTimer = 0;
        EC.Audio.play('barrier');
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 42, color: '#48cae4', life: 0.28, maxLife: 0.28 });
        game.addFloatText(p.x, p.y - 28, '💧 RIPOSTE!', '#90e0ef', 13);
        return true;
      }

      // 🪨 EARTH Q: Erupting Peak (summons rock mountain & knocks opponents violently off!)
      if (cid === 'earth') {
        EC.Audio.play('slam');
        const dist = 122;
        let mx = p.x + Math.cos(angle) * dist;
        let my = p.y + Math.sin(angle) * dist;
        if (game.world.isSolidAt(mx, my)) {
          mx = p.x + Math.cos(angle) * 58;
          my = p.y + Math.sin(angle) * 58;
        }
        // Keep max 2 active peaks
        const peaks = game.hazards.filter(h => h.kind === 'mountain');
        if (peaks.length >= 2) peaks[0].life = 0;

        const blastRad = 112;
        game.hazards.push({
          team: 'player',
          kind: 'mountain',
          x: mx, y: my,
          radius: blastRad,
          solidRadius: 30,
          life: 3.6,
          maxLife: 3.6
        });
        game.effects.push({ type: 'ring', x: mx, y: my, radius: 18, maxRadius: blastRad, color: '#c77dff', life: 0.36, maxLife: 0.36 });
        game.spawnParticles(mx, my, '#c77dff', 18);
        game.spawnParticles(mx, my, '#adb5bd', 12);
        game.addShake(9);
        game.hitstop = 0.045;
        game.addFloatText(mx, my - 34, '⛰️ ERUPTING PEAK!', '#e0aaff', 14);

        const burstDmg = Math.round(p.stats.attack * 2.05 * dmgScale);
        for (const e of game.enemies) {
          if (e.dead) continue;
          const dx = e.x - mx, dy = e.y - my;
          const d = Math.hypot(dx, dy);
          if (d <= blastRad + e.radius) {
            const ang = d > 1 ? Math.atan2(dy, dx) : angle;
            e.wallSlamReady = 0.65; // Enables WALL SLAM if knocked into Stone Rampart!
            game.damageEnemy(e, burstDmg, {
              crit: true,
              knockX: Math.cos(ang) * 460,
              knockY: Math.sin(ang) * 460,
              stun: 0.72,
              label: 'LAUNCH!'
            });
          }
        }
        addSurge(p, 12);
        return true;
      }

      // 🌿 WOOD Q: Entangling Roots (initial 1.75x thorn burst + 3.1s root zone!)
      if (cid === 'wood') {
        EC.Audio.play('snare');
        const dist = 142;
        let rx = p.x + Math.cos(angle) * dist;
        let ry = p.y + Math.sin(angle) * dist;
        if (game.world.isSolidAt(rx, ry)) {
          rx = p.x + Math.cos(angle) * 68;
          ry = p.y + Math.sin(angle) * 68;
        }
        const rad = 106;
        game.hazards.push({
          team: 'player',
          kind: 'root_zone',
          x: rx, y: ry,
          radius: rad,
          life: 3.2,
          maxLife: 3.2,
          tickCd: 0.45,
          damage: Math.round(p.stats.attack * 0.62 * dmgScale)
        });
        game.effects.push({ type: 'ring', x: rx, y: ry, radius: 14, maxRadius: rad, color: '#52b788', life: 0.34, maxLife: 0.34 });
        game.spawnParticles(rx, ry, '#52b788', 16);
        game.addFloatText(rx, ry - 26, '🌿 ROOT BURST!', '#95d5b2', 13);
        const initDmg = Math.round(p.stats.attack * 1.90 * dmgScale);
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - rx, e.y - ry) <= rad + e.radius) {
            game.damageEnemy(e, initDmg, { crit: Math.random() < p.stats.critChance, label: 'THORNS!' });
            if ((e.rootImmuneTimer || 0) <= 0) {
              const dur = e.isBoss ? 1.15 : 1.9;
              e.rootTimer = Math.max(e.rootTimer || 0, dur);
              e.rootImmuneTimer = dur + 2.4;
              game.addFloatText(e.x, e.y - 24, 'ROOTED!', '#95d5b2', 12);
            }
          }
        }
        addSurge(p, 10);
        return true;
      }

      // ⚙️ IRON Q: Steel Spikes (max 2 active fields, non-stacking per-enemy tick)
      if (cid === 'iron') {
        EC.Audio.play('build');
        const dist = 155;
        let sx = p.x + Math.cos(angle) * dist;
        let sy = p.y + Math.sin(angle) * dist;
        if (game.world.isSolidAt(sx, sy)) {
          sx = p.x + Math.cos(angle) * 65;
          sy = p.y + Math.sin(angle) * 65;
        }
        const existingSpikes = game.hazards.filter(h => h.kind === 'spikes');
        if (existingSpikes.length >= 2) existingSpikes[0].life = 0;

        const rad = 76;
        game.hazards.push({
          team: 'player',
          kind: 'spikes',
          x: sx, y: sy,
          radius: rad,
          life: 9.0,
          maxLife: 9.0,
          tickCd: 0.05,
          damage: Math.round(p.stats.attack * 0.55 * dmgScale)
        });
        game.effects.push({ type: 'ring', x: sx, y: sy, radius: 12, maxRadius: rad, color: '#adb5bd', life: 0.28, maxLife: 0.28 });
        game.spawnParticles(sx, sy, '#e9ecef', 14);
        game.addFloatText(sx, sy - 24, '✴️ STEEL SPIKES!', '#f8f9fa', 13);
        addSurge(p, 10);
        return true;
      }
    }

    // Optional Generic Forge Alt Skills (Slam / Chakram)
    p.cdQ = def.cooldown * cdFactor;
    if (skillId === 'slam') {
      EC.Audio.play('slam');
      moveWithCollision(p, Math.cos(angle) * 58, Math.sin(angle) * 58, game.world);
      const rad = 112;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 18, maxRadius: rad, color: '#ff9f1c', life: 0.3, maxLife: 0.3 });
      game.spawnParticles(p.x, p.y, '#ff9f1c', 16);
      game.addShake(8);
      game.hitstop = 0.04;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.vulnTimer = Math.max(e.vulnTimer || 0, 3.0);
          game.damageEnemy(e, Math.round(p.stats.attack * 2.1 * dmgScale), {
            crit: true, knockX: Math.cos(ang) * 320, knockY: Math.sin(ang) * 320, stun: 0.55, label: 'SHATTER!'
          });
        }
      }
      addSurge(p, 12);
    } else if (skillId === 'chakram') {
      EC.Audio.play('chakram');
      game.projectiles.push({
        team: 'player', kind: 'chakram',
        x: p.x + Math.cos(angle) * 16, y: p.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * 440, vy: Math.sin(angle) * 440,
        angle, spin: 0, radius: 13,
        damage: Math.round(p.stats.attack * 1.28 * dmgScale),
        bouncesLeft: 4, returning: false, lastHitId: null, color: '#c77dff', life: 2.2
      });
    }
    return true;
  }

  // ===========================================================================
  // E SKILL — Bespoke per Element (Iron keeps Auto-Turret!)
  // ===========================================================================
  function deployPlayerTurret(game, x, y, angle, overclocked = false) {
    const p = game.player;
    const dmgScale = p.stats.skillDmg * (overclocked ? 1.32 : 1.0);
    const maxTurrets = overclocked ? 3 : 2;
    const activePlayerTurrets = game.turrets.filter(t => t.team === 'player');
    if (activePlayerTurrets.length >= maxTurrets) {
      activePlayerTurrets[0].life = 0;
    }
    const finalX = game.world.isSolidAt(x, y) ? p.x : x;
    const finalY = game.world.isSolidAt(x, y) ? p.y : y;
    game.turrets.push({
      team: 'player',
      x: finalX,
      y: finalY,
      hp: overclocked ? 120 : 90,
      maxHp: overclocked ? 120 : 90,
      damage: Math.round(p.stats.attack * (overclocked ? 0.78 : 0.63) * p.stats.skillDmg),
      range: overclocked ? 335 : 315,
      fireCd: 0.16,
      fireInterval: overclocked ? 0.31 : 0.40,
      life: 13.0,
      maxLife: 13.0,
      angle,
      overclocked,
      hitFlash: 0
    });
    game.spawnParticles(finalX, finalY, overclocked ? '#4cc9f0' : '#06d6a0', 12);
    game.addFloatText(finalX, finalY - 22, overclocked ? '⚡ OVERCLOCK TURRET!' : '🎯 TURRET ONLINE!', overclocked ? '#4cc9f0' : '#06d6a0');
  }

  function performSkillE(game) {
    const p = game.player;
    if (p.cdE > 0) return false;
    const rawSkillId = game.save.equippedSkills.e || 'barrier';
    const cid = p.classId || 'fire';
    const skillId = (game.mode === 'duel' && rawSkillId === 'turret' && cid !== 'iron') ? 'barrier' : rawSkillId;
    const def = EC.SKILLS[skillId] || EC.SKILLS.barrier;
    const ekit = EC.getElementKit(cid);
    const transformed = p.transformTimer > 0 && p.transformType === cid;
    const cdFactor = (1 - p.stats.cdr) * (transformed && cid === 'water' ? 0.60 : (transformed ? 0.75 : 1.0));
    const angle = p.aimAngle;
    const dmgScale = p.stats.skillDmg * (transformed ? 1.25 : 1.0);

    // Iron keeps Auto-Turret (even if legacy save had 'barrier')
    if (skillId === 'turret' || (skillId === 'barrier' && cid === 'iron')) {
      p.cdE = (ekit.shieldCd || EC.SKILLS.turret.cooldown) * cdFactor;
      EC.Audio.play('turret_deploy');
      const tx = p.x + Math.cos(angle) * 40;
      const ty = p.y + Math.sin(angle) * 40;
      deployPlayerTurret(game, tx, ty, angle, transformed && cid === 'iron');
      return true;
    }

    if (skillId === 'barrier') {
      p.cdE = (ekit.shieldCd || def.cooldown) * cdFactor;

      // 🔥 FIRE E: Inferno Rush (damaging dash through enemies + Scorch Detonation!)
      if (cid === 'fire') {
        EC.Audio.play('dash');
        EC.Audio.play('slam');
        p.dashTimer = 0.22;
        p.invulnTimer = 0.30;
        p.dodgeTriggeredThisDash = false;
        p.rushDashActive = true;
        p.rushHitIds = new Set();
        p.dashVx = Math.cos(angle) * 720;
        p.dashVy = Math.sin(angle) * 720;
        p.facing = Math.cos(angle) >= 0 ? 1 : -1;
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: 52, color: '#ff6b35', life: 0.24, maxLife: 0.24 });
        game.spawnParticles(p.x, p.y, '#ff9f1c', 16);
        game.addFloatText(p.x, p.y - 28, '🔥 INFERNO RUSH!', '#ff9f1c', 14);
        return true;
      }

      // 💧 WATER E: Mist Veil (2.0s transparent + 50% speed; extinguishes Scorch & nearby fire trails!)
      if (cid === 'water') {
        p.transparentTimer = 2.0;
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        p.scorchTimer = 0;
        for (const h of game.hazards) {
          if (h.team === 'enemy' && h.kind === 'phoenix_ember' && Math.hypot(h.x - p.x, h.y - p.y) <= 140) h.life = 0;
        }
        EC.Audio.play('dash');
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 12, maxRadius: 95, color: '#90e0ef', life: 0.35, maxLife: 0.35 });
        game.spawnParticles(p.x, p.y, '#caf0f8', 16);
        game.addFloatText(p.x, p.y - 28, '🌫️ MIST VEIL!', '#caf0f8', 14);
        // Slow nearby enemies left behind in the mist
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 105) {
            e.slowTimer = Math.max(e.slowTimer || 0, 2.2);
          }
        }
        return true;
      }

      // 🪨 EARTH E: Stone Rampart (raises solid stone wall blocking foes & enemy shots!)
      if (cid === 'earth') {
        EC.Audio.play('build');
        const dist = 80;
        const wx = p.x + Math.cos(angle) * dist;
        const wy = p.y + Math.sin(angle) * dist;
        const wallAngle = angle + Math.PI / 2;

        // Limit active walls to 2
        const walls = game.hazards.filter(h => h.kind === 'earth_wall');
        if (walls.length >= 2) walls[0].life = 0;

        const wall = {
          team: 'player',
          kind: 'earth_wall',
          x: wx, y: wy,
          angle: wallAngle,
          halfLen: 62,
          halfThick: 14,
          life: 6.2,
          maxLife: 6.2
        };
        game.hazards.push(wall);
        game.effects.push({ type: 'ring', x: wx, y: wy, radius: 12, maxRadius: 68, color: '#c77dff', life: 0.3, maxLife: 0.3 });
        game.spawnParticles(wx, wy, '#c77dff', 14);
        game.addShake(5);
        game.addFloatText(wx, wy - 28, '🧱 STONE RAMPART!', '#e0aaff', 13);

        // Push any overlapping enemy cleanly to the far side of the wall
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (pointHitsWall(e.x, e.y, e.radius + 4, wall)) {
            moveWithCollision(e, Math.cos(angle) * 32, Math.sin(angle) * 32, game.world);
          }
        }
        return true;
      }

      // 🌿 WOOD E: Sanctuary Canopy (area reducing damage taken + gentle regen!)
      if (cid === 'wood') {
        EC.Audio.play('barrier');
        const existingCanopies = game.hazards.filter(h => h.team === 'player' && h.kind === 'sanctuary');
        if (existingCanopies.length >= 1) existingCanopies[0].life = 0;

        const rad = 120;
        game.hazards.push({
          team: 'player',
          kind: 'sanctuary',
          x: p.x, y: p.y,
          radius: rad,
          life: 5.6,
          maxLife: 5.6,
          tickCd: 0.3,
          dr: 0.42
        });
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: rad, color: '#74c69d', life: 0.36, maxLife: 0.36 });
        game.spawnParticles(p.x, p.y, '#b7e4c7', 16);
        game.addFloatText(p.x, p.y - 30, '🌳 SANCTUARY CANOPY!', '#b7e4c7', 13);
        return true;
      }
    }

    // Optional Generic Alt Skill (Gravity Snare)
    p.cdE = def.cooldown * cdFactor;
    if (skillId === 'snare') {
      EC.Audio.play('snare');
      const distThrow = 155;
      let tx = p.x + Math.cos(angle) * distThrow;
      let ty = p.y + Math.sin(angle) * distThrow;
      if (game.world.isSolidAt(tx, ty)) {
        tx = p.x + Math.cos(angle) * 70;
        ty = p.y + Math.sin(angle) * 70;
      }
      game.hazards.push({
        team: 'player', kind: 'snare', x: tx, y: ty,
        radius: 108, life: 3.4, maxLife: 3.4, tickCd: 0,
        damage: Math.round(p.stats.attack * 0.42 * dmgScale)
      });
      game.effects.push({ type: 'ring', x: tx, y: ty, radius: 108, maxRadius: 20, color: '#b5179e', life: 0.32, maxLife: 0.32 });
    }
    return true;
  }

  // ===========================================================================
  // R SPECIAL SKILL — 5 Distinct Elemental Beast Transformations!
  // ===========================================================================
  function performEmberSurge(game) {
    const p = game.player;
    if (p.surge < 100) return false;
    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);

    p.surge = 0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.65);
    p.cdQ = 0;
    p.cdE = 0;
    p.dashCd = 0;

    const dur = p.stats.overdriveDur || ekit.beastDur || 6.0;
    p.transformType = cid;
    p.transformDur = dur;
    p.transformTimer = dur;
    p.overdriveTimer = dur;
    p.beastTrailCd = 0.05;
    p.beastRegenTick = 0.5;

    EC.Audio.play('surge');
    game.hitstop = 0.08;
    game.addShake(12);

    // 1. 🔥 FIRE — VERMILION PHOENIX
    const healScale = p.scorchTimer > 0 ? 0.60 : 1.0; // Organic Wu Xing: Scorch cuts healing by 40%!
    if (cid === 'fire') {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12 * healScale));
      const rad = 180;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 18, maxRadius: rad, color: '#ff6b35', life: 0.46, maxLife: 0.46 });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 10, maxRadius: rad * 0.7, color: '#ffd166', life: 0.34, maxLife: 0.34 });
      game.spawnParticles(p.x, p.y, '#ff6b35', 26);
      game.spawnParticles(p.x, p.y, '#ffd166', 18);
      game.addFloatText(p.x, p.y - 44, '🔥 LIVING INFERNO!', '#ffd166', 18);
      const burstDmg = Math.round(p.stats.attack * 2.35 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.scorchTimer = Math.max(e.scorchTimer || 0, 5.0);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 380, knockY: Math.sin(ang) * 380, stun: 0.8, label: 'INFERNO!' });
        }
      }
      return true;
    }

    // 2. 💧 WATER — ABYSSAL LEVIATHAN
    if (cid === 'water') {
      p.scorchTimer = 0; // Water R cleanses Scorch!
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.16));
      const rad = 200;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 16, maxRadius: rad, color: '#48cae4', life: 0.46, maxLife: 0.46 });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 8, maxRadius: rad * 0.72, color: '#caf0f8', life: 0.34, maxLife: 0.34 });
      game.spawnParticles(p.x, p.y, '#48cae4', 28);
      game.addFloatText(p.x, p.y - 44, '🌊 LIVING TIDE!', '#90e0ef', 18);
      const burstDmg = Math.round(p.stats.attack * 1.92 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.slowTimer = Math.max(e.slowTimer || 0, 4.0);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 420, knockY: Math.sin(ang) * 420, stun: 0.6, label: 'TIDAL!' });
        }
      }
      return true;
    }

    // 3. 🪨 EARTH — TECTONIC COLOSSUS
    if (cid === 'earth') {
      p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.37));
      p.shieldTimer = Math.max(p.shieldTimer, dur);
      const rad = 225;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 22, maxRadius: rad, color: '#c77dff', life: 0.5, maxLife: 0.5 });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 12, maxRadius: rad * 0.65, color: '#e0aaff', life: 0.38, maxLife: 0.38 });
      game.spawnParticles(p.x, p.y, '#c77dff', 32);
      game.addFloatText(p.x, p.y - 44, '⛰️ TECTONIC COLOSSUS!', '#e0aaff', 18);
      const burstDmg = Math.round(p.stats.attack * 2.32 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.wallSlamReady = 0.7;
          e.vulnTimer = Math.max(e.vulnTimer || 0, 3.5);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 65, knockY: Math.sin(ang) * 65, stun: 1.5, label: 'CATACLYSM!' });
        }
      }
      return true;
    }

    // 4. 🌿 WOOD — BRIAR TREANT
    if (cid === 'wood') {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12 * healScale));
      const rad = 165;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: rad, color: '#52b788', life: 0.46, maxLife: 0.46 });
      game.spawnParticles(p.x, p.y, '#95d5b2', 26);
      game.addFloatText(p.x, p.y - 44, '🌳 BRIAR TREANT!', '#b7e4c7', 18);
      for (const e of game.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
          const rdur = e.isBoss ? 1.2 : 2.1;
          e.rootTimer = Math.max(e.rootTimer || 0, rdur);
          e.rootImmuneTimer = rdur + 2.4;
          game.damageEnemy(e, Math.round(p.stats.attack * 2.30 * p.stats.skillDmg), { crit: true, label: 'BLOOM ROOT!' });
        }
      }
      return true;
    }

    // 5. ⚙️ IRON — SIEGE AUTOMATON
    p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.35));
    p.shieldTimer = Math.max(p.shieldTimer, dur);
    for (const t of game.turrets) {
      if (t.team === 'player') {
        t.overclocked = true;
        t.fireInterval = 0.31;
        t.damage = Math.round(p.stats.attack * 0.78 * p.stats.skillDmg);
        t.life = Math.max(t.life, 10.0);
      }
    }
    const tx = p.x + Math.cos(p.aimAngle) * 48;
    const ty = p.y + Math.sin(p.aimAngle) * 48;
    deployPlayerTurret(game, tx, ty, p.aimAngle, true);

    game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 16, maxRadius: 155, color: '#4cc9f0', life: 0.42, maxLife: 0.42 });
    game.spawnParticles(p.x, p.y, '#e9ecef', 24);
    game.addFloatText(p.x, p.y - 44, '⚙️ SIEGE AUTOMATON!', '#4cc9f0', 17);
    const burstDmg = Math.round(p.stats.attack * 2.1 * p.stats.skillDmg);
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d <= 155 + e.radius) {
        const ang = Math.atan2(dy, dx);
        game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 340, knockY: Math.sin(ang) * 340, stun: 0.75, label: 'OVERCLOCK!' });
      }
    }
    return true;
  }

  function addSurge(player, amount) {
    if (player.transformTimer > 0) return;
    player.surge = Math.min(100, player.surge + amount * player.stats.surgeGain);
  }

  function damagePlayer(game, rawAmount, srcX, srcY) {
    const p = game.player;
    const cid = p.classId || 'fire';
    const transformed = p.transformTimer > 0 && p.transformType === cid;

    // 1. Water Q (Tidal Riposte) Counter Stance!
    if (p.counterStanceTimer > 0) {
      triggerWaterRiposteCounter(game, srcX, srcY);
      return false;
    }

    // 2. Water E (Mist Veil): Transparent/Phased evasion!
    if (p.transparentTimer > 0) {
      game.spawnParticles(p.x, p.y, '#caf0f8', 6);
      game.addFloatText(p.x, p.y - 26, 'PHASED!', '#90e0ef', 12);
      return false;
    }

    // 3. Earth Burrow / Dash / Sprint Grace / Invulnerability & Perfect Dodge!
    if (p.burrowTimer > 0 || p.dashTimer > 0 || p.sprintGraceTimer > 0 || p.invulnTimer > 0) {
      if (p.burrowGraceTimer > 0 && !p.dodgeTriggeredThisDash) {
        triggerPerfectDodge(game, '🕳️ PERFECT BURROW!');
      } else if ((p.dashTimer > 0 || p.sprintGraceTimer > 0) && !p.dodgeTriggeredThisDash) {
        triggerPerfectDodge(game);
      }
      return false;
    }

    // 4. Earth Shift (Stone Brace Block)!
    if (p.blockTimer > 0) {
      if (p.blockPerfectWindow > 0 && !p.dodgeTriggeredThisDash) {
        p.blockPerfectWindow = 0;
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        triggerPerfectDodge(game, '🪨 PERFECT GUARD!');
        // Counter-quake slam nearby foes!
        const rad = transformed ? 145 : 110;
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: rad, color: '#c77dff', life: 0.32, maxLife: 0.32 });
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            e.wallSlamReady = 0.5;
            game.damageEnemy(e, Math.round(p.stats.attack * 1.45), {
              crit: true, knockX: Math.cos(ang) * 320, knockY: Math.sin(ang) * 320, stun: 0.9, label: 'GUARD SLAM!'
            });
          }
        }
        return false;
      }
      // Standard Block: negate 85% damage + repel melee swarms (Colossus triggers earthquake slam!)
      const blockedDmg = Math.max(1, Math.round(rawAmount * 0.15));
      p.hp = Math.max(1, p.hp - blockedDmg);
      p.invulnTimer = 0.22;
      EC.Audio.play(transformed ? 'slam' : 'hit');
      game.spawnParticles(p.x, p.y, '#c77dff', transformed ? 16 : 8);
      game.addFloatText(p.x, p.y - 26, transformed ? '⛰️ COLOSSUS QUAKE!' : `BLOCKED (-${blockedDmg})`, '#e0aaff', 12);
      const repelRad = transformed ? 165 : 82;
      if (transformed) {
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: repelRad, color: '#c77dff', life: 0.34, maxLife: 0.34 });
        game.addShake(7);
      }
      for (const e of game.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= repelRad + e.radius) {
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          if (transformed) {
            e.wallSlamReady = 0.55;
            game.damageEnemy(e, Math.round(p.stats.attack * 1.55), {
              crit: true, knockX: Math.cos(ang) * 280, knockY: Math.sin(ang) * 280, stun: 0.85, label: 'QUAKE!'
            });
          } else {
            e.knockVx += Math.cos(ang) * 240;
            e.knockVy += Math.sin(ang) * 240;
          }
        }
      }
      return false;
    }

    // 5. Iron Shift (Ironclad Plating) Perfect Deflect window!
    if (p.armorPerfectWindow > 0 && !p.dodgeTriggeredThisDash) {
      p.armorPerfectWindow = 0;
      p.invulnTimer = Math.max(p.invulnTimer, 0.35);
      triggerPerfectDodge(game, '⚙️ IRON DEFLECT!');
      // Metallic thorns shockwave!
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 12, maxRadius: 115, color: '#4cc9f0', life: 0.3, maxLife: 0.3 });
      for (const e of game.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 115 + e.radius) {
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          game.damageEnemy(e, Math.round(p.stats.attack * 1.25), {
            crit: true, knockX: Math.cos(ang) * 290, knockY: Math.sin(ang) * 290, stun: 0.6, label: 'DEFLECT!'
          });
        }
      }
      return false;
    }

    // Compute total Damage Reduction (base + Sanctuary Canopy + Iron Armor + Elemental Form!)
    let totalDR = p.stats.dmgReduce;
    if (p.inSanctuary) totalDR += 0.33;
    if (p.armorBuffTimer > 0) totalDR += 0.22;
    if (transformed && cid === 'earth') totalDR += 0.21;
    if (transformed && cid === 'iron') totalDR += 0.22;
    if (p.scorchTimer > 0) totalDR *= 0.75; // Organic Wu Xing: Scorch softens DR by 25%!
    totalDR = Math.min(0.75, totalDR);

    // Iron Armor thorns pulse when taking close-range hits while armored
    if (cid === 'iron' && (p.armorBuffTimer > 0 || transformed)) {
      for (const e of game.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 95 + e.radius) {
          game.damageEnemy(e, Math.round(p.stats.attack * 0.22), { label: 'THORNS', noReact: true });
        }
      }
    }

    let dmg = Math.max(1, Math.round(rawAmount * (1 - totalDR)));
    const isFireDuelist = game.mode === 'duel' && game.activeBoss && game.activeBoss.isElementalDuelist && game.activeBoss.classId === 'fire';

    if (p.shield > 0) {
      const shieldHit = isFireDuelist ? Math.round(dmg * 1.65) : dmg;
      const absorbed = Math.min(p.shield, shieldHit);
      p.shield -= absorbed;
      dmg = isFireDuelist ? Math.max(0, Math.round((shieldHit - absorbed) / 1.65)) : Math.max(0, dmg - absorbed);
      game.spawnParticles(p.x, p.y, isFireDuelist ? '#ff6b35' : '#ffd166', 6);
      if (dmg <= 0) {
        EC.Audio.play('hit');
        game.addFloatText(p.x, p.y - 24, isFireDuelist ? '🔥 MELTING SHIELD!' : 'ARMORED', isFireDuelist ? '#ff9f1c' : '#ffd166', 12);
        return false;
      }
    }

    p.hp -= dmg;
    p.hitFlash = 0.16;
    p.invulnTimer = game.mode === 'duel' ? 0.08 : 0.28;
    if (game.mode === 'duel' && game.activeBoss && game.activeBoss.isElementalDuelist && game.activeBoss.transformTimer <= 0) {
      game.activeBoss.surge = Math.min(100, (game.activeBoss.surge || 0) + 7);
    }
    EC.Audio.play('hurt');
    game.addShake(6);
    game.spawnParticles(p.x, p.y, '#e63946', 8);
    game.addFloatText(p.x, p.y - 26, `-${dmg}`, '#ff595e', 14);
    // Obsidian Tortoise is immune to knockback!
    if (srcX !== undefined && !(transformed && cid === 'earth')) {
      const ang = Math.atan2(p.y - srcY, p.x - srcX);
      moveWithCollision(p, Math.cos(ang) * 14, Math.sin(ang) * 14, game.world);
    }

    if (p.hp <= 0) {
      p.hp = 0;
      game.onPlayerKO();
    }
    return true;
  }

  return {
    computePlayerStats,
    createPlayer,
    refreshPlayerStats,
    pointHitsWall,
    moveWithCollision,
    performPrimaryAttack,
    performDash,
    triggerEarthBurrowErupt,
    triggerPerfectDodge,
    triggerWaterRiposteCounter,
    fireWaterRiposteFallback,
    performSkillQ,
    performSkillE,
    performEmberSurge,
    addSurge,
    damagePlayer
  };
})();
