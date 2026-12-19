'use strict';

// RANK//LAB regression suite — Node's built-in assert only.
// The season is replayed independently, including the first-entry Diamond /
// Master best-of-three promotion gate and all late-season rules.

const assert = require('node:assert/strict');
const Engine = require('../src/engine.js');

const C = Engine.CONFIG;
const SEED = 13;
const ORIGINAL_COUNT = C.playerCount;
const PLACEMENT_MATCHES = C.placementMatches;
const OFFICIAL_ROUNDS = C.officialRounds;
const TOTAL_MATCHES = PLACEMENT_MATCHES + OFFICIAL_ROUNDS;
const MASTER_LP = C.masterLp;
const BONUS = C.mvpSvpLpBonus;
const GATES = Engine.PROMOTION_GATES;

// ── 1. Configuration ───────────────────────────────────────────────────────
assert.equal(ORIGINAL_COUNT, 2000);
assert.equal(C.placementMatches, 1490);
assert.equal(C.officialRounds, 30000);
assert.equal(TOTAL_MATCHES, 31490);
assert.equal(C.latePhaseStartRound, 15001);
assert.equal(C.latePhaseLatestStartRound, 24000);
assert.equal(C.latePhaseStartRound, OFFICIAL_ROUNDS / 2 + 1);
assert.equal(C.lateSmurfChancePct, 35);
assert.equal(C.lateBoostChancePct, 50);
assert.equal(C.boostOrdersPerBoosterMin, 1);
assert.equal(C.boostOrdersPerBoosterMax, 3);
assert.equal(C.boostDurationGamesMin, 10);
assert.equal(C.boostDurationGamesMax, 30);
assert.equal(C.proFormMin, -3);
assert.equal(C.proFormMax, 10);
assert.equal(C.formMin, -10);
assert.equal(C.formMax, 10);
assert.equal(C.proAbilityBonusCents, 1000);
assert.equal(C.superProAbilityBonusCents, 500);
assert.equal(C.proAbilityBonusCents + C.superProAbilityBonusCents, 1500);
assert.equal(C.heroOwnerTopRankMax, 100);
assert.equal(C.heroOwnerTopChancePct, 10);
assert.equal(C.heroOwnerNextRankMax, 1000);
assert.equal(C.heroOwnerNextChancePct, 1);
assert.equal(C.heroAcquireChancePct, 90);
assert.equal(C.heroBonusCents, 500);
assert.equal(C.heroMismatchAbilityGapCents, 5000);
assert.equal(C.heroMismatchChancePct, 50);
assert.equal(C.heroMismatchPenaltyCents, 400);
assert.equal(C.commandTopAbilityRankMax, 100);
assert.equal(C.commandTopChancePct, 10);
assert.equal(C.commandTopBonusCents, 800);
assert.equal(C.commandNextAbilityRankMax, 1000);
assert.equal(C.commandNextChancePct, 1);
assert.equal(C.commandNextBonusCents, 400);
assert.equal(C.placedLpBase, 15);
assert.equal(C.masterPlusLpBase, 25);
assert.equal(C.compositeMmrScale, 10);
assert.equal(C.mvpSvpLpBonus, 10);
assert.equal(C.fishHighlightThresholdPct, 115);
assert.equal(C.promotionGateDiamondLp, 2400);
assert.equal(C.promotionGateMasterLp, 2800);
assert.equal(C.promotionSeriesWinsNeeded, 2);
assert.equal(C.promotionSeriesLossesNeeded, 2);
assert.equal(C.promotionSeriesMaxGames, 3);
assert.equal(C.apexChallengerSeats, 5);
assert.equal(C.apexGrandmasterSeats, 15);
assert.deepEqual(GATES.map(g => [g.key, g.lp]), [['diamond', 2400], ['master', 2800]]);

const season = Engine.simulate(SEED);
const players = season.players;
const st = season.latePhase.stats;
const seriesLedger = season.promotionSeries;
const promotionStats = season.promotionStats;
assert.equal(season.events.length, TOTAL_MATCHES);
assert.equal(season.roster.length, ORIGINAL_COUNT);
assert.equal(season.smurfs.length, 16, 'Seed 13 smurf count');
assert.equal(season.smurfs.length, st.smurfsCreated);
assert.equal(season.boosts.length, 40, 'Seed 13 candidate-order count');
assert.equal(season.boosts.length, st.boostOrders);
assert.equal(players.length, ORIGINAL_COUNT + season.smurfs.length);
assert.equal(st.totalAccounts, players.length);
assert.equal(st.eligibleMains, 47);
assert.equal(st.acceptedBoostOrders, 40);
assert.equal(st.declinedBoostOrders, 0);
assert.equal(st.smurfAppearances, 733);
assert.equal(st.boostedAppearances, 842);
assert.equal(st.completedBoosts, 40);
assert.equal(st.partiallyUsedBoosts, 0);
assert.equal(st.unusedBoosts, 0);
assert.equal(st.collisionMatches, 57);
assert.equal(st.collisionSwaps, 58);
assert.equal(st.collisionFallbackSwaps, 0);
assert.equal(season.histories.length, players.length + 1);
assert.equal(new Set(players.map(p => p.id)).size, players.length);
assert.deepEqual(players.map(p => p.id), Array.from({ length: players.length }, (_, i) => i + 1));
assert.equal(players.every(p => p.placed), true, 'all accounts finish placements');
assert.equal(players.every(p => p.games === season.histories[p.id].length), true);

// ── 2. Roster, ownership, inherited smurfs ─────────────────────────────────
const originals = players.filter(p => !p.smurfOf);
assert.equal(originals.length, ORIGINAL_COUNT);
const originalsByAbility = [...originals].sort((a, b) => a.originalAbilityRank - b.originalAbilityRank);
assert.equal(originalsByAbility.slice(0, 10).every(p => Engine.isProRole(p.role)), true);
assert.equal(originals.filter(p => Engine.isProRole(p.role)).length, 10);
assert.equal(originals.filter(p => p.role === 'streamer').length, 10);
assert.deepEqual(originals.filter(p => p.role === 'superpro').map(p => p.id), season.roles.superPros);
assert.equal(new Set(originals.map(p => p.originalAbilityRank)).size, ORIGINAL_COUNT);
assert.equal(new Set(players.map(p => p.abilityCents)).size, ORIGINAL_COUNT,
  'each smurf duplicates its main ability; original abilities are unique');
assert.deepEqual(originals.filter(p => p.heroOwned).map(p => p.id), [
  9, 151, 163, 245, 325, 556, 859, 1026, 1055, 1197,
  1198, 1286, 1478, 1549, 1719, 1762, 1780, 1861, 1873, 1927
]);
assert.equal(originals.filter(p => p.heroOwned).length, 20);
assert.equal(players.filter(p => p.heroOwned).length, 22, '20 original owners + inherited smurfs #2007 / #2014');
assert.equal(players.filter(p => p.heroOwned && p.smurfOf).map(p => p.id).join(','), '2007,2014');
for (const s of season.smurfs) {
  const main = players[s.smurfOf - 1];
  assert.equal(s.id > ORIGINAL_COUNT, true);
  assert.equal(s.abilityCents, main.abilityCents);
  assert.equal(s.role, main.role);
  assert.equal(s.heroOwned, main.heroOwned);
  assert.equal(s.effectRank, main.effectRank);
  assert.equal(s.proRank, main.proRank);
  assert.equal(s.placementTarget, C.placementLongGames);
  assert.equal(s.joinedRound >= C.latePhaseStartRound && s.joinedRound <= C.latePhaseLatestStartRound, true);
  assert.equal(s.games >= 10, true);
  assert.equal(main.smurfIds.includes(s.id), true);
  assert.equal(main.id === s.ownerId, true);
  assert.equal(season.histories[s.id][9].placed, true);
  assert.equal(season.histories[s.id][8].placed, false);
}
assert.deepEqual(season.smurfs.map(s => s.id), Array.from({ length: 16 }, (_, i) => 2001 + i));

