// EMBERCREST — Responsive HUD, Live Minimap, Camp Builder, Loadout, Achievements & Touch Controls
window.EC = window.EC || {};

EC.UI = (function () {
  let gameRef = null;
  let modalOpen = false;
  let activeTab = 'camp';
  let confirmReset = false;
  let editingSlotId = null;
  let editingBadge = null;
  let confirmDeleteSlotId = null;
  let newProfileBadge = '🔥';
  let newProfileClass = 'fire';
  let duelDifficulty = 'normal';
  let duelFormat = '1v1';
  let duelAlly3 = null;
  let duelEnemy3 = null;
  let duelNoTeammates5 = false;
  let minimapCanvas = null;
  let minimapCtx = null;
  let minimapTick = 0;

  // Cached DOM references
  const el = {};

  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPlayTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    return `${h}h ${m % 60}m`;
  }

  function formatLastPlayed(ts) {
    if (!ts) return 'Never';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function init(game) {
    gameRef = game;

    // Collect key DOM elements
    [
      'titleOverlay', 'titleSaveInfo', 'btnPlayFrontier', 'btnTitleQuickClash', 'btnTitleSurvival', 'btnTitleDuel', 'btnTitleProfiles',
      'hudLayer', 'hudLevel', 'hudProfile', 'hudXpFill', 'hudHpText', 'hudHpFill', 'hudShieldFill',
      'resWood', 'resIron', 'resShards', 'hudSector', 'hudPendingBadge',
      'bossBarWrap', 'bossName', 'bossTitle', 'bossHpFill', 'bossShieldFill', 'bossHpText',
      'qcBarWrap', 'qcModeTitle', 'qcTimer', 'qcScoreText', 'qcBarPlayer', 'qcBarRival',
      'bannerBox', 'bannerTitle', 'bannerSub', 'enterAreaBtn', 'interactBtn',
      'btnSkillQ', 'btnSkillE', 'btnSkillDash', 'btnSkillR', 'btnSkillAtk',
      'cdQ', 'cdE', 'cdDash', 'surgeFill', 'surgeText', 'qIcon', 'eIcon', 'qName', 'eName',
      'comboDots', 'btnOpenCamp', 'btnHudQuickClash', 'btnOpenSettings',
      'modalBackdrop', 'modalBody', 'modalTitle', 'btnCloseModal',
      'summaryOverlay', 'summaryContent', 'toastContainer',
      'touchLayer', 'stickBase', 'stickKnob',
      'touchAtk', 'touchDash', 'touchQ', 'touchE', 'touchR', 'touchInteract', 'touchEnterArea'
    ].forEach(id => { el[id] = $(id); });
    el.hudTopCenter = document.querySelector('.hud-top-center');

    minimapCanvas = $('minimapCanvas');
    if (minimapCanvas) {
      minimapCtx = minimapCanvas.getContext('2d');
      minimapCtx.imageSmoothingEnabled = false;
    }

    // Bind Title & HUD buttons (prompt Choose Your Element on brand-new unchosen profiles!)
    const withClassCheck = (fn) => () => {
      EC.Audio.play('ui');
      if (!game.save.classChosen) {
        showClassPicker(game, fn);
      } else {
        fn();
      }
    };
    el.btnPlayFrontier.onclick = withClassCheck(() => game.startFrontier());
    el.btnTitleQuickClash.onclick = withClassCheck(() => game.startQuickClash());
    if (el.btnTitleSurvival) {
      el.btnTitleSurvival.onclick = withClassCheck(() => showSurvivalPicker(game));
    }
    if (el.btnTitleDuel) {
      el.btnTitleDuel.onclick = withClassCheck(() => showDuelPicker(game));
    }
    if (el.btnTitleProfiles) {
      el.btnTitleProfiles.onclick = () => { EC.Audio.play('ui'); openModal('profiles'); };
    }
    if (el.hudProfile) {
      el.hudProfile.onclick = () => { EC.Audio.play('ui'); openModal('profiles'); };
    }
    el.btnOpenCamp.onclick = () => { EC.Audio.play('ui'); openModal('camp'); };
    el.btnHudQuickClash.onclick = () => {
      EC.Audio.play('ui');
      if (game.mode === 'sector_arena') game.leaveSectorArena(false);
      else if (game.mode === 'quickclash' || game.mode === 'survival' || game.mode === 'duel') game.returnToCamp();
      else showModeSelector(game);
    };
    el.btnOpenSettings.onclick = () => { EC.Audio.play('ui'); openModal('settings'); };
    el.btnCloseModal.onclick = () => { EC.Audio.play('ui'); closeModal(); };
    el.interactBtn.onclick = () => { EC.Audio.play('ui'); game.handleInteract(); };
    el.enterAreaBtn.onclick = () => {
      if (game.mode === 'frontier') game.enterCurrentArea();
    };

    // Desktop clickable skill bar too
    el.btnSkillQ.onclick = () => EC.Entities.performSkillQ(game);
    el.btnSkillE.onclick = () => EC.Entities.performSkillE(game);
    el.btnSkillDash.onclick = () => EC.Entities.performDash(game, 0, 0);
    el.btnSkillR.onclick = () => EC.Entities.performEmberSurge(game);
    el.btnSkillAtk.onclick = () => EC.Entities.performPrimaryAttack(game);

    // Modal tab buttons
    document.querySelectorAll('.modal-tab').forEach(btn => {
      btn.onclick = () => {
        EC.Audio.play('ui');
        activeTab = btn.dataset.tab;
        confirmReset = false;
        editingSlotId = null;
        confirmDeleteSlotId = null;
        renderModal();
      };
    });

    el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });

    setupTouchControls(game);
    updateTouchVisibility();
    showTitle(game);
  }

  function showTitle(game) {
    el.titleOverlay.classList.remove('hidden');
    el.hudLayer.classList.add('hidden');
    el.touchLayer.classList.add('hidden');

    const s = game.save;
    const slots = EC.Storage.getSlots();
    if (el.btnTitleProfiles) {
      el.btnTitleProfiles.textContent = `👤 PROFILES & SAVES (${slots.length}/${EC.MAX_PROFILE_SLOTS})`;
    }

    const clsDef = EC.getClassDef(s.classId);
    const nameTag = `${s.profileBadge || clsDef.icon} ${(s.profileName || 'Warden 1').toUpperCase()}`;
    const clsTag = `${clsDef.icon} ${clsDef.element.toUpperCase()} (${clsDef.role})`;
    if (game.hasExistingSave || s.stats.playTimeSec > 5) {
      el.btnPlayFrontier.textContent = 'CONTINUE FRONTIER';
      el.titleSaveInfo.textContent = `${nameTag} • ${clsTag} • LV ${s.level} • ${s.claimedBeacons.length}/5 BEACONS • ${formatPlayTime(s.stats.playTimeSec)}`;
      el.titleSaveInfo.classList.remove('hidden');
    } else {
      el.btnPlayFrontier.textContent = 'PLAY FRONTIER';
      el.titleSaveInfo.textContent = s.classChosen ? `${nameTag} • ${clsTag}` : `${nameTag} • CHOOSE YOUR ELEMENT ON START`;
      el.titleSaveInfo.classList.remove('hidden');
    }
  }

  function hideTitle() {
    el.titleOverlay.classList.add('hidden');
    el.hudLayer.classList.remove('hidden');
    updateTouchVisibility();
  }

  function hideSummary() {
    el.summaryOverlay.classList.add('hidden');
  }

  function isModalOpen() { return modalOpen; }

  function openModal(tab = 'camp') {
    const onTitle = gameRef.mode === 'title';
    if (onTitle && tab !== 'profiles' && tab !== 'settings') return;
    activeTab = tab;
    confirmReset = false;
    editingSlotId = null;
    editingBadge = null;
    confirmDeleteSlotId = null;
    modalOpen = true;
    el.modalBackdrop.classList.remove('hidden');
    renderModal();
  }

  function closeModal() {
    modalOpen = false;
    confirmReset = false;
    editingSlotId = null;
    editingBadge = null;
    confirmDeleteSlotId = null;
    el.modalBackdrop.classList.add('hidden');
  }

  function showToast(msg) {
    const div = document.createElement('div');
    div.className = 'toast-item';
    div.textContent = msg;
    el.toastContainer.appendChild(div);
    setTimeout(() => div.classList.add('fade-out'), 3400);
    setTimeout(() => div.remove(), 4000);
  }

  // --- LIVE HUD & MINIMAP UPDATE ---
  function updateHUD(game) {
    if (game.mode === 'title') return;
    const p = game.player;
    const s = game.save;
    if (!p) return;

    // Warden Level, Profile & XP
    el.hudLevel.textContent = `LV ${s.level}`;
    if (el.hudProfile) {
      el.hudProfile.textContent = `${s.profileBadge || '🔥'} ${s.profileName || 'Warden 1'}`;
    }
    const xpNeed = EC.xpForLevel(s.level);
    el.hudXpFill.style.width = `${Math.min(100, (s.xp / xpNeed) * 100)}%`;

    // HP & Shield
    const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
    el.hudHpFill.style.width = `${hpPct}%`;
    const shieldPct = p.shield > 0 ? Math.min(100, (p.shield / p.maxHp) * 100) : 0;
    el.hudShieldFill.style.width = `${shieldPct}%`;
    el.hudHpText.textContent = p.shield > 0 ? `${Math.ceil(p.hp)} (+${Math.ceil(p.shield)}) / ${p.maxHp}` : `${Math.ceil(p.hp)} / ${p.maxHp}`;

    // Resources
    el.resWood.textContent = s.resources.wood;
    el.resIron.textContent = s.resources.iron;
    el.resShards.textContent = s.resources.shards;

    // Sector & Pending Passive Supply Badge
    const inArena = game.mode === 'quickclash' || game.mode === 'sector_arena' || game.mode === 'survival' || game.mode === 'duel';
    if (game.mode === 'quickclash') {
      el.hudSector.textContent = 'QUICK CLASH ARENA';
    } else if (game.mode === 'survival') {
      el.hudSector.textContent = 'ENDLESS SURVIVAL';
    } else if (game.mode === 'duel') {
      const fmt = (game.duel && (game.duel.matchLabel || game.duel.format)) ? (game.duel.matchLabel || game.duel.format).toUpperCase() : '1V1';
      el.hudSector.textContent = `ELEMENTAL SLASH (${fmt})`;
    } else if (game.mode === 'sector_arena' && game.sectorArena) {
      el.hudSector.textContent = `${game.sectorArena.sector.name} ARENA`;
    } else if (game.activeSectorId && game.activeSectorId !== 'camp') {
      el.hudSector.textContent = `${game.currentSectorName} (STATIC)`;
    } else {
      el.hudSector.textContent = game.currentSectorName;
    }
    el.btnOpenCamp.textContent = inArena ? 'KIT' : 'CAMP';
    el.btnHudQuickClash.textContent = inArena ? 'LEAVE' : 'MODES';
    el.btnHudQuickClash.title = game.mode === 'sector_arena'
      ? 'Leave Arena & return to Overworld'
      : (inArena ? 'Return to Hearth Camp' : 'Choose Arena Mode (Quick Clash, Endless Survival, Elemental Slash)');
    const pend = s.pendingHarvest.wood + s.pendingHarvest.iron + s.pendingHarvest.shards;
    if (pend > 0 && game.mode === 'frontier') {
      el.hudPendingBadge.classList.remove('hidden');
      el.hudPendingBadge.textContent = `CAMP SUPPLY READY (+${pend})`;
    } else {
      el.hudPendingBadge.classList.add('hidden');
    }

    // Active Boss Bar (with exact HP / MAXHP & Shield overlay matching player's bar!)
    if (game.activeBoss && !game.activeBoss.dead) {
      const b = game.activeBoss;
      el.bossBarWrap.classList.remove('hidden');
      el.bossName.textContent = b.name;
      if (b.isElementalDuelist) {
        const surgeTag = b.transformTimer > 0 ? `R FORM ${b.transformTimer.toFixed(1)}s` : `⚡${Math.floor(b.surge || 0)}%`;
        const teamLeft = (game.mode === 'duel' && game.duel && game.duel.teamSize > 1)
          ? ` • ${game.enemies.filter(x => !x.dead).length}/${game.duel.teamSize} FOES`
          : '';
        el.bossTitle.textContent = `${b.title} • ${surgeTag}${teamLeft}`;
      } else {
        const baseTitle = b.phase2 ? `${b.title} • PHASE II` : b.title;
        if (game.mode === 'survival') {
          const aliveBosses = game.enemies.filter(x => !x.dead && x.isBoss).length;
          el.bossTitle.textContent = aliveBosses > 1 ? `${baseTitle} • ${aliveBosses} BOSSES LEFT` : baseTitle;
        } else {
          el.bossTitle.textContent = baseTitle;
        }
      }
      el.bossHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      el.bossHpFill.style.background = b.color;
      if (el.bossShieldFill) {
        const shPct = Math.min(100, ((b.shield || 0) / b.maxHp) * 100);
        el.bossShieldFill.style.width = `${shPct}%`;
      }
      if (el.bossHpText) {
        const shTxt = b.shield > 0 ? ` (+${Math.ceil(b.shield)})` : '';
        el.bossHpText.textContent = `${Math.ceil(b.hp)} / ${b.maxHp}${shTxt}`;
      }
    } else {
      el.bossBarWrap.classList.add('hidden');
    }

    // Quick Clash OR Isolated Sector Arena Stage Bar
    el.qcBarWrap.classList.toggle('duel-compact', game.mode === 'duel' && (!game.duel || game.duel.teamSize === 1));
    if (game.mode === 'quickclash' && game.quickClash) {
      const qc = game.quickClash;
      el.qcBarWrap.classList.remove('hidden');
      el.qcModeTitle.textContent = qc.modeName;
      const secs = Math.max(0, Math.ceil(qc.timeLeft));
      const m = Math.floor(secs / 60);
      const ss = String(secs % 60).padStart(2, '0');
      el.qcTimer.textContent = `${m}:${ss}`;

      if (qc.modeId === 'beacon') {
        el.qcScoreText.textContent = `YOU ${Math.round(qc.playerScore)}%  vs  RIVALS ${Math.round(qc.rivalScore)}%`;
        el.qcBarPlayer.style.width = `${qc.playerScore}%`;
        el.qcBarRival.style.width = `${qc.rivalScore}%`;
      } else if (qc.modeId === 'scramble') {
        el.qcScoreText.textContent = `CRATES: YOU ${qc.playerScore}/5  vs  RIVALS ${qc.rivalScore}/5`;
        el.qcBarPlayer.style.width = `${(qc.playerScore / 5) * 100}%`;
        el.qcBarRival.style.width = `${(qc.rivalScore / 5) * 100}%`;
      } else {
        el.qcScoreText.textContent = `ROUND ${qc.round} / ${qc.maxRounds} • KILLS: ${qc.kills}`;
        el.qcBarPlayer.style.width = `${((qc.round - 1) / qc.maxRounds) * 100}%`;
        el.qcBarRival.style.width = '0%';
      }
    } else if (game.mode === 'survival' && game.survival) {
      const sv = game.survival;
      const alive = game.enemies.filter(e => !e.dead).length;
      const secs = Math.floor(sv.elapsed);
      const m = Math.floor(secs / 60);
      const ss = String(secs % 60).padStart(2, '0');
      el.qcBarWrap.classList.remove('hidden');
      el.qcModeTitle.textContent = sv.bossWave
        ? `💀 BOSS WAVE ${sv.wave} • ${(sv.stageName || 'SURVIVAL').toUpperCase()}`
        : `🔥 WAVE ${Math.max(sv.startWave || 1, sv.wave)} • ${(sv.stageName || 'SURVIVAL').toUpperCase()}`;
      el.qcTimer.textContent = `${m}:${ss}`;
      const best = Math.max(s.stats.bestSurvivalWave || 0, sv.wave);
      el.qcScoreText.textContent = sv.wave < (sv.startWave || 1)
        ? `PREPARING STAGE ${sv.startWave || 1}... • BEST: W${best}`
        : `FOES LEFT: ${alive} • KILLS: ${sv.kills} • BEST: W${best}`;
      const pct = sv.waveTotal > 0 ? Math.max(0, Math.min(100, ((sv.waveTotal - alive) / sv.waveTotal) * 100)) : 0;
      el.qcBarPlayer.style.width = `${pct}%`;
      el.qcBarRival.style.width = '0%';
    } else if (game.mode === 'duel' && game.duel) {
      const d = game.duel;
      const secs = Math.floor(d.roundElapsed);
      const m = Math.floor(secs / 60);
      const ss = String(secs % 60).padStart(2, '0');
      const dCfg = (EC.Duel && EC.Duel.DIFFICULTIES && EC.Duel.DIFFICULTIES[d.difficulty]) || { label: 'NORMAL' };
      el.qcBarWrap.classList.remove('hidden');
      el.qcTimer.textContent = `${m}:${ss}`;
      if (d.teamSize > 1) {
        const allyTotal = Math.max(1, (d.allyRoster && d.allyRoster.length) || 1);
        const foeTotal = Math.max(1, (d.enemyRoster && d.enemyRoster.length) || d.teamSize);
        const alliesAlive = (game.player && game.player.hp > 0 ? 1 : 0) + (game.allies ? game.allies.filter(a => !a.dead).length : 0);
        const foesAlive = game.enemies ? game.enemies.filter(e => !e.dead).length : 0;
        const allyIcons = (d.allyStatuses || []).map(st => st.alive ? EC.CLASSES[st.classId].icon : '💀').join('');
        const foeIcons = (d.enemyStatuses || []).map(st => st.alive ? (st.classId ? EC.CLASSES[st.classId].icon : '👑') : '💀').join('');
        el.qcModeTitle.textContent = `⚔️ ${(d.matchLabel || d.format).toUpperCase()} ${d.boLabel} • R${d.round}/${d.maxRounds} • YOU ${d.playerWins}–${d.rivalWins} FOE [${dCfg.label}]`;
        el.qcScoreText.textContent = `${allyIcons} (${alliesAlive}/${allyTotal})  vs  ${foeIcons} (${foesAlive}/${foeTotal})`;
        el.qcBarPlayer.style.width = `${(alliesAlive / allyTotal) * 100}%`;
        el.qcBarRival.style.width = `${(foesAlive / foeTotal) * 100}%`;
      } else {
        const shortName = d.champion.name.replace(/^[^\w]+/, '').split(' ')[0].toUpperCase();
        el.qcModeTitle.textContent = `⚔️ 1V1 ${d.boLabel || 'BO3'} • R${d.round}/${d.maxRounds} • YOU ${d.playerWins}–${d.rivalWins} ${shortName} [${dCfg.label}]`;
      }
    } else if (game.mode === 'sector_arena' && game.sectorArena && !game.activeBoss) {
      const sa = game.sectorArena;
      const alive = game.enemies.filter(e => !e.dead).length;
      el.qcBarWrap.classList.remove('hidden');
      el.qcModeTitle.textContent = `${sa.sector.name} ARENA`;
      el.qcTimer.textContent = `STAGE ${sa.stage}/2`;
      el.qcScoreText.textContent = sa.stage === 1
        ? `DEFEAT SECTOR SQUAD • REMAINING: ${alive}`
        : `CHAMPION APPROACHING...`;
      el.qcBarPlayer.style.width = sa.stage === 1 ? `${Math.max(10, 100 - alive * 22)}%` : '100%';
      el.qcBarRival.style.width = '0%';
    } else {
      el.qcBarWrap.classList.add('hidden');
    }

    // Auto-fade top-center HUD bars when opponent/enemies move into the upper center of the viewport!
    if (el.hudTopCenter && game.viewW > 0 && game.viewH > 0) {
      let occluded = false;
      const cx = game.viewW / 2;
      const checkList = game.enemies || [];
      for (let i = 0; i < checkList.length; i++) {
        const en = checkList[i];
        if (!en || en.dead) continue;
        const sx = en.x - game.camX + cx;
        const sy = en.y - game.camY + game.viewH / 2;
        if (sy > -20 && sy < 175 && Math.abs(sx - cx) < 235) {
          occluded = true;
          break;
        }
      }
      el.hudTopCenter.classList.toggle('hud-ghosted', occluded && !game.banner);
    }

    // Banner overlay
    if (game.banner) {
      el.bannerBox.classList.remove('hidden');
      el.bannerTitle.textContent = game.banner.title;
      el.bannerTitle.style.color = game.banner.color;
      el.bannerSub.textContent = game.banner.subtitle;
      el.bannerBox.style.opacity = Math.min(1, game.banner.life / 0.5);
    } else {
      el.bannerBox.classList.add('hidden');
    }

    // Enter Isolated Arena Button (shown whenever standing in any static sector on the Overworld!)
    if (game.mode === 'frontier' && game.activeSectorId && game.activeSectorId !== 'camp') {
      el.enterAreaBtn.classList.remove('hidden');
      el.enterAreaBtn.classList.remove('engaged');
      el.enterAreaBtn.textContent = `ENTER ${game.currentSectorName} ARENA [F]`;
      if (el.touchEnterArea) {
        el.touchEnterArea.classList.remove('hidden');
        el.touchEnterArea.textContent = `ENTER ${game.currentSectorName.split(' ')[0].toUpperCase()}`;
      }
    } else {
      el.enterAreaBtn.classList.add('hidden');
      if (el.touchEnterArea) el.touchEnterArea.classList.add('hidden');
    }

    // Nearby Interact prompt
    if (game.nearbyInteract && game.mode === 'frontier') {
      el.interactBtn.classList.remove('hidden');
      el.interactBtn.textContent = game.nearbyInteract.label;
      el.touchInteract.classList.remove('hidden');
    } else {
      el.interactBtn.classList.add('hidden');
      el.touchInteract.classList.add('hidden');
    }

    // Action Bar Skills & Cooldowns (tracks active swapped teammate element in Elemental Slash!)
    const activeCid = (p && p.classId) || s.classId;
    const ekit = EC.getElementKit(activeCid);
    const rawQId = s.equippedSkills.q || 'lance';
    const rawEId = s.equippedSkills.e || (activeCid === 'iron' ? 'turret' : 'barrier');
    const effQId = (game.mode === 'duel' && activeCid !== s.classId) ? 'lance' : rawQId;
    const effEId = (game.mode === 'duel' && rawEId === 'turret' && activeCid !== 'iron') ? 'barrier' : rawEId;
    const qSkill = EC.SKILLS[effQId] || EC.SKILLS.lance;
    const eSkill = EC.SKILLS[effEId] || EC.SKILLS.barrier;
    const qDisplayIcon = qSkill.id === 'lance' ? ekit.ballIcon : qSkill.icon;
    const qDisplayName = qSkill.id === 'lance' ? (ekit.ballShort || ekit.ballName) : qSkill.name.split(' ')[0];
    const isElemE = eSkill.id === 'barrier' || (activeCid === 'iron' && eSkill.id === 'turret');
    const eDisplayIcon = isElemE ? ekit.shieldIcon : eSkill.icon;
    const eDisplayName = isElemE ? (ekit.shieldShort || ekit.shieldName.split(' ')[0]) : eSkill.name.split(' ')[0];
    el.qIcon.textContent = qDisplayIcon;
    el.eIcon.textContent = eDisplayIcon;
    el.qName.textContent = qDisplayName;
    el.eName.textContent = eDisplayName;
    if (el.btnSkillQ) el.btnSkillQ.title = `${qSkill.id === 'lance' ? ekit.ballName : qSkill.name} (Q)`;
    if (el.btnSkillE) el.btnSkillE.title = `${isElemE ? ekit.shieldName : eSkill.name} (E)`;
    if (el.btnSkillDash) {
      const dashIco = el.btnSkillDash.querySelector('.skill-ico');
      const dashLbl = el.btnSkillDash.querySelector('.skill-lbl');
      if (dashIco && ekit.dashIcon) dashIco.textContent = ekit.dashIcon;
      if (dashLbl) dashLbl.textContent = ekit.dashShort || ekit.dashName.split(' ')[0];
      el.btnSkillDash.title = `${ekit.dashName} — ${ekit.dashDesc} (Shift / Right Click / K)`;
    }

    setCooldownUI(el.cdQ, el.btnSkillQ, p.cdQ);
    setCooldownUI(el.cdE, el.btnSkillE, p.cdE);
    setCooldownUI(el.cdDash, el.btnSkillDash, p.dashCd);

    // Touch button icon sync
    if (el.touchQ) el.touchQ.textContent = p.cdQ > 0 ? p.cdQ.toFixed(1) : qDisplayIcon;
    if (el.touchE) el.touchE.textContent = p.cdE > 0 ? p.cdE.toFixed(1) : eDisplayIcon;
    if (el.touchDash) el.touchDash.textContent = p.dashCd > 0 ? p.dashCd.toFixed(1) : (ekit.dashIcon || '💨');

    // R Beast Transformation Bar
    const clsDef = EC.getClassDef(activeCid);
    const ultIconEl = el.btnSkillR && el.btnSkillR.querySelector('.skill-ico');
    if (ultIconEl) ultIconEl.textContent = clsDef.ultIcon || '🔥';
    if (el.btnSkillR) el.btnSkillR.title = `${clsDef.ultName} Elemental Form (R) — ${clsDef.ultText}`;
    if (el.touchR) el.touchR.textContent = clsDef.ultIcon || '🔥';
    const isTransformed = p.transformTimer > 0;
    const surgePct = isTransformed ? (p.transformTimer / Math.max(0.1, p.transformDur || p.stats.overdriveDur)) * 100 : p.surge;
    el.surgeFill.style.height = `${Math.min(100, surgePct)}%`;
    el.surgeText.textContent = isTransformed ? `${p.transformTimer.toFixed(1)}s` : `${Math.floor(p.surge)}%`;
    el.btnSkillR.classList.toggle('ready', p.surge >= 100 || isTransformed);
    if (el.touchR) el.touchR.classList.toggle('ready', p.surge >= 100 || isTransformed);

    // Combo step pips
    const dots = el.comboDots.children;
    for (let i = 0; i < 3; i++) {
      dots[i].classList.toggle('lit', p.comboResetTimer > 0 && i < p.comboStep);
    }

    // Minimap (update every 3 frames for zero overhead)
    minimapTick++;
    if (minimapTick % 3 === 0) renderMinimap(game);
  }

  function setCooldownUI(cdEl, btnEl, val) {
    if (val > 0.05) {
      cdEl.textContent = val.toFixed(1);
      cdEl.classList.remove('hidden');
      btnEl.classList.add('on-cd');
    } else {
      cdEl.classList.add('hidden');
      btnEl.classList.remove('on-cd');
    }
  }

  function renderMinimap(game) {
    if (!minimapCtx || !game.world) return;
    const ctx = minimapCtx;
    const W = minimapCanvas.width;
    const H = minimapCanvas.height;
    const w = game.world;
    const sx = W / (w.width * EC.TILE_SIZE);
    const sy = H / (w.height * EC.TILE_SIZE);

    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, W, H);

    if (w.mode === 'frontier') {
      // Soft sector tint quadrants
      ctx.fillStyle = 'rgba(82, 183, 136, 0.24)'; ctx.fillRect(0, H * 0.32, W * 0.5, H * 0.30);
      ctx.fillStyle = 'rgba(72, 202, 228, 0.24)'; ctx.fillRect(W * 0.5, H * 0.32, W * 0.5, H * 0.30);
      ctx.fillStyle = 'rgba(157, 78, 221, 0.24)'; ctx.fillRect(0, H * 0.62, W * 0.5, H * 0.38);
      ctx.fillStyle = 'rgba(247, 127, 0, 0.24)'; ctx.fillRect(W * 0.5, H * 0.62, W * 0.5, H * 0.38);
      ctx.fillStyle = 'rgba(230, 57, 70, 0.28)'; ctx.fillRect(W * 0.28, 0, W * 0.44, H * 0.32);

      // Hearth Camp plaza
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(w.campX * sx - 5, w.campY * sy - 5, 10, 10);

      // Beacons
      for (const b of w.beacons) {
        ctx.fillStyle = b.claimed ? '#ffd166' : b.color;
        ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 4, 0, Math.PI * 2); ctx.fill();
        if (!b.claimed) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Champion Arenas
      for (const a of w.arenas) {
        ctx.strokeStyle = a.defeated ? 'rgba(255,209,102,0.5)' : '#ff4d6d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(a.x * sx - 4, a.y * sy - 4, 8, 8);
      }

      // Unopened Relic Chests (subtle sparkles)
      for (const c of w.relicChests) {
        if (c.opened) continue;
        ctx.fillStyle = '#90e0ef';
        ctx.fillRect(c.x * sx - 1.5, c.y * sy - 1.5, 3, 3);
      }

      // Active Supply Drop
      if (w.supplyDrop && !w.supplyDrop.opened) {
        ctx.fillStyle = '#4cc9f0';
        ctx.beginPath(); ctx.arc(w.supplyDrop.x * sx, w.supplyDrop.y * sy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (w.mode === 'sector_arena' && game.sectorArena) {
      // Isolated Sector Arena radar
      ctx.strokeStyle = game.sectorArena.sector.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.beginPath();
      ctx.arc(w.campX * sx, w.campY * sy, 14, 0, Math.PI * 2);
      ctx.stroke();
    } else if (game.mode === 'survival' && game.survival) {
      ctx.strokeStyle = '#e63946';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      for (const o of (game.survival.orbs || [])) {
        ctx.fillStyle = o.kind === 'heal' ? '#52b788' : '#ffd166';
        ctx.fillRect(o.x * sx - 2.5, o.y * sy - 2.5, 5, 5);
      }
    } else if (game.mode === 'duel' && game.duel) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.beginPath();
      ctx.arc(w.campX * sx, w.campY * sy, 18, 0, Math.PI * 2);
      ctx.stroke();
      if (game.duel.orb) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(game.duel.orb.x * sx - 3, game.duel.orb.y * sy - 3, 6, 6);
      }
    } else if (game.quickClash) {
      // Quick Clash arena radar
      if (game.quickClash.beacon) {
        const b = game.quickClash.beacon;
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 10, 0, Math.PI * 2); ctx.stroke();
      }
      for (const cr of (game.quickClash.crates || [])) {
        if (cr.opened) continue;
        ctx.fillStyle = '#4cc9f0';
        ctx.fillRect(cr.x * sx - 3, cr.y * sy - 3, 6, 6);
      }
    }

    // Enemies
    for (const e of game.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = (game.mode === 'duel' && game.duel && game.duel.teamSize > 1)
        ? '#ff4d6d'
        : (e.isBoss ? '#ffd166' : (e.kind === 'rival' ? '#ff4d6d' : '#e63946'));
      const r = e.isBoss ? 4 : 2;
      ctx.fillRect(e.x * sx - r / 2, e.y * sy - r / 2, r, r);
    }

    // Allies (3v3 / 5v5 Elemental Slash)
    if (game.allies && game.allies.length > 0) {
      ctx.fillStyle = '#4cc9f0';
      for (const a of game.allies) {
        if (a.dead) continue;
        ctx.fillRect(a.x * sx - 2, a.y * sy - 2, 4, 4);
      }
    }

    // Player dot
    if (game.player) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(game.player.x * sx, game.player.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --- CAMP / LOADOUT / RELICS / MASTERY / SETTINGS MODAL ---
  function renderModal() {
    const g = gameRef;
    const s = g.save;

    const onTitle = g.mode === 'title';
    document.querySelectorAll('.modal-tab').forEach(btn => {
      const tab = btn.dataset.tab;
      const hiddenOnTitle = onTitle && tab !== 'profiles' && tab !== 'settings';
      btn.classList.toggle('hidden', hiddenOnTitle);
      btn.classList.toggle('active', tab === activeTab);
    });

    const titles = {
      camp: 'HEARTH CAMP // BASE BUILDING',
      loadout: 'COMBAT KIT // SKILLS & STATS',
      relics: 'ANCIENT RELIC SHRINE',
      mastery: 'FRONTIER MASTERY',
      profiles: 'LOCAL PROFILES & SAVE SLOTS',
      settings: 'SETTINGS & SAVE'
    };
    el.modalTitle.textContent = titles[activeTab] || 'Embercrest';

    let html = '';

    if (activeTab === 'camp') {
      const cls = EC.getClassDef(s.classId);
      const ironNote = (cls.bonus && cls.bonus.buildCostMult < 1) ? `<span style="color:#95d5b2">⚙️ Iron Architect: -20% Costs</span>` : '';
      const resBar = `<div class="modal-res-strip">
        <span>🪵 Wood: <b>${s.resources.wood}</b></span>
        <span>⚙️ Iron: <b>${s.resources.iron}</b></span>
        <span>💎 Shards: <b>${s.resources.shards}</b></span>
        ${ironNote}
        ${g.mode === 'frontier' ? `<button class="btn-mini" id="btnFastTravelCamp">🔥 Recall to Camp</button>` : ''}
      </div>`;
      html += resBar + '<div class="card-grid">';
      for (const b of Object.values(EC.BUILDINGS)) {
        const lv = s.buildings[b.id] || 0;
        const maxed = lv >= b.maxLevel;
        const nextCost = maxed ? null : EC.getBuildingCost(b.id, lv, s);
        const canAfford = nextCost && s.resources.wood >= nextCost.wood && s.resources.iron >= nextCost.iron && s.resources.shards >= nextCost.shards;
        const currentNote = lv > 0 ? b.levelNotes[lv - 1] : 'Not built yet';
        const nextNote = maxed ? 'MAX LEVEL REACHED ★' : `Next: ${b.levelNotes[lv]}`;
        html += `<div class="game-card ${lv > 0 ? 'built' : ''}">
          <div class="card-head">
            <span class="card-icon">${b.icon}</span>
            <div>
              <div class="card-name">${b.name}</div>
              <div class="card-sub">Level ${lv} / ${b.maxLevel}</div>
            </div>
          </div>
          <p class="card-desc">${b.desc}</p>
          <div class="card-note">${currentNote}</div>
          <div class="card-next">${nextNote}</div>
          ${maxed ? `<button class="btn-card maxed" disabled>★ MAXED</button>` : `
            <div class="cost-row">
              <span class="${s.resources.wood >= nextCost.wood ? 'ok' : 'no'}">🪵 ${nextCost.wood}</span>
              <span class="${s.resources.iron >= nextCost.iron ? 'ok' : 'no'}">⚙️ ${nextCost.iron}</span>
              <span class="${s.resources.shards >= nextCost.shards ? 'ok' : 'no'}">💎 ${nextCost.shards}</span>
            </div>
            <button class="btn-card ${canAfford ? 'can' : ''}" data-upgrade="${b.id}" ${canAfford ? '' : 'disabled'}>
              ${lv === 0 ? 'BUILD STRUCTURE' : `UPGRADE TO LV ${lv + 1}`}
            </button>
          `}
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'loadout') {
      const st = EC.Entities.computePlayerStats(s);
      const cls = EC.getClassDef(s.classId);
      const ekit = EC.getElementKit(s.classId);
      // Quick 5-Element Switcher + Instant R Charge for rapid skill testing!
      html += `<div class="profile-panel" style="margin-bottom:12px">
        <div class="section-heading" style="margin-top:0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <span>⚡ QUICK ELEMENT TESTER (FULL KIT UNLOCKED)</span>
          <button class="btn-mini" id="btnTestFillSurge">⚡ Charge R (100%)</button>
        </div>
        <div class="class-mini-grid">
          ${EC.CLASS_ORDER.map(cid => {
            const c = EC.CLASSES[cid];
            return `<button type="button" class="class-mini-btn ${cid === s.classId ? 'selected' : ''}" data-quick-element="${cid}" style="--cls-col:${c.color}">
              <span class="cm-ico">${c.icon}</span>
              <span class="cm-name">${c.element}</span>
              <span class="cm-role">${c.ultIcon} ${c.ultName.split(' ').pop()}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;

      html += `<div class="class-banner" style="border-color:${cls.color}">
        <div class="class-banner-head">
          <span class="class-banner-ico">${cls.icon}</span>
          <div>
            <div class="class-banner-title" style="color:${cls.color}">${cls.name.toUpperCase()} — ${cls.element.toUpperCase()} (${cls.role})</div>
            <div class="class-banner-sub">LMB: <b>${cls.primaryName}</b> • Shift: <b>${ekit.dashIcon} ${ekit.dashName} (${st.dashCd.toFixed(2)}s)</b></div>
            <div class="class-banner-sub">Ultimate [R]: <b>${cls.ultIcon} ${cls.ultName}</b> — ${cls.ultText}</div>
          </div>
        </div>
        <div class="class-banner-passive">${cls.passiveText}</div>
      </div>`;
      html += `<div class="stats-strip">
        <div><span>Max HP</span><b>${st.maxHp}</b></div>
        <div><span>Attack</span><b>${st.attack}</b></div>
        <div><span>Crit</span><b>${Math.round(st.critChance * 100)}%</b></div>
        <div><span>Speed</span><b>${st.speed}</b></div>
        <div><span>Shift CD</span><b>${st.dashCd.toFixed(2)}s</b></div>
        <div><span>DR</span><b>${Math.round(st.dmgReduce * 100)}%</b></div>
      </div>`;

      ['q', 'e'].forEach(slot => {
        html += `<h3 class="section-heading">${slot === 'q' ? '⚡ Offense / Control Skill [Q]' : '🛡️ Tactical Skill [E]'}</h3><div class="card-grid three">`;
        for (const sk of Object.values(EC.SKILLS).filter(x => x.slot === slot)) {
          // For Iron, hide duplicate barrier card if turret already represents Iron's signature E
          if (s.classId === 'iron' && sk.id === 'barrier') continue;
          const unlocked = true; // Full kit unlocked for testing!
          const equipped = s.equippedSkills[slot] === sk.id;
          const isElemQ = sk.id === 'lance';
          const isElemE = sk.id === 'barrier' || (s.classId === 'iron' && sk.id === 'turret');
          const sIcon = isElemQ ? ekit.ballIcon : (isElemE ? ekit.shieldIcon : sk.icon);
          const sName = isElemQ ? ekit.ballName : (isElemE ? ekit.shieldName : sk.name);
          const sDesc = isElemQ ? ekit.ballDesc : (isElemE ? ekit.shieldDesc : sk.desc);
          const sCd = isElemQ ? ekit.ballCd : (isElemE ? ekit.shieldCd : sk.cooldown);
          html += `<div class="game-card ${equipped ? 'equipped' : ''}">
            <div class="card-head">
              <span class="card-icon">${sIcon}</span>
              <div>
                <div class="card-name">${sName}</div>
                <div class="card-sub">Cooldown ${sCd}s</div>
              </div>
            </div>
            <p class="card-desc">${sDesc}</p>
            <button class="btn-card ${equipped ? 'maxed' : 'can'}" data-equip-skill="${sk.id}" data-slot="${slot}">${equipped ? '✓ EQUIPPED' : 'EQUIP SKILL'}</button>
          </div>`;
        }
        html += '</div>';
      });
    } else if (activeTab === 'relics') {
      const slots = s.buildings.shrine || 1;
      html += `<div class="modal-res-strip">
        <span>Active Relic Slots: <b>${s.equippedRelics.length} / ${slots}</b></span>
        <span>Discovered: <b>${s.discoveredRelics.length} / ${EC.RELICS.length}</b></span>
        <span>Upgrade Relic Shrine in Camp to unlock up to 3 slots!</span>
      </div><div class="card-grid">`;

      for (const r of EC.RELICS) {
        const found = s.discoveredRelics.includes(r.id);
        const equipped = s.equippedRelics.includes(r.id);
        const sec = EC.SECTORS.find(x => x.id === r.sector);
        html += `<div class="game-card ${equipped ? 'equipped' : ''} ${found ? '' : 'locked'}">
          <div class="card-head">
            <span class="card-icon">${found ? r.icon : '❓'}</span>
            <div>
              <div class="card-name">${found ? r.name : 'Undiscovered Relic'}</div>
              <div class="card-sub">${sec ? sec.name : 'Embercrest'}</div>
            </div>
          </div>
          <p class="card-desc">${found ? r.desc : `Hidden inside a golden chest somewhere in ${sec ? sec.name : 'the valley'}.`}</p>
          ${found ? `<button class="btn-card ${equipped ? 'maxed' : 'can'}" data-toggle-relic="${r.id}">${equipped ? '✓ ATTUNED (UNEQUIP)' : 'ATTUNE RELIC'}</button>` : ''}
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'mastery') {
      html += `<div class="stats-strip">
        <div><span>Beacons</span><b>${s.claimedBeacons.length} / 5</b></div>
        <div><span>Champions</span><b>${s.defeatedChampions.length} / 5</b></div>
        <div><span>Eliminations</span><b>${s.stats.kills || 0}</b></div>
        <div><span>Perfect Dodges</span><b>${s.stats.perfectDodges || 0}</b></div>
        <div><span>Quick Clashes Won</span><b>${s.stats.quickClashesWon || 0}</b></div>
        <div><span>Best Survival Wave</span><b>W${s.stats.bestSurvivalWave || 0}</b></div>
        <div><span>Elemental Slash Wins</span><b>${s.stats.duelsWon || 0}</b></div>
      </div>`;

      html += `<h3 class="section-heading">👑 Rival Champions</h3><div class="card-grid">`;
      for (const ch of Object.values(EC.CHAMPIONS)) {
        const beaten = s.defeatedChampions.includes(ch.id);
        const sec = EC.SECTORS.find(x => x.id === ch.sector);
        html += `<div class="game-card ${beaten ? 'equipped' : ''}">
          <div class="card-head">
            <span class="card-icon">${beaten ? '🏆' : '⚔️'}</span>
            <div>
              <div class="card-name" style="color:${ch.color}">${ch.name}</div>
              <div class="card-sub">${ch.title} • ${sec.name}</div>
            </div>
          </div>
          <div class="card-note">${beaten ? '✓ DEFEATED — Trophy earned!' : 'Seek their Arena in ' + sec.name}</div>
        </div>`;
      }
      html += `</div><h3 class="section-heading">🏅 Personal Achievements</h3><div class="card-grid">`;
      for (const a of EC.ACHIEVEMENTS) {
        const done = s.achievements.includes(a.id);
        html += `<div class="game-card ${done ? 'equipped' : 'locked'}">
          <div class="card-head">
            <span class="card-icon">${a.icon}</span>
            <div>
              <div class="card-name">${a.name}</div>
              <div class="card-sub">${done ? '✓ UNLOCKED' : 'In Progress'}</div>
            </div>
          </div>
          <p class="card-desc">${a.desc}</p>
          <div class="card-note">Reward: +${a.reward.wood}🪵 +${a.reward.iron}⚙️ +${a.reward.shards}💎</div>
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'profiles') {
      const slots = EC.Storage.getSlots();
      const canAddMore = slots.length < EC.MAX_PROFILE_SLOTS;
      html += `<div class="modal-res-strip">
        <span>Active: <b>${escapeHtml(s.profileBadge || '🔥')} ${escapeHtml(s.profileName || 'Warden 1')}</b> (LV ${s.level})</span>
        <span>Slots: <b>${slots.length} / ${EC.MAX_PROFILE_SLOTS}</b></span>
        <button class="btn-mini" id="btnQuickSaveProfile">💾 Save Now</button>
      </div>`;

      html += '<div class="profile-grid">';
      for (const slot of slots) {
        const isEditing = editingSlotId === slot.id;
        const isConfirmDel = confirmDeleteSlotId === slot.id;
        const activeBadge = isEditing ? (editingBadge || slot.badge) : slot.badge;

        html += `<div class="profile-card ${slot.isActive ? 'active' : ''}">
          <div class="profile-card-head">
            <span class="profile-badge">${escapeHtml(slot.badge)}</span>
            <div class="profile-meta">
              <div class="profile-name-row">
                <span class="profile-name">${escapeHtml(slot.name)}</span>
                ${slot.isActive ? '<span class="profile-active-tag">ACTIVE</span>' : ''}
              </div>
              <div class="profile-sub">${EC.getClassDef(slot.classId).icon} ${EC.getClassDef(slot.classId).name} (${EC.getClassDef(slot.classId).role}) • LV ${slot.level} • ${slot.beacons}/5 Beacons</div>
              <div class="profile-time">⏱ ${formatPlayTime(slot.playTimeSec)} • Saved ${formatLastPlayed(slot.lastPlayedAt)}</div>
            </div>
          </div>`;

        if (isEditing) {
          html += `<div class="profile-edit-box">
            <input type="text" id="inpEditProfileName" class="profile-input" maxlength="20" value="${escapeHtml(slot.name)}" placeholder="Profile name..." />
            <div class="badge-picker" data-badge-target="edit">
              ${EC.PROFILE_BADGES.map(b => `<button type="button" class="badge-opt ${b === activeBadge ? 'selected' : ''}" data-edit-badge="${b}">${b}</button>`).join('')}
            </div>
            <div class="profile-actions">
              <button class="btn-card can" id="btnSaveEditProfile" data-slot-id="${slot.id}">✓ Save</button>
              <button class="btn-card" id="btnCancelEditProfile">Cancel</button>
            </div>
          </div>`;
        } else {
          html += `<div class="profile-actions">
            ${slot.isActive
              ? `<button class="btn-card maxed" disabled>★ ACTIVE</button>`
              : `<button class="btn-card can" data-switch-slot="${slot.id}">▶ LOAD</button>`}
            <button class="btn-card" data-edit-slot="${slot.id}" title="Rename & change badge">✏️ EDIT</button>
            <button class="btn-card" data-dup-slot="${slot.id}" ${canAddMore ? '' : 'disabled'} title="Clone profile as backup">📋 COPY</button>
            <button class="btn-card ${isConfirmDel ? 'danger-confirm' : 'danger'}" data-del-slot="${slot.id}">
              ${isConfirmDel ? '⚠️ CONFIRM' : '🗑️ DEL'}
            </button>
          </div>`;
        }
        html += '</div>';
      }
      html += '</div>';

      if (canAddMore) {
        html += `<div class="profile-panel">
          <div class="section-heading" style="margin-top:0">CREATE NEW PROFILE (CHOOSE FIXED ELEMENT)</div>
          <div class="class-mini-grid">
            ${EC.CLASS_ORDER.map(cid => {
              const c = EC.CLASSES[cid];
              return `<button type="button" class="class-mini-btn ${cid === newProfileClass ? 'selected' : ''}" data-new-class="${cid}" style="--cls-col:${c.color}">
                <span class="cm-ico">${c.icon}</span>
                <span class="cm-name">${c.element}</span>
                <span class="cm-role">${c.role}</span>
              </button>`;
            }).join('')}
          </div>
          <div class="class-mini-desc">${EC.getClassDef(newProfileClass).name}: ${EC.getClassDef(newProfileClass).summary}</div>
          <div class="profile-create-row">
            <input type="text" id="inpNewProfileName" class="profile-input" maxlength="20" placeholder="New Warden name (e.g. TideMaster)" />
            <button class="btn-mini" id="btnCreateProfile">+ CREATE &amp; SWITCH</button>
          </div>
          <div class="badge-picker" data-badge-target="new">
            ${EC.PROFILE_BADGES.map(b => `<button type="button" class="badge-opt ${b === newProfileBadge ? 'selected' : ''}" data-new-badge="${b}">${b}</button>`).join('')}
          </div>
        </div>`;
      }

      html += `<div class="profile-panel">
        <div class="section-heading" style="margin-top:0">BACKUP &amp; TRANSFER (JSON / SAVE CODE)</div>
        <div class="transfer-row">
          <button class="btn-mini" id="btnExportJson">⬇️ Download .JSON Backup</button>
          <button class="btn-mini" id="btnCopySaveCode">📋 Copy Save Code</button>
          <button class="btn-mini" id="btnImportFileTrigger">📂 Import .JSON File</button>
          <input type="file" id="inpImportFile" accept=".json,application/json" class="hidden" />
        </div>
        <textarea id="txtImportCode" class="profile-textarea" rows="3" placeholder="Paste an EC2:... save code or JSON backup here to restore or transfer a profile..."></textarea>
        <div class="transfer-row">
          <button class="btn-card ${canAddMore ? 'can' : ''}" id="btnImportAsNew" ${canAddMore ? '' : 'disabled'}>➕ Import as New Profile</button>
          <button class="btn-card danger" id="btnImportOverwrite">♻️ Overwrite Active Profile</button>
        </div>
      </div>`;
    } else if (activeTab === 'settings') {
      const cfg = s.settings;
      html += `<div class="settings-panel">
        <div class="setting-row">
          <label>Master Volume (<span id="lblMaster">${Math.round(cfg.masterVol * 100)}%</span>)</label>
          <input type="range" id="rngMaster" min="0" max="100" value="${Math.round(cfg.masterVol * 100)}">
        </div>
        <div class="setting-row">
          <label>SFX Volume (<span id="lblSfx">${Math.round(cfg.sfxVol * 100)}%</span>)</label>
          <input type="range" id="rngSfx" min="0" max="100" value="${Math.round(cfg.sfxVol * 100)}">
        </div>
        <div class="setting-row">
          <label>Music Volume (<span id="lblMusic">${Math.round(cfg.musicVol * 100)}%</span>)</label>
          <input type="range" id="rngMusic" min="0" max="100" value="${Math.round(cfg.musicVol * 100)}">
        </div>
        <div class="setting-row">
          <label>Audio Mute</label>
          <button class="btn-mini" id="btnToggleMute">${cfg.muted ? '🔇 Muted' : '🔊 Sound On'}</button>
        </div>
        <div class="setting-row">
          <label>Combat Screen Shake</label>
          <button class="btn-mini" id="btnToggleShake">${cfg.screenShake ? '✓ Enabled' : 'Off'}</button>
        </div>
        <div class="setting-row">
          <label>Mobile Touch Controls</label>
          <button class="btn-mini" id="btnCycleTouch">Mode: ${cfg.touchMode.toUpperCase()}</button>
        </div>
        <div class="settings-actions">
          <button class="btn-primary" id="btnManualSave">💾 Save Progress Now</button>
          ${onTitle ? '' : '<button class="btn-secondary" id="btnSaveAndTitle">🌙 Save &amp; Return to Title</button>'}
          <button class="btn-danger" id="btnResetSave">${confirmReset ? '⚠️ CLICK AGAIN TO CONFIRM RESET' : `🗑️ Reset "${escapeHtml(s.profileName || 'Warden 1')}"`}</button>
        </div>
        <div class="controls-help">
          <b>Controls:</b> WASD / Arrows to Move • Left-Click, Space, or J for 3-Hit Combo • Shift, Right-Click, or K for Perfect Dodge • Q &amp; E for Skills • R for Ember Surge Ultimate • F to Interact • B for Camp &amp; Kit
        </div>
      </div>`;
    }

    el.modalBody.innerHTML = html;
    bindModalHandlers();
  }

  function bindModalHandlers() {
    const g = gameRef;
    const s = g.save;

    const recallBtn = $('btnFastTravelCamp');
    if (recallBtn) {
      recallBtn.onclick = () => {
        EC.Audio.play('beacon');
        g.player.x = g.world.campX;
        g.player.y = g.world.campY + 62;
        g.player.hp = g.player.maxHp;
        if (g.syncActiveSector) g.syncActiveSector(true);
        closeModal();
        g.showBanner('🔥 Returned to Hearth Camp', 'Rested and ready for your next move!', '#ffd166');
      };
    }

    el.modalBody.querySelectorAll('[data-upgrade]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.upgrade;
        const b = EC.BUILDINGS[id];
        const lv = s.buildings[id] || 0;
        const cost = EC.getBuildingCost(id, lv, s);
        if (!cost || s.resources.wood < cost.wood || s.resources.iron < cost.iron || s.resources.shards < cost.shards) return;
        s.resources.wood -= cost.wood;
        s.resources.iron -= cost.iron;
        s.resources.shards -= cost.shards;
        s.buildings[id] = lv + 1;
        s.stats.upgradesBuilt = (s.stats.upgradesBuilt || 0) + 1;
        EC.Entities.refreshPlayerStats(g.player, s, 0.2);
        EC.Audio.play('build');
        const pad = g.world.buildingPads && g.world.buildingPads.find(p => p.id === id);
        if (pad) {
          g.spawnParticles(pad.x, pad.y, '#ffd166', 18);
          g.effects.push({ type: 'ring', x: pad.x, y: pad.y, radius: 14, maxRadius: 72, color: '#ffd166', life: 0.4, maxLife: 0.4 });
        }
        g.checkAchievements();
        EC.Storage.save(s);
        showToast(`🏗️ ${b.name} upgraded to Level ${lv + 1}!`);
        renderModal();
      };
    });

    el.modalBody.querySelectorAll('[data-quick-element]').forEach(btn => {
      btn.onclick = () => {
        const cid = btn.dataset.quickElement;
        if (g.setActiveClass(cid)) {
          EC.Audio.play('beacon');
          const c = EC.getClassDef(cid);
          showToast(`${c.icon} Switched to ${c.name} (${c.element}) — Full kit ready!`);
          renderModal();
        }
      };
    });

    const btnTestFillSurge = $('btnTestFillSurge');
    if (btnTestFillSurge) {
      btnTestFillSurge.onclick = () => {
        if (g.player) {
          g.player.surge = 100;
          g.player.cdQ = 0;
          g.player.cdE = 0;
          g.player.dashCd = 0;
        }
        EC.Audio.play('surge');
        showToast('⚡ R Elemental Form charged to 100%! Press [R] to transform.');
        closeModal();
      };
    }

    el.modalBody.querySelectorAll('[data-equip-skill]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.equipSkill;
        const slot = btn.dataset.slot;
        s.equippedSkills[slot] = id;
        EC.Audio.play('ui');
        EC.Storage.save(s);
        showToast(`⚔️ Equipped ${EC.SKILLS[id].name} on [${slot.toUpperCase()}]`);
        renderModal();
      };
    });

    el.modalBody.querySelectorAll('[data-toggle-relic]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.toggleRelic;
        const idx = s.equippedRelics.indexOf(id);
        const maxSlots = s.buildings.shrine || 1;
        if (idx >= 0) {
          s.equippedRelics.splice(idx, 1);
        } else {
          if (s.equippedRelics.length >= maxSlots) {
            s.equippedRelics.shift(); // cleanly swap oldest slot
          }
          s.equippedRelics.push(id);
        }
        EC.Entities.refreshPlayerStats(g.player, s, 0);
        EC.Audio.play('relic');
        EC.Storage.save(s);
        renderModal();
      };
    });

    // Profiles & Save Slots handlers
    const btnQuickSaveProfile = $('btnQuickSaveProfile');
    if (btnQuickSaveProfile) {
      btnQuickSaveProfile.onclick = () => {
        EC.Storage.save(s);
        EC.Audio.play('pickup');
        showToast(`💾 Saved "${s.profileName}"!`);
        renderModal();
      };
    }

    el.modalBody.querySelectorAll('[data-switch-slot]').forEach(btn => {
      btn.onclick = () => {
        const slotId = btn.dataset.switchSlot;
        const res = g.switchProfile(slotId);
        if (res.ok) {
          EC.Audio.play('beacon');
          showToast(`👤 Switched to ${g.save.profileBadge} ${g.save.profileName}`);
          editingSlotId = null;
          confirmDeleteSlotId = null;
          renderModal();
        } else {
          showToast(`⚠️ ${res.error}`);
        }
      };
    });

    el.modalBody.querySelectorAll('[data-edit-slot]').forEach(btn => {
      btn.onclick = () => {
        const slotId = btn.dataset.editSlot;
        const slot = EC.Storage.getSlots().find(x => x.id === slotId);
        editingSlotId = slotId;
        editingBadge = slot ? slot.badge : '🔥';
        confirmDeleteSlotId = null;
        EC.Audio.play('ui');
        renderModal();
        const inp = $('inpEditProfileName');
        if (inp) { inp.focus(); inp.select(); }
      };
    });

    el.modalBody.querySelectorAll('[data-edit-badge]').forEach(btn => {
      btn.onclick = () => {
        editingBadge = btn.dataset.editBadge;
        el.modalBody.querySelectorAll('[data-edit-badge]').forEach(b => b.classList.toggle('selected', b.dataset.editBadge === editingBadge));
      };
    });

    const btnSaveEdit = $('btnSaveEditProfile');
    if (btnSaveEdit) {
      btnSaveEdit.onclick = () => {
        const slotId = btnSaveEdit.dataset.slotId;
        const name = ($('inpEditProfileName') && $('inpEditProfileName').value) || '';
        const res = g.renameProfile(slotId, name, editingBadge);
        if (res.ok) {
          EC.Audio.play('pickup');
          showToast(`✏️ Updated profile to ${res.badge} ${res.name}`);
        }
        editingSlotId = null;
        editingBadge = null;
        renderModal();
      };
    }
    const btnCancelEdit = $('btnCancelEditProfile');
    if (btnCancelEdit) {
      btnCancelEdit.onclick = () => {
        editingSlotId = null;
        editingBadge = null;
        renderModal();
      };
    }

    el.modalBody.querySelectorAll('[data-dup-slot]').forEach(btn => {
      btn.onclick = () => {
        const res = g.duplicateProfile(btn.dataset.dupSlot);
        if (res.ok) {
          EC.Audio.play('build');
          showToast(`📋 Created backup "${res.save.profileName}"`);
          if (g.mode === 'title') showTitle(g);
          renderModal();
        } else {
          showToast(`⚠️ ${res.error}`);
        }
      };
    });

    el.modalBody.querySelectorAll('[data-del-slot]').forEach(btn => {
      btn.onclick = () => {
        const slotId = btn.dataset.delSlot;
        if (confirmDeleteSlotId !== slotId) {
          confirmDeleteSlotId = slotId;
          EC.Audio.play('ui');
          renderModal();
          return;
        }
        const res = g.deleteProfile(slotId);
        confirmDeleteSlotId = null;
        if (res.ok) {
          EC.Audio.play('ui');
          showToast('🗑️ Profile deleted.');
          if (g.mode === 'title') showTitle(g);
          renderModal();
        }
      };
    });

    el.modalBody.querySelectorAll('[data-new-class]').forEach(btn => {
      btn.onclick = () => {
        newProfileClass = btn.dataset.newClass;
        newProfileBadge = EC.getClassDef(newProfileClass).icon;
        EC.Audio.play('ui');
        renderModal();
      };
    });

    el.modalBody.querySelectorAll('[data-new-badge]').forEach(btn => {
      btn.onclick = () => {
        newProfileBadge = btn.dataset.newBadge;
        el.modalBody.querySelectorAll('[data-new-badge]').forEach(b => b.classList.toggle('selected', b.dataset.newBadge === newProfileBadge));
      };
    });

    const btnCreateProfile = $('btnCreateProfile');
    if (btnCreateProfile) {
      btnCreateProfile.onclick = () => {
        const name = ($('inpNewProfileName') && $('inpNewProfileName').value) || '';
        const res = g.createProfile(name, newProfileBadge, newProfileClass);
        if (res.ok) {
          EC.Audio.play('beacon');
          const c = EC.getClassDef(newProfileClass);
          showToast(`✨ Created ${c.icon} ${c.name} "${res.save.profileName}"`);
          renderModal();
        } else {
          showToast(`⚠️ ${res.error}`);
        }
      };
    }

    const btnExportJson = $('btnExportJson');
    if (btnExportJson) {
      btnExportJson.onclick = () => {
        const exp = EC.Storage.exportSave(s.profileId, s);
        const blob = new Blob([exp.json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = exp.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        EC.Audio.play('pickup');
        showToast(`⬇️ Downloaded ${exp.filename}`);
      };
    }

    const btnCopySaveCode = $('btnCopySaveCode');
    if (btnCopySaveCode) {
      btnCopySaveCode.onclick = async () => {
        const exp = EC.Storage.exportSave(s.profileId, s);
        try {
          await navigator.clipboard.writeText(exp.code);
          EC.Audio.play('pickup');
          showToast('📋 Save code copied to clipboard!');
        } catch (err) {
          const box = $('txtImportCode');
          if (box) {
            box.value = exp.code;
            box.focus();
            box.select();
          }
          showToast('📋 Save code placed in box — press Ctrl+C to copy.');
        }
      };
    }

    const btnImportFileTrigger = $('btnImportFileTrigger');
    const inpImportFile = $('inpImportFile');
    if (btnImportFileTrigger && inpImportFile) {
      btnImportFileTrigger.onclick = () => inpImportFile.click();
      inpImportFile.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const box = $('txtImportCode');
          if (box) box.value = String(reader.result || '');
          showToast(`📂 Loaded ${file.name} — choose Import as New or Overwrite.`);
        };
        reader.readAsText(file);
      };
    }

    const handleImport = (mode) => {
      const raw = ($('txtImportCode') && $('txtImportCode').value) || '';
      const res = g.importProfile(raw, mode);
      if (res.ok) {
        EC.Audio.play('beacon');
        showToast(`✓ Imported ${res.save.profileBadge} ${res.save.profileName} (LV ${res.save.level})!`);
        renderModal();
      } else {
        showToast(`⚠️ ${res.error}`);
      }
    };
    if ($('btnImportAsNew')) $('btnImportAsNew').onclick = () => handleImport('new');
    if ($('btnImportOverwrite')) $('btnImportOverwrite').onclick = () => handleImport('overwrite');

    // Settings inputs
    const rngMaster = $('rngMaster');
    if (rngMaster) {
      rngMaster.oninput = () => {
        s.settings.masterVol = rngMaster.value / 100;
        $('lblMaster').textContent = `${rngMaster.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('rngSfx').oninput = (e) => {
        s.settings.sfxVol = e.target.value / 100;
        $('lblSfx').textContent = `${e.target.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('rngMusic').oninput = (e) => {
        s.settings.musicVol = e.target.value / 100;
        $('lblMusic').textContent = `${e.target.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('btnToggleMute').onclick = () => {
        s.settings.muted = !s.settings.muted;
        EC.Audio.updateSettings(s.settings);
        EC.Storage.save(s);
        renderModal();
      };
      $('btnToggleShake').onclick = () => {
        s.settings.screenShake = !s.settings.screenShake;
        EC.Storage.save(s);
        renderModal();
      };
      $('btnCycleTouch').onclick = () => {
        const order = ['auto', 'on', 'off'];
        s.settings.touchMode = order[(order.indexOf(s.settings.touchMode) + 1) % 3];
        updateTouchVisibility();
        EC.Storage.save(s);
        renderModal();
      };
      $('btnManualSave').onclick = () => {
        EC.Storage.save(s);
        EC.Audio.play('pickup');
        showToast('💾 Progress saved safely!');
      };
      if ($('btnSaveAndTitle')) {
        $('btnSaveAndTitle').onclick = () => {
          EC.Audio.play('ui');
          g.returnToTitleAndSave();
        };
      }
      $('btnResetSave').onclick = () => {
        if (!confirmReset) {
          confirmReset = true;
          renderModal();
          return;
        }
        g.save = EC.Storage.reset(s.profileId);
        g.hasExistingSave = false;
        EC.Audio.updateSettings(g.save.settings);
        closeModal();
        if (g.mode === 'title') {
          showTitle(g);
        } else {
          g.returnToTitleAndSave(true);
        }
        showToast(`Reset "${g.save.profileName}" save data.`);
      };
    }
  }

  function showClassPicker(game, onChosen) {
    el.summaryOverlay.classList.remove('hidden');
    let selected = game.save.classId || 'fire';

    function renderPicker() {
      const cur = EC.getClassDef(selected);
      el.summaryContent.innerHTML = `
        <div class="summary-badge" style="color:${cur.color}">CHOOSE YOUR ELEMENT</div>
        <div class="summary-mode">FIXED STARTING CLASS FOR "${escapeHtml(game.save.profileName || 'Warden 1').toUpperCase()}"</div>
        <div class="class-picker-grid">
          ${EC.CLASS_ORDER.map(cid => {
            const c = EC.CLASSES[cid];
            return `<button type="button" class="class-pick-card ${cid === selected ? 'selected' : ''}" data-pick-class="${cid}" style="--cls-col:${c.color}">
              <div class="cp-ico">${c.icon}</div>
              <div class="cp-el">${c.element.toUpperCase()}</div>
              <div class="cp-role">${c.role}</div>
            </button>`;
          }).join('')}
        </div>
        <div class="class-pick-detail" style="border-color:${cur.color}">
          <div class="cpd-title" style="color:${cur.color}">${cur.icon} ${cur.name.toUpperCase()}</div>
          <p class="cpd-desc">${cur.summary}</p>
          <div class="cpd-line"><b>LMB:</b> ${cur.primaryName} &nbsp;•&nbsp; <b>Shift:</b> ${EC.getElementKit(selected).dashIcon} ${EC.getElementKit(selected).dashName}</div>
          <div class="cpd-line"><b>Q:</b> ${EC.getElementKit(selected).ballIcon} ${EC.getElementKit(selected).ballName} &nbsp;•&nbsp; <b>E:</b> ${EC.getElementKit(selected).shieldIcon} ${EC.getElementKit(selected).shieldName}</div>
          <div class="cpd-line"><b>Ultimate [R]:</b> ${cur.ultIcon} ${cur.ultName} — ${cur.ultText}</div>
        </div>
        <div class="summary-actions">
          <button class="btn-primary" id="btnConfirmClass">LOCK IN ${cur.element.toUpperCase()} &amp; START</button>
          <button class="btn-secondary" id="btnCancelClass">BACK</button>
        </div>
      `;

      el.summaryContent.querySelectorAll('[data-pick-class]').forEach(btn => {
        btn.onclick = () => {
          selected = btn.dataset.pickClass;
          EC.Audio.play('ui');
          renderPicker();
        };
      });
      $('btnConfirmClass').onclick = () => {
        EC.Audio.play('beacon');
        game.setActiveClass(selected);
        hideSummary();
        if (onChosen) onChosen();
      };
      $('btnCancelClass').onclick = () => {
        EC.Audio.play('ui');
        hideSummary();
      };
    }
    renderPicker();
  }

  function flashTransition() {
    const f = $('screenFade');
    if (!f) return;
    f.classList.add('active');
    setTimeout(() => f.classList.remove('active'), 160);
  }

  function showSectorArenaSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">Camp Extractors Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';
    const beaconLine = info.beaconClaimedNow
      ? `<div class="summary-passive">★ ${info.sector.name} Beacon Claimed — Overworld Lanterns Lit!</div>`
      : '';

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.won ? 'win' : 'draw'}">${info.won ? 'SECTOR CLEARED!' : 'ARENA RETREAT'}</div>
      <div class="summary-mode">${info.sector.name.toUpperCase()} ARENA • ${info.championName.toUpperCase()} • ${info.durationSec}S</div>
      <div class="summary-stats">
        <div><span>KILLS</span><b>${info.kills}</b></div>
        <div><span>TIER</span><b>${info.sector.tier}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${beaconLine}
      ${passiveLine}
      <p class="summary-note">All rewards saved. Return to the static overworld or rematch.</p>
      <div class="summary-actions">
        <button class="btn-primary" id="btnRematchArena">REMATCH ${info.sector.name.toUpperCase()} ARENA</button>
        <button class="btn-secondary" id="btnReturnOverworld">RETURN TO OVERWORLD</button>
        <button class="btn-calm" id="btnArenaToCamp">RETURN TO HEARTH CAMP</button>
      </div>
    `;

    $('btnRematchArena').onclick = () => { EC.Audio.play('ui'); game.enterSectorArena(info.sector.id); };
    $('btnReturnOverworld').onclick = () => { EC.Audio.play('ui'); game.leaveSectorArena(false); };
    $('btnArenaToCamp').onclick = () => { EC.Audio.play('ui'); game.leaveSectorArena(true); };
  }

  // --- QUICK CLASH WRAP-UP SCREEN (Healthy Natural Stopping Point) ---
  function showQuickClashSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">🏗️ Camp Extractors & Claimed Turf Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.won ? 'win' : 'draw'}">${info.won ? 'VICTORY!' : 'CLASH COMPLETE'}</div>
      <div class="summary-mode">${info.modeName.toUpperCase()} • ${info.durationSec}S</div>
      <div class="summary-stats">
        <div><span>KILLS</span><b>${info.kills}</b></div>
        <div><span>DODGES</span><b>${info.perfectDodges}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${passiveLine}
      <p class="summary-note">Rewards banked to your Frontier save.</p>
      <div class="summary-actions">
        <button class="btn-primary" id="btnClashAgain">PLAY ANOTHER CLASH</button>
        <button class="btn-secondary" id="btnBackToCamp">RETURN TO HEARTH CAMP</button>
        <button class="btn-calm" id="btnTakeBreak">SAVE &amp; TAKE A BREAK</button>
      </div>
    `;

    $('btnClashAgain').onclick = () => { EC.Audio.play('ui'); game.startQuickClash(); };
    $('btnBackToCamp').onclick = () => { EC.Audio.play('ui'); game.returnToCamp(); };
    $('btnTakeBreak').onclick = () => { EC.Audio.play('ui'); game.returnToTitleAndSave(); };
  }

  // --- IN-GAME ARENA MODE SELECTOR ---
  function showModeSelector(game) {
    const s = game.save;
    el.summaryOverlay.classList.remove('hidden');
    el.summaryContent.innerHTML = `
      <div class="summary-badge win">CHOOSE GAME MODE</div>
      <div class="summary-mode">ALL REWARDS &amp; XP CARRY OVER TO YOUR FRONTIER SAVE</div>
      <div class="mode-picker-grid">
        <button class="mode-choice-card" id="btnPickQuickClash">
          <span class="mode-choice-icon">⚡</span>
          <span class="mode-choice-name">QUICK CLASH</span>
          <span class="mode-choice-desc">2-min rotating arena skirmishes (Beacon, Crates, Showdown).</span>
          <span class="mode-choice-stat">WINS: ${s.stats.quickClashesWon || 0}</span>
        </button>
        <button class="mode-choice-card" id="btnPickSurvival">
          <span class="mode-choice-icon">🔥</span>
          <span class="mode-choice-name">ENDLESS SURVIVAL</span>
          <span class="mode-choice-desc">Infinite escalating horde waves with a Boss every 5 waves.</span>
          <span class="mode-choice-stat">BEST: WAVE ${s.stats.bestSurvivalWave || 0}</span>
        </button>
        <button class="mode-choice-card" id="btnPickDuel">
          <span class="mode-choice-icon">⚔️</span>
          <span class="mode-choice-name">ELEMENTAL SLASH</span>
          <span class="mode-choice-desc">1v1 (BO3), 3v3 (BO5) &amp; 5v5 Full Elements (BO7) with teamplay &amp; tag swap.</span>
          <span class="mode-choice-stat">WINS: ${s.stats.duelsWon || 0} • STREAK: ${s.stats.duelWinStreak || 0}</span>
        </button>
      </div>
      <div class="summary-actions">
        <button class="btn-secondary" id="btnCloseModePicker">CANCEL</button>
      </div>
    `;
    $('btnPickQuickClash').onclick = () => { EC.Audio.play('ui'); game.startQuickClash(); };
    $('btnPickSurvival').onclick = () => { EC.Audio.play('ui'); showSurvivalPicker(game); };
    $('btnPickDuel').onclick = () => { EC.Audio.play('ui'); showDuelPicker(game); };
    $('btnCloseModePicker').onclick = () => { EC.Audio.play('ui'); hideSummary(); };
  }

  // --- ENDLESS SURVIVAL STAGE & WAVE PICKER ---
  function showSurvivalPicker(game, initOpts = {}) {
    el.summaryOverlay.classList.remove('hidden');
    let pickedWave = Math.max(1, Math.min(100, Math.floor(initOpts.startWave || 1)));
    let pickedStage = initOpts.stageId || 'wastes';
    const presets = [1, 5, 10, 60, 70, 80, 90, 100];

    function renderSurvivalPicker() {
      const pv = EC.Survival.wavePreview(pickedWave);
      const stg = EC.Survival.STAGES.find(x => x.id === pickedStage) || EC.Survival.STAGES[0];
      const sizeTag = pv.arenaSize && pv.arenaSize.tier > 0 ? ` • ${pv.arenaSize.label} Arena (${pv.arenaSize.w}×${pv.arenaSize.h})` : '';
      const waveNote = pv.isBoss
        ? `💀 BOSS STAGE ${pv.wave}: ${pv.bossCount > 1 ? `${pv.bossCount} Bosses (${pv.bossName})` : pv.bossName} + ${pv.count - pv.bossCount} minions (${pv.count} total, Tier ${pv.tier})${sizeTag}`
        : `🔥 STAGE ${pv.wave}: ${pv.count} Hostiles incoming (Tier ${pv.tier})${sizeTag}`;

      el.summaryContent.innerHTML = `
        <div class="summary-badge win">🔥 SURVIVAL — SELECT STAGE</div>
        <div class="summary-mode">PICK YOUR STARTING STAGE / WAVE &amp; ARENA • BEST: WAVE ${game.save.stats.bestSurvivalWave || 0}</div>

        <div class="section-heading" style="margin-top:8px">STARTING WAVE / STAGE</div>
        <div class="class-mini-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:10px">
          ${presets.map(w => {
            const pvw = EC.Survival.wavePreview(w);
            const roleTxt = pvw.isBoss
              ? (pvw.bossCount > 1 ? `${pvw.bossCount} BOSS${w === 100 ? ' • 1K' : ''}` : '1 BOSS')
              : `${pvw.count} foes`;
            return `
            <button type="button" class="class-mini-btn ${w === pickedWave ? 'selected' : ''}" data-sv-wave="${w}" style="--cls-col:${w % 5 === 0 ? '#e63946' : '#ff9f1c'}">
              <span class="cm-ico">${w % 5 === 0 ? '💀' : '🔥'}</span>
              <span class="cm-name">Stage ${w}</span>
              <span class="cm-role">${roleTxt}</span>
            </button>
          `;
          }).join('')}
        </div>
        <div class="profile-create-row" style="justify-content:center;margin-bottom:10px">
          <span style="font-size:12px;opacity:.85">Custom Stage (1–100):</span>
          <input type="number" id="inpSvWave" class="profile-input" min="1" max="100" value="${pickedWave}" style="max-width:90px;text-align:center" />
        </div>
        <div class="class-mini-desc" style="margin-bottom:12px;color:${pv.isBoss ? '#ff758f' : '#ffd166'}">${waveNote}</div>

        <div class="section-heading" style="margin-top:0">ARENA BIOME</div>
        <div class="class-mini-grid" style="margin-bottom:10px">
          ${EC.Survival.STAGES.map(st => `
            <button type="button" class="class-mini-btn ${st.id === pickedStage ? 'selected' : ''}" data-sv-stage="${st.id}" style="--cls-col:${st.color}">
              <span class="cm-ico">${st.icon}</span>
              <span class="cm-name">${st.name.split(' ')[0]}</span>
              <span class="cm-role">${st.name.split(' ').slice(1).join(' ')}</span>
            </button>
          `).join('')}
        </div>
        <div class="class-mini-desc" style="margin-bottom:14px">${stg.icon} <b>${stg.name}:</b> ${stg.desc}</div>

        <div class="summary-actions">
          <button class="btn-survival" id="btnStartSelectedSurvival">🔥 START STAGE ${pickedWave}</button>
          <button class="btn-secondary" id="btnCloseSurvivalPicker">BACK</button>
        </div>
      `;

      el.summaryContent.querySelectorAll('[data-sv-wave]').forEach(btn => {
        btn.onclick = () => {
          pickedWave = Number(btn.dataset.svWave) || 1;
          EC.Audio.play('ui');
          renderSurvivalPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-sv-stage]').forEach(btn => {
        btn.onclick = () => {
          pickedStage = btn.dataset.svStage;
          EC.Audio.play('ui');
          renderSurvivalPicker();
        };
      });
      const inp = $('inpSvWave');
      if (inp) {
        inp.onchange = () => {
          pickedWave = Math.max(1, Math.min(100, Math.floor(Number(inp.value) || 1)));
          renderSurvivalPicker();
        };
      }
      $('btnStartSelectedSurvival').onclick = () => {
        const curVal = inp ? Math.max(1, Math.min(100, Math.floor(Number(inp.value) || pickedWave))) : pickedWave;
        EC.Audio.play('beacon');
        game.startSurvival({ startWave: curVal, stageId: pickedStage });
      };
      $('btnCloseSurvivalPicker').onclick = () => {
        EC.Audio.play('ui');
        hideSummary();
      };
    }

    renderSurvivalPicker();
  }

  // --- ELEMENTAL SLASH PICKER (1v1 BO3 • 3v3 BO5 • 5v5 FULL ELEMENTS BO7) ---
  function showDuelPicker(game, initFormat = null) {
    el.summaryOverlay.classList.remove('hidden');
    if (initFormat && EC.Duel.FORMATS && EC.Duel.FORMATS[initFormat]) {
      duelFormat = initFormat;
    }

    function ensure3v3Rosters(myLead) {
      if (!Array.isArray(duelAlly3)) {
        duelAlly3 = EC.Duel.buildDistinctRoster(myLead, 3, true);
      } else if (duelAlly3.length === 0 || duelAlly3[0] !== myLead) {
        // Keep chosen ally count (0, 1, or 2 teammates) while updating the player's lead element
        const prevCount = Math.max(1, Math.min(3, duelAlly3.length));
        const prevOthers = duelAlly3.filter(c => c !== myLead && EC.CLASSES[c]);
        duelAlly3 = [myLead, ...prevOthers].slice(0, prevCount);
      }
      if (!Array.isArray(duelEnemy3) || duelEnemy3.length !== 3) {
        const randLead = EC.CLASS_ORDER[Math.floor(Math.random() * EC.CLASS_ORDER.length)];
        duelEnemy3 = EC.Duel.buildDistinctRoster(randLead, 3, true);
      }
    }

    function renderDuelPicker() {
      const s = game.save;
      const myCls = EC.getClassDef(s.classId);
      const fmt = (EC.Duel.FORMATS && EC.Duel.FORMATS[duelFormat]) || EC.Duel.FORMATS['1v1'];
      const curDiff = EC.Duel.DIFFICULTIES[duelDifficulty] || EC.Duel.DIFFICULTIES.normal;
      ensure3v3Rosters(s.classId);

      const formatButtons = (EC.Duel.FORMAT_ORDER || ['1v1', '3v3', '5v5']).map(fid => {
        const f = EC.Duel.FORMATS[fid];
        return `<button type="button" class="class-mini-btn ${fid === duelFormat ? 'selected' : ''}" data-duel-fmt="${fid}" style="--cls-col:${f.color}">
          <span class="cm-ico">${f.icon}</span>
          <span class="cm-name">${f.label}</span>
          <span class="cm-role">${f.boLabel}${fid === '5v5' ? ' FULL' : ''}</span>
        </button>`;
      }).join('');

      const elemButtons = EC.CLASS_ORDER.map(cid => {
        const c = EC.CLASSES[cid];
        return `<button type="button" class="class-mini-btn ${cid === s.classId ? 'selected' : ''}" data-duel-my-elem="${cid}" style="--cls-col:${c.color}">
          <span class="cm-ico">${c.icon}</span>
          <span class="cm-name">${c.element}</span>
          <span class="cm-role">${cid === s.classId ? 'LEAD' : c.role.split(' ')[0]}</span>
        </button>`;
      }).join('');

      const diffButtons = (EC.Duel.DIFFICULTY_ORDER || ['easy', 'normal', 'hard']).map(did => {
        const dc = EC.Duel.DIFFICULTIES[did];
        return `<button type="button" class="class-mini-btn ${did === duelDifficulty ? 'selected' : ''}" data-duel-diff="${did}" style="--cls-col:${dc.color}">
          <span class="cm-ico">${dc.icon}</span>
          <span class="cm-name">${dc.label}</span>
          <span class="cm-role">${Math.round(dc.reactChance * 100)}% react</span>
        </button>`;
      }).join('');

      let modeBodyHtml = '';
      if (duelFormat === '1v1') {
        const oppElemButtons = EC.CLASS_ORDER.map(cid => {
          const c = EC.CLASSES[cid];
          return `<button type="button" class="class-mini-btn" data-duel-champ="elem_${cid}" style="--cls-col:${c.color}">
            <span class="cm-ico">${c.icon}</span>
            <span class="cm-name">VS ${c.element}</span>
            <span class="cm-role">${c.ultIcon} ${c.ultName.split(' ').pop()}</span>
          </button>`;
        }).join('');
        const cardsHtml = EC.Duel.CHAMPION_IDS.map((id, idx) => {
          const ch = EC.CHAMPIONS[id];
          return `<button class="duel-opp-card" data-duel-champ="${id}">
            <div class="duel-opp-head">
              <span class="duel-opp-name" style="color:${ch.color}">${ch.name}</span>
              <span class="duel-opp-tier">TIER ${idx + 1}</span>
            </div>
            <div class="duel-opp-meta">${ch.title} • ${ch.hp} HP</div>
          </button>`;
        }).join('');
        modeBodyHtml = `
          <div class="section-heading" style="margin-top:0">4. FIGHT AN ELEMENTAL WARDEN (CLICK TO START BO3)</div>
          <div class="class-mini-grid" style="margin-bottom:10px">${oppElemButtons}</div>
          <div class="section-heading" style="margin-top:0">OR DUEL A RIVAL CHAMPION</div>
          <div class="duel-roster-grid">${cardsHtml}</div>
          <div class="summary-actions">
            <button class="btn-duel" id="btnDuelRandomElem">🎲 RANDOM ELEMENTAL 1V1 (${curDiff.label})</button>
            <button class="btn-secondary" id="btnCloseDuelPicker">BACK</button>
          </div>
        `;
      } else if (duelFormat === '3v3') {
        const isSolo3 = duelAlly3.length === 1;
        const matchTag3 = `${duelAlly3.length}V3`;
        const allyPickHtml = EC.CLASS_ORDER.map(cid => {
          const c = EC.CLASSES[cid];
          const isLead = cid === s.classId;
          const picked = duelAlly3.includes(cid);
          return `<button type="button" class="class-mini-btn ${picked ? 'selected' : ''}" data-ally3="${cid}" style="--cls-col:${isLead ? '#ffd166' : '#4cc9f0'};${isLead ? 'opacity:0.95' : ''}">
            <span class="cm-ico">${c.icon}</span>
            <span class="cm-name">${c.element}</span>
            <span class="cm-role">${isLead ? 'YOU' : (picked ? 'ALLY ✓' : 'OFF')}</span>
          </button>`;
        }).join('');
        const enemyPickHtml = EC.CLASS_ORDER.map(cid => {
          const c = EC.CLASSES[cid];
          const picked = duelEnemy3.includes(cid);
          return `<button type="button" class="class-mini-btn ${picked ? 'selected' : ''}" data-enemy3="${cid}" style="--cls-col:#ff4d6d">
            <span class="cm-ico">${c.icon}</span>
            <span class="cm-name">${c.element}</span>
            <span class="cm-role">${picked ? 'FOE' : 'PICK'}</span>
          </button>`;
        }).join('');
        modeBodyHtml = `
          <div class="section-heading" style="margin-top:0">4. YOUR SQUAD (${duelAlly3.map(c => EC.CLASSES[c].icon).join(' ')} • ${duelAlly3.length}/3 — CLICK ALLIES TO TOGGLE ON/OFF)</div>
          <div class="class-mini-grid" style="margin-bottom:8px">${allyPickHtml}</div>
          <div class="section-heading" style="margin-top:0">5. ENEMY SQUAD (${duelEnemy3.map(c => EC.CLASSES[c].icon).join(' ')} — CLICK 3 FOES TO CUSTOMIZE)</div>
          <div class="class-mini-grid" style="margin-bottom:10px">${enemyPickHtml}</div>
          <div class="class-mini-desc" style="margin-bottom:12px;color:${isSolo3 ? '#ffd166' : '#90e0ef'}">${isSolo3
            ? '🧍 <b>1V3 SOLO CHALLENGE (BO5):</b> No teammates — fight all 3 enemy wardens alone for +35% bonus rewards!'
            : `🛡️ <b>${matchTag3} BO5 Squad Clash (First to 3):</b> Team synergy active! If KO'd, you swap into a surviving teammate.`}</div>
          <div class="summary-actions">
            <button class="btn-duel" id="btnStartTeamSlash">${isSolo3 ? '🧍 START 1V3 SOLO (BO5)' : `🛡️ START ${matchTag3} CLASH (BO5)`}</button>
            <button class="btn-primary" id="btnToggleSolo3">${isSolo3 ? '👥 ADD 2 ALLIES' : '🧍 NO TEAMMATES'}</button>
            <button class="btn-secondary" id="btnShuffle3v3">🎲 SHUFFLE</button>
            <button class="btn-secondary" id="btnCloseDuelPicker">BACK</button>
          </div>
        `;
      } else {
        const fullOrder = EC.Duel.buildDistinctRoster(s.classId, 5, false);
        const lineupStr = duelNoTeammates5
          ? `${myCls.icon} ${myCls.element} (SOLO — NO TEAMMATES)`
          : fullOrder.map((c, idx) => `${EC.CLASSES[c].icon} ${EC.CLASSES[c].element}${idx === 0 ? ' (YOU)' : ''}`).join(' • ');
        modeBodyHtml = `
          <div class="section-heading" style="margin-top:0">4. TEAMMATES (${duelNoTeammates5 ? 'SOLO 1V5 CHALLENGE' : 'FULL 5V5 SQUAD'})</div>
          <div class="class-mini-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:10px">
            <button type="button" class="class-mini-btn ${!duelNoTeammates5 ? 'selected' : ''}" data-solo5="0" style="--cls-col:#4cc9f0">
              <span class="cm-ico">🌟</span>
              <span class="cm-name">FULL 5V5 TEAM</span>
              <span class="cm-role">4 AI Allies + Swap</span>
            </button>
            <button type="button" class="class-mini-btn ${duelNoTeammates5 ? 'selected' : ''}" data-solo5="1" style="--cls-col:#ffd166">
              <span class="cm-ico">🧍</span>
              <span class="cm-name">NO TEAMMATES</span>
              <span class="cm-role">1v5 Solo (+35% Loot)</span>
            </button>
          </div>
          <div class="class-mini-desc" style="margin-bottom:10px;color:#ffd166">
            <b>${duelNoTeammates5 ? '🧍 1V5 SOLO CHALLENGE' : '🌟 5V5 FULL ELEMENTS'} (BO7 — FIRST TO 4 WINS)</b><br/>
            <b>YOUR SIDE:</b> ${lineupStr}<br/>
            <b>ENEMY TEAM:</b> 🔥 Fire • 💧 Water • ⛰️ Earth • 🌿 Wood • ⚙️ Iron
          </div>
          <div class="class-mini-desc" style="margin-bottom:14px;color:#b7e4c7">
            ${duelNoTeammates5
              ? 'Ultimate gauntlet: face all 5 Wu Xing wardens completely alone with zero AI teammates (+35% reward bonus).'
              : 'All 5 Wu Xing elements clash at once! Wood Canopy heals allies, Earth Walls shield your team, Fire Scorch melts enemy sustain—and if you fall, you instantly tag-swap into a surviving teammate.'}
          </div>
          <div class="summary-actions">
            <button class="btn-duel" id="btnStartTeamSlash">${duelNoTeammates5 ? '🧍 START 1V5 SOLO (BO7)' : '🌟 START 5V5 FULL ELEMENTS (BO7)'}</button>
            <button class="btn-secondary" id="btnCloseDuelPicker">BACK</button>
          </div>
        `;
      }

      el.summaryContent.innerHTML = `
        <div class="summary-badge win">⚔️ ELEMENTAL SLASH — ${fmt.label} (${fmt.boLabel})</div>
        <div class="summary-mode">${fmt.desc.toUpperCase()} • WINS: ${s.stats.duelsWon || 0} • STREAK: ${s.stats.duelWinStreak || 0}</div>

        <div class="section-heading" style="margin-top:6px">1. FORMAT (1V1 BO3 • 3V3 BO5 • 5V5 BO7)</div>
        <div class="class-mini-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:8px">${formatButtons}</div>

        <div class="section-heading" style="margin-top:0">2. YOUR LEAD ELEMENT (${myCls.icon} ${myCls.element.toUpperCase()})</div>
        <div class="class-mini-grid" style="margin-bottom:8px">${elemButtons}</div>

        <div class="section-heading" style="margin-top:0">3. AI DIFFICULTY (${curDiff.icon} ${curDiff.label} — ${curDiff.desc})</div>
        <div class="class-mini-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:10px">${diffButtons}</div>

        ${modeBodyHtml}
      `;

      el.summaryContent.querySelectorAll('[data-duel-fmt]').forEach(btn => {
        btn.onclick = () => {
          EC.Audio.play('ui');
          duelFormat = btn.dataset.duelFmt;
          renderDuelPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-duel-my-elem]').forEach(btn => {
        btn.onclick = () => {
          EC.Audio.play('ui');
          game.setActiveClass(btn.dataset.duelMyElem);
          renderDuelPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-duel-diff]').forEach(btn => {
        btn.onclick = () => {
          EC.Audio.play('ui');
          duelDifficulty = btn.dataset.duelDiff;
          renderDuelPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-ally3]').forEach(btn => {
        btn.onclick = () => {
          const cid = btn.dataset.ally3;
          if (cid === s.classId) return; // Lead element always stays on your side
          EC.Audio.play('ui');
          if (duelAlly3.includes(cid)) {
            // Toggle OFF so you can run 2v3 or 1v3 (no teammates)!
            duelAlly3 = duelAlly3.filter(c => c !== cid);
          } else if (duelAlly3.length < 3) {
            duelAlly3 = [...duelAlly3, cid];
          } else {
            // Already at 3 -> rotate oldest AI ally out
            duelAlly3 = [s.classId, duelAlly3[2], cid];
          }
          renderDuelPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-solo5]').forEach(btn => {
        btn.onclick = () => {
          EC.Audio.play('ui');
          duelNoTeammates5 = btn.dataset.solo5 === '1';
          renderDuelPicker();
        };
      });
      const btnSolo3 = $('btnToggleSolo3');
      if (btnSolo3) {
        btnSolo3.onclick = () => {
          EC.Audio.play('ui');
          duelAlly3 = duelAlly3.length === 1
            ? EC.Duel.buildDistinctRoster(s.classId, 3, true)
            : [s.classId];
          renderDuelPicker();
        };
      }
      el.summaryContent.querySelectorAll('[data-enemy3]').forEach(btn => {
        btn.onclick = () => {
          const cid = btn.dataset.enemy3;
          EC.Audio.play('ui');
          if (duelEnemy3.includes(cid)) {
            const alt = EC.CLASS_ORDER.find(c => !duelEnemy3.includes(c));
            if (alt) duelEnemy3 = duelEnemy3.map(c => (c === cid ? alt : c));
          } else {
            duelEnemy3 = [duelEnemy3[1], duelEnemy3[2], cid];
          }
          renderDuelPicker();
        };
      });
      el.summaryContent.querySelectorAll('[data-duel-champ]').forEach(btn => {
        btn.onclick = () => {
          EC.Audio.play('beacon');
          game.startDuel({ format: '1v1', championId: btn.dataset.duelChamp, difficulty: duelDifficulty });
        };
      });
      const btnRand = $('btnDuelRandomElem');
      if (btnRand) {
        btnRand.onclick = () => {
          EC.Audio.play('beacon');
          const pick = EC.CLASS_ORDER[Math.floor(Math.random() * EC.CLASS_ORDER.length)];
          game.startDuel({ format: '1v1', championId: `elem_${pick}`, difficulty: duelDifficulty });
        };
      }
      const btnShuf = $('btnShuffle3v3');
      if (btnShuf) {
        btnShuf.onclick = () => {
          EC.Audio.play('ui');
          duelAlly3 = EC.Duel.buildDistinctRoster(s.classId, 3, true);
          const randLead = EC.CLASS_ORDER[Math.floor(Math.random() * EC.CLASS_ORDER.length)];
          duelEnemy3 = EC.Duel.buildDistinctRoster(randLead, 3, true);
          renderDuelPicker();
        };
      }
      const btnStartTeam = $('btnStartTeamSlash');
      if (btnStartTeam) {
        btnStartTeam.onclick = () => {
          EC.Audio.play('beacon');
          if (duelFormat === '5v5') {
            game.startDuel({
              format: '5v5',
              difficulty: duelDifficulty,
              noTeammates: duelNoTeammates5,
              allyRoster: duelNoTeammates5 ? [s.classId] : EC.Duel.buildDistinctRoster(s.classId, 5, false),
              enemyRoster: EC.CLASS_ORDER.slice()
            });
          } else {
            game.startDuel({
              format: '3v3',
              difficulty: duelDifficulty,
              noTeammates: duelAlly3.length === 1,
              allyRoster: duelAlly3.slice(),
              enemyRoster: duelEnemy3.slice()
            });
          }
        };
      }
      $('btnCloseDuelPicker').onclick = () => { EC.Audio.play('ui'); hideSummary(); };
    }

    renderDuelPicker();
  }

  // --- ENDLESS SURVIVAL SUMMARY ---
  function showSurvivalSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">🏗️ Camp Extractors &amp; Claimed Turf Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';
    const recordTag = info.isNewRecord ? ' ★ NEW RECORD!' : '';

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.wave >= 5 ? 'win' : 'draw'}">SURVIVAL COMPLETE</div>
      <div class="summary-mode">REACHED WAVE ${info.wave}${recordTag} • BEST: WAVE ${info.bestWave} • ${info.durationSec}S</div>
      <div class="summary-stats">
        <div><span>WAVE</span><b>${info.wave}</b></div>
        <div><span>KILLS</span><b>${info.kills}</b></div>
        <div><span>DODGES</span><b>${info.perfectDodges}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${passiveLine}
      <p class="summary-note">All loot &amp; XP banked to your Frontier profile.</p>
      <div class="summary-actions">
        <button class="btn-survival" id="btnSurvivalAgain">🔥 RETRY STAGE ${info.startWave || 1}</button>
        <button class="btn-primary" id="btnSurvivalPickStage">🗺️ SELECT STAGE</button>
        <button class="btn-secondary" id="btnSurvivalCamp">RETURN TO HEARTH CAMP</button>
        <button class="btn-calm" id="btnSurvivalTitle">SAVE &amp; RETURN TO TITLE</button>
      </div>
    `;

    $('btnSurvivalAgain').onclick = () => { EC.Audio.play('ui'); game.startSurvival({ startWave: info.startWave || 1, stageId: info.stageId || 'wastes' }); };
    $('btnSurvivalPickStage').onclick = () => { EC.Audio.play('ui'); showSurvivalPicker(game, { startWave: info.startWave || 1, stageId: info.stageId || 'wastes' }); };
    $('btnSurvivalCamp').onclick = () => { EC.Audio.play('ui'); game.returnToCamp(); };
    $('btnSurvivalTitle').onclick = () => { EC.Audio.play('ui'); game.returnToTitleAndSave(); };
  }

  // --- ELEMENTAL SLASH SUMMARY ---
  function showDuelSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">🏗️ Camp Extractors &amp; Claimed Turf Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';

    const diffKey = info.difficulty || duelDifficulty || 'normal';
    const diffCfg = (EC.Duel && EC.Duel.DIFFICULTIES && EC.Duel.DIFFICULTIES[diffKey]) || { label: 'NORMAL' };
    const fmtLabel = (info.matchLabel || info.format || '1v1').toUpperCase();
    const boLabel = info.boLabel || 'BO3';
    const isTeam = (info.teamSize || 1) > 1;
    const matchTitle = isTeam
      ? `${fmtLabel} ${boLabel} [${diffCfg.label}] • SCORE ${info.playerWins} - ${info.rivalWins} • ${info.durationSec}S`
      : `VS ${info.champion.name.toUpperCase()} [${diffCfg.label}] • SCORE ${info.playerWins} - ${info.rivalWins} • ${info.durationSec}S`;

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.won ? 'win' : 'draw'}">${info.won ? `${fmtLabel} VICTORY!` : `${fmtLabel} DEFEATED`}</div>
      <div class="summary-mode">${matchTitle}</div>
      <div class="summary-stats">
        <div><span>ROUNDS (${boLabel})</span><b>${info.playerWins} - ${info.rivalWins}</b></div>
        <div><span>${isTeam ? 'TEAM KOs' : 'DODGES'}</span><b>${isTeam ? (info.teamKills || 0) : info.perfectDodges}</b></div>
        <div><span>${isTeam ? 'TAG SWAPS' : 'STREAK'}</span><b>${isTeam ? (info.swapsUsed || 0) : `${info.winStreak} (BEST ${info.bestStreak})`}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${passiveLine}
      <p class="summary-note">Rewards banked to your Frontier save.</p>
      <div class="summary-actions">
        <button class="btn-duel" id="btnDuelRematch">⚔️ REMATCH ${fmtLabel}</button>
        <button class="btn-primary" id="btnDuelChangeOpp">CHANGE FORMAT / SQUAD</button>
        <button class="btn-secondary" id="btnDuelCamp">RETURN TO HEARTH CAMP</button>
      </div>
    `;

    $('btnDuelRematch').onclick = () => {
      EC.Audio.play('ui');
      game.startDuel(info.matchOpts || { format: info.format || '1v1', championId: info.champion.id, difficulty: diffKey });
    };
    $('btnDuelChangeOpp').onclick = () => { EC.Audio.play('ui'); showDuelPicker(game, info.format || '1v1'); };
    $('btnDuelCamp').onclick = () => { EC.Audio.play('ui'); game.returnToCamp(); };
  }

  // --- RESPONSIVE MOBILE TOUCH CONTROLS ---
  function updateTouchVisibility() {
    if (!gameRef || !el.touchLayer) return;
    if (gameRef.mode === 'title') {
      el.touchLayer.classList.add('hidden');
      return;
    }
    const mode = gameRef.save.settings.touchMode || 'auto';
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    const show = mode === 'on' || (mode === 'auto' && isTouch);
    el.touchLayer.classList.toggle('hidden', !show);
    document.body.classList.toggle('touch-active', show);
  }

  function setupTouchControls(game) {
    let stickPointerId = null;
    const maxR = 46;

    const updateStick = (clientX, clientY) => {
      const rect = el.stickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      game.touch.moveX = dist > 8 ? dx / maxR : 0;
      game.touch.moveY = dist > 8 ? dy / maxR : 0;
      game.touch.active = true;
    };

    el.stickBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      EC.Audio.unlock();
      stickPointerId = e.pointerId;
      el.stickBase.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    el.stickBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });
    const endStick = (e) => {
      if (e.pointerId !== stickPointerId) return;
      stickPointerId = null;
      el.stickKnob.style.transform = 'translate(0px, 0px)';
      game.touch.moveX = 0;
      game.touch.moveY = 0;
    };
    el.stickBase.addEventListener('pointerup', endStick);
    el.stickBase.addEventListener('pointercancel', endStick);

    // Attack hold button
    el.touchAtk.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      game.touch.active = true;
      game.touch.attackHeld = true;
      EC.Entities.performPrimaryAttack(game);
    });
    const stopAtk = () => { game.touch.attackHeld = false; };
    el.touchAtk.addEventListener('pointerup', stopAtk);
    el.touchAtk.addEventListener('pointercancel', stopAtk);

    el.touchDash.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performDash(game, game.touch.moveX, game.touch.moveY);
    });
    el.touchQ.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performSkillQ(game);
    });
    el.touchE.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performSkillE(game);
    });
    el.touchR.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performEmberSurge(game);
    });
    el.touchInteract.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      game.handleInteract();
    });
    if (el.touchEnterArea) {
      el.touchEnterArea.addEventListener('pointerdown', (e) => {
        e.preventDefault(); EC.Audio.unlock();
        if (game.mode === 'frontier') game.enterCurrentArea();
      });
    }
  }

  return {
    init,
    showTitle,
    hideTitle,
    hideSummary,
    isModalOpen,
    openModal,
    closeModal,
    updateHUD,
    updateTouchVisibility,
    showToast,
    flashTransition,
    showSectorArenaSummary,
    showQuickClashSummary,
    showModeSelector,
    showDuelPicker,
    showSurvivalSummary,
    showDuelSummary
  };
})();
