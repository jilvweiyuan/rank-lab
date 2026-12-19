/* RANK//LAB — deterministic season engine. No DOM, no network, no dependencies. */
(function (root) {
  'use strict';

  const CONFIG = Object.freeze({
    playerCount: 2000,
    abilityMinCents: 0,
    abilityMaxCents: 60000,
    // After the ten professionals are chosen from the base ability ranking,
    // each of them receives a flat +10.00 true-ability bonus. A professional
    // who upgrades to 超级职业 receives an additional +5.00 on top of it.
    proAbilityBonusCents: 1000,
    // The top two professionals by base ability each independently roll for
    // 超级职业. A successful roll upgrades their badge, keeps the professional
    // form / qualification rules, and adds +5.00 to their true ability
    // (so a 超级职业 has base +10.00 professional +5.00 super-pro = +15.00).
    superProChancePct: 20,
    superProAbilityBonusCents: 500,
    // 绝活英雄 ownership is fixed for the original cast after roles are known.
    // Every NON-professional in ability ranks 1–100 independently owns one at
    // 10%; ranks 101–1000 independently own one at 1%; lower ranks cannot own
    // one. The brackets do not overlap. Smurfs inherit their main's ownership
    // and boosted appearances use the booster's ownership.
    heroOwnerTopRankMax: 100,
    heroOwnerTopChancePct: 10,
    heroOwnerNextRankMax: 1000,
    heroOwnerNextChancePct: 1,
    // Each appearance by the actual performer (booster on a covered
    // appearance) has a 90% chance to receive an owned 绝活英雄. On receipt
    // that player's match ability rises by 5.00 and individual performance
    // rises by 5.00. Mismatch is judged INSIDE the player's own team: compare
    // the recipient's match ability (after hero +5.00, before the random form
    // roll) with each of the four teammates. If ANY teammate is noticeably
    // lower OR noticeably higher — an absolute gap of at least
    // heroMismatchAbilityGapCents — the recipient independently rolls 50%
    // for a mismatch. Each successful mismatch subtracts 4.00 from the
    // recipient's team total. The opponent's ability total is irrelevant.
    heroAcquireChancePct: 90,
    heroBonusCents: 500,
    heroMismatchAbilityGapCents: 5000,
    heroMismatchChancePct: 50,
    heroMismatchPenaltyCents: 400,
    // Per-appearance 开麦指挥. The rank brackets and trigger chances are
    // unchanged. A success adds a one-off team-total bonus to the squad:
    // +8.00 for the top bracket, +4.00 for the next bracket. It is NOT added
    // to individual performance. If several calls succeed for the same team
    // in one match, only the highest tier applies once (top beats next);
    // the two teams resolve their calls independently.
    commandTopAbilityRankMax: 100,
    commandTopChancePct: 10,
    commandTopBonusCents: 800,
    commandNextAbilityRankMax: 1000,
    commandNextChancePct: 1,
    commandNextBonusCents: 400,
    // Every player needs ten placement games before a tier appears. The
    // opening stage has ten rounds for ordinary players only: all 1,980 play
    // the first five rounds, then just the 1,000 randomly drawn ordinary
    // players play rounds six through ten. Professionals and streamers sit out
    // the complete opening stage.
    // `placementGames` is the five-game point where negative LP is reset; it
    // is not the number of games required to become placed.
    placementGames: 5,
    placementLongGames: 10,
    placementLongCount: 1000,
    placementCycles: 10,
    // Rounds 1–5: 1,980 ordinary players -> 198 matches × 5 = 990.
    // Rounds 6–10: the drawn 1,000 ordinary players -> 100 matches × 5 = 500.
    placementMatches: 1490,
    officialRounds: 30000,
    // Official matchmaking first draws one contiguous block of this many
    // composite-ranked players, then uniformly samples ten of them.
    officialWindowSize: 20,
    formMin: -10,
    formMax: 10,
    // Professionals keep their +10.00 true-ability bonus. Their per-match
    // random form swing is asymmetric: −3 to +10 (14 equally likely integers),
    // while everyone else remains at −10 to +10.
    proFormMin: -3,
    proFormMax: 10,
    mmrStep: 1,
    // Once a player has completed placements, a major-tier promotion resets
    // their hidden score to zero. Below Master each major tier is four 100-LP
    // divisions (400 LP); reaching the 2,800 Master gate is the last LP step.
    // Crossing the Diamond / Master boundary resets in BOTH directions and
    // counts once, even when the upward crossing lands in a top-ten seat.
    // Once at 2,800+, movement among 大师 / 宗师 / 王者 (awarded by live seats)
    // never resets: those changes do not cross the static LP tier index.
    majorTierLpStep: 400,
    masterLp: 2800,
    // The first promotion into Diamond (2,400) and the first promotion into
    // Master (2,800) are gated by a best-of-three challenge. The match that
    // would first cross either gate has its LP and MMR gains held. The next
    // official appearances are challenge games: LP and MMR are frozen, and a
    // passing player receives the held gains after winning two of at most
    // three games. A failed challenge discards the held gains. A gate that has
    // already been passed is not challenged again if the player demotes and
    // later returns.
    promotionGateDiamondLp: 2400,
    promotionGateMasterLp: 2800,
    promotionSeriesWinsNeeded: 2,
    promotionSeriesLossesNeeded: 2,
    promotionSeriesMaxGames: 3,
    // Apex seats count the whole live LP ladder. 王者 is seats 1–5 and 宗师
    // is seats 6–15; any other player at or above 2,800 LP is 大师.
    apexChallengerSeats: 5,
    apexGrandmasterSeats: 15,
    // Placed official games use 15 below Master. A player who is already
    // placed at Master or above BEFORE the match uses 25. MMR is still ±1:
    //   win  += base + updatedMMR
    //   loss −= max(0, base − updatedMMR)
    placedLpBase: 15,
    masterPlusLpBase: 25,
    // Composite = LP + sign(MMR) × MMR² × 10. Positive hidden scores add the
    // squared bonus, negative hidden scores subtract it, zero adds nothing.
    compositeMmrScale: 10,
    carryThresholdPct: 115,
    // A 对局记录 may show the 炸鱼 mark only when that account is its team's
    // best performer OR its individual performance is at least this percentage
    // of the team's five-player performance mean. This is a display predicate
    // only; it never changes a score, award or the result of a match.
    fishHighlightThresholdPct: 115,
    // After both teams have received their normal result settlement, the
    // winning side's MVP and the losing side's SVP each receive this flat
    // extra LP. The bonus applies in both stages and never changes MMR or the
    // number of games played.
    mvpSvpLpBonus: 10,
    // ── Late-season plot twist: smurfs (炸鱼) and boosting (代练) ──────────
    // The second half of the official season starts at this official round.
    // The midpoint snapshot is taken after the previous round is fully settled.
    latePhaseStartRound: 15001,
    // Smurf debuts and the first game of a boost are scheduled uniformly in
    // [latePhaseStartRound, latePhaseLatestStartRound], always in the second half.
    latePhaseLatestStartRound: 24000,
    // Each eligible main account (professional / streamer, or a placed account
    // at 2,800+ LP at the midpoint) independently rolls once for each event.
    // Integer percentages keep the experiment exactly reproducible. A selected
    // booster draws 1–3 candidate orders together, so several jobs can run at once.
    lateSmurfChancePct: 35,
    lateBoostChancePct: 50,
    boostOrdersPerBoosterMin: 1,
    boostOrdersPerBoosterMax: 3,
    // A boost covers the target account's NEXT N official appearances (not N
    // calendar rounds); each order draws its own N uniformly from 10–30. All
    // candidate orders of one booster share a start round. Each order is
    // checked against the acceptance tier immediately before that round: a
    // Master / Grandmaster / Challenger target is declined, never boosted. A
    // below-Master order is accepted and remains active for its N covered
    // appearances even if the target later climbs to Master.
    // Each boosted appearance uses the booster's true ability and form
    // distribution; the account itself keeps its LP, MMR, placement progress,
    // role and result.
    boostDurationGamesMin: 10,
    boostDurationGamesMax: 30,
    // UI-only: the season is identical regardless of how many players are
    // tracked. The picker accepts between one and this many initial accounts.
    maxTrackedPlayers: 5
  });

  // Master is earned at 2,800 LP. The two apex tiers sit above that line:
  // ranks 1–5 are 王者 and ranks 6–15 are 宗师, both during play and at the
  // final whistle. Seats are recalculated after every match. Any other
  // player at or above the gate is 大师.
  const TIER_DEFS = Object.freeze([
    { key: 'iron', name: '黑铁', color: '#9aa7b8' },
    { key: 'bronze', name: '黄铜', color: '#c98a5a' },
    { key: 'silver', name: '白银', color: '#cbd8e6' },
    { key: 'gold', name: '黄金', color: '#f5c451' },
    { key: 'platinum', name: '铂金', color: '#61d7d0' },
    { key: 'emerald', name: '翡翠', color: '#55d58b' },
    { key: 'diamond', name: '钻石', color: '#83b9ff' },
    { key: 'master', name: '大师', color: '#b28cff' },
    { key: 'grandmaster', name: '宗师', color: '#ff7786' },
    { key: 'challenger', name: '王者', color: '#ffd36e' }
  ]);
  const TIER_BY_KEY = Object.fromEntries(TIER_DEFS.map(t => [t.key, t]));
  const LP_TIERS = ['iron', 'bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond'];
  const PROMOTION_GATES = Object.freeze([
    { key: 'diamond', name: '钻石', lp: CONFIG.promotionGateDiamondLp },
    { key: 'master', name: '大师', lp: CONFIG.promotionGateMasterLp }
  ]);
  const TRACKED_BADGE_DEFS = Object.freeze({
    mvp: { label: 'MVP' },
    svp: { label: 'SVP' },
    effort: { label: '尽力局' },
    godlike: { label: '超神局' },
    carried: { label: '躺赢局' },
    liability: { label: '坑输局' },
    carry: { label: 'Carry局' }
  });
  const ROLE_DEFS = Object.freeze({
    superpro: {
      label: '超级职业',
      shortLabel: '超级职业',
      hint: '超级职业：初始职业第一、第二各自以 20% 掷骰，命中后职业标升级为超级职业；在职业 +10.00 基础上额外 +5.00 能力（合计 +15.00），并继续使用职业波动'
    },
    pro: {
      label: '职业选手',
      shortLabel: '职业',
      hint: '职业选手：初始真实能力值排名前 10 并带 +10.00 加成；职业大号的炸鱼小号继承该标志与 −3 ～ +10 波动。职业第一、第二可能升级为超级职业，升级后再额外 +5.00 能力'
    },
    streamer: {
      label: '主播',
      shortLabel: '主播',
      hint: '主播：初始从基础能力值第 11–30 名中随机选出 10 人；主播大号的炸鱼小号继承该标志'
    }
  });

  /** Both professional marks use the professional form distribution. */
  function isProRole(role) {
    return role === 'pro' || role === 'superpro';
  }

  /** Chance that an ability bracket contributes the team-wide command buff. */
  function commandChanceForRank(rank) {
    if (!Number.isInteger(rank)) return 0;
    if (rank <= CONFIG.commandTopAbilityRankMax) return CONFIG.commandTopChancePct;
    if (rank <= CONFIG.commandNextAbilityRankMax) return CONFIG.commandNextChancePct;
    return 0;
  }

  function freshPromotionPassed() {
    return { diamond: false, master: false };
  }

  function promotionGateByKey(key) {
    return PROMOTION_GATES.find(gate => gate.key === key) || null;
  }

  /**
   * Snapshot carried on the event entry. The global series ledger has the
   * complete history; this compact record is enough for the live match card
   * and the tracking log to show why LP / MMR did or did not move.
   */
  function promotionEntryMeta(series, status, game) {
    return {
      seriesId: series.id,
      gate: series.gate,
      gateName: series.gateName,
      targetLp: series.targetLp,
      status,
      game: game === undefined ? null : game,
      wins: series.wins,
      losses: series.losses,
      heldLpDelta: series.heldLpDelta,
      heldMmrDelta: series.heldMmrDelta,
      frozen: true
    };
  }

  /** Entering/getting placed in Diamond or above counts as having passed the gate. */
  function markPlacementPromotionGates(player) {
    if (!player || !player.placed) return;
    if (!player.promotionPassed) player.promotionPassed = freshPromotionPassed();
    if (player.lp >= CONFIG.promotionGateDiamondLp) player.promotionPassed.diamond = true;
    if (player.lp >= CONFIG.promotionGateMasterLp) player.promotionPassed.master = true;
  }

  /**
   * Highest not-yet-passed gate crossed by this match's provisional LP.
   * A large single-match jump uses one series for the highest gate it reaches,
   * and success marks every lower gate passed as well. In normal play a win
   * only crosses one gate because its LP delta is much smaller than 400.
   */
  function crossedPromotionGate(before, afterLp) {
    if (!before.placed) return null;
    for (let i = PROMOTION_GATES.length - 1; i >= 0; i -= 1) {
      const gate = PROMOTION_GATES[i];
      if (before.promotionPassed && before.promotionPassed[gate.key]) continue;
      if (before.lp < gate.lp && afterLp >= gate.lp) return gate;
    }
    return null;
  }

  /** Fixed ownership chance for an eligible non-professional original. */
  function heroOwnershipChanceForRank(rank) {
    if (!Number.isInteger(rank) || rank < 1) return 0;
    if (rank <= CONFIG.heroOwnerTopRankMax) return CONFIG.heroOwnerTopChancePct;
    if (rank <= CONFIG.heroOwnerNextRankMax) return CONFIG.heroOwnerNextChancePct;
    return 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(array, rng) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function rngInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function compareComposite(a, b) {
    return (b.comp - a.comp) || (b.lp - a.lp) || (a.id - b.id);
  }

  /** Live LP ladder order, identical to the final leaderboard tie-breaks. */
  function compareLp(a, b) {
    return (b.lp - a.lp) || (b.mmr - a.mmr) || (a.id - b.id);
  }

  /** League points + the signed square of the hidden score (× 10). */
  function compositeScore(lp, mmr) {
    return lp + Math.sign(mmr) * mmr * mmr * CONFIG.compositeMmrScale;
  }

  function signed(n) {
    return n >= 0 ? `+${n}` : `${n}`;
  }

  function pearson(xs, ys) {
    const n = xs.length;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i += 1) { mx += xs[i]; my += ys[i]; }
    mx /= n; my /= n;
    let cov = 0; let vx = 0; let vy = 0;
    for (let i = 0; i < n; i += 1) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      cov += dx * dy; vx += dx * dx; vy += dy * dy;
    }
    return cov / Math.sqrt(vx * vy);
  }

  /** Ranks with mid-ranks for ties, used for rank correlations. */
  function averageRanks(values) {
    const order = values.map((_, i) => i).sort((a, b) => (values[a] - values[b]) || (a - b));
    const ranks = new Array(values.length);
    let i = 0;
    while (i < order.length) {
      let j = i + 1;
      while (j < order.length && values[order[j]] === values[order[i]]) j += 1;
      const rank = (i + j + 1) / 2;
      for (let k = i; k < j; k += 1) ranks[order[k]] = rank;
      i = j;
    }
    return ranks;
  }

  /**
   * Ordinal level of the displayed final tier. Below Master each 100-LP step
   * is one level (0 = 黑铁 4 … 27 = 钻石 1). Master+ collapses to the three
   * displayed titles: 28 = 大师, 29 = 宗师, 30 = 王者. This intentionally uses
   * the badge the player sees, not raw LP above the Master line.
   */
  function tierLevel(player) {
    // A player who has not reached the ten-game placement target has no
    // visible tier yet, so they cannot contribute a tier level.
    if (player.placed === false) return null;
    if (player.lp < CONFIG.masterLp) return Math.floor(Math.max(0, player.lp) / 100);
    const key = finalTier(player).key;
    if (key === 'challenger') return 30;
    if (key === 'grandmaster') return 29;
    return 28;
  }

  /**
   * Tier Reliability Index (0–100). It asks how well the displayed final tier
   * matches fixed true ability (players still unplaced after the shortened
   * official season have no displayed tier and are excluded):
   *   60% pair agreement — among pairs with different tier levels, the higher
   *       tier has the higher ability;
   *   25% Spearman rank correlation — full ordering agreement, ties in tier
   *       use mid-ranks;
   *   15% elite hit rate — the true-ability top 20 who also finish top 20.
   * The weighted terms make the score approach 100 when ability and tier agree
   * and 0 when they do not. It is an agreement index, not a causal claim.
   */
  function computeReliability(players) {
    const ranked = players.filter(p => p.placed !== false);
    const n = ranked.length;
    const levels = ranked.map(tierLevel);
    const abilities = ranked.map(p => p.abilityCents);
    const spearman = pearson(averageRanks(levels), averageRanks(abilities));
    let concordant = 0;
    let discordant = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        if (levels[i] === levels[j]) continue;
        const higher = levels[i] > levels[j] ? i : j;
        const lower = higher === i ? j : i;
        if (abilities[higher] > abilities[lower]) concordant += 1;
        else discordant += 1;
      }
    }
    const comparable = concordant + discordant;
    const pairAgreement = comparable ? concordant / comparable : 0.5;
    const eliteTotal = Math.min(20, n);
    const eliteHits = ranked.filter(p => p.abilityRank <= eliteTotal && p.finalRank <= eliteTotal).length;
    const eliteHitRate = eliteTotal ? eliteHits / eliteTotal : 0;
    const clampedSpearman = Math.max(0, Math.min(1, spearman));
    const score = 100 * (0.60 * pairAgreement + 0.25 * clampedSpearman + 0.15 * eliteHitRate);
    const band = score >= 90 ? '高度匹配' : score >= 75 ? '较高匹配' : score >= 60 ? '一般匹配' : '匹配偏低';
    return {
      score,
      band,
      spearman,
      pairAgreement,
      concordant,
      discordant,
      comparable,
      eliteHits,
      eliteTotal,
      eliteHitRate,
      weights: { pairAgreement: 0.60, spearman: 0.25, eliteHitRate: 0.15 }
    };
  }

  /**
   * Split ten players (already sorted by composite) into two teams.
   * Brute force C(9,4)=126 candidate partitions. The highest-composite player
   * is pinned to team A. We minimise |sum(A)-sum(B)|; among equally close
   * partitions we prefer a slightly heavier team A (the side with the highest
   * composite player), as required by the brief.
   */
  function bestSplit(ten) {
    const top = ten[0];
    const rest = ten.slice(1);
    const total = ten.reduce((sum, p) => sum + p.comp, 0);
    let best = null;
    const chosen = [];

    function consider() {
      let sumA = top.comp;
      for (let i = 0; i < chosen.length; i += 1) sumA += rest[chosen[i]].comp;
      const diff = sumA * 2 - total;
      const distance = Math.abs(diff);
      const signPenalty = diff < 0 ? 1 : 0;
      if (!best || distance < best.distance || (distance === best.distance && signPenalty < best.signPenalty)) {
        best = { distance, signPenalty, diff, chosen: chosen.slice() };
      }
    }

    function rec(start) {
      if (chosen.length === 4) { consider(); return; }
      for (let i = start; i < rest.length; i += 1) {
        // Prune branches that cannot possibly yield four picks.
        if (rest.length - i < 4 - chosen.length) break;
        chosen.push(i);
        rec(i + 1);
        chosen.pop();
      }
    }
    rec(0);

    const picked = new Set(best.chosen);
    const A = [top];
    const B = [];
    for (let i = 0; i < rest.length; i += 1) {
      if (picked.has(i)) A.push(rest[i]); else B.push(rest[i]);
    }
    return { A, B, diff: best.diff };
  }

  /**
   * Apply the normal win/loss settlement of one completed match to a player.
   * The same pure transition is used while generating the season and while
   * replaying it. The separate MVP / SVP flat bonus is added afterwards by
   * applyPerformanceBonus, so settlePlayer itself only applies the base rules.
   *
   * Placement scoring (updated MMR is used):
   *   win  +50 + MMR × 50
   *   loss −(50 − MMR × 50), i.e. the literal "minus (50 − MMR × 50)".
   * This follows the formula literally, including the sign produced by
   * subtracting a parenthesised amount when MMR is high enough.
   *
   * Players with a ten-game target who are still unplaced when the official
   * stage begins keep the placement formula on their remaining placement
   * appearances. Those appearances happen in official rounds. Because every
   * official-stage loss is forbidden from adding LP, a positive raw placement
   * delta is clipped to zero. Once games reach the player's target, the
   * player becomes placed and negative LP is floored at zero.
   *
   * Placed official scoring (updated MMR is used):
   *   below Master before the match: base = 15
   *   Master or above before the match: base = 25
   *   win  +base + MMR
   *   loss −max(0, base − MMR)
   * "Master or above" is the visible static LP gate before this match. The
   * player who wins the crossing match from below 2,800 still gets base 15;
   * the new rank applies from their next match. LP is never negative for a
   * placed player. Losses whose raw base delta would be positive are clamped
   * to zero, exactly as before.
   * This is only the base transition: MMR always steps ±1 here. After the
   * award is added, applyPerformanceBonus runs the major-tier boundary check.
   * Upward major-tier changes reset MMR. A drop from Master+ to Diamond (or
   * below) also resets and counts one; seat changes inside Master+ never do.
   */
  function settlePlayer(p, won, isPlacement) {
    const masterPlusBefore = Boolean(p.placed) && p.lp >= CONFIG.masterLp;
    p.mmr += won ? CONFIG.mmrStep : -CONFIG.mmrStep;
    // Count every match appearance, including official matches after placement.
    p.games += 1;
    if (isPlacement || !p.placed) {
      if (won) {
        p.lp += 50 + p.mmr * 50;
      } else {
        const rawDelta = -(50 - p.mmr * 50);
        p.lp += isPlacement ? rawDelta : Math.min(0, rawDelta);
      }
      // Finish the opening five-game block at a non-negative LP, including
      // for ten-game players who are still unplaced. Official appearances
      // also floor at zero on every match; combined with clipping positive
      // loss deltas this guarantees an official-stage loss never raises LP.
      if (!isPlacement || p.games >= CONFIG.placementGames) p.lp = Math.max(0, p.lp);
      if (p.games >= p.placementTarget) {
        p.placed = true;
        p.lp = Math.max(0, p.lp);
      }
    } else {
      const base = masterPlusBefore ? CONFIG.masterPlusLpBase : CONFIG.placedLpBase;
      if (won) {
        p.lp += base + p.mmr;
      } else {
        p.lp -= Math.max(0, base - p.mmr);
      }
      p.lp = Math.max(0, p.lp);
    }
    p.comp = compositeScore(p.lp, p.mmr);
    return p;
  }

  /**
   * MVP and SVP of a completed match, using the same tie-break as the tracked
   * match log: better performance, then higher true ability, then lower ID.
   */
  function matchAwardIds(ev, players) {
    const abilityOf = entry => entry.matchAbilityCents !== undefined
      ? entry.matchAbilityCents
      : (entry.effectiveAbilityCents === undefined
        ? players[entry.id - 1].abilityCents
        : entry.effectiveAbilityCents);
    const best = side => [...ev[side]].sort((a, b) => (b.performanceCents - a.performanceCents)
      || (abilityOf(b) - abilityOf(a))
      || (a.id - b.id))[0].id;
    return {
      mvpId: best(ev.winner),
      svpId: best(ev.winner === 'A' ? 'B' : 'A')
    };
  }

  /**
   * Add the flat MVP / SVP reward after the ten players' normal settlement.
   * The reward applies in both stages, whether or not the player is placed.
   * A losing SVP therefore receives +10 even though the underlying official
   * loss settlement is still clipped at a zero gain. The award itself changes
   * only LP and composite; games never change. After the award, every placed
   * participant is checked for a major-tier boundary change. That check is the
   * only part of this function that may change MMR, and a resetting crossing
   * sets it to zero. Crossing Diamond ↔ Master always resets; seat movement
   * among 大师 / 宗师 / 王者 never does.
   */
  function applyPerformanceBonus(players, ev) {
    const { mvpId, svpId } = matchAwardIds(ev, players);
    ev.mvpId = mvpId;
    ev.svpId = svpId;
    for (const id of [mvpId, svpId]) {
      const p = players[id - 1];
      p.lp += CONFIG.mvpSvpLpBonus;
      p.comp = compositeScore(p.lp, p.mmr);
    }
    // Promotion is checked only after the complete result (base settlement
    // plus the independent award) is known. The first tier observed once a
    // player becomes placed is the starting line and never resets MMR. Later
    // major-tier increases reset MMR. Crossing the Diamond / Master boundary
    // downward also resets and counts one; live seats above 2,800 never reset.
    for (const side of ['A', 'B']) {
      for (const entry of ev[side]) {
        const p = players[entry.id - 1];
        updateMajorTierAfterMatch(p, ev.index);
      }
    }
    return { mvpId, svpId };
  }

  /**
   * Settle one OFFICIAL match, including the two promotion gates.
   *
   * Normal (non-challenge) appearances use the same base settlement and
   * MVP/SVP award as before. If a placed player's provisional LP would first
   * cross 2,400 or 2,800, the whole gain from that match (LP including any
   * award, and the MMR step) is held instead of being written to the player.
   * The player enters a best-of-three series and keeps playing normal
   * ten-player official matches. During the series every challenge game still
   * counts as an appearance and its win/loss is recorded, but neither LP nor
   * MMR change, including awards won in those games.
   *
   * Winning two challenge games writes the held LP + MMR, marks the gate as
   * passed, then runs the ordinary major-tier reset (so the newly credited MMR
   * is immediately reset to zero by the Diamond/Master reset rule). Losing two
   * clears the series without writing the held gains. A still-active series at
   * season end leaves the held gains uncredited.
   *
   * Returns the series ledger entry that started or resolved on this event,
   * or null. Mutates players, event entries, and appends to `seriesLog`.
   */
  function settleOfficialMatch(players, ev, seriesLog) {
    const log = seriesLog || [];
    const { mvpId, svpId } = matchAwardIds(ev, players);
    ev.mvpId = mvpId;
    ev.svpId = svpId;

    for (const side of ['A', 'B']) {
      const won = side === ev.winner;
      for (const entry of ev[side]) {
        const p = players[entry.id - 1];
        p.promotedThisMatch = false;

        // A game played while a series is active is itself a challenge game.
        // It is scored and won/lost normally on the field, but the account's
        // ladder state stays frozen at the value from before the trigger.
        if (p.promotionChallenge) {
          const series = p.promotionChallenge;
          p.games += 1;
          if (won) series.wins += 1;
          else series.losses += 1;
          const gameNumber = series.wins + series.losses;
          series.appearances.push({
            event: ev.index,
            round: ev.round,
            game: gameNumber,
            won,
            wins: series.wins,
            losses: series.losses
          });

          let status = 'active';
          if (series.wins >= CONFIG.promotionSeriesWinsNeeded
            || series.losses >= CONFIG.promotionSeriesLossesNeeded) {
            const passed = series.wins >= CONFIG.promotionSeriesWinsNeeded;
            status = passed ? 'passed' : 'failed';
            series.status = status;
            series.completedEvent = ev.index;
            series.completedRound = ev.round;
            if (passed) {
              series.appliedLpDelta = series.heldLpDelta;
              series.appliedMmrDelta = series.heldMmrDelta;
              p.lp += series.heldLpDelta;
              p.mmr += series.heldMmrDelta;
              p.promotionPassed[series.gate] = true;
              // A jump spanning both gates is settled as one series for the
              // higher gate, so reaching Master also records Diamond passed.
              for (const gate of PROMOTION_GATES) {
                if (gate.lp <= series.targetLp) p.promotionPassed[gate.key] = true;
              }
            }
            p.promotionChallenge = null;
            p.comp = compositeScore(p.lp, p.mmr);
            // On success this is the actual major-tier crossing: counts the
            // reset and zeros MMR after the held gain was credited. On failure
            // it only clears the transient flag and keeps the lower tier/index.
            updateMajorTierAfterMatch(p, ev.index);
            series.completedLp = p.lp;
            series.completedMmr = p.mmr;
            series.promotionCountAfter = p.promotionCount;
            series.promotedThisMatch = p.promotedThisMatch;
          } else {
            series.status = 'active';
            p.comp = compositeScore(p.lp, p.mmr);
          }
          entry.promotionSeries = promotionEntryMeta(series, status, gameNumber);
          continue;
        }

        // Snapshot only the fields needed to hold/restore this appearance.
        const before = {
          placed: p.placed,
          lp: p.lp,
          mmr: p.mmr,
          games: p.games,
          comp: p.comp,
          majorTierIndex: p.majorTierIndex,
          promotionCount: p.promotionCount || 0,
          lastPromotionEvent: p.lastPromotionEvent,
          promotionPassed: { ...p.promotionPassed }
        };
        settlePlayer(p, won, false);
        if (entry.id === mvpId || entry.id === svpId) {
          p.lp += CONFIG.mvpSvpLpBonus;
        }
        p.comp = compositeScore(p.lp, p.mmr);
        const gate = crossedPromotionGate(before, p.lp);
        if (gate) {
          const heldLpDelta = p.lp - before.lp;
          const heldMmrDelta = p.mmr - before.mmr;
          const series = {
            id: log.length + 1,
            accountId: p.id,
            gate: gate.key,
            gateName: gate.name,
            targetLp: gate.lp,
            startedEvent: ev.index,
            startedRound: ev.round,
            fromLp: before.lp,
            fromMmr: before.mmr,
            heldLpDelta,
            heldMmrDelta,
            wins: 0,
            losses: 0,
            appearances: [],
            status: 'active',
            completedEvent: null,
            completedRound: null,
            completedLp: null,
            completedMmr: null,
            appliedLpDelta: 0,
            appliedMmrDelta: 0
          };
          log.push(series);
          // Roll the player's ladder state back to the pre-match snapshot.
          // The triggering appearance still happened: games is incremented.
          p.lp = before.lp;
          p.mmr = before.mmr;
          p.games = before.games + 1;
          p.placed = before.placed;
          p.comp = before.comp;
          p.majorTierIndex = before.majorTierIndex;
          p.promotionCount = before.promotionCount;
          p.lastPromotionEvent = before.lastPromotionEvent;
          p.promotionPassed = before.promotionPassed;
          p.promotionChallenge = series;
          entry.promotionSeries = promotionEntryMeta(series, 'started', null);
        } else {
          updateMajorTierAfterMatch(p, ev.index);
          if (!before.placed && p.placed) {
            // Professionals, streamers and late smurfs finish some or all of
            // their placements during the official stage. Their placement
            // result is a starting point, just like the opening stage: it
            // does not play a promotion series, and any gate it directly
            // lands in counts as already reached for later re-entries.
            markPlacementPromotionGates(p);
          }
        }
      }
    }
    return null;
  }

  /**
   * Pure per-player follow-up to a fully settled match (including award).
   * Marks a reset when a placed player's static major-tier index changes:
   *   · any upward index change resets and counts each crossed tier;
   *   · falling out of Master+ to Diamond or below resets and counts once;
   *   · seat changes among 大师 / 宗师 / 王者 stay at index 7 and never reset.
   * A first placement only initializes the starting index. `promotionCount`
   * and `promotedThisMatch` are retained field names for compatibility; under
   * this rule they count/mark both upward promotions and drops out of Master+.
   * Returns the same mutated player.
   */
  function updateMajorTierAfterMatch(p, eventIndex) {
    p.promotedThisMatch = false;
    p.promotionCount = p.promotionCount || 0;
    if (!p.placed) return p;
    const currentIndex = majorTierIndexFromLp(p.lp);
    if (p.majorTierIndex === null || p.majorTierIndex === undefined) {
      p.majorTierIndex = currentIndex;
    } else {
      const previousIndex = p.majorTierIndex;
      let resetSteps = 0;
      if (currentIndex > previousIndex) resetSteps = currentIndex - previousIndex;
      else if (previousIndex === 7 && currentIndex < 7) resetSteps = 1;
      p.majorTierIndex = currentIndex;
      if (resetSteps > 0) {
        p.promotionCount += resetSteps;
        p.mmr = 0;
        p.lastPromotionEvent = eventIndex;
        p.promotedThisMatch = true;
      }
    }
    p.comp = compositeScore(p.lp, p.mmr);
    return p;
  }

  function simulate(rawSeed) {
    const seed = (Number(rawSeed) >>> 0) || 1;
    const rng = mulberry32(seed);

    // Base two-decimal ability values: 0.00 .. 600.00, sampled without
    // replacement. The ten professionals later receive a +10.00 bonus and an
    // upgraded 超级职业 a further +5.00, so the top true ability can reach 615.00.
    const usedAbilities = new Set();
    const roster = [];
    for (let id = 1; id <= CONFIG.playerCount; id += 1) {
      let abilityCents;
      do {
        abilityCents = rngInt(rng, CONFIG.abilityMinCents, CONFIG.abilityMaxCents);
      } while (usedAbilities.has(abilityCents));
      usedAbilities.add(abilityCents);
      roster.push({ id, abilityCents });
    }

    // Roles are fixed from true ability, not from rank/LP:
    //   · ability ranks 1–10 are professional players;
    //   · ten streamers are drawn uniformly from ability ranks 11–30.
    const roleOrder = [...roster].sort((a, b) => (b.abilityCents - a.abilityCents) || (a.id - b.id));
    const originalAbilityRanks = new Map();
    roleOrder.forEach((r, i) => originalAbilityRanks.set(r.id, i + 1));
    const proIds = roleOrder.slice(0, 10).map(r => r.id);
    const proSet = new Set(proIds);
    const superProIds = [];
    const streamerPool = roleOrder.slice(10, 30).map(r => r.id);
    shuffle(streamerPool, rng);
    const streamerIds = streamerPool.slice(0, 10);
    const streamerSet = new Set(streamerIds);

    // Excluding every professional and streamer, draw 1,000 ordinary players
    // for the second half of the opening stage. These 1,000 play the opening
    // rounds 6–10 and complete all ten placement games there. The other 980
    // ordinary players stop at five games and stay unplaced until the official
    // stage, where they receive their remaining five placement appearances.
    // Professionals and streamers receive all ten placement appearances there.
    const regularLongPool = roster.filter(r => !proSet.has(r.id) && !streamerSet.has(r.id)).map(r => r.id);
    shuffle(regularLongPool, rng);
    const regularTenIds = regularLongPool.slice(0, CONFIG.placementLongCount).sort((a, b) => a - b);
    const regularTenSet = new Set(regularTenIds);
    for (const r of roster) {
      r.role = proSet.has(r.id) ? 'pro' : (streamerSet.has(r.id) ? 'streamer' : null);
      // Unification: every identity and every ordinary player needs ten games.
      r.placementTarget = CONFIG.placementLongGames;
    }

    // Only the two highest-ranked initial professionals are eligible. They roll
    // independently; a hit changes the identity mark itself to 超级职业. The
    // bonus is applied below, after the initial 2,000-person cast is fixed.
    for (const id of proIds.slice(0, 2)) {
      if (rngInt(rng, 1, 100) <= CONFIG.superProChancePct) {
        superProIds.push(id);
        roster[id - 1].role = 'superpro';
      }
    }
    const superProSet = new Set(superProIds);

    // Ownership is rolled in original-ability order after the role upgrade is
    // known, because every professional (including 超级职业) is ineligible.
    // Ranks beyond 1,000 do not consume a random draw.
    for (const r of roleOrder) {
      if (isProRole(r.role)) {
        r.heroOwned = false;
        continue;
      }
      const ownershipChancePct = heroOwnershipChanceForRank(originalAbilityRanks.get(r.id));
      r.heroOwned = ownershipChancePct > 0
        && rngInt(rng, 1, 100) <= ownershipChancePct;
    }

    // Add the professional bonuses only after identities and all placement
    // groups are fixed: the same ten players remain professional and their
    // true ability rises by 10.00. 超级职业 adds a further +5.00.
    for (const r of roster) {
      if (isProRole(r.role)) r.abilityCents += CONFIG.proAbilityBonusCents;
      if (superProSet.has(r.id)) r.abilityCents += CONFIG.superProAbilityBonusCents;
    }

    const players = roster.map(r => ({
      id: r.id, abilityCents: r.abilityCents,
      role: r.role, placementTarget: r.placementTarget,
      mmr: 0, lp: 0, games: 0, placed: false, comp: 0,
      majorTierIndex: null, promotionCount: 0, lastPromotionEvent: null,
      promotionPassed: freshPromotionPassed(), promotionChallenge: null,
      finalRank: 0, abilityRank: 0, originalAbilityRank: originalAbilityRanks.get(r.id),
      // `effectRank` is the fixed ability bracket used by 绝活英雄 / 开麦指挥.
      // It is based on the initial true-ability order; role bonuses never move
      // anyone across the top-30, top-100 or top-1000 membership boundaries.
      effectRank: originalAbilityRanks.get(r.id),
      heroOwned: Boolean(r.heroOwned),
      proRank: proSet.has(r.id) ? proIds.indexOf(r.id) + 1 : null,
      active: true, joinedRound: 0, smurfOf: null, ownerId: r.id,
      mainTierAtCreation: null, mainRankAtCreation: null, mainLpAtCreation: null,
      smurfIds: [], boostsReceived: [], boostsPerformed: []
    }));
    const events = [];
    const histories = Array.from({ length: CONFIG.playerCount + 1 }, () => []);
    let tieRerolls = 0;
    // Late-season state. Smurf accounts and boost assignments are created only
    // when the official season reaches the midpoint snapshot.
    const smurfs = [];
    const boosts = [];
    // Every Diamond / Master promotion series started during the season, in
    // chronological order. These are ordinary mutable ledger records like
    // boosts; events carry compact snapshots for per-row UI.
    const promotionSeries = [];
    const latePhase = {
      startRound: CONFIG.latePhaseStartRound,
      latestStartRound: CONFIG.latePhaseLatestStartRound,
      chancePct: {
        smurf: CONFIG.lateSmurfChancePct,
        boost: CONFIG.lateBoostChancePct
      },
      ordersPerBooster: {
        min: CONFIG.boostOrdersPerBoosterMin,
        max: CONFIG.boostOrdersPerBoosterMax
      },
      durationGames: {
        min: CONFIG.boostDurationGamesMin,
        max: CONFIG.boostDurationGamesMax
      },
      eligibleIds: [],
      selectedSmurfMainIds: [],
      selectedBoosterIds: [],
      stats: null
    };
    // target account id -> boost assignment currently covering its appearances
    const activeBoosts = new Map();
    // target owner id -> booster id. This mapping is permanent for the rest of
    // the season (unless the order is declined at its acceptance check). It is
    // deliberately NOT removed when an order completes: a booster's own main /
    // smurf and every account in all of their orders stay in one family, even
    // before the first order starts and after one order has finished.
    const permanentBoostGroup = new Map();

    /**
     * Accounts that must not meet in one match share this key. A main and its
     * smurf share one owner key. Once a booster has orders, every target's
     * owner key is permanently merged into that booster's key, so the booster,
     * the booster's smurf, ALL targets of every order (including targets whose
     * own order is waiting to start or has already completed) and each
     * target's own smurf never meet. The mapping is only removed if a pending
     * order is declined at its start because the target is already Master+.
     */
    function sameMatchGroupKey(accountId) {
      const p = players[accountId - 1];
      const ownerId = p.smurfOf || p.id;
      return permanentBoostGroup.get(ownerId) || ownerId;
    }

    /** 1-based visible seat in the current active LP ladder. */
    function liveLpSeat(target) {
      let seat = 1;
      for (const q of players) {
        if (q.id === target.id || q.active === false) continue;
        if (compareLp(q, target) < 0) seat += 1;
      }
      return seat;
    }

    function rollForm(p) {
      return isProRole(p.role)
        ? rngInt(rng, CONFIG.proFormMin, CONFIG.proFormMax)
        : rngInt(rng, CONFIG.formMin, CONFIG.formMax);
    }

    function rollTeams(teamA, teamB) {
      while (true) {
        const rollEntries = team => team.map(id => {
          const p = players[id - 1];
          const assignment = activeBoosts.get(p.id);
          // A smurf inherited its main's role, ability and ownership, so it
          // simply performs as itself. A boosted account temporarily performs
          // as its booster, including the booster's hero ownership/bracket.
          const performer = assignment ? players[assignment.boosterId - 1] : p;
          const roll = rollForm(performer);
          const basePerformanceCents = performer.abilityCents + roll * 100;
          const entry = {
            id: p.id,
            roll,
            basePerformanceCents,
            heroOwned: Boolean(performer.heroOwned),
            heroBonusCents: 0,
            heroBy: null,
            mismatchRolled: false,
            mismatchPenaltyCents: 0,
            matchAbilityCents: performer.abilityCents,
            performanceCents: basePerformanceCents,
            commandTier: null,
            commandApplied: false
          };
          if (assignment) {
            entry.effectiveAbilityCents = performer.abilityCents;
            entry.effectiveRole = performer.role;
            entry.boostedBy = assignment.boosterId;
            entry.boostId = assignment.id;
          }
          // 绝活英雄 has two separate rolls. Only a fixed owner reaches the
          // per-appearance roll; a success adds 5.00 to this match's ability
          // and therefore to this player's performance.
          if (entry.heroOwned
            && rngInt(rng, 1, 100) <= CONFIG.heroAcquireChancePct) {
            entry.heroBonusCents = CONFIG.heroBonusCents;
            entry.heroBy = performer.id;
            entry.matchAbilityCents += entry.heroBonusCents;
            entry.performanceCents += entry.heroBonusCents;
          }
          // A successful call is first recorded as an individual hit. It is
          // converted into at most one team-total bonus in finishTeam below.
          const commandChancePct = commandChanceForRank(performer.effectRank);
          if (commandChancePct > 0
            && rngInt(rng, 1, 100) <= commandChancePct) {
            entry.commandTier = performer.effectRank <= CONFIG.commandTopAbilityRankMax
              ? 'top' : 'next';
            entry.commandBy = performer.id;
          }
          return entry;
        });
        const entriesA = rollEntries(teamA);
        const entriesB = rollEntries(teamB);
        const entriesBySide = { A: entriesA, B: entriesB };
        const effects = { hero: [], commandHits: [], command: [], mismatch: [] };
        const mismatchPenalty = { A: 0, B: 0 };

        // 绝活失配 is judged inside the recipient's own team. For each player
        // who actually received an owned hero this match, compare their match
        // ability (performer ability + this match's hero +5.00, no form roll)
        // with the other four teammates. If ANY teammate is at least
        // CONFIG.heroMismatchAbilityGapCents lower OR higher, the recipient
        // rolls the 50% mismatch once. The opponent team's ability is
        // irrelevant; both teams can produce mismatches in the same match.
        // Multiple successful mismatches are separate events and each
        // subtract 4.00; only 开麦指挥 has the explicit non-stacking rule.
        for (const side of ['A', 'B']) {
          const sideEntries = entriesBySide[side];
          for (const entry of sideEntries) {
            if (entry.heroBonusCents <= 0) continue;
            const hasNotableTeammate = sideEntries.some(teammate => teammate !== entry
              && Math.abs(teammate.matchAbilityCents - entry.matchAbilityCents)
                >= CONFIG.heroMismatchAbilityGapCents);
            if (!hasNotableTeammate) continue;
            entry.mismatchRolled = true;
            if (rngInt(rng, 1, 100) <= CONFIG.heroMismatchChancePct) {
              entry.mismatchPenaltyCents = CONFIG.heroMismatchPenaltyCents;
              mismatchPenalty[side] += entry.mismatchPenaltyCents;
              effects.mismatch.push({
                team: side,
                byId: entry.heroBy,
                entryId: entry.id,
                chancePct: CONFIG.heroMismatchChancePct,
                penaltyCents: entry.mismatchPenaltyCents
              });
            }
          }
        }

        // Resolve one command effect per team. All individual hits remain in
        // commandHits for audit/UI, but only callers at that team's highest
        // successful tier are marked applied; the bonus is paid once to the
        // team's total and never added to an entry's own performance.
        const finishCommand = (side, entries) => {
          const hits = entries.filter(entry => entry.commandTier);
          if (!hits.length) return null;
          const tier = hits.some(entry => entry.commandTier === 'top') ? 'top' : 'next';
          const winners = hits.filter(entry => entry.commandTier === tier);
          const bonusCents = tier === 'top'
            ? CONFIG.commandTopBonusCents
            : CONFIG.commandNextBonusCents;
          const byIds = winners.map(entry => entry.commandBy);
          for (const entry of hits) {
            const hit = {
              team: side,
              byId: entry.commandBy,
              entryId: entry.id,
              tier: entry.commandTier,
              chancePct: entry.commandTier === 'top'
                ? CONFIG.commandTopChancePct : CONFIG.commandNextChancePct,
              bonusCents: entry.commandTier === 'top'
                ? CONFIG.commandTopBonusCents : CONFIG.commandNextBonusCents,
              applied: entry.commandTier === tier
            };
            effects.commandHits.push(hit);
          }
          for (const entry of winners) {
            entry.commandApplied = true;
            entry.commandAppliedBy = byIds.slice();
            entry.commandAppliedBonusCents = bonusCents;
          }
          const effect = {
            team: side,
            tier,
            chancePct: tier === 'top'
              ? CONFIG.commandTopChancePct : CONFIG.commandNextChancePct,
            bonusCents,
            byIds,
            entryIds: winners.map(entry => entry.id)
          };
          effects.command.push(effect);
          return effect;
        };
        const commandEffect = {
          A: finishCommand('A', entriesA),
          B: finishCommand('B', entriesB)
        };

        // Only accepted (non-tied) matches expose effects. A mismatch belongs
        // to the hero receipt recorded for the same player.
        for (const side of ['A', 'B']) {
          for (const entry of entriesBySide[side]) {
            if (entry.heroBonusCents <= 0) continue;
            effects.hero.push({
              team: side,
              byId: entry.heroBy,
              entryId: entry.id,
              bonusCents: entry.heroBonusCents,
              mismatchRolled: entry.mismatchRolled,
              mismatchPenaltyCents: entry.mismatchPenaltyCents
            });
          }
        }

        const playerPerformance = {
          A: entriesA.reduce((sum, entry) => sum + entry.performanceCents, 0),
          B: entriesB.reduce((sum, entry) => sum + entry.performanceCents, 0)
        };
        const commandBonusCents = {
          A: commandEffect.A ? commandEffect.A.bonusCents : 0,
          B: commandEffect.B ? commandEffect.B.bonusCents : 0
        };
        const sumA = playerPerformance.A + commandBonusCents.A - mismatchPenalty.A;
        const sumB = playerPerformance.B + commandBonusCents.B - mismatchPenalty.B;
        if (sumA === sumB) { tieRerolls += 1; continue; }
        const teamAdjustments = {
          A: {
            playerPerformanceTotalCents: playerPerformance.A,
            commandBonusCents: commandBonusCents.A,
            mismatchPenaltyCents: mismatchPenalty.A,
            finalScoreCents: sumA
          },
          B: {
            playerPerformanceTotalCents: playerPerformance.B,
            commandBonusCents: commandBonusCents.B,
            mismatchPenaltyCents: mismatchPenalty.B,
            finalScoreCents: sumB
          }
        };
        // Display-only in-match highlighting. "己方最佳" uses the exact same
        // performance ordering as MVP / SVP (performance, match ability, id).
        // "明显高于队友" is at least CONFIG.fishHighlightThresholdPct (115%)
        // of the own team's five-player performance mean. No score, award or
        // RNG draw uses these fields.
        for (const side of ['A', 'B']) {
          const sideEntries = entriesBySide[side];
          const ranked = [...sideEntries].sort((a, b) => (b.performanceCents - a.performanceCents)
            || (b.matchAbilityCents - a.matchAbilityCents)
            || (a.id - b.id));
          ranked.forEach((entry, index) => {
            entry.teamPerformanceRank = index + 1;
            entry.teamBest = index === 0;
            entry.fishHighlight = entry.teamBest
              || entry.performanceCents * 500
                >= playerPerformance[side] * CONFIG.fishHighlightThresholdPct;
          });
        }
        return { teamA: entriesA, teamB: entriesB, sumA, sumB, effects, teamAdjustments };
      }
    }

    function pushHistory(id, ev) {
      const p = players[id - 1];
      histories[id].push({
        event: ev.index,
        stage: ev.stage,
        mmr: p.mmr,
        lp: p.lp,
        comp: p.comp,
        games: p.games,
        placed: p.placed,
        placementTarget: p.placementTarget,
        majorTierIndex: p.majorTierIndex,
        promotionCount: p.promotionCount,
        promotedThisMatch: p.promotedThisMatch,
        promotionPassed: p.promotionPassed ? { ...p.promotionPassed } : freshPromotionPassed(),
        promotionChallenge: p.promotionChallenge ? {
          id: p.promotionChallenge.id,
          gate: p.promotionChallenge.gate,
          wins: p.promotionChallenge.wins,
          losses: p.promotionChallenge.losses,
          heldLpDelta: p.promotionChallenge.heldLpDelta,
          heldMmrDelta: p.promotionChallenge.heldMmrDelta
        } : null
      });
    }

    /**
     * Called once, immediately after official round 15,000 has been settled.
     * Builds the hidden late-season cast and schedule without touching any
     * existing account's LP, MMR, ability, role or random history.
     *
     * Eligibility is a midpoint snapshot:
     *   · every original professional or streamer, regardless of LP; or
     *   · any placed original account at 2,800+ LP.
     * Each eligible main independently rolls 35% for a smurf and 50% for a
     * batch of boosting orders. A selected booster's batch has 1–3 orders that
     * share one start round, so they run concurrently. Each order has its own
     * target and draws its own 10–30-appearance duration. Smurf IDs continue
     * after the original 2,000 (2001, …).
     *
     * Boost targets are uniformly shuffled original non-booster accounts, so
     * nobody boosts their own account, nobody is both a selected booster and
     * a target, and every target receives at most one order across all batches.
     */
    function scheduleLatePhase() {
      const snapshotOrder = [...players].sort(compareLp);
      const liveRank = new Map();
      snapshotOrder.forEach((p, i) => liveRank.set(p.id, i + 1));
      const eligible = players.filter(p => !p.smurfOf
        && (p.role !== null || (p.placed && p.lp >= CONFIG.masterLp)));
      latePhase.eligibleIds = eligible.map(p => p.id);

      const selectedMains = [];
      const selectedBoosters = [];
      for (const p of eligible) {
        if (rngInt(rng, 1, 100) <= CONFIG.lateSmurfChancePct) selectedMains.push(p.id);
        if (rngInt(rng, 1, 100) <= CONFIG.lateBoostChancePct) selectedBoosters.push(p.id);
      }
      latePhase.selectedSmurfMainIds = selectedMains.slice();
      latePhase.selectedBoosterIds = selectedBoosters.slice();

      // Create all smurfs at the midpoint, but keep them inactive until their
      // scheduled official debut. Their first ten games are placements.
      for (const mainId of selectedMains) {
        const main = players[mainId - 1];
        const id = players.length + 1;
        const joinRound = rngInt(rng, CONFIG.latePhaseStartRound, CONFIG.latePhaseLatestStartRound);
        const tier = main.placed ? liveTier(main, liveRank.get(mainId)) : null;
        const smurf = {
          id,
          abilityCents: main.abilityCents,
          role: main.role,
          effectRank: main.effectRank,
          heroOwned: Boolean(main.heroOwned),
          proRank: main.proRank,
          placementTarget: main.placementTarget,
          mmr: 0, lp: 0, games: 0, placed: false, comp: 0,
          majorTierIndex: null, promotionCount: 0, lastPromotionEvent: null,
          promotionPassed: freshPromotionPassed(), promotionChallenge: null,
          finalRank: 0, abilityRank: 0, originalAbilityRank: null,
          active: false,
          joinedRound: joinRound,
          smurfOf: mainId,
          ownerId: mainId,
          mainTierAtCreation: tier ? { ...tier } : null,
          mainRankAtCreation: liveRank.get(mainId),
          mainLpAtCreation: main.lp,
          smurfIds: [], boostsReceived: [], boostsPerformed: []
        };
        players.push(smurf);
        histories.push([]);
        smurfs.push(smurf);
        main.smurfIds.push(id);
      }

      // Pick a different original account for every order. Excluding every
      // selected booster keeps owner identities disjoint and avoids chains.
      // All orders in one booster's batch share a start round; their durations
      // are independent draws from [min, max].
      const boosterSet = new Set(selectedBoosters);
      const targetPool = players
        .filter(p => p.id <= CONFIG.playerCount && !boosterSet.has(p.id))
        .map(p => p.id);
      shuffle(targetPool, rng);
      let targetCursor = 0;
      for (const boosterId of selectedBoosters) {
        const boosterOrderCount = rngInt(
          rng,
          CONFIG.boostOrdersPerBoosterMin,
          CONFIG.boostOrdersPerBoosterMax
        );
        const startRound = rngInt(
          rng,
          CONFIG.latePhaseStartRound,
          CONFIG.latePhaseLatestStartRound
        );
        for (let orderIndex = 0; orderIndex < boosterOrderCount; orderIndex += 1) {
          const targetId = targetPool[targetCursor];
          targetCursor += 1;
          const id = boosts.length + 1;
          const assignment = {
            id,
            boosterId,
            targetId,
            startRound,
            boosterOrderIndex: orderIndex + 1,
            boosterOrderCount,
            durationGames: rngInt(
              rng,
              CONFIG.boostDurationGamesMin,
              CONFIG.boostDurationGamesMax
            ),
            used: 0,
            appearances: [],
            // Filled at the start of the order's first round (before that
            // round is played). A target can still be unplaced; the label is
            // then rendered as 未定段 rather than a fake tier.
            acceptedTier: null,
            acceptedRank: null,
            acceptedAtRound: null,
            acceptedLp: null,
            acceptedGames: null,
            // Filled only when the order actually completes its full N
            // covered appearances. A season-ending partial order has no
            // closing tier; its final progress stays visible separately.
            completedTier: null,
            completedRank: null,
            completedAtRound: null,
            completedAtEvent: null,
            completedLp: null,
            completedGames: null,
            // Checked once at the start round before any match is drawn. A
            // target already showing 大师 / 宗师 / 王者 is not accepted:
            // the order is a flow-through (流单), uses no covered appearances,
            // never activates and leaves the booster's same-match family.
            declinedByRule: false,
            declinedAtRound: null
          };
          boosts.push(assignment);
          players[boosterId - 1].boostsPerformed.push(id);
          players[targetId - 1].boostsReceived.push(id);
          permanentBoostGroup.set(targetId, boosterId);
        }
      }
    }

    // ── Stage 1 · Placements ──────────────────────────────────────────────
    // Professionals and streamers sit out the complete ten-round opening
    // stage. Rounds 1–5 reshuffle all 1,980 ordinary players each round: 198
    // matches per round, 990 total, and every ordinary player reaches 5/10 but
    // nobody is placed yet. Rounds 6–10 reshuffle only the drawn 1,000 ordinary
    // players: 100 matches per round, 500 total. Those 1,000 reach 10/10 and
    // become placed; the other 980 remain unplaced at 5/10.
    for (let cycle = 1; cycle <= CONFIG.placementCycles; cycle += 1) {
      const pool = cycle <= CONFIG.placementGames
        ? players.filter(p => !p.role).map(p => p.id)
        : players.filter(p => regularTenSet.has(p.id)).map(p => p.id);
      shuffle(pool, rng);
      for (let slot = 1; slot <= pool.length / 10; slot += 1) {
        const ids = pool.slice((slot - 1) * 10, slot * 10);
        shuffle(ids, rng);
        const teamA = ids.slice(0, 5);
        const teamB = ids.slice(5, 10);
        const form = rollTeams(teamA, teamB);
        const winner = form.sumA > form.sumB ? 'A' : 'B';
        const ev = {
          index: events.length + 1,
          stage: 'placement',
          placementIndex: events.length + 1,
          stageIndex: events.length + 1,
          cycle,
          slot,
          A: form.teamA,
          B: form.teamB,
          sumA: form.sumA,
          sumB: form.sumB,
          winner,
          compA: teamA.reduce((s, id) => s + players[id - 1].comp, 0),
          compB: teamB.reduce((s, id) => s + players[id - 1].comp, 0),
          effects: form.effects,
          teamAdjustments: form.teamAdjustments
        };
        events.push(ev);
        teamA.forEach(id => settlePlayer(players[id - 1], winner === 'A', true));
        teamB.forEach(id => settlePlayer(players[id - 1], winner === 'B', true));
        applyPerformanceBonus(players, ev);
        ids.forEach(id => {
          // Placement is not a Diamond/Master promotion: a player who finishes
          // placements at or above a gate starts there directly. Future
          // re-entries after demotion therefore do not ask for a first-pass
          // series for a gate already reached during placement.
          markPlacementPromotionGates(players[id - 1]);
          pushHistory(id, ev);
        });
      }
    }

    // ── Stage 2 · Official season ─────────────────────────────────────────
    // The ranking from the previous round is already sorted. Only the ten
    // participants change their composite score, so removing them and merging
    // them back is equivalent to re-sorting every active account each round.
    // This keeps the 30,000-round season fast without changing any rule.
    // compareComposite is a total order because player IDs are unique.
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      p.comp = compositeScore(p.lp, p.mmr);
    }
    let ranking = [...players].sort(compareComposite);
    for (let round = 1; round <= CONFIG.officialRounds; round += 1) {
      // At the midpoint the late-season cast is drawn. Smurfs debuting this
      // round join the composite ladder before the window is chosen. A boost
      // starting this round applies to the target's next appearance, which
      // may be this very round or any later one.
      if (round === CONFIG.latePhaseStartRound) scheduleLatePhase();
      const arrivals = [];
      for (const s of smurfs) {
        if (s.joinedRound === round) {
          s.active = true;
          arrivals.push(s.id);
          ranking.push(s);
        }
      }
      if (arrivals.length) ranking.sort(compareComposite);
      const startingOrders = boosts.filter(assignment => assignment.startRound === round);
      if (startingOrders.length) {
        const liveRanksByLp = new Map([...ranking].sort(compareLp).map((p, i) => [p.id, i + 1]));
        for (const assignment of startingOrders) {
          const target = players[assignment.targetId - 1];
          const seat = liveRanksByLp.get(target.id);
          assignment.acceptedRank = seat;
          assignment.acceptedTier = target.placed ? { ...liveTier(target, seat) } : null;
          assignment.acceptedAtRound = round;
          assignment.acceptedLp = target.lp;
          assignment.acceptedGames = target.games;
          if (target.placed && target.lp >= CONFIG.masterLp) {
            // 打手不可以接手大师以上的单：snapshot the refusal for audit,
            // but never activate or consume a covered appearance. The target
            // is not one of this booster's 代打号, so release it from the
            // permanent same-match family from this round onward.
            assignment.declinedByRule = true;
            assignment.declinedAtRound = round;
            permanentBoostGroup.delete(target.id);
          } else {
            activeBoosts.set(target.id, assignment);
          }
        }
      }
      // Draw a contiguous 20-player block of the pre-match composite ladder,
      // then choose 10 of those 20 uniformly without replacement (partial
      // Fisher–Yates). The ten are then checked for related accounts. A
      // conflicting pick is swapped immediately for an unused account from
      // the same 20-player block that belongs to a different group; only if
      // the block has no such replacement do we expand to the nearest
      // available ladder neighbours on either side. `windowStart` and
      // `windowSize` still describe the originally drawn block, and every
      // replacement is recorded on the event in `swaps`.
      const windowSize = CONFIG.officialWindowSize;
      const start = Math.floor(rng() * (ranking.length - windowSize + 1));
      const pool = ranking.slice(start, start + windowSize);
      for (let i = 0; i < 10; i += 1) {
        const j = i + Math.floor(rng() * (windowSize - i));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      const draw = pool.slice(0, 10);
      const chosen = draw.slice();
      const swaps = [];
      let unresolvedConflict = true;
      while (unresolvedConflict) {
        const firstByGroup = new Map();
        let conflictAt = -1;
        for (let i = 0; i < chosen.length; i += 1) {
          const key = sameMatchGroupKey(chosen[i].id);
          if (firstByGroup.has(key)) {
            conflictAt = i;
            break;
          }
          firstByGroup.set(key, chosen[i].id);
        }
        if (conflictAt < 0) {
          unresolvedConflict = false;
          break;
        }
        const outgoing = chosen[conflictAt];
        const keptId = firstByGroup.get(sameMatchGroupKey(outgoing.id));
        const remaining = chosen.filter((_, i) => i !== conflictAt);
        const remainingIds = new Set(remaining.map(p => p.id));
        const blockedGroups = new Set(remaining.map(p => sameMatchGroupKey(p.id)));
        let incoming = null;
        let source = 'window';
        const inWindow = pool.filter(p => !remainingIds.has(p.id)
          && !blockedGroups.has(sameMatchGroupKey(p.id)));
        if (inWindow.length) {
          incoming = inWindow[rngInt(rng, 0, inWindow.length - 1)];
        } else {
          // No usable substitute remains in the original block. Widen
          // outward symmetrically in ladder order and use the closest
          // free-group account(s), choosing uniformly among that first shell.
          for (let distance = 1; distance < ranking.length && !incoming; distance += 1) {
            const shell = [];
            for (const index of [start - distance, start + windowSize - 1 + distance]) {
              if (index < 0 || index >= ranking.length) continue;
              const candidate = ranking[index];
              if (remainingIds.has(candidate.id)) continue;
              if (blockedGroups.has(sameMatchGroupKey(candidate.id))) continue;
              shell.push(candidate);
            }
            if (shell.length) {
              incoming = shell[rngInt(rng, 0, shell.length - 1)];
              source = 'outside-window';
            }
          }
        }
        if (!incoming) throw new Error(`No conflict-free substitute available in round ${round}`);
        chosen[conflictAt] = incoming;
        swaps.push({ outId: outgoing.id, inId: incoming.id, withId: keptId, source });
      }
      const window = chosen.sort(compareComposite);
      const split = bestSplit(window);
      let idsA = split.A.map(p => p.id);
      let idsB = split.B.map(p => p.id);
      const compA = split.A.reduce((s, p) => s + p.comp, 0);
      const compB = split.B.reduce((s, p) => s + p.comp, 0);
      // Randomise which side label (blue/red) gets which mathematical half.
      if (rng() < 0.5) {
        [idsA, idsB] = [idsB, idsA];
      }
      const form = rollTeams(idsA, idsB);
      const winner = form.sumA > form.sumB ? 'A' : 'B';
      const ev = {
        index: events.length + 1,
        stage: 'official',
        officialIndex: round,
        stageIndex: round,
        round,
        windowStart: start + 1,
        windowSize,
        A: form.teamA,
        B: form.teamB,
        sumA: form.sumA,
        sumB: form.sumB,
        winner,
        compA: idsA.reduce((s, id) => s + players[id - 1].comp, 0),
        compB: idsB.reduce((s, id) => s + players[id - 1].comp, 0),
        balanceDiff: compA - compB,
        effects: form.effects,
        teamAdjustments: form.teamAdjustments
      };
      // Store the pre-swap balance quality for debugging / tests.
      ev.balanceAbs = Math.abs(ev.balanceDiff);
      if (swaps.length) ev.swaps = swaps;
      if (arrivals.length) ev.arrivals = arrivals.slice();
      events.push(ev);
      // Includes the Diamond / Master promotion-series gate. Replayed by the
      // same pure function in applyNext, so both passes share one state machine.
      settleOfficialMatch(players, ev, promotionSeries);
      const changedIds = [...idsA, ...idsB];
      // A boost is counted by the target's appearances. Count only after the
      // tie-free match has been accepted, so tie re-rolls never waste one of
      // the order's covered appearances.
      for (const id of changedIds) {
        const entry = [...ev.A, ...ev.B].find(e => e.id === id);
        if (!entry || entry.boostId === undefined) continue;
        const assignment = boosts[entry.boostId - 1];
        assignment.used += 1;
        assignment.appearances.push({
          event: ev.index,
          round,
          ordinal: assignment.used
        });
        if (assignment.used >= assignment.durationGames) {
          const target = players[id - 1];
          const seat = liveLpSeat(target);
          assignment.completedRank = seat;
          assignment.completedTier = target.placed ? { ...liveTier(target, seat) } : null;
          assignment.completedAtRound = round;
          assignment.completedAtEvent = ev.index;
          assignment.completedLp = target.lp;
          assignment.completedGames = target.games;
          activeBoosts.delete(id);
        }
      }
      changedIds.forEach(id => {
        pushHistory(id, ev);
      });
      if (round < CONFIG.officialRounds) {
        const changed = new Set(changedIds);
        const unchanged = [];
        for (let j = 0; j < ranking.length; j += 1) {
          if (!changed.has(ranking[j].id)) unchanged.push(ranking[j]);
        }
        // Take the updated player objects, which now carry their new comp/LP.
        const moved = changedIds.map(id => players[id - 1]).sort(compareComposite);
        const merged = [];
        let left = 0;
        let right = 0;
        while (left < unchanged.length && right < moved.length) {
          if (compareComposite(unchanged[left], moved[right]) <= 0) merged.push(unchanged[left++]);
          else merged.push(moved[right++]);
        }
        while (left < unchanged.length) merged.push(unchanged[left++]);
        while (right < moved.length) merged.push(moved[right++]);
        ranking = merged;
      }
    }

    // A series still active at the final whistle never got its second win.
    // Keep its held gains uncredited and label it as incomplete in reports.
    for (const series of promotionSeries) {
      if (series.status === 'active') series.status = 'incomplete';
    }
    const promotionGateStats = {};
    for (const gate of PROMOTION_GATES) {
      const list = promotionSeries.filter(series => series.gate === gate.key);
      promotionGateStats[gate.key] = {
        targetLp: gate.lp,
        started: list.length,
        passed: list.filter(series => series.status === 'passed').length,
        failed: list.filter(series => series.status === 'failed').length,
        incomplete: list.filter(series => series.status === 'incomplete').length
      };
    }
    const promotionStats = {
      gates: promotionGateStats,
      started: promotionSeries.length,
      passed: promotionSeries.filter(series => series.status === 'passed').length,
      failed: promotionSeries.filter(series => series.status === 'failed').length,
      incomplete: promotionSeries.filter(series => series.status === 'incomplete').length,
      challengeGames: promotionSeries.reduce((sum, series) => sum + series.appearances.length, 0),
      challengeWins: promotionSeries.reduce((sum, series) => sum + series.wins, 0),
      challengeLosses: promotionSeries.reduce((sum, series) => sum + series.losses, 0),
      heldLpTotal: promotionSeries.reduce((sum, series) => sum + series.heldLpDelta, 0),
      appliedLpTotal: promotionSeries.reduce((sum, series) => sum + series.appliedLpDelta, 0)
    };

    // ── Final enrichment ─────────────────────────────────────────────────
    const abilityOrder = [...players].sort((a, b) => (b.abilityCents - a.abilityCents) || (a.id - b.id));
    abilityOrder.forEach((p, i) => { p.abilityRank = i + 1; });
    for (const p of players) p.comp = compositeScore(p.lp, p.mmr);
    const final = [...players].sort(compareLp);
    final.forEach((p, i) => { p.finalRank = i + 1; });
    const compositeOrder = [...players].sort(compareComposite);
    compositeOrder.forEach((p, i) => { p.compositeRank = i + 1; });

    const top20Ids = new Set(final.slice(0, 20).map(p => p.id));
    const top10Ids = new Set(final.slice(0, 10).map(p => p.id));
    const abilityTop20InFinalTop20 = abilityOrder.slice(0, 20).filter(p => top20Ids.has(p.id)).length;
    const abilityTop10InFinalTop20 = abilityOrder.slice(0, 10).filter(p => top20Ids.has(p.id)).length;
    const abilityTop10InFinalTop10 = abilityOrder.slice(0, 10).filter(p => top10Ids.has(p.id)).length;

    let biggestOver = null;
    let biggestUnder = null;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      const over = p.abilityRank - p.finalRank;
      if (!biggestOver || over > biggestOver.gap) biggestOver = { player: p, gap: over };
      if (!biggestUnder || over < biggestUnder.gap) biggestUnder = { player: p, gap: over };
    }

    const correlation = pearson(players.map(p => p.abilityCents), players.map(p => p.lp));
    const reliability = computeReliability(players);
    const boosterOrderCounts = new Map();
    const acceptedBoosterOrderCounts = new Map();
    for (const assignment of boosts) {
      boosterOrderCounts.set(
        assignment.boosterId,
        (boosterOrderCounts.get(assignment.boosterId) || 0) + 1
      );
      if (!assignment.declinedByRule) {
        acceptedBoosterOrderCounts.set(
          assignment.boosterId,
          (acceptedBoosterOrderCounts.get(assignment.boosterId) || 0) + 1
        );
      }
    }
    const acceptedBoosts = boosts.filter(b => !b.declinedByRule);
    const maxOrdersPerBooster = Math.max(0, ...acceptedBoosterOrderCounts.values());
    const collisionEvents = events.filter(ev => ev.swaps && ev.swaps.length);
    const collisionSwaps = collisionEvents.reduce((sum, ev) => sum + ev.swaps.length, 0);
    const collisionFallbackSwaps = collisionEvents.reduce(
      (sum, ev) => sum + ev.swaps.filter(swap => swap.source === 'outside-window').length,
      0
    );
    latePhase.stats = {
      initialAccounts: CONFIG.playerCount,
      totalAccounts: players.length,
      eligibleMains: latePhase.eligibleIds.length,
      smurfsCreated: smurfs.length,
      smurfsPlaced: smurfs.filter(p => p.placed).length,
      smurfAppearances: smurfs.reduce((sum, p) => sum + p.games, 0),
      boostersSelected: boosterOrderCounts.size,
      boostOrders: boosts.length,
      acceptedBoostOrders: acceptedBoosts.length,
      declinedBoostOrders: boosts.filter(b => b.declinedByRule).length,
      boostersWithMultipleOrders: [...acceptedBoosterOrderCounts.values()].filter(n => n > 1).length,
      // Every order in one booster's batch shares a start round, so the largest
      // accepted batch is also the number of jobs that booster carries at once.
      // Orders declined for already being Master+ are not carried at all.
      maxConcurrentOrdersPerBooster: maxOrdersPerBooster,
      boostedAppearances: boosts.reduce((sum, b) => sum + b.used, 0),
      completedBoosts: acceptedBoosts.filter(b => b.used >= b.durationGames).length,
      partiallyUsedBoosts: acceptedBoosts.filter(b => b.used > 0 && b.used < b.durationGames).length,
      unusedBoosts: acceptedBoosts.filter(b => b.used === 0).length,
      // Related accounts are never allowed to meet. Each swap replaces one
      // duplicate-group pick with a different-group account; the fallback
      // count is how many of those substitutes came from outside the drawn 20.
      collisionMatches: collisionEvents.length,
      collisionSwaps,
      collisionFallbackSwaps
    };

    // ── Identity upgrades and in-match special effects ───────────────────
    // Count only fully accepted matches (tie re-rolls are discarded by
    // rollTeams), across both placements and the official season.
    const heroTriggers = events.reduce((sum, ev) => sum + ev.effects.hero.length, 0);
    const mismatchTriggers = events.reduce((sum, ev) => sum + ev.effects.mismatch.length, 0);
    const commandHits = events.flatMap(ev => ev.effects.commandHits);
    const commandEntries = events.flatMap(ev => ev.effects.command);
    const commandTopHits = commandHits.filter(effect => effect.tier === 'top').length;
    const commandNextHits = commandHits.filter(effect => effect.tier === 'next').length;
    const commandTopApplied = commandEntries.filter(effect => effect.tier === 'top').length;
    const commandNextApplied = commandEntries.filter(effect => effect.tier === 'next').length;
    const commandEffectiveCallers = commandEntries.reduce((sum, effect) => sum + effect.byIds.length, 0);
    const originalHeroOwners = players.filter(p => !p.smurfOf && p.heroOwned);
    const effectStats = {
      superPro: {
        chancePct: CONFIG.superProChancePct,
        extraAbilityCents: CONFIG.superProAbilityBonusCents,
        abilityBonusCents: CONFIG.proAbilityBonusCents,
        eligibleIds: proIds.slice(0, 2),
        triggeredIds: superProIds.slice()
      },
      hero: {
        ownership: {
          top: {
            rankMin: 1,
            rankMax: CONFIG.heroOwnerTopRankMax,
            chancePct: CONFIG.heroOwnerTopChancePct
          },
          next: {
            rankMin: CONFIG.heroOwnerTopRankMax + 1,
            rankMax: CONFIG.heroOwnerNextRankMax,
            chancePct: CONFIG.heroOwnerNextChancePct
          }
        },
        acquireChancePct: CONFIG.heroAcquireChancePct,
        bonusCents: CONFIG.heroBonusCents,
        mismatchAbilityGapCents: CONFIG.heroMismatchAbilityGapCents,
        mismatchChancePct: CONFIG.heroMismatchChancePct,
        mismatchPenaltyCents: CONFIG.heroMismatchPenaltyCents,
        eligibleOriginals: originalHeroOwners.length
          + players.filter(p => !p.smurfOf && !p.heroOwned
            && !isProRole(p.role)
            && p.effectRank <= CONFIG.heroOwnerNextRankMax).length,
        ownerOriginals: originalHeroOwners.length,
        ownerSmurfs: players.filter(p => p.smurfOf && p.heroOwned).length,
        ownerIds: originalHeroOwners.map(p => p.id),
        triggers: heroTriggers,
        bonusPoints: heroTriggers * CONFIG.heroBonusCents / 100,
        mismatchTriggers,
        mismatchPenaltyPoints: mismatchTriggers * CONFIG.heroMismatchPenaltyCents / 100
      },
      command: {
        top: {
          rankMin: 1,
          rankMax: CONFIG.commandTopAbilityRankMax,
          chancePct: CONFIG.commandTopChancePct,
          bonusCents: CONFIG.commandTopBonusCents,
          hits: commandTopHits,
          appliedTeams: commandTopApplied
        },
        next: {
          rankMin: CONFIG.commandTopAbilityRankMax + 1,
          rankMax: CONFIG.commandNextAbilityRankMax,
          chancePct: CONFIG.commandNextChancePct,
          bonusCents: CONFIG.commandNextBonusCents,
          hits: commandNextHits,
          appliedTeams: commandNextApplied
        },
        hits: commandHits.length,
        topHits: commandTopHits,
        nextHits: commandNextHits,
        appliedTeams: commandEntries.length,
        topAppliedTeams: commandTopApplied,
        nextAppliedTeams: commandNextApplied,
        effectiveCallers: commandEffectiveCallers,
        suppressedHits: commandHits.length - commandEffectiveCallers,
        bonusPoints: commandEntries.reduce((sum, effect) => sum + effect.bonusCents, 0) / 100
      }
    };

    return {
      seed,
      config: CONFIG,
      tierDefs: TIER_DEFS,
      roster,
      players,
      events,
      final,
      histories,
      smurfs,
      boosts,
      promotionSeries,
      promotionStats,
      latePhase,
      effectStats,
      roles: {
        pros: proIds.slice(),
        superPros: superProIds.slice(),
        streamers: roleOrder.slice(10, 30).filter(r => streamerSet.has(r.id)).map(r => r.id),
        regularTen: regularTenIds.slice()
      },
      insights: {
        champion: final[0],
        abilityChampion: abilityOrder[0],
        abilityTop20InFinalTop20,
        abilityTop10InFinalTop20,
        abilityTop10InFinalTop10,
        biggestOver: { player: biggestOver.player, gap: biggestOver.gap },
        biggestUnder: { player: biggestUnder.player, gap: biggestUnder.gap },
        correlation,
        reliability,
        tieRerolls,
        latePhase
      }
    };
  }

  // ── Playback helpers (the UI replays the pre-computed season event by event) ──
  function createPlayback(season) {
    // Later accounts are known to the replay state from the start but stay
    // inactive until their arrival event activates them. UI ladders must use
    // the active subset, exactly as the simulation's composite ranking does.
    const players = season.players.map(r => ({
      id: r.id, abilityCents: r.abilityCents,
      role: r.role || null, placementTarget: r.placementTarget || season.config.placementGames,
      effectRank: r.effectRank, proRank: r.proRank === undefined ? null : r.proRank,
      heroOwned: Boolean(r.heroOwned),
      originalAbilityRank: r.originalAbilityRank,
      mmr: 0, lp: 0, games: 0, placed: false, comp: 0,
      majorTierIndex: null, promotionCount: 0, lastPromotionEvent: null,
      promotionPassed: freshPromotionPassed(), promotionChallenge: null,
      promotedThisMatch: false,
      active: !r.smurfOf,
      joinedRound: r.joinedRound || 0,
      smurfOf: r.smurfOf || null,
      ownerId: r.ownerId || r.id,
      mainTierAtCreation: r.mainTierAtCreation ? { ...r.mainTierAtCreation } : null,
      mainRankAtCreation: r.mainRankAtCreation === undefined ? null : r.mainRankAtCreation,
      mainLpAtCreation: r.mainLpAtCreation === undefined ? null : r.mainLpAtCreation
    }));
    return { processed: 0, players, promotionSeries: [] };
  }

  function applyNext(state, season) {
    if (state.processed >= season.events.length) return null;
    const ev = season.events[state.processed];
    const isPlacement = ev.stage === 'placement';
    if (ev.arrivals) {
      for (const id of ev.arrivals) state.players[id - 1].active = true;
    }
    if (isPlacement) {
      for (const side of ['A', 'B']) {
        const won = side === ev.winner;
        for (const entry of ev[side]) settlePlayer(state.players[entry.id - 1], won, true);
      }
      applyPerformanceBonus(state.players, ev);
      for (const side of ['A', 'B']) {
        for (const entry of ev[side]) markPlacementPromotionGates(state.players[entry.id - 1]);
      }
    } else {
      settleOfficialMatch(state.players, ev, state.promotionSeries);
    }
    state.processed += 1;
    return ev;
  }

  function applyToEnd(state, season) {
    let ev = null;
    while (state.processed < season.events.length) ev = applyNext(state, season);
    return ev;
  }

  /** Base LP ladder. From 2,800 upward this returns the generic 大师 tier. */
  function tierFromLp(rawLp) {
    const lp = Math.max(0, rawLp);
    if (lp >= CONFIG.masterLp) {
      const meta = TIER_BY_KEY.master;
      return { key: meta.key, name: meta.name, color: meta.color, division: null, label: meta.name };
    }
    const index = Math.floor(lp / 100);       // 0..27
    const tierIndex = Math.floor(index / 4);  // 0..6
    const small = 4 - (index % 4);            // 4,3,2,1
    const key = LP_TIERS[tierIndex];
    const meta = TIER_BY_KEY[key];
    return { key: meta.key, name: meta.name, color: meta.color, division: String(small), label: `${meta.name} ${small}` };
  }

  /**
   * Static major-tier index used by the post-placement reset rule. 0–6 are
   * 黑铁 … 钻石 (one index per 400 LP); 7 is the Master gate and above.
   * 宗师 / 王者 are live apex seats rather than LP gates, so they share
   * index 7. Crossing between 6 and 7 resets in either direction; changes
   * while both sides are at index 7 never do.
   */
  function majorTierIndexFromLp(rawLp) {
    const lp = Math.max(0, rawLp);
    if (lp >= CONFIG.masterLp) return 7;
    return Math.floor(lp / CONFIG.majorTierLpStep);
  }

  /**
   * Apex title for a player currently at or above the Master gate. `seat` is
   * the LP-ladder rank (1-based): 1–5 王者, 6–15 宗师, everyone else 大师.
   * Apex tiers carry the number of points climbed above the 2,800 LP line.
   */
  function apexTier(lp, seat) {
    let key;
    if (seat <= CONFIG.apexChallengerSeats) {
      key = 'challenger';
    } else if (seat <= CONFIG.apexGrandmasterSeats) {
      key = 'grandmaster';
    } else {
      key = 'master';
    }
    const meta = TIER_BY_KEY[key];
    const points = Math.max(0, Math.floor(lp - CONFIG.masterLp));
    return { key, name: meta.name, color: meta.color, division: null, points, label: `${meta.name} ${points}分` };
  }

  /**
   * Visible tier at any point in the season. 2,800 LP is the gate: below it
   * the normal LP ladder applies (at most Diamond 1); at or above it the
   * current ladder seats decide 王者 / 宗师 / 大师. `liveRank` is the player's
   * 1-based rank in the post-match LP ladder (compareLp).
   */
  function liveTier(player, liveRank) {
    if (player.lp < CONFIG.masterLp) return tierFromLp(player.lp);
    return apexTier(player.lp, liveRank);
  }

  /** Final tier uses the same gate and seats, fixed by the final LP ranking. */
  function finalTier(player) {
    if (player.lp < CONFIG.masterLp) return tierFromLp(player.lp);
    return apexTier(player.lp, player.finalRank);
  }

  /**
   * Performance badges earned by the tracked player in one completed match.
   * `rank` is the player's 1–5 placement inside their own team, using the same
   * performance order as `buildTrackedMatch`. Rank badges are mutually
   * exclusive, while the separately judged Carry局 can stack with any of them.
   *
   * Carry局 means the player's performance is at least 115% of their own
   * five-player team's mean (the tracked player's score is included in that
   * mean). The cross-multiplied integer form below is exact at the boundary.
   */
  function trackedBadgeKeys(rec) {
    const id = Number(rec.trackedId);
    const team = rec.teams[rec.trackedSide];
    const rank = team.findIndex(e => e.id === id) + 1;
    if (!rank) return [];
    const keys = [];
    if (rec.mvpId === id) keys.push('mvp');
    else if (rec.svpId === id) keys.push('svp');
    if (rank === 2) keys.push(rec.won ? 'godlike' : 'effort');
    if (rank >= 4) keys.push(rec.won ? 'carried' : 'liability');
    const teamTotalCents = rec.trackedSide === 'A' ? rec.scoreA : rec.scoreB;
    if (rec.tracked.performanceCents * 500 >= teamTotalCents * CONFIG.carryThresholdPct) keys.push('carry');
    return keys;
  }

  /**
   * One tracked player's view of a completed match. `playersAfter` is the
   * playback state after applying that event. Tiers are the visible post-match
   * tier at that moment: every placed player's Master+ title is recalculated
   * from the post-match LP ladder, so seats 1–5 are 王者 and 6–15 宗师.
   * Unplaced players have tier = null and the UI labels them 未定段.
   * MVP is the winning side's best performance; SVP is the losing side's best.
   * A tied performance is broken by higher true ability, then lower player ID,
   * so the result is deterministic.
   */
  function buildTrackedMatch(ev, playersAfter, trackedId) {
    const id = Number(trackedId);
    const trackedSide = ev.A.some(e => e.id === id) ? 'A' : (ev.B.some(e => e.id === id) ? 'B' : null);
    if (!trackedSide) return null;
    const liveRanks = new Map();
    [...playersAfter].filter(p => p.active !== false).sort(compareLp).forEach((p, i) => liveRanks.set(p.id, i + 1));
    const pack = side => ev[side].map(e => {
      const p = playersAfter[e.id - 1];
      const placed = Boolean(p.placed);
      const effectiveAbilityCents = e.effectiveAbilityCents === undefined ? p.abilityCents : e.effectiveAbilityCents;
      const matchAbilityCents = e.matchAbilityCents === undefined
        ? effectiveAbilityCents : e.matchAbilityCents;
      return {
        id: e.id,
        abilityCents: p.abilityCents,
        effectiveAbilityCents,
        matchAbilityCents,
        effectiveRole: e.effectiveRole === undefined ? (p.role || null) : e.effectiveRole,
        boostedBy: e.boostedBy === undefined ? null : e.boostedBy,
        boostId: e.boostId === undefined ? null : e.boostId,
        role: p.role || null,
        isSmurf: Boolean(p.smurfOf),
        smurfOf: p.smurfOf || null,
        mainTierAtCreation: p.mainTierAtCreation ? { ...p.mainTierAtCreation } : null,
        mainRankAtCreation: p.mainRankAtCreation === undefined ? null : p.mainRankAtCreation,
        performanceCents: e.performanceCents,
        basePerformanceCents: e.basePerformanceCents,
        heroBonusCents: e.heroBonusCents,
        heroOwned: Boolean(e.heroOwned),
        heroBy: e.heroBy === undefined ? null : e.heroBy,
        mismatchRolled: Boolean(e.mismatchRolled),
        mismatchPenaltyCents: e.mismatchPenaltyCents || 0,
        teamPerformanceRank: e.teamPerformanceRank,
        teamBest: Boolean(e.teamBest),
        fishHighlight: Boolean(e.fishHighlight),
        promotionSeries: e.promotionSeries ? { ...e.promotionSeries } : null,
        commandTier: e.commandTier || null,
        commandBy: e.commandBy === undefined ? null : e.commandBy,
        commandApplied: Boolean(e.commandApplied),
        commandAppliedBy: e.commandAppliedBy === undefined ? [] : e.commandAppliedBy.slice(),
        commandAppliedBonusCents: e.commandAppliedBonusCents || 0,
        roll: e.roll,
        lp: p.lp,
        mmr: p.mmr,
        games: p.games,
        placementTarget: p.placementTarget,
        placed,
        majorTierIndex: p.majorTierIndex,
        promotionCount: p.promotionCount,
        promotedThisMatch: Boolean(p.promotedThisMatch),
        tier: placed ? liveTier(p, liveRanks.get(p.id)) : null
      };
    }).sort((a, b) => (b.performanceCents - a.performanceCents)
      || (b.matchAbilityCents - a.matchAbilityCents)
      || (a.id - b.id));
    const A = pack('A');
    const B = pack('B');
    const winner = ev.winner;
    const loser = winner === 'A' ? 'B' : 'A';
    const teams = { A, B };
    const trackedEntry = teams[trackedSide].find(e => e.id === id);
    const rec = {
      event: ev.index,
      stage: ev.stage,
      stageIndex: ev.stageIndex,
      cycle: ev.stage === 'placement' ? ev.cycle : null,
      round: ev.stage === 'official' ? ev.round : null,
      trackedId: id,
      trackedSide,
      won: trackedSide === winner,
      winner,
      mvpId: teams[winner][0].id,
      svpId: teams[loser][0].id,
      scoreA: ev.sumA,
      scoreB: ev.sumB,
      promoted: Boolean(trackedEntry.promotedThisMatch),
      promotionCount: trackedEntry.promotionCount || 0,
      promotionSeries: trackedEntry.promotionSeries ? { ...trackedEntry.promotionSeries } : null,
      teams,
      teamAdjustments: ev.teamAdjustments,
      effects: ev.effects,
      tracked: trackedEntry,
      trackedRank: teams[trackedSide].findIndex(e => e.id === id) + 1,
      teamAverageCents: (trackedSide === 'A' ? ev.sumA : ev.sumB) / 5,
      badges: []
    };
    rec.badges = trackedBadgeKeys(rec);
    return rec;
  }

  /**
   * Every record that belongs in one selected player's tracking log for this
   * match. Besides the player's own appearance, a selected booster's log also
   * collects each covered appearance of the account they boosted, and a
   * selected smurf owner's log also collects every appearance of their smurf.
   * The featured account stays `trackedId` for the match view; `relation` and
   * `trackingOwnerId` say why the record was attached to the selected player.
   */
  function buildTrackedRecords(ev, playersAfter, trackedId) {
    const ownerId = Number(trackedId);
    const records = [];
    const seen = new Set();
    const add = (accountId, relation) => {
      if (seen.has(accountId)) return;
      const rec = buildTrackedMatch(ev, playersAfter, accountId);
      if (!rec) return;
      seen.add(accountId);
      records.push({ ...rec, relation, trackingOwnerId: ownerId });
    };
    add(ownerId, 'self');
    for (const p of playersAfter) {
      if (p.smurfOf === ownerId) add(p.id, 'smurf');
    }
    for (const entry of [...ev.A, ...ev.B]) {
      if (entry.boostedBy === ownerId) add(entry.id, 'boost');
    }
    return records;
  }

  /**
   * Counts for the additional records in a selected player's log. They are
   * deliberately separate from the owner's own career summary: a smurf's
   * results belong to the smurf account and a boosted result belongs to the
   * target account, even though both are recorded alongside the selected main.
   */
  function trackedRelatedSummary(log, trackedId) {
    const ownerId = Number(trackedId);
    const groups = new Map();
    const receivedGroups = new Map();
    let smurfGames = 0;
    let boostGames = 0;
    let receivedBoostGames = 0;
    for (const rec of log) {
      if (rec.trackingOwnerId !== ownerId) continue;
      // A selected player's own appearance can itself be a boosted
      // appearance. Keep that history on the selected account: count every
      // covered self record and group it by the live boost order.
      if (rec.trackedId === ownerId && rec.tracked && rec.tracked.boostedBy) {
        receivedBoostGames += 1;
        const key = rec.tracked.boostId === null || rec.tracked.boostId === undefined
          ? `booster:${rec.tracked.boostedBy}`
          : `order:${rec.tracked.boostId}`;
        if (!receivedGroups.has(key)) {
          receivedGroups.set(key, {
            orderId: rec.tracked.boostId === null || rec.tracked.boostId === undefined
              ? null : rec.tracked.boostId,
            boosterId: rec.tracked.boostedBy,
            games: 0
          });
        }
        receivedGroups.get(key).games += 1;
      }
      if (rec.relation !== 'smurf' && rec.relation !== 'boost') continue;
      if (rec.relation === 'smurf') smurfGames += 1;
      else boostGames += 1;
      const key = `${rec.relation}:${rec.trackedId}`;
      if (!groups.has(key)) groups.set(key, { relation: rec.relation, id: rec.trackedId, games: 0, wins: 0 });
      const group = groups.get(key);
      group.games += 1;
      if (rec.won) group.wins += 1;
    }
    const accounts = [...groups.values()];
    return {
      smurfGames,
      boostGames,
      extraGames: smurfGames + boostGames,
      smurfAccounts: accounts.filter(a => a.relation === 'smurf'),
      boostedAccounts: accounts.filter(a => a.relation === 'boost'),
      receivedBoostGames,
      receivedBoostOrders: [...receivedGroups.values()]
    };
  }

  /**
   * Career summary for the tracked player, computed from exactly the logged
   * appearances. Win rate and the MVP+SVP share both use all appearances,
   * including placement matches and any unplaced-to-placed official games
   * (the same population as the log).
   */
  function trackedSummary(log, trackedId) {
    const id = Number(trackedId);
    let games = 0;
    let wins = 0;
    let mvpCount = 0;
    let svpCount = 0;
    let promotions = 0;
    let winRun = 0;
    let lossRun = 0;
    let longestWinStreak = 0;
    let longestLossStreak = 0;
    let challengeGames = 0;
    let challengeWins = 0;
    const startedSeries = new Set();
    const passedSeries = new Set();
    const failedSeries = new Set();
    for (const rec of log) {
      if (rec.trackedId !== id) continue;
      games += 1;
      if (rec.won) {
        wins += 1;
        winRun += 1;
        lossRun = 0;
        if (winRun > longestWinStreak) longestWinStreak = winRun;
      } else {
        lossRun += 1;
        winRun = 0;
        if (lossRun > longestLossStreak) longestLossStreak = lossRun;
      }
      if (rec.mvpId === id) mvpCount += 1;
      if (rec.svpId === id) svpCount += 1;
      if (rec.promoted) promotions += 1;
      const promotion = rec.tracked && rec.tracked.promotionSeries;
      if (promotion) {
        startedSeries.add(promotion.seriesId);
        if (promotion.game !== null && promotion.game !== undefined) {
          challengeGames += 1;
          if (rec.won) challengeWins += 1;
        }
        if (promotion.status === 'passed') passedSeries.add(promotion.seriesId);
        if (promotion.status === 'failed') failedSeries.add(promotion.seriesId);
      }
    }
    const mvpSvpCount = mvpCount + svpCount;
    return {
      games,
      wins,
      losses: games - wins,
      winRate: games ? wins / games : 0,
      mvpCount,
      svpCount,
      promotions,
      mvpSvpCount,
      mvpSvpRate: games ? mvpSvpCount / games : 0,
      longestWinStreak,
      longestLossStreak,
      promotionSeriesStarted: startedSeries.size,
      promotionSeriesPassed: passedSeries.size,
      promotionSeriesFailed: failedSeries.size,
      challengeGames,
      challengeWins,
      challengeLosses: challengeGames - challengeWins
    };
  }

  const api = {
    CONFIG, TIER_DEFS, TIER_BY_KEY, TRACKED_BADGE_DEFS, ROLE_DEFS, PROMOTION_GATES,
    isProRole, commandChanceForRank, heroOwnershipChanceForRank,
    mulberry32, shuffle, compareComposite, compareLp, compositeScore, bestSplit, settlePlayer, matchAwardIds,
    applyPerformanceBonus, settleOfficialMatch, simulate, averageRanks, majorTierIndexFromLp, updateMajorTierAfterMatch,
    createPlayback, applyNext, applyToEnd, tierFromLp, liveTier, finalTier,
    tierLevel, computeReliability, trackedBadgeKeys, buildTrackedMatch, buildTrackedRecords,
    trackedRelatedSummary, trackedSummary,
    signed
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RankEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