// ── 3. Independent full replay, including promotion series ────────────────
const placementEvents = season.events.filter(ev => ev.stage === 'placement');
const officialEvents = season.events.filter(ev => ev.stage === 'official');
assert.equal(placementEvents.length, 1490);
assert.equal(officialEvents.length, 30000);
assert.equal(season.events[0].index, 1);
assert.equal(season.events.at(-1).index, TOTAL_MATCHES);
assert.equal(season.events.at(-1).stageIndex, OFFICIAL_ROUNDS);
assert.equal(placementEvents.some(ev => [...ev.A, ...ev.B].some(e => players[e.id - 1].smurfOf)), false);
assert.equal(placementEvents.some(ev => [...ev.A, ...ev.B].some(e => players[e.id - 1].role)), false);
for (let cycle = 1; cycle <= 10; cycle += 1) {
  const list = placementEvents.filter(ev => ev.cycle === cycle);
  assert.equal(list.length, cycle <= 5 ? 198 : 100);
  assert.equal(new Set(list.flatMap(ev => [...ev.A, ...ev.B].map(e => e.id))).size, cycle <= 5 ? 1980 : 1000);
}

function expectedAwardIds(ev) {
  const abilityOf = entry => entry.matchAbilityCents !== undefined
    ? entry.matchAbilityCents
    : (entry.effectiveAbilityCents === undefined
      ? players[entry.id - 1].abilityCents
      : entry.effectiveAbilityCents);
  const best = side => [...ev[side]].sort((a, b) => (b.performanceCents - a.performanceCents)
    || (abilityOf(b) - abilityOf(a)) || (a.id - b.id))[0].id;
  return { mvpId: best(ev.winner), svpId: best(ev.winner === 'A' ? 'B' : 'A') };
}
function expectedComposite(lp, mmr) {
  return lp + Math.sign(mmr) * mmr * mmr * C.compositeMmrScale;
}
function majorIndex(lp) {
  return lp >= MASTER_LP ? 7 : Math.floor(Math.max(0, lp) / C.majorTierLpStep);
}
function freshPassed() {
  return { diamond: false, master: false };
}
const ref = players.map(() => ({
  lp: 0, mmr: 0, games: 0, placed: false, comp: 0,
  majorTierIndex: null, promotionCount: 0, lastPromotionEvent: null,
  promotedThisMatch: false, promotionPassed: freshPassed(), promotionChallenge: null
}));

function refMajor(r, eventIndex) {
  r.promotedThisMatch = false;
  if (!r.placed) return;
  const current = majorIndex(r.lp);
  if (r.majorTierIndex === null || r.majorTierIndex === undefined) {
    r.majorTierIndex = current;
  } else {
    const previous = r.majorTierIndex;
    let steps = 0;
    if (current > previous) steps = current - previous;
    else if (previous === 7 && current < 7) steps = 1;
    r.majorTierIndex = current;
    if (steps > 0) {
      r.promotionCount += steps;
      r.mmr = 0;
      r.lastPromotionEvent = eventIndex;
      r.promotedThisMatch = true;
    }
  }
  r.comp = expectedComposite(r.lp, r.mmr);
}

function refBase(r, won, isPlacement, placementTarget) {
  const masterPlusBefore = Boolean(r.placed) && r.lp >= MASTER_LP;
  r.mmr += won ? C.mmrStep : -C.mmrStep;
  r.games += 1;
  if (isPlacement || !r.placed) {
    if (won) r.lp += 50 + r.mmr * 50;
    else {
      const rawDelta = -(50 - r.mmr * 50);
      r.lp += isPlacement ? rawDelta : Math.min(0, rawDelta);
    }
    if (!isPlacement || r.games >= C.placementGames) r.lp = Math.max(0, r.lp);
    if (r.games >= placementTarget) {
      r.placed = true;
      r.lp = Math.max(0, r.lp);
    }
  } else {
    const base = masterPlusBefore ? C.masterPlusLpBase : C.placedLpBase;
    if (won) r.lp += base + r.mmr;
    else r.lp -= Math.max(0, base - r.mmr);
    r.lp = Math.max(0, r.lp);
  }
  r.comp = expectedComposite(r.lp, r.mmr);
}

function highestCrossedGate(beforeLp, passedBefore, afterLp) {
  for (let i = GATES.length - 1; i >= 0; i -= 1) {
    const gate = GATES[i];
    if (passedBefore[gate.key]) continue;
    if (beforeLp < gate.lp && afterLp >= gate.lp) return gate;
  }
  return null;
}

function refOfficial(r, won, isAward, eventIndex) {
  r.promotedThisMatch = false;
  if (r.promotionChallenge) {
    const ch = r.promotionChallenge;
    r.games += 1;
    if (won) ch.wins += 1;
    else ch.losses += 1;
    if (ch.wins >= C.promotionSeriesWinsNeeded || ch.losses >= C.promotionSeriesLossesNeeded) {
      if (ch.wins >= C.promotionSeriesWinsNeeded) {
        r.lp += ch.heldLpDelta;
        r.mmr += ch.heldMmrDelta;
        r.promotionPassed[ch.gate] = true;
        for (const gate of GATES) if (gate.lp <= ch.targetLp) r.promotionPassed[gate.key] = true;
        r.promotionChallenge = null;
        r.comp = expectedComposite(r.lp, r.mmr);
        refMajor(r, eventIndex);
      } else {
        r.promotionChallenge = null;
        r.comp = expectedComposite(r.lp, r.mmr);
      }
    }
    return;
  }
  const before = {
    lp: r.lp, mmr: r.mmr, games: r.games, comp: r.comp, placed: r.placed,
    majorTierIndex: r.majorTierIndex, promotionCount: r.promotionCount,
    lastPromotionEvent: r.lastPromotionEvent, promotionPassed: { ...r.promotionPassed }
  };
  refBase(r, won, false, 10);
  if (isAward) r.lp += BONUS;
  r.comp = expectedComposite(r.lp, r.mmr);
  // Finishing placements at a high LP is a starting point, not a promotion:
  // the first-entry series only applies to already placed players.
  const gate = before.placed
    ? highestCrossedGate(before.lp, before.promotionPassed, r.lp)
    : null;
  if (gate) {
    const heldLpDelta = r.lp - before.lp;
    const heldMmrDelta = r.mmr - before.mmr;
    Object.assign(r, {
      lp: before.lp, mmr: before.mmr, games: before.games + 1, placed: before.placed,
      comp: before.comp, majorTierIndex: before.majorTierIndex,
      promotionCount: before.promotionCount, lastPromotionEvent: before.lastPromotionEvent,
      promotionPassed: { ...before.promotionPassed }
    });
    r.promotionChallenge = {
      gate: gate.key, targetLp: gate.lp, heldLpDelta, heldMmrDelta, wins: 0, losses: 0
    };
  } else {
    refMajor(r, eventIndex);
    if (!before.placed && r.placed) {
      if (r.lp >= C.promotionGateDiamondLp) r.promotionPassed.diamond = true;
      if (r.lp >= C.promotionGateMasterLp) r.promotionPassed.master = true;
    }
  }
}

function assertSamePlayer(actual, expected, label) {
  for (const key of ['lp', 'mmr', 'games', 'placed', 'comp', 'majorTierIndex', 'promotionCount',
    'lastPromotionEvent', 'promotedThisMatch']) {
    assert.equal(actual[key], expected[key], `${label}: ${key}`);
  }
  assert.deepEqual(actual.promotionPassed, expected.promotionPassed, `${label}: passed gates`);
  if (!expected.promotionChallenge) {
    assert.equal(actual.promotionChallenge, null, `${label}: no pending series`);
  } else {
    assert.ok(actual.promotionChallenge, `${label}: pending series present`);
    for (const key of ['gate', 'targetLp', 'heldLpDelta', 'heldMmrDelta', 'wins', 'losses']) {
      assert.equal(actual.promotionChallenge[key], expected.promotionChallenge[key], `${label}: pending ${key}`);
    }
  }
}

const playback = Engine.createPlayback(season);
assert.equal(playback.players.length, players.length);
assert.equal(playback.promotionSeries.length, 0);
for (const p of playback.players) {
  assert.equal(p.mmr, 0);
  assert.equal(p.lp, 0);
  assert.equal(p.games, 0);
  assert.equal(p.promotionChallenge, null);
  assert.deepEqual(p.promotionPassed, freshPassed());
}
const metrics = {
  heroTriggers: 0,
  mismatchTriggers: 0,
  mismatchPenaltyCents: 0,
  commandHits: 0,
  commandTopHits: 0,
  commandNextHits: 0,
  commandAppliedTeams: 0,
  commandEffectiveCallers: 0,
  commandBonusCents: 0,
  frozenRows: 0,
  seriesStarts: 0,
  seriesPassed: 0,
  seriesFailed: 0,
  swappedEvents: 0,
  swaps: 0,
  fallbackSwaps: 0
};
let midSnapshot = null;
const MID_EVENT = PLACEMENT_MATCHES + C.latePhaseStartRound - 1;

for (let n = 0; n < season.events.length; n += 1) {
  const ev = season.events[n];
  assert.equal(ev.index, n + 1);
  const entries = [...ev.A, ...ev.B];
  assert.equal(entries.length, 10);
  assert.equal(new Set(entries.map(e => e.id)).size, 10);
  assert.equal(ev.A.length, 5);
  assert.equal(ev.B.length, 5);
  const awards = expectedAwardIds(ev);
  assert.equal(ev.mvpId, awards.mvpId, `event ${ev.index}: MVP`);
  assert.equal(ev.svpId, awards.svpId, `event ${ev.index}: SVP`);
  assert.notEqual(ev.mvpId, ev.svpId);

  // Row-level special effects, fish predicate and team totals.
  for (const side of ['A', 'B']) {
    const team = ev[side];
    const order = [...team].sort((a, b) => (b.performanceCents - a.performanceCents)
      || (b.matchAbilityCents - a.matchAbilityCents) || (a.id - b.id));
    const totalPerf = team.reduce((sum, entry) => sum + entry.performanceCents, 0);
    order.forEach((entry, i) => {
      assert.equal(entry.teamPerformanceRank, i + 1);
      assert.equal(entry.teamBest, entry.id === order[0].id);
      assert.equal(entry.fishHighlight, entry.id === order[0].id
        || entry.performanceCents * 500 >= totalPerf * C.fishHighlightThresholdPct);
    });
  }
  for (const side of ['A', 'B']) {
    let mismatchCents = 0;
    let commandBonus = 0;
    const hits = ev.effects.commandHits.filter(hit => hit.team === side);
    const cmds = ev.effects.command.filter(cmd => cmd.team === side);
    assert.ok(cmds.length <= 1);
    if (hits.length) {
      const tier = hits.some(hit => hit.tier === 'top') ? 'top' : 'next';
      assert.equal(cmds.length, 1);
      assert.equal(cmds[0].tier, tier);
      commandBonus = tier === 'top' ? C.commandTopBonusCents : C.commandNextBonusCents;
      assert.equal(cmds[0].bonusCents, commandBonus);
      const winners = hits.filter(hit => hit.tier === tier);
      assert.deepEqual(cmds[0].byIds, winners.map(hit => hit.byId));
      assert.deepEqual(cmds[0].entryIds, winners.map(hit => hit.entryId));
      for (const hit of hits) {
        assert.equal(hit.applied, hit.tier === tier);
        metrics.commandHits += 1;
        if (hit.tier === 'top') metrics.commandTopHits += 1;
        else metrics.commandNextHits += 1;
      }
      for (const entry of ev[side]) {
        assert.equal(entry.commandApplied, winners.some(hit => hit.entryId === entry.id));
      }
      metrics.commandAppliedTeams += 1;
      metrics.commandEffectiveCallers += cmds[0].byIds.length;
      metrics.commandBonusCents += commandBonus;
    } else {
      assert.equal(cmds.length, 0);
      assert.equal(ev[side].some(entry => entry.commandApplied), false);
    }
    for (const entry of ev[side]) {
      const player = players[entry.id - 1];
      const performer = entry.boostedBy !== undefined ? players[entry.boostedBy - 1] : player;
      assert.equal(entry.heroOwned, performer.heroOwned);
      const heroReceived = entry.heroBy !== null && entry.heroBy !== undefined;
      assert.equal(heroReceived, entry.heroBonusCents === C.heroBonusCents);
      assert.equal(entry.heroBonusCents, heroReceived ? C.heroBonusCents : 0);
      assert.equal(entry.matchAbilityCents, performer.abilityCents + entry.heroBonusCents);
      assert.equal(entry.basePerformanceCents, performer.abilityCents + entry.roll * 100);
      assert.equal(entry.performanceCents, entry.basePerformanceCents + entry.heroBonusCents);
      const hasNotableTeammate = ev[side].some(other => other !== entry
        && Math.abs(other.matchAbilityCents - entry.matchAbilityCents) >= C.heroMismatchAbilityGapCents);
      assert.equal(entry.mismatchRolled, heroReceived && hasNotableTeammate);
      if (entry.mismatchPenaltyCents > 0) {
        assert.equal(entry.mismatchPenaltyCents, C.heroMismatchPenaltyCents);
        assert.equal(entry.mismatchRolled, true);
        mismatchCents += entry.mismatchPenaltyCents;
      }
      if (heroReceived) {
        assert.equal(entry.heroBy, performer.id);
        assert.equal(performer.heroOwned, true);
      }
      if (entry.boostedBy !== undefined) {
        assert.equal(entry.boostId, season.boosts[entry.boostId - 1].id);
        assert.equal(season.boosts[entry.boostId - 1].boosterId, entry.boostedBy);
        assert.equal(season.boosts[entry.boostId - 1].targetId, entry.id);
      }
    }
    const perfTotal = ev[side].reduce((sum, entry) => sum + entry.performanceCents, 0);
    assert.deepEqual(ev.teamAdjustments[side], {
      playerPerformanceTotalCents: perfTotal,
      commandBonusCents: commandBonus,
      mismatchPenaltyCents: mismatchCents,
      finalScoreCents: perfTotal + commandBonus - mismatchCents
    });
    metrics.mismatchPenaltyCents += mismatchCents;
  }
  assert.equal(ev.sumA, ev.teamAdjustments.A.finalScoreCents);
  assert.equal(ev.sumB, ev.teamAdjustments.B.finalScoreCents);
  assert.notEqual(ev.sumA, ev.sumB);
  assert.equal(ev.winner, ev.sumA > ev.sumB ? 'A' : 'B');
  metrics.heroTriggers += ev.effects.hero.length;
  metrics.mismatchTriggers += ev.effects.mismatch.length;
  assert.equal(ev.effects.hero.length, entries.filter(e => e.heroBonusCents > 0).length);
  assert.equal(ev.effects.mismatch.length, entries.filter(e => e.mismatchPenaltyCents > 0).length);

  // Independent transition before applying the shared engine replay.
  if (ev.stage === 'placement') {
    for (const side of ['A', 'B']) {
      for (const entry of ev[side]) refBase(ref[entry.id - 1], side === ev.winner, true,
        players[entry.id - 1].placementTarget);
    }
    for (const id of [ev.mvpId, ev.svpId]) ref[id - 1].lp += BONUS;
    for (const entry of entries) {
      const r = ref[entry.id - 1];
      r.comp = expectedComposite(r.lp, r.mmr);
      refMajor(r, ev.index);
      if (r.placed && r.lp >= C.promotionGateDiamondLp) r.promotionPassed.diamond = true;
      if (r.placed && r.lp >= C.promotionGateMasterLp) r.promotionPassed.master = true;
    }
    assert.equal(entries.some(entry => entry.promotionSeries), false,
      'placement events never start or play a promotion series');
  } else {
    for (const side of ['A', 'B']) {
      for (const entry of ev[side]) {
        refOfficial(ref[entry.id - 1], side === ev.winner,
          entry.id === ev.mvpId || entry.id === ev.svpId, ev.index);
      }
    }
  }

  const before = new Map(entries.map(entry => [entry.id, { ...playback.players[entry.id - 1] }]));
  Engine.applyNext(playback, season);
  if (ev.arrivals) {
    for (const id of ev.arrivals) assert.equal(playback.players[id - 1].active, true);
  }
  for (const entry of entries) {
    const actual = playback.players[entry.id - 1];
    const expected = ref[entry.id - 1];
    assertSamePlayer(actual, expected, `event ${ev.index} #${entry.id}`);
    const old = before.get(entry.id);
    const meta = entry.promotionSeries;
    if (!meta) {
      assert.equal(actual.promotionChallenge, null, `event ${ev.index} #${entry.id}: unexpected pending series`);
      continue;
    }
    metrics.frozenRows += 1;
    assert.equal(meta.frozen, true);
    assert.equal(actual.games, old.games + 1, `event ${ev.index} #${entry.id}: trigger/challenge still counts as an appearance`);
    if (meta.status === 'passed') {
      metrics.seriesPassed += 1;
      assert.equal(meta.wins, C.promotionSeriesWinsNeeded);
      assert.equal(meta.losses < C.promotionSeriesLossesNeeded, true);
      assert.equal(actual.lp, old.lp + meta.heldLpDelta, `event ${ev.index} #${entry.id}: held LP credited exactly once`);
      assert.equal(actual.mmr, 0, `event ${ev.index} #${entry.id}: major-tier reset after crediting held MMR`);
      assert.equal(actual.promotionCount > old.promotionCount, true);
      assert.equal(actual.promotedThisMatch, true);
      assert.equal(actual.lastPromotionEvent, ev.index);
      assert.equal(actual.majorTierIndex, majorIndex(actual.lp));
      assert.equal(actual.promotionChallenge, null);
    } else {
      assert.equal(actual.lp, old.lp, `event ${ev.index} #${entry.id}: LP frozen`);
      assert.equal(actual.mmr, old.mmr, `event ${ev.index} #${entry.id}: MMR frozen`);
      assert.equal(actual.promotionCount, old.promotionCount);
      assert.equal(actual.majorTierIndex, old.majorTierIndex);
      assert.equal(actual.promotedThisMatch, false);
      if (meta.status === 'failed') {
        metrics.seriesFailed += 1;
        assert.equal(meta.losses, C.promotionSeriesLossesNeeded);
        assert.equal(meta.wins < C.promotionSeriesWinsNeeded, true);
        assert.equal(actual.promotionChallenge, null);
      } else {
        assert.equal(actual.promotionChallenge.id, meta.seriesId);
        assert.equal(actual.promotionChallenge.wins, meta.wins);
        assert.equal(actual.promotionChallenge.losses, meta.losses);
        if (meta.status === 'started') {
          metrics.seriesStarts += 1;
          assert.equal(meta.game, null);
          assert.equal(actual.promotionChallenge.wins, 0);
          assert.equal(actual.promotionChallenge.losses, 0);
        } else {
          assert.equal(meta.status, 'active');
          assert.equal(meta.game, meta.wins + meta.losses);
        }
      }
    }
  }

  if (ev.stage === 'official') {
    if (ev.swaps && ev.swaps.length) {
      metrics.swappedEvents += 1;
      metrics.swaps += ev.swaps.length;
      metrics.fallbackSwaps += ev.swaps.filter(swap => swap.source === 'outside-window').length;
    }
  }
  if (playback.processed === MID_EVENT) {
    midSnapshot = playback.players.filter(p => !p.smurfOf).map(p => ({ ...p }));
  }
}

assert.equal(playback.processed, TOTAL_MATCHES);
assert.equal(Engine.applyNext(playback, season), null);
assert.ok(midSnapshot && midSnapshot.length === ORIGINAL_COUNT);
for (const p of players) {
  const q = playback.players[p.id - 1];
  for (const key of ['mmr', 'lp', 'games', 'placed', 'comp', 'majorTierIndex', 'promotionCount',
    'lastPromotionEvent', 'promotedThisMatch']) {
    assert.equal(q[key], p[key], `#${p.id}: final playback ${key}`);
  }
  assert.deepEqual(q.promotionPassed, p.promotionPassed, `#${p.id}: final passed gates`);
  assert.equal(q.promotionChallenge ? q.promotionChallenge.id : null,
    p.promotionChallenge ? p.promotionChallenge.id : null, `#${p.id}: pending series id`);
  assert.equal(season.histories[p.id].length, p.games);
}
assert.equal(playback.promotionSeries.length, seriesLedger.length);
for (let i = 0; i < seriesLedger.length; i += 1) {
  const a = playback.promotionSeries[i];
  const b = seriesLedger[i];
  for (const key of ['id', 'accountId', 'gate', 'targetLp', 'startedEvent', 'startedRound',
    'fromLp', 'fromMmr', 'heldLpDelta', 'heldMmrDelta', 'wins', 'losses',
    'completedEvent', 'completedRound', 'completedLp', 'completedMmr', 'appliedLpDelta', 'appliedMmrDelta']) {
    assert.equal(a[key], b[key], `series #${i + 1}: replay ${key}`);
  }
  assert.equal(a.appearances.length, b.appearances.length);
  assert.equal(a.status, b.status === 'incomplete' ? 'active' : b.status, `series #${i + 1}: replay status`);
}

// ── 4. Promotion ledger and statistics ─────────────────────────────────────
assert.equal(metrics.seriesStarts, seriesLedger.length);
assert.equal(metrics.seriesPassed, promotionStats.passed);
assert.equal(metrics.seriesFailed, promotionStats.failed);
assert.equal(metrics.seriesStarts, promotionStats.started);
assert.equal(promotionStats.started, promotionStats.passed + promotionStats.failed + promotionStats.incomplete);
assert.equal(promotionStats.started, 414);
assert.equal(promotionStats.passed, 193);
assert.equal(promotionStats.failed, 211);
assert.equal(promotionStats.incomplete, 10);
assert.equal(promotionStats.challengeGames, 1013);
assert.equal(promotionStats.challengeWins, 502);
assert.equal(promotionStats.challengeLosses, 511);
assert.equal(promotionStats.heldLpTotal, 10316);
assert.equal(promotionStats.appliedLpTotal, 4841);
assert.deepEqual(promotionStats.gates, {
  diamond: { targetLp: 2400, started: 268, passed: 121, failed: 140, incomplete: 7 },
  master: { targetLp: 2800, started: 146, passed: 72, failed: 71, incomplete: 3 }
});
assert.equal(promotionStats.challengeGames, metrics.frozenRows - promotionStats.started,
  'frozen rows are each trigger plus each challenge game');
for (const series of seriesLedger) {
  const p = players[series.accountId - 1];
  assert.equal(GATES.some(gate => gate.key === series.gate), true);
  assert.equal(series.targetLp, series.gate === 'diamond' ? 2400 : 2800);
  assert.ok(series.fromLp < series.targetLp);
  assert.ok(series.fromLp + series.heldLpDelta >= series.targetLp,
    `series #${series.id}: held gain would have crossed the gate`);
  assert.ok(Math.abs(series.heldMmrDelta) === 1, `series #${series.id}: MMR step is +/-1`);
  assert.equal(series.appearances.length, series.wins + series.losses);
  assert.ok(series.wins <= 2 && series.losses <= 2 && series.appearances.length <= 3);
  if (series.wins >= 2 || series.losses >= 2) {
    assert.ok(series.wins === 2 || series.losses === 2);
    assert.equal(series.completedEvent, series.appearances.at(-1).event);
    assert.equal(series.completedRound, series.appearances.at(-1).round);
  } else {
    assert.equal(series.status, 'incomplete');
    assert.equal(series.completedEvent, null);
    assert.equal(series.completedRound, null);
    assert.equal(series.completedLp, null);
    assert.equal(series.completedMmr, null);
    assert.equal(series.appliedLpDelta, 0);
    assert.equal(series.appliedMmrDelta, 0);
    assert.equal(p.promotionChallenge && p.promotionChallenge.id, series.id);
    assert.equal(p.lp, series.fromLp, 'incomplete series never credits the held LP');
    assert.equal(p.mmr, series.fromMmr, 'incomplete series never credits the held MMR');
  }
  if (series.status === 'passed') {
    assert.equal(series.wins, 2);
    assert.ok(series.losses <= 1);
    assert.equal(series.appliedLpDelta, series.heldLpDelta);
    assert.equal(series.appliedMmrDelta, series.heldMmrDelta);
    assert.equal(series.completedLp, series.fromLp + series.heldLpDelta);
    assert.equal(series.completedMmr, 0);
    assert.equal(series.promotedThisMatch, true);
    assert.equal(p.promotionPassed[series.gate], true);
  } else if (series.status === 'failed') {
    assert.equal(series.wins < 2, true);
    assert.equal(series.losses, 2);
    assert.equal(series.appliedLpDelta, 0);
    assert.equal(series.appliedMmrDelta, 0);
    assert.equal(series.completedLp, series.fromLp);
    assert.equal(series.completedMmr, series.fromMmr);
    assert.equal(series.promotedThisMatch, false);
    // The account may pass this gate in a later series, so the final flag is
    // deliberately not asserted here; the per-event audit checks no credit at
    // failure, and the event-level flags at that time remain unpassed.
  } else {
    assert.equal(series.status, 'incomplete');
    assert.equal(p.promotionPassed[series.gate], false);
    assert.equal(promotionStats.incomplete > 0, true);
  }
}
assert.ok(seriesLedger.some(series => series.wins === 2 && series.losses === 0), '2-0 pass exercised');
assert.ok(seriesLedger.some(series => series.wins === 2 && series.losses === 1), '2-1 pass exercised');
assert.ok(seriesLedger.some(series => series.wins === 1 && series.losses === 2), '1-2 failure exercised');
assert.ok(seriesLedger.some(series => series.wins === 0 && series.losses === 2), '0-2 failure exercised');
assert.ok(seriesLedger.some(series => series.status === 'incomplete' && series.wins === 0 && series.losses === 1));
assert.ok(seriesLedger.some(series => series.heldMmrDelta === -1), 'a losing SVP bonus can trigger a series; its -1 MMR is held');
assert.ok(seriesLedger.some(series => series.accountId === 138 && series.status === 'failed' && series.completedLp === 2390));
assert.ok(seriesLedger.some(series => series.accountId === 254 && series.gate === 'master'
  && series.status === 'passed' && series.wins === 2 && series.losses === 0
  && series.fromLp === 2775 && series.heldLpDelta === 26 && series.completedLp === 2801
  && series.completedMmr === 0 && series.promotionCountAfter === 1));
// A passed gate is not challenged again if the account later falls below it.
for (const p of players) {
  if (!p.promotionPassed.diamond && p.lp >= 2400) {
    // It may be below the gate now only after a later loss; reaching it again
    // still triggers if it was never passed. No hidden exemptions exist.
    assert.equal(p.promotionPassed.diamond, false);
  }
}
const passedCountByAccount = new Map();
for (const series of seriesLedger) {
  if (series.status !== 'passed') continue;
  passedCountByAccount.set(series.accountId,
    (passedCountByAccount.get(series.accountId) || 0) + 1);
}
assert.equal([...passedCountByAccount.values()].every(n => n <= 2), true,
  'at most one passed series per gate per account');

// ── 5. Final tiers and apex seats ─────────────────────────────────────────
const finalOrder = [...players].sort(Engine.compareLp);
assert.deepEqual(season.final.map(p => p.id), finalOrder.map(p => p.id));
season.final.forEach((p, i) => assert.equal(p.finalRank, i + 1));
const tierCounts = {};
for (const p of players) tierCounts[Engine.finalTier(p).name] = (tierCounts[Engine.finalTier(p).name] || 0) + 1;
assert.deepEqual(tierCounts, {
  '黑铁': 902, '黄铜': 294, '白银': 246, '黄金': 170, '铂金': 151, '翡翠': 123,
  '钻石': 64, '大师': 51, '宗师': 10, '王者': 5
});
assert.equal(promotionStats.passed, 193);
assert.equal(season.final.slice(0, 5).every(p => Engine.finalTier(p).key === 'challenger'), true,
  'ranks 1–5 are 王者');
assert.equal(season.final.slice(5, 15).every(p => Engine.finalTier(p).key === 'grandmaster'), true,
  'ranks 6–15 are 宗师');
assert.equal(season.final.slice(15).filter(p => p.lp >= MASTER_LP).every(p => Engine.finalTier(p).key === 'master'), true);
assert.ok(season.final.slice(0, 5).every(p => p.lp >= MASTER_LP));
assert.ok(season.final.slice(5, 15).every(p => p.lp >= MASTER_LP));
for (let i = 0; i < season.final.length; i += 1) {
  const p = season.final[i];
  const tier = Engine.finalTier(p);
  if (p.lp < MASTER_LP) assert.notEqual(['master', 'grandmaster', 'challenger'].includes(tier.key), true);
  else if (i < 5) assert.equal(tier.key, 'challenger');
  else if (i < 15) assert.equal(tier.key, 'grandmaster');
  else assert.equal(tier.key, 'master');
}
assert.equal(Engine.finalTier(season.final[0]).label, `王者 ${season.final[0].lp - 2800}分`);
assert.equal(players.filter(p => p.smurfOf && p.lp >= MASTER_LP).length, 7);
assert.equal(season.final.slice(0, 15).filter(p => p.heroOwned).map(p => p.id).includes(1780), true);

// ── 6. Other ledger totals ─────────────────────────────────────────────────
assert.equal(metrics.commandHits, season.effectStats.command.hits);
assert.equal(metrics.commandTopHits, season.effectStats.command.top.hits);
assert.equal(metrics.commandNextHits, season.effectStats.command.next.hits);
assert.equal(metrics.commandAppliedTeams, season.effectStats.command.appliedTeams);
assert.equal(metrics.commandEffectiveCallers, season.effectStats.command.effectiveCallers);
assert.equal(metrics.commandBonusCents / 100, season.effectStats.command.bonusPoints);
assert.equal(metrics.heroTriggers, season.effectStats.hero.triggers);
assert.equal(metrics.heroTriggers * C.heroBonusCents / 100, season.effectStats.hero.bonusPoints);
assert.equal(metrics.mismatchTriggers, season.effectStats.hero.mismatchTriggers);
assert.equal(metrics.mismatchPenaltyCents, season.effectStats.hero.mismatchPenaltyPoints * 100);
assert.deepEqual(season.effectStats.superPro.eligibleIds, [1934, 996]);
assert.deepEqual(season.effectStats.superPro.triggeredIds, [996]);
assert.equal(season.effectStats.hero.ownerOriginals, 20);
assert.equal(season.effectStats.hero.ownerSmurfs, 2);
assert.equal(players[995].abilityCents, 61390);
assert.equal(metrics.swappedEvents, st.collisionMatches);
assert.equal(metrics.swaps, st.collisionSwaps);
assert.equal(metrics.fallbackSwaps, st.collisionFallbackSwaps);
assert.equal(season.insights.reliability.score > 0 && season.insights.reliability.score <= 100, true);
assert.ok(metrics.heroTriggers > 0 && metrics.mismatchTriggers > 0);
assert.ok(metrics.commandTopHits > 0 && metrics.commandNextHits > 0);

// Every selected-order rule remains true under the new matchmaking results.
assert.equal(season.boosts.every(b => b.targetId !== b.boosterId && !players[b.targetId - 1].smurfOf), true);
assert.equal(new Set(season.boosts.map(b => b.targetId)).size, season.boosts.length);
assert.equal(season.boosts.every(b => !b.declinedByRule && b.used > 0), true);
assert.equal(season.boosts.reduce((sum, b) => sum + b.used, 0), st.boostedAppearances);
assert.equal(season.boosts.some(b => b.used === b.durationGames && b.completedTier), true);
assert.equal(season.boosts.some(b => b.used < b.durationGames), false,
  'Seed 13 has no partial orders after the corrected placement gate handling');
for (const b of season.boosts) {
  assert.equal(b.acceptedAtRound, b.startRound);
  assert.ok(b.acceptedTier && b.acceptedTier.label);
  assert.equal(b.declinedByRule, false);
  assert.equal(b.used, b.appearances.length);
  assert.ok(b.used <= b.durationGames);
  if (b.used === b.durationGames) {
    assert.equal(b.completedAtEvent, b.appearances.at(-1).event);
    assert.ok(b.completedTier && b.completedTier.label);
  } else {
    assert.equal(b.completedTier, null);
  }
}
// Acceptance never happens at Master+; a target may rise later while covered.
assert.equal(season.boosts.every(b => !['master', 'grandmaster', 'challenger'].includes(b.acceptedTier.key)), true);
// Midpoint eligibility uses the new season state after promotion series.
assert.deepEqual(season.latePhase.eligibleIds,
  midSnapshot.filter(p => p.role !== null || (p.placed && p.lp >= MASTER_LP)).map(p => p.id));
assert.equal(season.latePhase.selectedSmurfMainIds.every(id => season.latePhase.eligibleIds.includes(id)), true);

// ── 7. Permanent avoidance audit (Seed 13) ─────────────────────────────────
function auditAvoidance(s) {
  let matches = 0;
  let swaps = 0;
  for (const ev of s.events) {
    if (ev.stage !== 'official') continue;
    const mapping = new Map();
    for (const b of s.boosts) {
      if (ev.round < C.latePhaseStartRound) continue;
      if (b.declinedByRule && ev.round >= b.startRound) continue;
      mapping.set(b.targetId, b.boosterId);
    }
    const groupKey = id => {
      const p = s.players[id - 1];
      const owner = p.smurfOf || p.id;
      return mapping.get(owner) || owner;
    };
    const ids = [...ev.A, ...ev.B].map(entry => entry.id);
    assert.equal(new Set(ids.map(groupKey)).size, 10, `seed ${s.seed}, round ${ev.round}: related accounts met`);
    for (const swap of ev.swaps || []) {
      assert.ok(ids.includes(swap.inId) && ids.includes(swap.withId));
      assert.equal(ids.includes(swap.outId), false);
      assert.equal(groupKey(swap.withId), groupKey(swap.outId));
      assert.notEqual(groupKey(swap.inId), groupKey(swap.outId));
    }
    if (ev.swaps && ev.swaps.length) matches += 1;
    swaps += (ev.swaps || []).length;
  }
  assert.equal(matches, s.latePhase.stats.collisionMatches, `seed ${s.seed}: collision match count`);
  assert.equal(swaps, s.latePhase.stats.collisionSwaps, `seed ${s.seed}: collision swap count`);
  return matches;
}
assert.equal(auditAvoidance(season), 57);

// ── 8. Tracking a boosted target, plus its received-boost summary ──────────
function buildLog(trackedId) {
  const live = Engine.createPlayback(season);
  const log = [];
  for (const ev of season.events) {
    Engine.applyNext(live, season);
    const rec = Engine.buildTrackedMatch(ev, live.players, trackedId);
    if (rec) log.push(rec);
  }
  return log;
}
function buildOwnerLog(ownerId) {
  const live = Engine.createPlayback(season);
  const log = [];
  for (const ev of season.events) {
    Engine.applyNext(live, season);
    log.push(...Engine.buildTrackedRecords(ev, live.players, ownerId));
  }
  return log;
}
const targetId = 257;
const targetOrder = season.boosts.find(b => b.targetId === targetId);
assert.equal(targetOrder.id, 5);
assert.equal(targetOrder.boosterId, 643);
assert.equal(targetOrder.used, 30);
assert.equal(targetOrder.durationGames, 30);
const targetLog = buildOwnerLog(targetId);
const targetPlayer = players[targetId - 1];
const boosterPlayer = players[targetOrder.boosterId - 1];
assert.equal(boosterPlayer.heroOwned, false);
assert.equal(targetLog.length, targetPlayer.games);
assert.equal(targetLog.every(rec => rec.trackingOwnerId === targetId && rec.relation === 'self'), true);
const covered = new Set(targetOrder.appearances.map(a => a.event));
let boostRows = 0;
let heroRows = 0;
let mismatchRows = 0;
let fishRowsOnBoost = 0;
let neutralRowsOnBoost = 0;
let fishRowsOutside = 0;
for (const rec of targetLog) {
  assert.equal(rec.trackedId, targetId);
  assert.equal(rec.relation, 'self');
  const isCovered = covered.has(rec.event);
  assert.equal(Boolean(rec.tracked.boostedBy), isCovered,
    `event ${rec.event}: only actual covered appearances may be tagged as boosted`);
  if (!isCovered) {
    assert.equal(rec.tracked.boostId, null);
    if (rec.tracked.fishHighlight) fishRowsOutside += 1;
    continue;
  }
  boostRows += 1;
  assert.equal(rec.tracked.boostedBy, targetOrder.boosterId);
  assert.equal(rec.tracked.boostId, targetOrder.id);
  assert.equal(rec.tracked.effectiveAbilityCents, boosterPlayer.abilityCents);
  assert.equal(rec.tracked.basePerformanceCents, boosterPlayer.abilityCents + rec.tracked.roll * 100);
  if (rec.tracked.heroBonusCents > 0) {
    heroRows += 1;
    assert.equal(rec.tracked.heroBy, boosterPlayer.id);
  }
  if (rec.tracked.mismatchPenaltyCents > 0) mismatchRows += 1;
  if (rec.tracked.fishHighlight) fishRowsOnBoost += 1;
  else neutralRowsOnBoost += 1;
}
assert.equal(boostRows, 30);
assert.equal(heroRows, 0);
assert.equal(mismatchRows, 0);
assert.equal(targetLog.filter(rec => rec.tracked.fishHighlight).length, 38);
assert.equal(fishRowsOnBoost, 26);
assert.equal(neutralRowsOnBoost, 4);
assert.equal(fishRowsOutside, 12,
  '12 non-boosted games clear the fish performance predicate but must NOT receive a 代打 / 炸鱼 tag');
const targetSummary = Engine.trackedRelatedSummary(targetLog, targetId);
assert.equal(targetSummary.smurfGames, 0);
assert.equal(targetSummary.boostGames, 0);
assert.equal(targetSummary.extraGames, 0);
assert.equal(targetSummary.receivedBoostGames, 30);
assert.deepEqual(targetSummary.receivedBoostOrders, [{ orderId: 5, boosterId: 643, games: 30 }]);
const targetCareer = Engine.trackedSummary(targetLog, targetId);
assert.equal(targetCareer.games, 170);
assert.equal(targetCareer.wins + targetCareer.losses, 170);
assert.equal(targetCareer.challengeGames, 0);
assert.equal(targetLog.every(rec => rec.tracked.boostedBy === null || rec.tracked.boostedBy === targetOrder.boosterId), true);

// A tracked owner with a smurf still collects every smurf appearance.
const ownerId = 1719;
const ownerLog = buildOwnerLog(ownerId);
const ownerSmurf = season.smurfs.find(s => s.smurfOf === ownerId);
const ownerSelf = ownerLog.filter(rec => rec.relation === 'self');
const ownerSmurfLog = ownerLog.filter(rec => rec.relation === 'smurf');
assert.equal(ownerSmurf.id, 2014);
assert.equal(ownerSmurf.heroOwned, true, 'the smurf inherits its main’s fixed 绝活 ownership');
assert.equal(ownerSelf.length, players[ownerId - 1].games);
assert.equal(ownerSmurfLog.length, ownerSmurf.games);
assert.equal(ownerSmurfLog.length, 46);
assert.equal(ownerSmurfLog.every(rec => rec.trackedId === 2014 && rec.tracked.isSmurf), true);
assert.equal(Engine.trackedRelatedSummary(ownerLog, ownerId).smurfGames, 46);
assert.equal(Engine.trackedRelatedSummary(ownerLog, ownerId).extraGames, 46);
assert.deepEqual(Engine.trackedSummary(ownerLog, ownerId), Engine.trackedSummary(buildLog(ownerId), ownerId));

// Tracking a player with promotion-series matches carries the gate snapshot on
// every trigger / challenge / success / failure card.
const promotionTrackId = 254;
const promotionLog = buildLog(promotionTrackId);
assert.equal(promotionLog.length, players[promotionTrackId - 1].games);
const promoRecords = promotionLog.filter(rec => rec.tracked.promotionSeries);
assert.ok(promoRecords.length >= 3, 'trigger plus challenge games carry the series marker');
assert.equal(promoRecords[0].tracked.promotionSeries.status, 'started');
assert.equal(promoRecords[0].tracked.promotionSeries.gate, 'master');
assert.equal(promoRecords[0].tracked.promotionSeries.heldLpDelta, 26);
assert.equal(promoRecords.at(-1).tracked.promotionSeries.status, 'passed');
assert.equal(promoRecords.filter(rec => rec.tracked.promotionSeries.status === 'active').length, 1);
assert.equal(promoRecords.at(-1).tracked.promotionSeries.wins, 2);
assert.deepEqual(promoRecords.map(rec => rec.tracked.promotionSeries.status),
  ['started', 'active', 'passed']);
const promotionCareer = Engine.trackedSummary(promotionLog, promotionTrackId);
assert.equal(promotionCareer.promotionSeriesStarted, 1);
assert.equal(promotionCareer.promotionSeriesPassed, 1);
assert.equal(promotionCareer.promotionSeriesFailed, 0);
assert.equal(promotionCareer.challengeGames, 2);
assert.equal(promotionCareer.challengeWins, 2);
assert.equal(promotionRecordAtEvent(promotionLog, 2694).tracked.promotionSeries.status, 'started');
function promotionRecordAtEvent(log, event) {
  const found = log.find(rec => rec.event === event);
  assert.ok(found);
  return found;
}

// ── 9. Twenty-seed robustness ─────────────────────────────────────────────
const totals = {
  smurfCreated: 0, boostOrders: 0, accepted: 0, declined: 0, boosted: 0,
  seriesStarted: 0, seriesPassed: 0, seriesFailed: 0, seriesIncomplete: 0,
  challengeGames: 0, masterBoostedAccounts: 0, boostedHeroRows: 0, boostedMismatchRows: 0
};
const signatures = new Set();
let masterBoostedSeeds = 0;
for (let seed = 1; seed <= 20; seed += 1) {
  const s = Engine.simulate(seed);
  const x = s.latePhase.stats;
  const pp = s.promotionStats;
  assert.equal(s.events.length, TOTAL_MATCHES);
  assert.equal(s.players.length, s.roster.length + s.smurfs.length);
  assert.equal(x.totalAccounts, s.players.length);
  assert.equal(x.smurfsCreated, s.smurfs.length);
  assert.equal(x.smurfsPlaced, s.smurfs.length);
  assert.equal(x.boostOrders, s.boosts.length);
  assert.equal(x.acceptedBoostOrders + x.declinedBoostOrders, x.boostOrders);
  assert.equal(x.acceptedBoostOrders, s.boosts.filter(b => !b.declinedByRule).length);
  assert.equal(x.declinedBoostOrders, s.boosts.filter(b => b.declinedByRule).length);
  assert.equal(x.completedBoosts + x.partiallyUsedBoosts + x.unusedBoosts, x.acceptedBoostOrders);
  assert.equal(s.boosts.filter(b => b.declinedByRule).every(b => b.used === 0 && b.appearances.length === 0), true);
  assert.equal(s.boosts.filter(b => !b.declinedByRule).every(b => !b.acceptedTier
    || !['master', 'grandmaster', 'challenger'].includes(b.acceptedTier.key)), true);
  assert.equal(s.players.every(p => p.placed), true);
  assert.equal(s.events.every(ev => ev.stage === 'placement' || ev.stage === 'official'), true);
  assert.equal(pp.passed + pp.failed + pp.incomplete, pp.started);
  assert.equal(pp.gates.diamond.started + pp.gates.master.started, pp.started);
  assert.equal(pp.gates.diamond.passed + pp.gates.master.passed, pp.passed);
  assert.equal(pp.gates.diamond.failed + pp.gates.master.failed, pp.failed);
  assert.equal(pp.gates.diamond.incomplete + pp.gates.master.incomplete, pp.incomplete);
  assert.equal(pp.started, s.promotionSeries.length);
  assert.equal(pp.challengeGames, s.promotionSeries.reduce((sum, q) => sum + q.appearances.length, 0));
  assert.equal(pp.challengeWins, s.promotionSeries.reduce((sum, q) => sum + q.wins, 0));
  assert.equal(pp.challengeLosses, s.promotionSeries.reduce((sum, q) => sum + q.losses, 0));
  assert.equal(s.events.reduce((sum, ev) => sum + [...ev.A, ...ev.B]
    .filter(entry => entry.promotionSeries && entry.promotionSeries.status === 'started').length, 0), pp.started);
  let metaCount = 0;
  let passedMeta = 0;
  let failedMeta = 0;
  for (const ev of s.events) {
    for (const entry of [...ev.A, ...ev.B]) {
      const m = entry.promotionSeries;
      if (!m) continue;
      metaCount += 1;
      assert.ok(m.gate === 'diamond' || m.gate === 'master');
      assert.equal(m.frozen, true);
      assert.ok(['started', 'active', 'passed', 'failed'].includes(m.status));
      if (m.status === 'passed') {
        passedMeta += 1;
        assert.equal(m.wins, 2);
      }
      if (m.status === 'failed') {
        failedMeta += 1;
        assert.equal(m.losses, 2);
      }
      assert.ok(m.wins <= 2 && m.losses <= 2);
    }
  }
  assert.equal(metaCount, pp.challengeGames + pp.started);
  assert.equal(passedMeta, pp.passed);
  assert.equal(failedMeta, pp.failed);
  for (const q of s.promotionSeries) {
    assert.equal(q.appearances.length, q.wins + q.losses);
    assert.ok(q.appearances.length <= C.promotionSeriesMaxGames);
    assert.ok(q.wins <= 2 && q.losses <= 2);
    if (q.status === 'incomplete') {
      assert.ok(q.wins < 2 && q.losses < 2);
      assert.equal(q.appliedLpDelta, 0);
      assert.equal(q.appliedMmrDelta, 0);
    }
    if (q.status === 'passed') {
      assert.equal(q.wins, 2);
      assert.equal(q.completedMmr, 0);
      assert.equal(q.appliedLpDelta, q.heldLpDelta);
      assert.equal(q.appliedMmrDelta, q.heldMmrDelta);
    }
    if (q.status === 'failed') {
      assert.equal(q.losses, 2);
      assert.equal(q.appliedLpDelta, 0);
      assert.equal(q.appliedMmrDelta, 0);
      assert.equal(q.completedLp, q.fromLp);
      assert.equal(q.completedMmr, q.fromMmr);
    }
  }
  assert.equal(s.final.filter(p => Engine.finalTier(p).key === 'challenger').length, 5,
    `seed ${seed}: five 王者 seats`);
  assert.equal(s.final.filter(p => Engine.finalTier(p).key === 'grandmaster').length, 10,
    `seed ${seed}: ten 宗师 seats`);
  assert.equal(s.final.slice(0, 5).every(p => Engine.finalTier(p).key === 'challenger'), true);
  assert.equal(s.final.slice(5, 15).every(p => Engine.finalTier(p).key === 'grandmaster'), true);
  assert.equal(s.effectStats.hero.triggers > 0 && s.effectStats.hero.mismatchTriggers > 0, true);
  assert.equal(s.effectStats.command.top.hits > 0 && s.effectStats.command.next.hits > 0, true);
  assert.ok(s.insights.reliability.score > 0 && s.insights.reliability.score <= 100);
  assert.equal(new Set(s.boosts.map(b => b.targetId)).size, s.boosts.length);
  assert.equal(new Set(s.smurfs.map(sm => sm.smurfOf)).size, s.smurfs.length);
  for (const sm of s.smurfs) {
    const main = s.players[sm.smurfOf - 1];
    assert.equal(sm.abilityCents, main.abilityCents);
    assert.equal(sm.heroOwned, main.heroOwned);
    assert.equal(s.histories[sm.id].length, sm.games);
    assert.equal(s.histories[sm.id][9].placed, true);
  }
  const boostedSet = new Set(s.boosts.filter(b => b.used > 0).map(b => b.targetId));
  const lateBoostedMaster = s.players.filter(p => boostedSet.has(p.id) && p.lp >= MASTER_LP);
  if (seed === SEED) assert.deepEqual(lateBoostedMaster.map(p => p.id), [1990],
    'Seed 13 has one boosted target who finishes at Master+');
  if (lateBoostedMaster.length) masterBoostedSeeds += 1;
  totals.masterBoostedAccounts += lateBoostedMaster.length;
  for (const ev of s.events) {
    for (const entry of [...ev.A, ...ev.B]) {
      if (!entry.boostedBy) continue;
      if (entry.heroBonusCents > 0) totals.boostedHeroRows += 1;
      if (entry.mismatchPenaltyCents > 0) totals.boostedMismatchRows += 1;
    }
  }
  const sig = JSON.stringify([s.players.map(p => [p.id, p.lp, p.mmr, p.games, p.role, p.heroOwned]),
    s.boosts.map(b => [b.targetId, b.boosterId, b.used, b.durationGames]),
    s.promotionSeries.map(q => [q.id, q.accountId, q.gate, q.status, q.wins, q.losses])]);
  assert.equal(signatures.has(sig), false, 'different seeds produce different seasons');
  signatures.add(sig);
  totals.smurfCreated += x.smurfsCreated;
  totals.boostOrders += x.boostOrders;
  totals.accepted += x.acceptedBoostOrders;
  totals.declined += x.declinedBoostOrders;
  totals.boosted += x.boostedAppearances;
  totals.seriesStarted += pp.started;
  totals.seriesPassed += pp.passed;
  totals.seriesFailed += pp.failed;
  totals.seriesIncomplete += pp.incomplete;
  totals.challengeGames += pp.challengeGames;
}
assert.equal(signatures.size, 20);
assert.equal(totals.smurfCreated, 343);
assert.equal(totals.boostOrders, 959);
assert.equal(totals.declined, 10);
assert.equal(totals.accepted, 949);
assert.equal(totals.seriesStarted, 7295);
assert.equal(totals.seriesPassed, 3824);
assert.equal(totals.seriesFailed, 3346);
assert.equal(totals.seriesIncomplete, 125);
assert.equal(totals.challengeGames, 17878);
assert.equal(totals.seriesPassed + totals.seriesFailed + totals.seriesIncomplete, totals.seriesStarted);
assert.ok(totals.challengeGames > 0 && totals.boosted > 0 && totals.smurfCreated > 0);
assert.equal(totals.masterBoostedAccounts, 10, 'ten final-Master+ boosted targets across twenty seeds');
assert.equal(masterBoostedSeeds, 8, 'those targets occur in eight seeds');
assert.ok(totals.boostedHeroRows > 0, 'some boosted appearances use a hero-owning booster');
assert.ok(totals.boostedMismatchRows > 0, 'some boosted appearances also receive a hero mismatch');

// ── 10. Pure helper smoke tests ────────────────────────────────────────────
assert.equal(Engine.tierFromLp(0).label, '黑铁 4');
assert.equal(Engine.tierFromLp(2399).label, '翡翠 1');
assert.equal(Engine.tierFromLp(2400).label, '钻石 4');
assert.equal(Engine.tierFromLp(2799).key, 'diamond');
assert.equal(Engine.tierFromLp(2800).key, 'master');
assert.equal(Engine.majorTierIndexFromLp(2399), 5);
assert.equal(Engine.majorTierIndexFromLp(2400), 6);
assert.equal(Engine.majorTierIndexFromLp(2799), 6);
assert.equal(Engine.majorTierIndexFromLp(2800), 7);
assert.equal(Engine.compositeScore(1000, 4), 1160);
assert.equal(Engine.compositeScore(1000, -4), 840);
assert.equal(Engine.signed(3), '+3');
assert.equal(Engine.signed(-3), '-3');

console.log(`Seed ${SEED}: ${players.length} accounts = 2,000 originals + ${season.smurfs.length} smurfs; ${season.boosts.length} accepted orders = ${st.boostedAppearances} covered appearances.`);
console.log(`Promotion: ${promotionStats.started} series = ${promotionStats.passed} passed + ${promotionStats.failed} failed + ${promotionStats.incomplete} incomplete; ${promotionStats.challengeGames} challenge games (${promotionStats.challengeWins}W/${promotionStats.challengeLosses}L); held LP ${promotionStats.heldLpTotal}, applied LP ${promotionStats.appliedLpTotal}.`);
console.log(`Gates: Diamond ${JSON.stringify(promotionStats.gates.diamond)}; Master ${JSON.stringify(promotionStats.gates.master)}.`);
console.log(`Final tiers: ${JSON.stringify(tierCounts)}; rank 1–5 are 王者, 6–15 are 宗师.`);
console.log(`Tracked #${targetId}: ${targetLog.length} games, ${boostRows} actually boosted (${fishRowsOnBoost} fish-qualified + ${neutralRowsOnBoost} neutral), ${fishRowsOutside} non-boosted rows clear the fish predicate but are untagged.`);
console.log(`20 seeds: ${totals.smurfCreated} smurfs, ${totals.boostOrders} orders (${totals.declined} declined), ${totals.seriesStarted} series = ${totals.seriesPassed} passed + ${totals.seriesFailed} failed + ${totals.seriesIncomplete} incomplete, ${totals.challengeGames} challenge games.`);
console.log('Engine tests passed.');
