/* RANK//LAB — streamlined UI, playback, tracking and presentation. */
(() => {
  'use strict';

  const E = window.RankEngine;
  const C = E.CONFIG;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    season: null,
    play: null,
    seed: 0,
    processed: 0,
    running: false,
    finished: false,
    speed: 64,
    raf: 0,
    lastTime: null,
    acc: 0,
    trackedIds: [],
    candidateIds: [],
    pickerPage: 0,
    pickerSearch: '',
    trackLogs: Object.create(null),
    trackingActiveId: null,
    rankMode: 'lp',
    search: '',
    page: 0,
    pageSize: 25,
    trackingPage: 0,
    trackingPageSize: 10
  };

  let els = {};
  let lastFocus = null;

  // ─────────────────────────────── helpers ───────────────────────────────
  const padId = id => String(id).padStart(Math.max(3, String(C.playerCount).length), '0');
  const fmtCents = cents => (cents / 100).toFixed(2);
  const fmtInt = n => Number(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function randomSeed() {
    try {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return (a[0] >>> 0) || 1;
    } catch (err) {
      return ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
    }
  }

  function syncSeedToUrl(seed) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('seed', String(seed));
      history.replaceState(null, '', url.href);
    } catch (err) { /* the experiment still works if a file URL refuses history updates */ }
  }

  function initialSeed() {
    try {
      const raw = new URLSearchParams(location.search).get('seed');
      if (raw !== null && raw.trim() !== '') {
        const n = Number(raw);
        if (Number.isFinite(n) && n !== 0) return (n >>> 0) || 1;
      }
    } catch (err) { /* ignore */ }
    return randomSeed();
  }

  function avatarHTML(id, size = 'sm') {
    const hue = Math.round((id * 137.508) % 360);
    const hue2 = (hue + 52) % 360;
    return `<span class="avatar avatar-${size}" style="--av-a:hsl(${hue} 68% 55%);--av-b:hsl(${hue2} 55% 27%)" aria-hidden="true"><span>${padId(id)}</span></span>`;
  }

  // ─────────────────────────────── rank crests ───────────────────────────────
  const SHIELD = 'M24 2.4 43.2 8.2v16.2c0 10.4-7.2 18.6-19.2 24.9C12 43 4.8 34.8 4.8 24.4V8.2Z';
  const SHIELD_GLOSS = '<path d="M24 5.5 39.7 10.2v6.1c-4.7-2.8-10.1-4.3-15.7-4.3s-11 1.5-15.7 4.3v-6.1Z" fill="#fff" fill-opacity=".17"/><path d="M24 5.5 39.7 10.2" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1"/>';
  const CREST_ART = {
    iron: '<path d="M15 23.5l9 6.6 9-6.6M15 31.5l9 6.6 9-6.6" fill="none" stroke="#fff" stroke-opacity=".84" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    bronze: '<path d="M24 14.8 33.1 24 24 36.3 14.9 24Z" fill="rgba(32,15,4,.35)" stroke="#fff" stroke-opacity=".76" stroke-width="1.3"/><path d="M24 19.6 28.4 24 24 29.2 19.6 24Z" fill="#fff" fill-opacity=".85"/>',
    silver: '<path d="M15 20l9 5.4 9-5.4M15 27l9 5.4 9-5.4M15 34l9 5.4 9-5.4" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    gold: '<path d="M13.8 33.5 12 19.5l7.2 5.2L24 14l4.8 10.7 7.2-5.2-1.8 14Z" fill="#fff" fill-opacity=".9"/><path d="M15.5 36.7h17" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round"/>',
    platinum: '<path d="M24 12.3l3 8.7 8.7 3-8.7 3-3 8.7-3-8.7-8.7-3 8.7-3Z" fill="#fff" fill-opacity=".9"/><circle cx="24" cy="24" r="2.7" fill="rgba(10,78,80,.5)"/>',
    emerald: '<path d="M24 12.3 34.8 18v12L24 36.3 13.2 30V18Z" fill="rgba(5,52,30,.38)" stroke="#fff" stroke-opacity=".82" stroke-width="1.3"/><path d="M24 17.5l5.4 3.1v6.2L24 30l-5.4-3.2v-6.2Z" fill="#fff" fill-opacity=".86"/>',
    diamond: '<path d="M24 11.3 36.6 22 24 38.2 11.4 22Z" fill="rgba(29,76,132,.34)" stroke="#fff" stroke-opacity=".87" stroke-width="1.35"/><path d="M24 11.3v26.9M11.4 22h25.2M17 16.4 24 22l7-5.6" fill="none" stroke="#fff" stroke-opacity=".47" stroke-width="1"/>',
    master: '<path d="M12.7 33V18.6l6.2 5.1L24 12.5l5.1 11.2 6.2-5.1V33Z" fill="#fff" fill-opacity=".91"/><circle cx="24" cy="25.6" r="2.5" fill="#6743c7"/><path d="M15 36.5h18" stroke="#fff" stroke-opacity=".7" stroke-width="2.1" stroke-linecap="round"/>',
    grandmaster: '<path d="M12 34.6V17.9l6.6 5.4L24 10.8l5.4 12.5 6.6-5.4v16.7Z" fill="#fff" fill-opacity=".92"/><circle cx="24" cy="27" r="2.8" fill="#d54561"/><path d="M14 37.5h20M18.5 13.4l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1Z" fill="#ffe8a7"/>',
    challenger: '<path d="M10.5 35V16.5l7.1 5.9L24 8.7l6.4 13.7 7.1-5.9V35Z" fill="#fff4c7"/><circle cx="24" cy="25.2" r="3" fill="#c98b18"/><path d="M13 38.4h22M24 2.7l1.6 4.1 4.4.4-3.3 2.8 1 4.3L24 12.1l-3.7 2.2 1-4.3-3.3-2.8 4.4-.4Z" fill="#fff9dd"/>'
  };

  function tierSVG(key, size = 34) {
    const meta = E.TIER_BY_KEY[key];
    const h = Math.round(size * 52 / 48);
    return `<svg class="tier-svg tier-${key}" width="${size}" height="${h}" viewBox="0 0 48 52" aria-hidden="true" style="color:${meta.color}"><path d="${SHIELD}" fill="currentColor"/><path d="${SHIELD}" fill="none" stroke="rgba(255,255,255,.58)" stroke-width="1.15"/>${SHIELD_GLOSS}${CREST_ART[key] || ''}</svg>`;
  }

  // ─────────────────────────────── tracked-match stamps ───────────────────────────────
  const MATCH_ICON_ART = {
    mvp: '<path d="M7.4 4h9.2v4.1a4.6 4.6 0 0 1-9.2 0Z"/><path d="M7.4 5.4H4v1.5a3.5 3.5 0 0 0 3.7 3.4M16.6 5.4H20v1.5a3.5 3.5 0 0 1-3.7 3.4M12 12.7v3.9M8.2 20h7.6M9.3 16.6h5.4V20H9.3Z"/>',
    svp: '<path d="M12 3.3 18.9 6v5.5c0 3.9-2.7 7.1-6.9 9.2-4.2-2.1-6.9-5.3-6.9-9.2V6Z"/><path d="m8.6 11.7 2.4 2.4 4.4-4.6"/>',
    effort: '<path d="M12 20.1S3.8 15.3 3.8 9.3A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 8.2 2.2c0 6-8.2 10.8-8.2 10.8Z"/><path d="M7.1 11.9h2.2l1.5-2.8 2.4 5.5 1.5-2.7h2.2"/>',
    godlike: '<path d="M13.5 2.4 5.1 13.1h5.6L9.8 21.6 18.9 9.8h-5.7Z" fill="currentColor" stroke="none"/>',
    carried: '<path d="M3.2 18V6.5M3.2 13.9h17.6V18M20.8 18v-5a2.3 2.3 0 0 0-2.3-2.3h-7.3v3.2M3.2 18v2M20.8 18v2"/><circle cx="6.6" cy="11.1" r="1.5"/>',
    liability: '<ellipse cx="12" cy="16.2" rx="8.2" ry="3.1"/><path d="M12 3.3v8.5M8.8 8.7 12 11.9l3.2-3.2"/>',
    carry: '<path d="M14.9 3.6c2-.4 4-.6 5.5-.5.1 1.5-.1 3.5-.5 5.5l-6.6 6.7-5.1-5.1Z"/><path d="M8.2 10.2 4.8 11.5 3.5 15l3.5-.8M13.7 15.8l-1.3 3.4-3.5 1.3.8-3.4M8 16.1l-3 3M5.9 14l4.1 4.1"/><circle cx="15.6" cy="8.3" r="1.3"/>'
  };
  const STREAK_ICON_ART = {
    win: '<path d="M12.2 2.5c.6 2.9 4.9 4.5 4.9 9.4a5 5 0 0 1-10 0c0-1.8.7-3.4 2-4.2.2 1.4.8 2.2 1.3 2.5.2-3 .7-5.4 1.8-7.7Z"/><path d="M12.1 14c-1.5 1-2.2 2-2.2 3.1a2.2 2.2 0 0 0 4.4 0c0-1.1-.7-2.1-2.2-3.1Z"/>',
    loss: '<path d="M12 2.2v19.6M3.6 7.2l16.8 9.6M20.4 7.2 3.6 16.8"/><path d="m9.1 4 2.9 1.9L14.9 4M9.1 20l2.9-1.9 2.9 1.9M4.8 9.6l.5-3.2-2.2-2.2M19.2 14.4l-.5 3.2 2.2 2.2M4.8 14.4l.5 3.2-2.2 2.2M19.2 9.6l-.5-3.2 2.2-2.2"/>'
  };
  const BADGE_HINTS = {
    mvp: `MVP：本局胜方五人中发挥最高，额外 +${C.mvpSvpLpBonus} 胜点`,
    svp: `SVP：本局败方五人中发挥最高，额外 +${C.mvpSvpLpBonus} 胜点`,
    effort: '尽力局：队内本局发挥第 2，但输掉比赛',
    godlike: '超神局：队内本局发挥第 2，并赢下比赛',
    carried: '躺赢局：队内本局发挥第 4–5，但赢下比赛',
    liability: '坑输局：队内本局发挥第 4–5，并输掉比赛'
  };

  function matchIcon(key) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${MATCH_ICON_ART[key]}</svg>`;
  }

  function streakIcon(kind) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${STREAK_ICON_ART[kind]}</svg>`;
  }

  // ─────────────────────────────── role crests ───────────────────────────────
  // Crown-shield for the ten professionals; a crown with a lightning mark for
  // a successful 超级职业; microphone + signal arcs for the ten streamers.
  // All are original inline SVGs with no external assets.
  const ROLE_ICON_ART = {
    pro: '<path d="M12 2.3 20.4 7v9.6L12 21.7 3.6 16.6V7Z"/><path d="M7 9.1 9.8 11 12 6.8 14.2 11l2.8-1.9-1 7.1H8Z" fill="currentColor" stroke="none"/><path d="M8.7 19h6.6"/>',
    superpro: '<path d="M12 2.3 20.4 7v9.6L12 21.7 3.6 16.6V7Z"/><path d="m12.9 4.1-2.8 4.4h2.6L11.3 12l3.8-5h-2.6l1.3-2.9Z" fill="currentColor" stroke="none"/><path d="M7.6 17.8h8.8"/>',
    streamer: '<rect x="8.5" y="2.7" width="7" height="11.2" rx="3.5"/><path d="M5.6 10.4a6.4 6.4 0 0 0 12.8 0M12 16.8v3.6M8.4 20.4h7.2"/><path d="M4 5.1a8.2 8.2 0 0 0 0 6.3M20 5.1a8.2 8.2 0 0 1 0 6.3"/>'
  };

  function roleTag(role, extraClass = '') {
    const def = role && E.ROLE_DEFS[role];
    if (!def) return '';
    return `<span class="v2-role-tag v2-role-${role}${extraClass ? ` ${extraClass}` : ''}" title="${esc(def.hint)}" aria-label="${esc(def.label)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ROLE_ICON_ART[role]}</svg><span class="v2-role-label">${esc(def.shortLabel)}</span></span>`;
  }

  /**
   * Per-appearance special effects. Hero ownership is a fixed property of the
   * performer; a receipt raises that performer's match ability. Command and a
   * mismatch change the team total only, never this row's individual
   * performance. `heroBy` / `commandBy` identify the actual performer, which
   * differs from the target account's row during a boost.
   */
  function effectTags(entry) {
    let html = '';
    if (entry.heroOwned) {
      html += '<span class="v2-perk-tag v2-perk-owned" title="绝活英雄固定拥有权：非职业初始能力前 100 以 10%、101–1000 以 1% 拥有；小号继承，代练场按实际出场者。拥有者每次出场有 90% 拿到。" data-hero-owned="true">绝活拥有</span>';
    }
    const heroCents = entry.heroBonusCents || 0;
    if (heroCents > 0) {
      const points = heroCents / 100;
      const by = entry.heroBy ? `由实际出场者 #${padId(entry.heroBy)} 掷出` : '本局触发';
      html += `<span class="v2-perk-tag v2-perk-hero" title="绝活英雄：${by}；本局自身能力 +${points}，个人发挥也 +${points}（计入个人表现和五人发挥之和）"${entry.heroBy ? ` data-hero-by="${entry.heroBy}"` : ''}>绝活英雄 +${points}</span>`;
    }
    const mismatchCents = entry.mismatchPenaltyCents || 0;
    if (mismatchCents > 0) {
      html += `<span class="v2-perk-tag v2-perk-mismatch" title="绝活失配：实际出场者 #${padId(entry.heroBy)} 的队友中，有人的本局能力与自己相差至少 ${C.heroMismatchAbilityGapCents / 100}（队友明显低于自己或高于自己），${C.heroMismatchChancePct}% 失配掷骰命中；只扣所属队最终总分 −${mismatchCents / 100}，不改个人发挥" data-mismatch-by="${entry.heroBy}" data-mismatch-penalty="${mismatchCents / 100}">绝活失配 −${mismatchCents / 100}</span>`;
    }
    const commandCents = entry.commandAppliedBonusCents || 0;
    if (entry.commandApplied && commandCents > 0) {
      const points = commandCents / 100;
      const appliedBy = entry.commandAppliedBy || [];
      const callers = appliedBy.map(id => `#${padId(id)}`).join('、');
      const callerText = callers ? `实际出场者 ${callers} 命中` : '本队命中';
      html += `<span class="v2-perk-tag v2-perk-command" title="开麦指挥：${callerText}；只给所属队最终总分一次性 +${points}（个人发挥不变，同队多档命中不叠加，取最高档一次）" data-command-by="${esc(appliedBy.join(','))}" data-command-bonus="${points}" data-command-tier="${entry.commandTier}">开麦指挥 +${points} · 队分</span>`;
    }
    return html;
  }

  /** A compact, visible marker for the roster-wide 绝活 ownership column. */
  function heroOwnedMark(title = '固定拥有绝活英雄：非职业初始前 100 以 10%、101–1000 以 1% 拥有；小号继承，代练场按实际出场者。') {
    return `<span class="v2-hero-owned-mark" title="${esc(title)}" aria-label="固定拥有绝活英雄">绝活</span>`;
  }

  // ─────────────────────────────── late-season marks ───────────────────────────────
  // A smurf is a brand-new account carrying the main's ability and role.
  // A boosted account is somebody else's account temporarily piloted by a
  // high-rank / professional / streamer booster for its next 10–30 appearances.
  const LATE_TAG_DEFS = {
    smurf: {
      label: '炸鱼',
      hint: '炸鱼：仅用于最终未上大师的小号，以及最终未上大师且本局确实被代打的账号。对局记录中还必须满足本局是己方最佳，或个人发挥达到己方五人平均的 115%'
    },
    boost: {
      label: '代练',
      hint: `代练：该账号本局由高段位 / 主播 / 职业系代打；每单覆盖其接下来 ${C.boostDurationGamesMin}–${C.boostDurationGamesMax} 次出场，使用代打大号的真实能力、档位与随机波动`
    }
  };
  // Neutral labels for the two late-account classes. They deliberately carry
  // no fish icon: 小号 / 代打 stay traceable even when the fish mark is not
  // allowed (final Master+ accounts, or a match where the account did not
  // stand out). 炸鱼 is rendered exclusively through lateHighlightTag below.
  const LATE_PLAIN_DEFS = {
    alt: {
      label: '小号',
      hint: '小号：从 0 开始打满 10 场定段并继承大号能力。小号的每一场都属于小号记录；最终达到大师及以上只显示「小号」，最终未上大师且本局是己方最佳或发挥达到队内平均 115% 时，对局记录才显示「炸鱼」图标'
    },
    boosted: {
      label: '代打',
      hint: '代打：只有该账号本局确实被代打时才显示。实际被代打的对局若最终未上大师且本局是己方最佳，或发挥达到队内平均 115%，显示「炸鱼」；否则显示中性「代打」。未被代打的自有对局不再带这两种标签。'
    }
  };
  const LATE_ICON_ART = {
    smurf: '<path d="M14 3.2v10.2a4.2 4.2 0 0 1-8.4 0v-1"/><path d="m5.6 12.4-2.3-2.1M5.6 12.4l2.4-2.1"/><circle cx="14" cy="3.2" r="1.2"/><path d="M15.8 14.6c1.7.3 3.2 1.2 4.2 2.6-1.6.2-3.2.1-5.2-.5"/>',
    boost: '<path d="M7.2 7.5h9.6c2.5 0 4.3 2 4.6 4.7l.4 3.5c.3 2.3-2.5 3.1-3.8 1.2l-1.5-2.1H7.5L6 16.9c-1.3 1.9-4.1 1.1-3.8-1.2l.4-3.5C3 9.5 4.7 7.5 7.2 7.5Z"/><path d="M8 10.3v4M6 12.3h4"/><circle cx="15.5" cy="11.4" r=".8" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13.5" r=".8" fill="currentColor" stroke="none"/>'
  };

  function lateTag(kind) {
    const def = LATE_TAG_DEFS[kind];
    return `<span class="v2-late-tag v2-late-${kind}" title="${esc(def.hint)}" aria-label="${esc(def.label)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${LATE_ICON_ART[kind]}</svg><span>${esc(def.label)}</span></span>`;
  }

  function latePlainTag(kind) {
    const def = LATE_PLAIN_DEFS[kind];
    return `<span class="v2-late-tag v2-late-plain v2-late-${kind}" title="${esc(def.hint)}" aria-label="${esc(def.label)}"><span>${esc(def.label)}</span></span>`;
  }

  function isFinalMasterPlus(player) {
    return Boolean(player && player.placed) && player.lp >= C.masterLp;
  }

  function accountWasBoosted(player) {
    return Boolean(player && (player.boostsReceived || [])
      .some(id => state.season.boosts[id - 1].used > 0));
  }

  function lateAccountKind(player, boostedFlag = null) {
    if (!player) return null;
    if (player.smurfOf) return 'smurf';
    if (boostedFlag === true || (boostedFlag !== false && accountWasBoosted(player))) return 'boosted';
    return null;
  }

  function latePlainKind(kind) {
    return kind === 'smurf' ? 'alt' : 'boosted';
  }

  /**
   * Final leaderboard / dossier mark.
   *   final Master+ : only the neutral 小号 / 代打 label, never a fish icon;
   *   final below Master : the fish mark (it is the account's final cohort).
   */
  function finalLateTag(player, boostedFlag = null) {
    const kind = lateAccountKind(player, boostedFlag);
    if (!kind) return '';
    if (isFinalMasterPlus(player)) return latePlainTag(latePlainKind(kind));
    return lateTag('smurf');
  }

  /**
   * Per-match account mark. The fish icon needs BOTH:
   *   · account final tier below Master; and
   *   · this match's fishHighlight (own team best OR >=115% team performance mean).
   * Otherwise use the neutral 小号 / 代打 label. The 代练 activity label is
   * separate and only appears on an actually covered appearance.
   */
  function matchLateTag(accountId, entry) {
    const seasonPlayer = state.season.players[accountId - 1];
    const kind = lateAccountKind(seasonPlayer);
    if (!kind) return '';
    // A target account is only marked on the appearances that were actually
    // piloted by its booster. Before / after the covered window it is an
    // ordinary account in its own match log, even if it was boosted at some
    // other point of the season. Smurfs keep their account-wide mark.
    if (kind === 'boosted' && !(entry && entry.boostedBy)) return '';
    if (!isFinalMasterPlus(seasonPlayer) && entry && entry.fishHighlight) return lateTag('smurf');
    return latePlainTag(latePlainKind(kind));
  }

  function matchLateKind(accountId, entry) {
    const kind = lateAccountKind(state.season.players[accountId - 1]);
    if (kind === 'boosted' && !(entry && entry.boostedBy)) return null;
    return kind;
  }

  function matchLateTagSet(accountId, entry) {
    let html = '';
    if (entry && entry.boostedBy) html += lateTag('boost');
    html += matchLateTag(accountId, entry);
    return html;
  }

  /**
   * Compact visible marker for the first-entry Diamond / Master best-of-three.
   * `meta` is the snapshot stored on the event entry (or rec.tracked).
   */
  function promotionSeriesTag(meta) {
    if (!meta) return '';
    const held = `触发局暂存 ${E.signed(meta.heldLpDelta)} 胜点、${E.signed(meta.heldMmrDelta)} 隐藏分`;
    let label;
    let hint;
    if (meta.status === 'started') {
      label = `${meta.gateName}晋级赛开启`;
      hint = `本局达到${meta.gateName}门槛，但本局胜点与隐藏分暂不入账（${held}）；接下来最多三局挑战赛，赢下两局才入账并升段。`;
    } else if (meta.status === 'active') {
      label = `${meta.gateName}晋级赛`;
      hint = `晋级赛第 ${meta.game} 局结束；系列赛进行中，胜点与隐藏分保持触发前不变（${held}）。`;
    } else if (meta.status === 'passed') {
      label = `${meta.gateName}晋级赛成功`;
      hint = `三局两胜赢下两局：${held}已入账并升段；大段跨界后隐藏分按既有规则归零。`;
    } else if (meta.status === 'failed') {
      label = `${meta.gateName}晋级赛失败`;
      hint = `三局两胜只赢下 ${meta.wins} 局：挑战失败，${held}作废，胜点与隐藏分保持挑战前数值。`;
    } else {
      return '';
    }
    return `<span class="v2-series-tag is-${meta.status}" title="${esc(hint)}" aria-label="${esc(hint)}">${esc(label)} <b>${meta.wins}胜${meta.losses}负</b></span>`;
  }

  function finalTierLabel(player) {
    if (!player) return { label: '未知', color: 'var(--dim)' };
    if (!player.placed) return { label: `未定段 ${player.games}/${player.placementTarget}`, color: 'var(--dim)' };
    const tier = E.finalTier(player);
    return { label: tier.label, color: tier.color };
  }

  /**
   * Historical rank snapshots carried by one boost order. They are not the
   * final leaderboard tiers: the acceptance label uses the target's visible
   * tier before its first covered round, and the closing label exists only
   * after the order's last covered appearance has been fully settled.
   */
  function boostOrderTierInfo(order, target) {
    if (order.declinedByRule) {
      // The target's live tier was a Master+ title at the acceptance check.
      // This is a refusal snapshot, not an accepted order or covered game.
      const refusedTier = order.acceptedTier
        ? { label: order.acceptedTier.label, color: order.acceptedTier.color }
        : { label: '大师以上', color: 'var(--dim)' };
      const seasonEnd = finalTierLabel(target);
      const accepted = { label: '未接单', color: 'var(--dim)' };
      const completed = { label: '已流单', color: '#ffb0a0', pending: true };
      const html = `<div class="v2-boost-tierflow is-declined" title="${esc(`第 ${fmtInt(order.declinedAtRound)} 局开赛前目标已是 ${refusedTier.label}；按「大师以上不接」规则不接单，本单不激活、不消耗任何出场`)}" aria-label="大师以上不接：接单检查时目标为 ${esc(refusedTier.label)}，本单流单，零出场">
        <span class="v2-boost-tier-start"><small>接单规则</small><b>大师以上不接</b></span>
        <i class="v2-boost-tier-arrow" aria-hidden="true">→</i>
        <span class="v2-boost-tier-end is-pending"><small>检查时目标段位</small><b style="color:${refusedTier.color}">${esc(refusedTier.label)}</b><em>本单流单 · 0 次代练出场</em></span>
      </div>`;
      return { accepted, completed, finished: false, declined: true, refusedTier, html };
    }
    const accepted = order.acceptedTier
      ? { label: order.acceptedTier.label, color: order.acceptedTier.color }
      : (order.acceptedAtRound === null
        ? { label: '未接单', color: 'var(--dim)' }
        : { label: `未定段 ${order.acceptedGames}/${target.placementTarget}`, color: 'var(--dim)' });
    const finished = order.used >= order.durationGames;
    let completed;
    if (!finished) {
      completed = { label: '未结单', color: 'var(--dim)', pending: true };
    } else if (order.completedTier) {
      completed = { label: order.completedTier.label, color: order.completedTier.color, pending: false };
    } else {
      completed = { label: '未定段', color: 'var(--dim)', pending: false };
    }
    const seasonEnd = finalTierLabel(target);
    const snapshotTitle = order.acceptedAtRound === null
      ? '接单段位在订单启动局开赛前记录'
      : (finished && order.completedAtRound !== null
        ? `接单快照：第 ${fmtInt(order.acceptedAtRound)} 局开赛前，胜点榜第 ${fmtInt(order.acceptedRank)} 名；结单快照：第 ${fmtInt(order.completedAtRound)} 局结算后，胜点榜第 ${fmtInt(order.completedRank)} 名`
        : `接单快照：第 ${fmtInt(order.acceptedAtRound)} 局开赛前，胜点榜第 ${fmtInt(order.acceptedRank)} 名；订单未打满，尚未结单`);
    const html = `<div class="v2-boost-tierflow" title="${esc(snapshotTitle)}" aria-label="接单段位 ${esc(accepted.label)}，结单段位 ${esc(completed.label)}">
        <span class="v2-boost-tier-start"><small>接单段位</small><b style="color:${accepted.color}">${esc(accepted.label)}</b></span>
        <i class="v2-boost-tier-arrow" aria-hidden="true">→</i>
        <span class="v2-boost-tier-end${completed.pending ? ' is-pending' : ''}"><small>结单段位</small><b style="color:${completed.color}">${esc(completed.label)}</b>${finished ? '' : `<em>季末 ${esc(seasonEnd.label)}</em>`}</span>
      </div>`;
    return { accepted, completed, finished, declined: false, html };
  }

  function finalOriginInfo({ smurf = false, mainId = null, boosterId = null }) {
    const ownerId = smurf ? mainId : boosterId;
    if (!ownerId) return '';
    const owner = state.season.players[ownerId - 1];
    const tier = finalTierLabel(owner);
    return `<span class="v2-origin-info"><span class="v2-origin-label">${smurf ? '大号' : '代打大号'}</span><strong class="v2-origin-id">#${padId(ownerId)}</strong><span class="v2-origin-sep">·</span><span class="v2-origin-label">终榜</span><span class="v2-origin-tier" style="color:${tier.color}">${tier.label}</span></span>`;
  }

  // ─────────────────────────────── lifecycle ───────────────────────────────
  function cacheElements() {
    const ids = [
      'landing', 'entryStartBtn', 'entryRulesBtn', 'trackerSetup', 'trackerSearch', 'trackerPickCount',
      'trackerPickList', 'trackerPickSelected', 'trackerPrev', 'trackerNext', 'trackerPageInfo', 'confirmTrackerBtn',
      'dashboard', 'dashTitle', 'pauseBtn', 'overallTrack', 'overallBar', 'overallCount', 'stageBadge',
      'placementProgress', 'officialProgress', 'matchContent', 'liveLadder', 'tierPlacedTag', 'tierShareBar', 'tierShareList',
      'results', 'resultsTitle', 'boardTitle', 'boardSub', 'leaderboardBody', 'boardCount', 'prevPage', 'pageInfo', 'nextPage',
      'finalSearch', 'rankHead', 'perksReport', 'lateReport', 'reliabilitySection', 'trackingSection', 'trackingCaption', 'trackedIdentity',
      'trackedTabs', 'trackingLog', 'trackingCount', 'trackPrev', 'trackNext', 'trackingPageInfo', 'rulesModal'
    ];
    for (const id of ids) els[id] = document.getElementById(id);
    els.speedBtns = $$('.speed-btn');
    els.rankBtns = $$('.filter-chip[data-rank]');
    els.icoPause = $('.ico-pause', els.pauseBtn);
    els.icoPlay = $('.ico-play', els.pauseBtn);
    els.rulesClose = $('.modal-close', els.rulesModal);
  }

  function bindEvents() {
    els.entryStartBtn.addEventListener('click', openTrackerSetup);
    els.entryRulesBtn.addEventListener('click', openRules);
    els.confirmTrackerBtn.addEventListener('click', beginExperiment);

    els.trackerSearch.addEventListener('input', () => {
      state.pickerSearch = els.trackerSearch.value;
      state.pickerPage = 0;
      renderTrackerPicker();
    });
    els.trackerPrev.addEventListener('click', () => {
      if (state.pickerPage > 0) { state.pickerPage -= 1; renderTrackerPicker(); }
    });
    els.trackerNext.addEventListener('click', () => {
      const pages = Math.max(1, Math.ceil(trackerCandidates().length / state.pageSize));
      if (state.pickerPage < pages - 1) { state.pickerPage += 1; renderTrackerPicker(); }
    });
    els.trackerPickList.addEventListener('click', event => {
      const row = event.target.closest('[data-track-candidate]');
      if (!row) return;
      const id = Number(row.dataset.trackCandidate);
      const index = state.candidateIds.indexOf(id);
      if (index >= 0) state.candidateIds.splice(index, 1);
      else if (state.candidateIds.length < C.maxTrackedPlayers) state.candidateIds.push(id);
      updatePickerSelection();
    });
    els.trackerPickSelected.addEventListener('click', event => {
      const chip = event.target.closest('[data-remove-candidate]');
      if (!chip) return;
      const index = state.candidateIds.indexOf(Number(chip.dataset.removeCandidate));
      if (index >= 0) state.candidateIds.splice(index, 1);
      updatePickerSelection();
    });
    els.trackedTabs.addEventListener('click', event => {
      const button = event.target.closest('[data-track-id]');
      if (!button) return;
      const id = Number(button.dataset.trackId);
      if (!state.trackedIds.includes(id)) return;
      state.trackingActiveId = id;
      state.trackingPage = 0;
      renderTracking();
      const nextButton = $(`#track-tab-${id}`, els.trackedTabs);
      if (nextButton) nextButton.focus({ preventScroll: true });
    });

    els.pauseBtn.addEventListener('click', togglePause);
    els.speedBtns.forEach(btn => btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed))));

    els.rankBtns.forEach(btn => btn.addEventListener('click', () => {
      state.rankMode = btn.dataset.rank;
      state.page = 0;
      updateRankUI();
      renderLeaderboard();
    }));
    els.finalSearch.addEventListener('input', () => {
      state.search = els.finalSearch.value;
      state.page = 0;
      renderLeaderboard();
    });
    els.prevPage.addEventListener('click', () => {
      if (state.page > 0) { state.page -= 1; renderLeaderboard(); scrollToSection($('.v2-leaderboard')); }
    });
    els.nextPage.addEventListener('click', () => {
      const pages = Math.max(1, Math.ceil(currentRankedList().length / state.pageSize));
      if (state.page < pages - 1) { state.page += 1; renderLeaderboard(); scrollToSection($('.v2-leaderboard')); }
    });
    els.trackPrev.addEventListener('click', () => {
      if (state.trackingPage > 0) { state.trackingPage -= 1; renderTracking(); scrollToSection(els.trackingSection); }
    });
    els.trackNext.addEventListener('click', () => {
      const pages = Math.max(1, Math.ceil((state.trackLogs[state.trackingActiveId] || []).length / state.trackingPageSize));
      if (state.trackingPage < pages - 1) { state.trackingPage += 1; renderTracking(); scrollToSection(els.trackingSection); }
    });

    document.addEventListener('click', event => {
      if (event.target.closest('[data-close-modal="rules"]')) closeRules();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !els.rulesModal.classList.contains('hidden')) {
        event.preventDefault();
        closeRules();
        return;
      }
      if (event.code === 'Space' && els.rulesModal.classList.contains('hidden')) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(tag)) return;
        if (!els.dashboard.classList.contains('hidden') && !state.finished) {
          event.preventDefault();
          togglePause();
        }
      }
    });
  }

  function scrollToSection(target) {
    if (!target) return;
    window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 12), behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function loadSeason(seed) {
    stopRaf();
    state.seed = (seed >>> 0) || 1;
    state.season = E.simulate(state.seed);
    state.play = E.createPlayback(state.season);
    state.processed = 0;
    state.running = false;
    state.finished = false;
    state.lastTime = null;
    state.acc = 0;
    state.trackedIds = [];
    state.candidateIds = [];
    state.pickerPage = 0;
    state.pickerSearch = '';
    state.trackLogs = Object.create(null);
    state.trackingActiveId = null;
    state.rankMode = 'lp';
    state.search = '';
    state.page = 0;
    state.trackingPage = 0;
    syncSeedToUrl(state.seed);
    updateSpeedUI();
    updateControlUI();
  }

  // ─────────────────────────────── entry + tracker picker ───────────────────────────────
  function openRules() {
    lastFocus = document.activeElement;
    els.rulesModal.classList.remove('hidden');
    document.body.classList.add('modal-open');
    if (els.rulesClose) els.rulesClose.focus({ preventScroll: true });
  }

  function closeRules() {
    if (els.rulesModal.classList.contains('hidden')) return;
    els.rulesModal.classList.add('hidden');
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
  }

  function openTrackerSetup() {
    if (!state.season) return;
    state.candidateIds = [];
    state.pickerPage = 0;
    state.pickerSearch = '';
    els.trackerSearch.value = '';
    els.landing.classList.add('hidden');
    els.trackerSetup.classList.remove('hidden');
    renderTrackerPicker();
    els.trackerSearch.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function trackerCandidates() {
    // Only the original 2,000 accounts can be chosen before the experiment.
    // Late-arriving smurfs are a hidden consequence of the season rather than
    // a tracker pick, so the picker remains 2,000 people / 80 pages.
    let list = state.season.players.filter(p => !p.smurfOf).sort((a, b) => a.originalAbilityRank - b.originalAbilityRank);
    const q = state.pickerSearch.trim().replace(/^#/, '').toLowerCase();
    if (q) {
      list = list.filter(p => String(p.originalAbilityRank).includes(q) || padId(p.id).toLowerCase().includes(q) || String(p.id).includes(q));
    }
    return list;
  }

  function renderTrackerPicker() {
    const list = trackerCandidates();
    const pages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.pickerPage > pages - 1) state.pickerPage = pages - 1;
    if (state.pickerPage < 0) state.pickerPage = 0;
    const start = state.pickerPage * state.pageSize;
    const slice = list.slice(start, start + state.pageSize);
    els.trackerPickCount.textContent = state.pickerSearch.trim()
      ? `找到 ${fmtInt(list.length)} 人`
      : `共 ${fmtInt(list.length)} 名初始玩家 · 按真实能力值从高到低`;
    if (!slice.length) {
      els.trackerPickList.innerHTML = '<div class="v2-pick-empty">没有找到匹配的玩家。试试真实能力排名 1–2,000，或输入玩家编号。</div>';
    } else {
      els.trackerPickList.innerHTML = slice.map(p => {
        const selected = state.candidateIds.includes(p.id);
        const roleText = p.role ? `，${E.ROLE_DEFS[p.role].label}` : '';
        return `<button class="v2-pick-row ${selected ? 'is-selected' : ''}" type="button" role="option" aria-selected="${selected ? 'true' : 'false'}" data-track-candidate="${p.id}" aria-label="初始真实能力排名第 ${p.originalAbilityRank} 名，玩家 #${padId(p.id)}${roleText}，真实能力 ${fmtCents(p.abilityCents)}，定段 ${p.placementTarget} 场">
          <span class="v2-pick-rank"><small>能力排名</small><strong>#${fmtInt(p.originalAbilityRank)}</strong></span>
          <span class="v2-pick-id">${avatarHTML(p.id, 'sm')}<strong>#${padId(p.id)}</strong>${roleTag(p.role)}</span>
          <span class="v2-pick-ability"><small>真实能力</small><strong>${fmtCents(p.abilityCents)}</strong></span>
        </button>`;
      }).join('');
    }
    els.trackerPageInfo.textContent = `第 ${state.pickerPage + 1} / ${pages} 页`;
    els.trackerPrev.disabled = state.pickerPage === 0;
    els.trackerNext.disabled = state.pickerPage >= pages - 1;
    updatePickerSelection();
  }

  function updatePickerSelection() {
    const limit = C.maxTrackedPlayers;
    const chosen = state.candidateIds.map(id => state.season.players[id - 1]).filter(Boolean);
    const atLimit = chosen.length >= limit;
    for (const row of $$('[data-track-candidate]', els.trackerPickList)) {
      const selected = state.candidateIds.includes(Number(row.dataset.trackCandidate));
      row.classList.toggle('is-selected', selected);
      row.setAttribute('aria-selected', selected ? 'true' : 'false');
      row.disabled = atLimit && !selected;
      row.title = row.disabled ? `最多选择 ${limit} 名，先移除已选玩家` : '';
    }
    const found = trackerCandidates().length;
    const baseCount = state.pickerSearch.trim()
      ? `找到 ${fmtInt(found)} 人`
      : `共 ${fmtInt(state.season.roster.length)} 名初始玩家 · 按真实能力值从高到低`;
    els.trackerPickCount.textContent = `${baseCount} · 已选 ${chosen.length} / ${limit}`;
    els.confirmTrackerBtn.disabled = chosen.length === 0;
    els.confirmTrackerBtn.textContent = chosen.length ? `开始实验（追踪 ${chosen.length} 人）` : '确认选择并开始';
    if (!chosen.length) {
      els.trackerPickSelected.textContent = `还没有选择玩家，最多可选 ${limit} 名`;
      return;
    }
    const chips = chosen.map(p => `<button class="v2-pick-chip" type="button" data-remove-candidate="${p.id}" title="点击移除" aria-label="移除追踪玩家 #${padId(p.id)}${p.role ? `，${E.ROLE_DEFS[p.role].label}` : ''}"><span>#${padId(p.id)}</span>${roleTag(p.role)}<i aria-hidden="true">×</i></button>`).join('');
    els.trackerPickSelected.innerHTML = `<span class="v2-pick-selected-count">已选 <strong>${chosen.length}</strong> / ${limit}</span>${chips}${atLimit ? '<span class="v2-pick-limit">已达上限</span>' : ''}`;
  }

  function beginExperiment() {
    if (!state.candidateIds.length || state.running || state.finished) return;
    state.trackedIds = [...state.candidateIds];
    state.trackingActiveId = state.trackedIds[0];
    state.play = E.createPlayback(state.season);
    state.processed = 0;
    state.trackLogs = Object.create(null);
    for (const id of state.trackedIds) state.trackLogs[id] = [];
    state.trackingPage = 0;
    state.running = true;
    state.finished = false;
    state.lastTime = null;
    state.acc = 0;
    els.trackerSetup.classList.add('hidden');
    els.dashboard.classList.remove('hidden');
    window.scrollTo(0, 0);
    updateControlUI();
    renderDashboard();
    state.raf = requestAnimationFrame(loop);
  }

  // ─────────────────────────────── playback loop ───────────────────────────────
  function stopRaf() {
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
  }

  function advanceOne() {
    const ev = E.applyNext(state.play, state.season);
    if (!ev) return false;
    state.processed += 1;
    for (const id of state.trackedIds) {
      for (const record of E.buildTrackedRecords(ev, state.play.players, id)) {
        state.trackLogs[id].push(record);
      }
    }
    return true;
  }

  function loop(timestamp) {
    if (!state.running) return;
    if (state.lastTime === null) state.lastTime = timestamp;
    const delta = Math.min(200, Math.max(0, timestamp - state.lastTime));
    state.lastTime = timestamp;
    state.acc += (delta / 1000) * (state.speed * 2); // 1× = 2 matches per second
    let n = Math.floor(state.acc);
    if (n > 0) {
      state.acc -= n;
      n = Math.min(n, state.season.events.length - state.processed);
      for (let i = 0; i < n; i += 1) advanceOne();
      if (state.processed >= state.season.events.length) {
        finishSeason();
        return;
      }
      renderDashboard();
    }
    state.raf = requestAnimationFrame(loop);
  }

  function togglePause() {
    if (state.finished) return;
    if (state.running) {
      state.running = false;
      stopRaf();
      state.lastTime = null;
      state.acc = 0;
      updateControlUI();
      renderDashboard();
    } else {
      state.running = true;
      state.lastTime = null;
      state.acc = 0;
      updateControlUI();
      renderDashboard();
      state.raf = requestAnimationFrame(loop);
    }
  }

  function setSpeed(speed) {
    if (![1, 4, 16, 64, 256].includes(speed)) return;
    state.speed = speed;
    updateSpeedUI();
  }

  function updateSpeedUI() {
    for (const btn of els.speedBtns) {
      const active = Number(btn.dataset.speed) === state.speed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function updateControlUI() {
    els.icoPause.classList.toggle('hidden', !state.running);
    els.icoPlay.classList.toggle('hidden', state.running);
    const label = state.running ? '暂停实验' : '继续实验';
    els.pauseBtn.setAttribute('aria-label', label);
    els.pauseBtn.title = state.running ? '暂停实验（空格）' : '继续实验（空格）';
    els.pauseBtn.disabled = state.finished;
  }

  function finishSeason() {
    if (state.finished) return;
    state.finished = true;
    state.running = false;
    stopRaf();
    state.processed = state.season.events.length;
    // The last animation-frame batch can overshoot the remaining events; sync
    // the progress DOM to the true final count before switching to results.
    renderProgress();
    updateControlUI();
    els.dashboard.classList.add('hidden');
    els.results.classList.remove('hidden');
    renderResults();
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  // ─────────────────────────────── live dashboard ───────────────────────────────
  function renderDashboard() {
    if (!state.season || state.finished) return;
    // Accounts that will debut later are present in the replay array but are
    // not part of the live ladder until their arrival event activates them.
    const ranking = state.play.players.filter(p => p.active !== false).sort(E.compareLp);
    renderProgress();
    renderLive(ranking);
    renderLadder(ranking);
    renderTierShares(ranking);
  }

  function renderProgress() {
    const p = state.processed;
    const total = state.season.events.length;
    const inOfficial = p >= C.placementMatches;
    const officialDone = Math.max(0, p - C.placementMatches);
    const inLateHalf = inOfficial && officialDone >= C.latePhaseStartRound;
    els.stageBadge.textContent = inOfficial ? (inLateHalf ? '正式赛 · 后半程暗流' : '正式赛') : '定段赛';
    els.stageBadge.classList.toggle('is-late', inLateHalf);
    els.placementProgress.textContent = `${fmtInt(Math.min(p, C.placementMatches))} / ${fmtInt(C.placementMatches)}`;
    els.officialProgress.textContent = `${fmtInt(Math.max(0, p - C.placementMatches))} / ${fmtInt(C.officialRounds)}`;
    els.overallCount.textContent = fmtInt(p);
    els.overallBar.style.width = Math.min(100, p / total * 100).toFixed(3) + '%';
    els.overallTrack.setAttribute('aria-valuenow', String(p));
    els.overallTrack.setAttribute('aria-valuemax', String(total));
    els.overallTrack.setAttribute('aria-valuetext', `${fmtInt(p)} / ${fmtInt(total)} 场`);
  }

  function renderLive(ranking) {
    if (state.processed === 0) {
      els.matchContent.innerHTML = '<div class="empty-live"><span class="empty-sigil">⌁</span><strong>第一场对局即将开始</strong></div>';
      return;
    }
    const ev = state.season.events[state.processed - 1];
    const isPlacement = ev.stage === 'placement';
    const wonA = ev.winner === 'A';
    const winSum = wonA ? ev.sumA : ev.sumB;
    const loseSum = wonA ? ev.sumB : ev.sumA;
    const margin = Math.abs(ev.sumA - ev.sumB) / 100;
    const winName = wonA ? '蓝队' : '红队';
    const loseName = wonA ? '红队' : '蓝队';
    const shareA = ev.sumA / (ev.sumA + ev.sumB) * 100;
    const liveRanks = new Map(ranking.map((p, i) => [p.id, i + 1]));
    const teamAdjustmentsHTML = side => {
      const adj = ev.teamAdjustments && ev.teamAdjustments[side];
      if (!adj) return '';
      const parts = [
        `<span class="team-adjustment-base">五人个人发挥合计 <strong>${fmtCents(adj.playerPerformanceTotalCents)}</strong></span>`
      ];
      if (adj.commandBonusCents > 0) {
        parts.push(`<span class="team-adjustment-up">开麦指挥 <strong>+${fmtCents(adj.commandBonusCents)}</strong></span>`);
      }
      if (adj.mismatchPenaltyCents > 0) {
        parts.push(`<span class="team-adjustment-down">绝活失配 <strong>−${fmtCents(adj.mismatchPenaltyCents)}</strong></span>`);
      }
      return `<div class="team-adjustments" aria-label="队伍总分构成">${parts.join('<i>·</i>')}</div>`;
    };
    const currentOriginInfo = (ownerId, prefix) => {
      const owner = state.play.players[ownerId - 1];
      if (!owner) return '';
      const tier = owner.placed ? E.liveTier(owner, liveRanks.get(owner.id)) : null;
      const label = tier ? tier.label : `未定段 ${owner.games}/${owner.placementTarget}`;
      return `<span class="v2-origin-info"><span class="v2-origin-label">${prefix}</span><strong class="v2-origin-id">#${padId(owner.id)}</strong><span class="v2-origin-sep">·</span><span class="v2-origin-label">当前</span><span class="v2-origin-tier" style="color:${tier ? tier.color : 'var(--dim)'}">${label}</span></span>`;
    };

    const sideHTML = (side, total, comp) => {
      const teamName = side === 'A' ? '蓝队' : '红队';
      const colorClass = side === 'A' ? 'side-blue' : 'side-red';
      const won = ev.winner === side;
      const promotedOnSide = ev[side].filter(entry => state.play.players[entry.id - 1].promotedThisMatch).length;
      const smurfsOnSide = ev[side].filter(entry => state.play.players[entry.id - 1].smurfOf).length;
      const boostedOnSide = ev[side].filter(entry => entry.boostedBy).length;
      const frozenOnSide = ev[side].filter(entry => entry.promotionSeries).length;
      const rows = ev[side].map(entry => {
        const p = state.play.players[entry.id - 1];
        const seasonPlayer = state.season.players[entry.id - 1];
        const boostedBy = entry.boostedBy || null;
        const isBoosted = Boolean(boostedBy);
        const isSmurf = Boolean(p.smurfOf);
        const lateKind = matchLateKind(entry.id, entry);
        const effectiveAbility = entry.matchAbilityCents === undefined
          ? (entry.effectiveAbilityCents === undefined ? p.abilityCents : entry.effectiveAbilityCents)
          : entry.matchAbilityCents;
        const roll = entry.roll;
        const rollText = roll > 0 ? `+${roll}` : String(roll);
        const rollClass = roll > 0 ? 'plus' : roll < 0 ? 'minus' : 'zero';
        const effectExtras = [];
        if (entry.heroBonusCents > 0) effectExtras.push(`绝活 +${entry.heroBonusCents / 100}`);
        const perkTags = effectTags(entry);
        const promotionText = p.promotedThisMatch
          ? `<span class="promotion-tag" title="定段完成后，大段向上晋升（钻石 / 大师须先赢下三局两胜晋级赛）或从大师及以上跌回钻石及以下，会使隐藏分归零；大师 / 宗师 / 王者之间的席位变化不重置">大段归零</span><span class="dot-sep">·</span>`
          : '';
        const stateText = p.placed
          ? `${promotionText}隐藏 ${E.signed(p.mmr)}<span class="dot-sep">·</span>胜点 ${fmtInt(p.lp)}`
          : `隐藏 ${E.signed(p.mmr)}<span class="dot-sep">·</span>未定段 ${p.games}/${p.placementTarget}`;
        const roleText = p.role ? `，${E.ROLE_DEFS[p.role].label}` : '';
        const awardName = entry.id === ev.mvpId ? 'MVP' : (entry.id === ev.svpId ? 'SVP' : '');
        const awardText = awardName
          ? (entry.promotionSeries
            ? `，${awardName}，本局处于晋级赛冻结，额外 ${C.mvpSvpLpBonus} 胜点不入账`
            : `，${awardName}，额外加 ${C.mvpSvpLpBonus} 胜点`)
          : '';
        const promotionAria = p.promotedThisMatch ? '，大段跨界，隐藏分已归零' : '';
        const lateTags = matchLateTagSet(entry.id, entry);
        const smurfOwner = isSmurf ? state.play.players[p.smurfOf - 1] : null;
        const smurfAria = isSmurf ? `，小号，大号 #${padId(p.smurfOf)}，大号当前${smurfOwner.placed ? E.liveTier(smurfOwner, liveRanks.get(smurfOwner.id)).label : '未定段'}` : '';
        const boostAria = isBoosted ? `，代练，代打大号 #${padId(boostedBy)}，本局使用代打者的真实能力和随机波动` : '';
        const fishAria = lateKind && !isFinalMasterPlus(seasonPlayer) && entry.fishHighlight
          ? '，本局表现达到炸鱼图标门槛' : '';
        const origin = isBoosted
          ? currentOriginInfo(boostedBy, '代打大号')
          : (isSmurf ? currentOriginInfo(p.smurfOf, '大号') : '');
        const abilityHint = isBoosted
          ? ` title="代练中：本局基础能力与随机波动由代打大号 #${padId(boostedBy)} 提供，再计入本次实际出场者的绝活英雄 +5"`
          : (isSmurf ? ' title="继承自大号的真实能力、拥有权与身份波动规则；拿到绝活英雄时本局能力再 +5"' : '');
        return `<div class="player-row ${isSmurf ? 'is-smurf' : ''} ${isBoosted ? 'is-boosted' : ''}" aria-label="玩家 #${padId(entry.id)}${roleText}${awardText}${smurfAria}${boostAria}${fishAria}，${p.placed ? '已定段' : '未定段'}${promotionAria}，隐藏分 ${E.signed(p.mmr)}，胜点 ${fmtInt(p.lp)}，本局发挥 ${fmtCents(entry.performanceCents)}">
          ${avatarHTML(entry.id, 'sm')}
          <span class="player-info">
            <span class="player-line1"><span class="player-id">#${padId(entry.id)}</span>${roleTag(p.role)}${lateTags}${promotionSeriesTag(entry.promotionSeries)}<span class="ability-tag"${abilityHint}>能力 ${fmtCents(effectiveAbility)}</span></span>
            <span class="player-line2">${stateText}</span>
            ${perkTags ? `<span class="player-line-perks">${perkTags}</span>` : ''}
            ${origin ? `<span class="player-origin">${origin}</span>` : ''}
          </span>
          <span class="player-form">
            <span class="form-value">${fmtCents(entry.performanceCents)}</span>
            <span class="form-roll ${rollClass}">${rollText}</span>
            ${effectExtras.length ? `<span class="form-extra">${effectExtras.join(' · ')}</span>` : ''}
          </span>
        </div>`;
      }).join('');
      return `<div class="team-panel ${colorClass} ${won ? 'winner' : 'loser'}">
        <div class="team-head">
          <div class="team-title"><span class="team-sigil"></span><span class="team-name">${teamName}</span><span class="result-chip ${won ? 'win' : 'lose'}">${won ? '胜' : '负'}</span></div>
          <div class="team-total"><span>队伍最终总分</span><strong>${fmtCents(total)}</strong></div>
        </div>
        ${teamAdjustmentsHTML(side)}
        <div class="team-meta"><span>${isPlacement ? '随机分组 · 每队 5 人' : `匹配综合分 ${fmtInt(comp)}`}</span><span>${frozenOnSide > 0
          ? `晋级赛冻结 ${frozenOnSide} 人 · 本局胜点与隐藏分不入账`
          : `基础隐藏分 ${won ? '+1' : '−1'} · ${won ? 'MVP' : 'SVP'} +${C.mvpSvpLpBonus} 胜点`}${promotedOnSide > 0 ? ` · ${promotedOnSide} 人大段归零` : ''}${smurfsOnSide > 0 ? ` · 小号 ${smurfsOnSide}` : ''}${boostedOnSide > 0 ? ` · 代练 ${boostedOnSide}` : ''}</span></div>
        <div class="roster">${rows}</div>
      </div>`;
    };

    let title;
    let indexText;
    let kicker;
    if (isPlacement) {
      title = `定段赛 · 第 <span>${ev.cycle}</span> / ${C.placementCycles} 轮`;
      indexText = `第 <strong>${fmtInt(ev.stageIndex)}</strong> / ${fmtInt(C.placementMatches)} 场`;
      kicker = 'PLACEMENTS';
    } else {
      title = `正式赛 · 第 <span>${fmtInt(ev.round)}</span> / ${fmtInt(C.officialRounds)} 局`;
      indexText = `第 <strong>${fmtInt(ev.stageIndex)}</strong> / ${fmtInt(C.officialRounds)} 局`;
      kicker = 'OFFICIAL SEASON';
    }

    let tail;
    if (isPlacement) {
      if (ev.stageIndex === C.placementMatches) tail = '十轮定段收官：随机抽中的 1,000 名普通玩家打满 10 场完成定段；其余 980 名普通玩家仍是未定段 5/10，职业系与主播是未定段 0/10。第二阶段正式赛全员参与，未定段者每场继续累计，打满 10 场才显示段位。';
      else if (ev.cycle <= C.placementGames) tail = '开局前五轮由 1,980 名普通玩家参加，每人每轮出场一次、先打 5 场；此时所有人都还是未定段 5/10，已定段 0 人，职业系与主播继续轮空。';
      else tail = '第 6–10 轮只有抽中的 1,000 名普通玩家参加，每人每轮出场一次、继续打满 10 场；其余 980 名普通玩家保持未定段 5/10，职业系与主播仍轮空。';
    } else {
      const compDiff = ev.compA - ev.compB;
      const compLead = compDiff === 0 ? '两队赛前综合分完全持平' : `${compDiff > 0 ? '蓝队' : '红队'}赛前综合分略高 ${Math.abs(compDiff)} 分`;
      if (ev.round === C.officialRounds) tail = '终场哨响——正式赛结束，天梯马上封榜。';
      else tail = `${compLead}；但这一场，十个人的随机波动把天平重新拨了一次。`;
    }

    let lateBulletin = '';
    if (!isPlacement) {
      const notices = [];
      const arrivals = ev.arrivals || [];
      const boostedEntries = [...ev.A, ...ev.B].filter(entry => entry.boostedBy);
      if (arrivals.length) {
        notices.push(`<strong>后半程暗流 · 新号入场：</strong>${arrivals.map(id => {
          const p = state.play.players[id - 1];
          return `#${padId(id)}${p.role ? roleTag(p.role) : ''}`;
        }).join('、')} 从 0 胜点、0 隐藏分开始入场，必须重新打满 10 场定段；真实能力、波动规则与身份继承自大号，并标上${latePlainTag('alt')}标签。对局记录中的炸鱼图标只在本局是己方最佳或发挥达到队内平均 ${C.fishHighlightThresholdPct}% 时显示。`);
      }
      if (boostedEntries.length) {
        notices.push(`<strong>暗流涌动 · 本局代练：</strong>${boostedEntries.map(entry => {
          const booster = state.play.players[entry.boostedBy - 1];
          return `#${padId(entry.id)} 由代打大号 #${padId(entry.boostedBy)}${booster.role ? roleTag(booster.role) : ''} 操作（本局发挥 ${fmtCents(entry.performanceCents)}，使用其能力 ${fmtCents(entry.effectiveAbilityCents)}）`;
        }).join('；')}。本局实际被代打的场次标上${lateTag('boost')}（代练活动），并按最终段位与单场表现门槛显示${lateTag('smurf')}或中性${latePlainTag('boosted')}；未被代打的自有对局不带这两个标签。`);
      }
      const promotionEntries = [...ev.A, ...ev.B].filter(entry => entry.promotionSeries);
      if (promotionEntries.length) {
        notices.push(`<strong>晋级赛 · 三局两胜：</strong>${promotionEntries.map(entry => {
          const meta = entry.promotionSeries;
          const id = `#${padId(entry.id)}`;
          if (meta.status === 'started') {
            return `${id} 首次打上${meta.gateName}门槛，本局暂存 ${E.signed(meta.heldLpDelta)} 胜点、${E.signed(meta.heldMmrDelta)} 隐藏分；接下来最多三局挑战赛，先赢两局才入账升段`;
          }
          if (meta.status === 'passed') {
            return `${id} ${meta.gateName}晋级赛成功（${meta.wins}胜${meta.losses}负），触发局暂存收益入账并升段，随后按大段跨界规则归零隐藏分`;
          }
          if (meta.status === 'failed') {
            return `${id} ${meta.gateName}晋级赛失败（${meta.wins}胜${meta.losses}负），触发局暂存收益作废，保留原段位与分数`;
          }
          return `${id} ${meta.gateName}晋级赛第 ${meta.game} 局结束，目前 ${meta.wins}胜${meta.losses}负；挑战期间胜点与隐藏分冻结`;
        }).join('；')}。`);
      }
      const swapEntries = ev.swaps || [];
      if (swapEntries.length) {
        notices.push(`<strong>同局回避 · 已立即换人：</strong>${swapEntries.map(swap => {
          const replacement = swap.source === 'outside-window'
            ? `原 20 人窗口内已无可用替补，沿综合分榜从最近窗口外换入 #${padId(swap.inId)}`
            : `从原 20 人窗口内换入 #${padId(swap.inId)}`;
          return `#${padId(swap.outId)} 与 #${padId(swap.withId)} 属于同一账号组（同一代打者的本人号、本人小号，或其全部代打号及关联小号；名单生成后永久回避，不因某单结单而解除），不能同场；已换下 #${padId(swap.outId)}，${replacement}`;
        }).join('；')}。换人在分队、掷发挥前完成，换下者不计本场，本局仍是 10 人。`);
      }
      if (notices.length) lateBulletin = `<div class="late-bulletin" role="note">${notices.map(n => `<p>${n}</p>`).join('')}</div>`;
    }

    const heroEffects = ev.effects ? ev.effects.hero : [];
    const commandEffects = ev.effects ? ev.effects.command : [];
    const commandHits = ev.effects && ev.effects.commandHits ? ev.effects.commandHits : [];
    let effectBulletin = '';
    if (heroEffects.length || commandEffects.length) {
      const lines = [];
      if (heroEffects.length) {
        lines.push(`<strong>绝活英雄：</strong>${heroEffects.map(fx => {
          const actor = fx.byId === fx.entryId
            ? `#${padId(fx.byId)}`
            : `#${padId(fx.byId)} 代打 #${padId(fx.entryId)}`;
          const selfEntry = (ev[fx.team] || []).find(entry => entry.id === fx.entryId);
          const teammateDiffs = selfEntry
            ? (ev[fx.team] || []).filter(entry => entry.id !== fx.entryId)
              .map(entry => entry.matchAbilityCents - selfEntry.matchAbilityCents)
            : [];
          const gap = C.heroMismatchAbilityGapCents / 100;
          const lowerMate = teammateDiffs.some(diff => diff <= -C.heroMismatchAbilityGapCents);
          const higherMate = teammateDiffs.some(diff => diff >= C.heroMismatchAbilityGapCents);
          const direction = lowerMate && higherMate
            ? '既有队友明显低于自己，也有队友明显高于自己'
            : (lowerMate ? '有队友明显低于自己' : '有队友明显高于自己');
          let mismatchText;
          if (!fx.mismatchRolled) {
            mismatchText = `队友与自己本局能力的差距都不足 ${gap.toFixed(2)}，不掷失配`;
          } else if (fx.mismatchPenaltyCents > 0) {
            mismatchText = `${direction}（本局能力相差至少 ${gap.toFixed(2)}），${C.heroMismatchChancePct}% 失配命中 → 队伍总分 <b>−${fx.mismatchPenaltyCents / 100}</b>`;
          } else {
            mismatchText = `${direction}（本局能力相差至少 ${gap.toFixed(2)}），${C.heroMismatchChancePct}% 失配未命中`;
          }
          return `${actor} 拿到绝活英雄：本局自身能力与个人发挥 <b>+${fx.bonusCents / 100}</b>；${mismatchText}`;
        }).join('；')}。`);
      }
      if (commandEffects.length) {
        const appliedParts = commandEffects.map(fx => {
          const team = fx.team === 'A' ? '蓝队' : '红队';
          const callers = fx.byIds.map((byId, i) => byId === fx.entryIds[i]
            ? `#${padId(byId)}`
            : `#${padId(byId)} 代打 #${padId(fx.entryIds[i])}`).join('、');
          const tierText = fx.tier === 'top' ? '能力前 100 · 10%' : '能力 101–1000 · 1%';
          const multiple = fx.byIds.length > 1 ? '（多人命中仍只生效一次）' : '';
          return `${team} ${callers} 开麦命中（${tierText}）${multiple} → 队伍最终总分一次性 <b>+${fx.bonusCents / 100}</b>`;
        }).join('；');
        const suppressed = commandHits.filter(hit => !hit.applied).length;
        lines.push(`<strong>开麦指挥：</strong>${appliedParts}。同一队只取最高档生效一次，不叠加，不加个人发挥${suppressed > 0 ? `；本局另有 ${suppressed} 次同队命中被更高的已生效档位覆盖` : ''}。`);
      }
      effectBulletin = `<div class="perk-bulletin" role="note"><strong>本局特效</strong>${lines.map(line => `<span>${line}</span>`).join('')}</div>`;
    }

    els.matchContent.innerHTML = `
      <div class="live-head">
        <div>
          <div class="eyebrow eyebrow-sm"><span class="live-dot ${state.running ? '' : 'paused'}"></span>${kicker}</div>
          <h2 id="matchTitle">${title}</h2>
        </div>
        <div class="match-index"><span>MATCH</span>${indexText}</div>
      </div>
      <div class="arena">
        ${sideHTML('A', ev.sumA, ev.compA)}
        ${sideHTML('B', ev.sumB, ev.compB)}
      </div>
      <div class="score-compare">
        <div class="compare-top"><span class="side-blue-label">蓝队</span><strong>${margin.toFixed(2)} 分差</strong><span class="side-red-label">红队</span></div>
        <div class="tug-track" role="img" aria-label="蓝队与红队本局发挥总和占比">
          <span class="tug tug-a" style="width:${shareA.toFixed(2)}%"></span>
          <span class="tug tug-b" style="width:${(100 - shareA).toFixed(2)}%"></span>
        </div>
      </div>
      <div class="commentary"><span class="commentary-tag">战报</span><p><strong>${winName}</strong>以 <strong>${fmtCents(winSum)}</strong> : <strong>${fmtCents(loseSum)}</strong> 击败${loseName}，分差 ${margin.toFixed(2)}。${tail}</p></div>
      ${effectBulletin}
      ${lateBulletin}
      <div class="live-formula"><code>个人本局发挥 = 本局能力（基础能力 + 绝活英雄 +5）+ 随机波动；队伍最终总分 = 五人个人发挥之和 + 开麦 +8 / +4 − 绝活失配次数 × 4</code><span>${isPlacement ? '定段阶段：随机匹配、随机分组' : `正式阶段：综合分排名第 ${fmtInt(ev.windowStart)}–${fmtInt(ev.windowStart + ev.windowSize - 1)} 名区间随机抽 10 人`}</span></div>
    `;
  }

  function renderLadder(ranking) {
    const top = ranking.slice(0, 10);
    els.liveLadder.innerHTML = top.map((p, i) => {
      const tier = p.placed ? E.liveTier(p, i + 1) : null;
      const tierLine = tier
        ? `<span class="mini-tier" style="color:${tier.color}"><i style="background:${tier.color}"></i>${tier.label}</span>`
        : `<span class="mini-tier pending">未定段 ${p.games}/${p.placementTarget}</span>`;
      return `<div class="ladder-row top-${i + 1}" role="listitem" aria-label="胜点第 ${i + 1} 名，玩家 #${padId(p.id)}${p.heroOwned ? '，固定拥有绝活英雄' : ''}${p.smurfOf ? '，小号' : ''}${tier ? `，${tier.label}` : ''}，${fmtInt(p.lp)} 胜点">
        <span class="ladder-pos">${String(i + 1).padStart(2, '0')}</span>
        ${avatarHTML(p.id, 'sm')}
        <span class="ladder-main">
          <span class="ladder-id">#${padId(p.id)}${p.heroOwned ? heroOwnedMark() : ''}${p.smurfOf ? latePlainTag('alt') : ''}</span>
          ${tierLine}
        </span>
        <span class="ladder-score"><strong>${fmtInt(p.lp)}</strong><small>胜点</small></span>
      </div>`;
    }).join('');
  }

  function renderTierShares(ranking) {
    const counts = Object.fromEntries(E.TIER_DEFS.map(t => [t.key, 0]));
    let placed = 0;
    for (let i = 0; i < ranking.length; i += 1) {
      const p = ranking[i];
      if (!p.placed) continue;
      placed += 1;
      counts[E.liveTier(p, i + 1).key] += 1;
    }
    // Denominators include every account that has actually entered the ladder.
    // The 2,000 originals are joined by smurfs at their scheduled debuts.
    const total = ranking.length;
    const ordered = [...E.TIER_DEFS].reverse();
    els.tierPlacedTag.textContent = `已定段 ${fmtInt(placed)} / ${fmtInt(total)}`;
    els.tierPlacedTag.title = `未定段 ${fmtInt(total - placed)} 人`;
    els.tierShareBar.innerHTML = ordered.filter(t => counts[t.key] > 0).map(t => {
      const pct = counts[t.key] / total * 100;
      return `<span style="width:${pct.toFixed(4)}%;background:${t.color}" title="${t.name} ${pct.toFixed(2)}%"></span>`;
    }).join('');
    els.tierShareList.innerHTML = ordered.map(t => {
      const pct = counts[t.key] / total * 100;
      return `<div class="v2-tier-row">
        <span class="v2-tier-name"><i style="background:${t.color}"></i>${t.name}</span>
        <span class="v2-tier-people">${fmtInt(counts[t.key])} 人</span>
        <strong class="v2-tier-pct">${pct.toFixed(2)}%</strong>
      </div>`;
    }).join('');
  }

  // ─────────────────────────────── final leaderboard ───────────────────────────────
  function renderResults() {
    state.rankMode = 'lp';
    state.search = '';
    state.page = 0;
    state.trackingPage = 0;
    els.finalSearch.value = '';
    updateRankUI();
    renderLeaderboard();
    renderPerksReport();
    renderLateReport();
    renderReliability();
    renderTracking();
  }

  function currentRankedList() {
    let list;
    if (state.rankMode === 'ability') list = [...state.season.final].sort((a, b) => a.abilityRank - b.abilityRank);
    else if (state.rankMode === 'composite') list = [...state.season.final].sort((a, b) => a.compositeRank - b.compositeRank);
    else list = state.season.final;
    const q = state.search.trim().replace(/^#/, '').toLowerCase();
    if (q) list = list.filter(p => padId(p.id).includes(q) || String(p.id).includes(q));
    return list;
  }

  function updateRankUI() {
    for (const btn of els.rankBtns) {
      const active = btn.dataset.rank === state.rankMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    els.rankHead.textContent = state.rankMode === 'lp' ? '胜点名次' : state.rankMode === 'ability' ? '能力名次' : '综合分名次';
  }

  function renderLeaderboard() {
    const list = currentRankedList();
    const searching = state.search.trim().length > 0;
    const pages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.page > pages - 1) state.page = pages - 1;
    if (state.page < 0) state.page = 0;
    const start = state.page * state.pageSize;
    const slice = list.slice(start, start + state.pageSize);
    const mode = state.rankMode;
    const modeLabel = mode === 'lp' ? '胜点排名' : mode === 'ability' ? '能力值排名' : '综合分排名';
    const subMap = {
      lp: '按最终胜点从高到低；同胜点先比隐藏分，再比玩家编号。',
      ability: '按真实能力值从高到低；这是系统从未看见的那份排序。',
      composite: '按综合分从高到低：正隐藏分加隐藏分²×10，负隐藏分减隐藏分²×10；同分依次比胜点、玩家编号。'
    };
    els.boardSub.textContent = `${subMap[mode]} 金色皇冠盾为职业选手，带闪电的橙金皇冠盾为超级职业，玫红麦克风为主播；「绝活」列标出固定拥有者。终榜达到大师及以上的小号 / 曾被代打账号只显示「小号」或「代打」，不显示炸鱼图标；炸鱼图标只出现在终榜未上大师的小号 / 曾被代打账号上。`;

    if (!slice.length) {
      els.leaderboardBody.innerHTML = '<tr><td colspan="9" class="table-empty">没有找到符合条件的选手。换个编号或排序口径试试。</td></tr>';
    } else {
      els.leaderboardBody.innerHTML = slice.map(p => {
        const tier = p.placed ? E.finalTier(p) : null;
        const rank = mode === 'lp' ? p.finalRank : mode === 'ability' ? p.abilityRank : p.compositeRank;
        const rowClass = tier && tier.key === 'challenger' ? 'apex-king' : tier && tier.key === 'grandmaster' ? 'apex-gm' : '';
        const isSmurf = Boolean(p.smurfOf);
        const usedBoosts = (p.boostsReceived || []).filter(id => state.season.boosts[id - 1].used > 0);
        const wasBoosted = usedBoosts.length > 0;
        const roleText = p.role ? `，${E.ROLE_DEFS[p.role].label}` : '';
        const tierLabel = tier ? tier.label : `未定段 ${p.games}/${p.placementTarget}`;
        let originHTML = '';
        let lateAria = '';
        if (isSmurf) {
          const main = state.season.players[p.smurfOf - 1];
          originHTML = finalOriginInfo({ smurf: true, mainId: p.smurfOf });
          lateAria = `，小号，大号 #${padId(p.smurfOf)} 终榜 ${finalTierLabel(main).label}`;
        } else if (wasBoosted) {
          const assignment = state.season.boosts[usedBoosts[0] - 1];
          const booster = state.season.players[assignment.boosterId - 1];
          originHTML = finalOriginInfo({ boosterId: assignment.boosterId });
          lateAria = `，曾被代练 ${assignment.used} 场，代打大号 #${padId(assignment.boosterId)} 终榜 ${finalTierLabel(booster).label}`;
        }
        const lateTags = finalLateTag(p, wasBoosted);
        const label = `${modeLabel}第 ${rank} 名，玩家 #${padId(p.id)}${roleText}${p.heroOwned ? '，固定拥有绝活英雄' : '，不拥有绝活'}${lateAria}，${tierLabel}，${fmtInt(p.lp)} 胜点，综合分 ${fmtInt(p.comp)}，真实能力 ${fmtCents(p.abilityCents)}，胜点第 ${p.finalRank}、真实能力第 ${p.abilityRank}、综合分第 ${p.compositeRank}`;
        const tierHTML = tier
          ? `${tierSVG(tier.key, 34)}<span class="tier-label"><strong>${tier.name}</strong>${tier.division ? `<em>${tier.division}</em>` : tier.points !== undefined ? `<em>${fmtInt(tier.points)}分</em>` : ''}</span>`
          : `<span class="tier-label"><strong style="color:var(--dim)">未定段</strong><em>${p.games}/${p.placementTarget}</em></span>`;
        return `<tr class="final-row ${rowClass} ${isSmurf || wasBoosted ? 'is-late-account' : ''}" aria-label="${label}">
          <td class="col-pos"><span class="pos-badge ${rank <= 3 ? 'top-' + rank : ''}">${fmtInt(rank)}</span></td>
          <td><div class="row-player">${avatarHTML(p.id, 'sm')}<div class="row-player-info"><div class="row-player-idline"><strong>#${padId(p.id)}</strong>${roleTag(p.role)}${lateTags}</div>${originHTML ? `<div class="row-player-origin">${originHTML}</div>` : ''}</div></div></td>
          <td class="col-hero">${p.heroOwned ? heroOwnedMark() : '<span class="no-hero" aria-label="不拥有绝活">—</span>'}</td>
          <td><div class="tier-cell" style="--tier-color:${tier ? tier.color : 'var(--dim)'}">${tierHTML}</div></td>
          <td class="num"><strong>${fmtInt(p.lp)}</strong></td>
          <td class="num ${p.mmr >= 0 ? 'positive' : 'negative'}">${E.signed(p.mmr)}</td>
          <td class="num"><strong>${fmtInt(p.comp)}</strong></td>
          <td class="num ability-value">${fmtCents(p.abilityCents)}</td>
          <td><div class="v2-rank-compare">
            <span class="${mode === 'lp' ? 'is-active' : ''}">胜点 #${p.finalRank}</span>
            <span class="${mode === 'ability' ? 'is-active' : ''}">能力 #${p.abilityRank}</span>
            <span class="${mode === 'composite' ? 'is-active' : ''}">综合 #${p.compositeRank}</span>
          </div></td>
        </tr>`;
      }).join('');
    }
    els.boardCount.textContent = `${searching ? '找到' : '共'} ${fmtInt(list.length)} 人 · 按${modeLabel}`;
    els.pageInfo.textContent = `第 ${state.page + 1} / ${pages} 页`;
    els.prevPage.disabled = state.page === 0;
    els.nextPage.disabled = state.page >= pages - 1;
  }

  // ─────────────────────────────── identity upgrades & in-match effects ───────────────────────────────
  function renderPerksReport() {
    const season = state.season;
    const fx = season.effectStats;
    const superProIds = new Set(fx.superPro.triggeredIds);
    const proRolls = fx.superPro.eligibleIds.map(id => {
      const p = season.players[id - 1];
      const hit = superProIds.has(id);
      const base = p.abilityCents - C.proAbilityBonusCents - (hit ? C.superProAbilityBonusCents : 0);
      return `<li class="v2-superpro-roll${hit ? ' is-hit' : ''}" data-superpro-id="${id}" data-superpro-hit="${hit}">
        <span class="v2-superpro-rank">初始职业第 ${p.proRank} 名</span>
        <span class="v2-superpro-name"><strong>#${padId(id)}</strong>${roleTag(hit ? 'superpro' : 'pro')}</span>
        <span class="v2-superpro-result">${hit
          ? `命中 · 基础 ${fmtCents(base)} + 职业 +${(C.proAbilityBonusCents / 100).toFixed(2)} + 超级职业额外 +${(C.superProAbilityBonusCents / 100).toFixed(2)} = <b>${fmtCents(p.abilityCents)}</b>（合计 +${((C.proAbilityBonusCents + C.superProAbilityBonusCents) / 100).toFixed(2)}）`
          : `未命中 · 基础 ${fmtCents(base)} + 职业 +${(C.proAbilityBonusCents / 100).toFixed(2)} = ${fmtCents(p.abilityCents)}`}</span>
      </li>`;
    }).join('');
    els.perksReport.innerHTML = `
      <div class="v2-perks-head">
        <div>
          <div class="eyebrow"><span class="eyebrow-line"></span>SPECIAL RULES <span class="eyebrow-dot">·</span> 追加规则实况</div>
          <h2 id="perksReportTitle">超级职业与局内特效</h2>
          <p>身份与绝活拥有权在开赛前固定；特效按<strong>实际出场者</strong>结算。小号继承大号的档位、身份与绝活拥有权；代练场使用代打者的档位、身份与拥有权。${fmtInt(C.officialRounds + C.placementMatches)} 场定段与正式赛都参与，平最终总分重掷时不记录未生效的中间掷骰。</p>
        </div>
        <span class="v2-perks-total">超级职业 <strong>${fmtInt(superProIds.size)}</strong> / ${fmtInt(fx.superPro.eligibleIds.length)} 名</span>
      </div>
      <div class="v2-perks-grid">
        <section class="v2-perk-panel v2-perk-panel-super" aria-labelledby="perkSuperHeading">
          <h3 id="perkSuperHeading">${roleTag('superpro')} 超级职业</h3>
          <p>初始职业第 1、2 名各自独立掷骰，命中率 <strong>${C.superProChancePct}%</strong>。命中者的职业标改为超级职业，能力在<strong>职业 +${(C.proAbilityBonusCents / 100).toFixed(2)}</strong> 的基础上再获得<strong>超级职业额外 +${(C.superProAbilityBonusCents / 100).toFixed(2)}</strong>，合计 <strong>+${((C.proAbilityBonusCents + C.superProAbilityBonusCents) / 100).toFixed(2)}</strong>；仍按职业 −3～+10 波动，并保留职业身份参与后半程资格判定。</p>
          <ul class="v2-superpro-rolls">${proRolls}</ul>
        </section>
        <section class="v2-perk-panel v2-perk-panel-hero" aria-labelledby="perkHeroHeading">
          <h3 id="perkHeroHeading"><span class="v2-perk-sigil is-hero">绝</span> 绝活英雄</h3>
          <p>开赛前按非职业的初始能力排名固定拥有权：前 <strong>${C.heroOwnerTopRankMax}</strong> 每人 <strong>${C.heroOwnerTopChancePct}%</strong>，第 ${C.heroOwnerTopRankMax + 1}–${C.heroOwnerNextRankMax} 每人 <strong>${C.heroOwnerNextChancePct}%</strong>，区间不重复掷骰；职业系全部排除，小号继承拥有权。拥有者每次出场 <strong>${C.heroAcquireChancePct}%</strong> 拿到绝活英雄，<strong>本局自身能力与个人发挥 +${C.heroBonusCents / 100}</strong>。拿到后检查四名队友的本局能力（含英雄 +5，不含波动）：任一队友与自己相差至少 <strong>${C.heroMismatchAbilityGapCents / 100}</strong>（明显低于自己或明显高于自己）时，再独立以 <strong>${C.heroMismatchChancePct}%</strong> 失配，每次令<strong>所属队最终总分 −${C.heroMismatchPenaltyCents / 100}</strong>；所有队友差距都不足门槛时不掷失配，且与对手队伍能力无关。</p>
          <div class="v2-perk-metrics">
            <div><small>固定拥有 · 原号</small><strong>${fmtInt(fx.hero.ownerOriginals)}<em>人</em></strong></div>
            <div><small>本季拿到</small><strong>${fmtInt(fx.hero.triggers)}<em>次</em></strong></div>
            <div><small>本季失配</small><strong>${fmtInt(fx.hero.mismatchTriggers)}<em>次</em></strong></div>
          </div>
          <p class="v2-perk-subnote">符合资格的初始非职业 ${fmtInt(fx.hero.eligibleOriginals)} 人；另有 ${fmtInt(fx.hero.ownerSmurfs)} 个小号继承拥有权。本季拿到英雄累计个人能力 / 发挥 +${fmtInt(fx.hero.bonusPoints)}；失配 ${fmtInt(fx.hero.mismatchTriggers)} 次，队伍总分合计 −${fmtInt(fx.hero.mismatchPenaltyPoints)}。</p>
          <div class="v2-hero-owner-list" data-hero-owner-list>
            <div class="v2-hero-owner-row"><strong>绝活拥有名单 · 原号 ${fmtInt(fx.hero.ownerIds.length)} 人</strong><span>${fx.hero.ownerIds.map(id => `<span class="v2-hero-owner-chip">#${padId(id)}</span>`).join('')}</span></div>
            ${fx.hero.ownerSmurfs > 0 ? `<div class="v2-hero-owner-row"><strong>继承拥有 · 小号 ${fmtInt(fx.hero.ownerSmurfs)} 个</strong><span>${season.players.filter(p => p.smurfOf && p.heroOwned).map(p => `<span class="v2-hero-owner-chip" title="大号 #${padId(p.smurfOf)}">#${padId(p.id)}<small>↳#${padId(p.smurfOf)}</small></span>`).join('')}</span></div>` : ''}
          </div>
        </section>
        <section class="v2-perk-panel v2-perk-panel-command" aria-labelledby="perkCommandHeading">
          <h3 id="perkCommandHeading"><span class="v2-perk-sigil is-command">麦</span> 开麦指挥</h3>
          <p><strong>能力前 100：每次出场 ${C.commandTopChancePct}%</strong> → 所属队最终总分一次性 <strong>+${C.commandTopBonusCents / 100}</strong>；<strong>能力 101–1000：每次出场 ${C.commandNextChancePct}%</strong> → 队伍总分一次性 <strong>+${C.commandNextBonusCents / 100}</strong>。档位与概率不变；<strong>同一局同一队只取最高档生效一次，不叠加</strong>，也不再给任何个人加表现分；两队各自独立。</p>
          <div class="v2-command-rows">
            <div><span>能力前 100 · ${C.commandTopChancePct}% → 队伍总分 +${C.commandTopBonusCents / 100}</span><strong>${fmtInt(fx.command.top.appliedTeams)}<em>队次生效 · ${fmtInt(fx.command.top.hits)} 次命中</em></strong></div>
            <div><span>能力 101–1000 · ${C.commandNextChancePct}% → 队伍总分 +${C.commandNextBonusCents / 100}</span><strong>${fmtInt(fx.command.next.appliedTeams)}<em>队次生效 · ${fmtInt(fx.command.next.hits)} 次命中</em></strong></div>
          </div>
          <div class="v2-perk-metrics">
            <div><small>总命中</small><strong>${fmtInt(fx.command.hits)}<em>次</em></strong></div>
            <div><small>实际加成</small><strong>${fmtInt(fx.command.appliedTeams)}<em>队次</em></strong></div>
            <div><small>队伍总分累计增加</small><strong>+${fmtInt(fx.command.bonusPoints)}<em>分</em></strong></div>
          </div>
          <p class="v2-perk-subnote">本季 ${fmtInt(fx.command.hits)} 次命中合并为 ${fmtInt(fx.command.appliedTeams)} 份队伍加成（每队每局最高档只发一次）；有 ${fmtInt(fx.command.suppressedHits)} 次较低档命中被本队更高档覆盖，不计分。</p>
        </section>
      </div>
      <p class="v2-perks-note"><strong>计入胜负：</strong>每名实际出场者的个人发挥 = 本局能力（基础能力 + 职业 +10 / 超级职业合计 +15 的身份加成 + 拿到绝活英雄时 +5）+ 随机波动；<span>队伍最终总分 = 五人个人发挥之和 + 每队最高的已生效开麦档位 +8 / +4 − 绝活失配次数 × 4</span>。因此英雄 +5 会改变个人表现、五人合计、MVP / SVP、队内表现名次、Carry 局与追踪徽章；开麦与失配只改所属队总分和胜负。双方最终总分相同即整场重掷；面板只统计已结算且生效的对局。开麦先由每名实际出场者独立掷命中，再按队合并为最高档一次；绝活拥有权和拿到的 90% 掷骰分别进行，只有拿到英雄且至少一名队友的本局能力与自己相差 ≥ ${C.heroMismatchAbilityGapCents / 100}（明显更低或更高）时才掷 50% 失配。</p>
    `;
  }

  // ─────────────────────────────── late-season dossier ───────────────────────────────
  function renderLateReport() {
    const season = state.season;
    const lp = season.latePhase;
    const st = lp.stats;
    const players = season.players;
    const formText = role => E.isProRole(role) ? '职业波动 −3 ～ +10' : '普通波动 −10 ～ +10';
    const smurfItems = season.smurfs.map(p => {
      const own = finalTierLabel(p);
      const roleText = p.role ? E.ROLE_DEFS[p.role].shortLabel : '普通玩家';
      return `<li class="v2-late-item v2-late-item-smurf" data-smurf-id="${p.id}">
        <div class="v2-late-item-head"><strong>#${padId(p.id)}</strong>${roleTag(p.role)}${finalLateTag(p)}<span class="v2-late-item-round">第 ${fmtInt(p.joinedRound)} 局入场</span></div>
        <div class="v2-late-item-origin">${finalOriginInfo({ smurf: true, mainId: p.smurfOf })}</div>
        <div class="v2-late-item-body"><span>继承 <b>${fmtCents(p.abilityCents)}</b> 真实能力</span><span>${roleText}身份 · ${formText(p.role)}</span></div>
        <div class="v2-late-item-meta"><span>0 胜点 / 0 隐藏分起步，打满 ${p.games}/${p.placementTarget} 场定段</span><span>终榜 <b style="color:${own.color}">${own.label}</b> · 第 ${fmtInt(p.finalRank)} 名</span></div>
      </li>`;
    }).join('');
    const boostItems = [...season.boosts]
      .sort((a, b) => (a.startRound - b.startRound)
        || (a.boosterId - b.boosterId) || (a.boosterOrderIndex - b.boosterOrderIndex)
        || (a.id - b.id))
      .map(b => {
      const booster = players[b.boosterId - 1];
      const target = players[b.targetId - 1];
      const firstRound = b.appearances.length ? b.appearances[0].round : null;
      const lastRound = b.appearances.length ? b.appearances[b.appearances.length - 1].round : null;
      const span = b.declinedByRule
        ? '启动时目标已是大师以上 · 按规则不接单'
        : firstRound === null
        ? '已接单，尚未获得代练出场'
        : firstRound === lastRound ? `正式赛第 ${fmtInt(firstRound)} 局` : `正式赛第 ${fmtInt(firstRound)}–${fmtInt(lastRound)} 局之间`;
      const tierInfo = boostOrderTierInfo(b, target);
      return `<li class="v2-late-item v2-late-item-boost${b.declinedByRule ? ' is-declined' : ''}" data-boost-id="${b.id}" data-booster-id="${b.boosterId}" data-target-id="${b.targetId}" data-booster-order-index="${b.boosterOrderIndex}" data-booster-order-count="${b.boosterOrderCount}" data-accept-tier="${esc(tierInfo.accepted.label)}" data-complete-tier="${tierInfo.finished ? esc(tierInfo.completed.label) : 'pending'}" data-declined="${b.declinedByRule ? 'true' : 'false'}">
        <div class="v2-late-item-head"><strong>#${padId(b.targetId)}</strong>${roleTag(target.role)}${finalLateTag(target)}<span class="v2-late-item-round">第 ${fmtInt(b.startRound)} 局${b.declinedByRule ? '接单检查' : '启动'} · 代打者第 ${b.boosterOrderIndex}/${b.boosterOrderCount} 单</span></div>
        <div class="v2-late-item-origin">${finalOriginInfo({ boosterId: b.boosterId })}</div>
        ${b.declinedByRule ? '' : `<div class="v2-late-item-body"><span>每场继承 <b>${fmtCents(booster.abilityCents)}</b> 真实能力</span><span>${booster.role ? E.ROLE_DEFS[booster.role].shortLabel + '身份' : '普通玩家'} · ${formText(booster.role)}</span></div>`}
        ${tierInfo.html}
        <div class="v2-late-item-meta"><span>本单覆盖 ${b.used}/${b.durationGames} 场 · ${span}</span><span>账号终榜 ${finalTierLabel(target).label}</span></div>
      </li>`;
    }).join('');
    const empty = text => `<li class="v2-late-empty">${text}</li>`;
    els.lateReport.innerHTML = `
      <div class="v2-late-head">
        <div>
          <div class="eyebrow"><span class="eyebrow-line"></span>DEEP WATER <span class="eyebrow-dot">·</span> 后半程暗流</div>
          <h2 id="lateReportTitle">炸鱼与代练档案</h2>
          <p>正式赛第 ${fmtInt(C.latePhaseStartRound)} 局进入后半程。第 ${fmtInt(C.latePhaseStartRound - 1)} 局结算后，<strong>已定段且达到 2,800 胜点的大师以上账号，以及全部主播 / 职业系</strong>各独立掷骰：<strong>${C.lateSmurfChancePct}%</strong> 创建一个小号，<strong>${C.lateBoostChancePct}%</strong> 成为代打者。每名代打者随机抽取 <strong>${C.boostOrdersPerBoosterMin}–${C.boostOrdersPerBoosterMax} 个候选单</strong>，同一人的多单共享一个启动局、每单独立帮打 <strong>${C.boostDurationGamesMin}–${C.boostDurationGamesMax} 次出场</strong>。<strong>每单启动时检查目标的实时可见段位：目标已是大师 / 宗师 / 王者或以上时不接，直接流单，不激活也不消耗出场。</strong> 从名单生成起，<strong>同一代打者的本人号、本人小号、全部代打号及代打号自己的小号永久组成同一回避组</strong>，任意两者不会同场；不因某单尚未启动或已经结单而解除。事件随机落在第 ${fmtInt(C.latePhaseStartRound)}–${fmtInt(C.latePhaseLatestStartRound)} 局，全部发生在下半程。</p>
        </div>
        <span class="v2-late-total">初始 ${fmtInt(st.initialAccounts)} 人<strong>→</strong>终场 ${fmtInt(st.totalAccounts)} 个账号</span>
      </div>
      <div class="v2-late-stats">
        <article><small>合格大号</small><strong>${fmtInt(st.eligibleMains)}</strong><span>大师以上 / 主播 / 职业系</span></article>
        <article><small>小号账号</small><strong>${fmtInt(st.smurfsCreated)}</strong><span>已定段 ${fmtInt(st.smurfsPlaced)} · 共出场 ${fmtInt(st.smurfAppearances)} 次</span></article>
        <article><small>代打大号</small><strong>${fmtInt(st.boostersSelected)}</strong><span>${fmtInt(st.boostersWithMultipleOrders)} 人同时接多单 · 最高同时 ${fmtInt(st.maxConcurrentOrdersPerBooster)} 单</span></article>
        <article><small>实际接单</small><strong>${fmtInt(st.acceptedBoostOrders)}</strong><span>候选 ${fmtInt(st.boostOrders)} 单 · 大师以上流单 ${fmtInt(st.declinedBoostOrders)} 单</span></article>
        <article><small>代练场次</small><strong>${fmtInt(st.boostedAppearances)}</strong><span>每单随机 ${C.boostDurationGamesMin}–${C.boostDurationGamesMax} 次出场</span></article>
      </div>
      <div class="v2-late-collision" role="note"><strong>同局回避</strong><span>同一代打者的本人号 / 本人小号 / 全部代打号及关联小号，从名单生成起永久不同场。</span><span>本季 <b>${fmtInt(st.collisionMatches)}</b> 局触发 · 共换人 <b>${fmtInt(st.collisionSwaps)}</b> 人次</span><span>从原 20 人窗口内补位 <b>${fmtInt(st.collisionSwaps - st.collisionFallbackSwaps)}</b> · 扩窗补位 <b>${fmtInt(st.collisionFallbackSwaps)}</b></span></div>
      <div class="v2-late-columns">
        <section class="v2-late-panel" aria-labelledby="lateSmurfHeading">
          <div class="v2-late-panel-head"><h3 id="lateSmurfHeading">${latePlainTag('alt')} 小号档案</h3><span>${fmtInt(season.smurfs.length)} 个新账号 · 从 0 重新定段</span></div>
          <ol class="v2-late-list">${smurfItems || empty('这个种子的随机掷骰没有产生小号。')}</ol>
        </section>
        <section class="v2-late-panel" aria-labelledby="lateBoostHeading">
          <div class="v2-late-panel-head"><h3 id="lateBoostHeading">代练委托</h3><span>${fmtInt(st.boostOrders)} 个候选 · 实接 ${fmtInt(st.acceptedBoostOrders)} · 流单 ${fmtInt(st.declinedBoostOrders)} · ${fmtInt(st.boostersSelected)} 名代打者</span></div>
          <ol class="v2-late-list">${boostItems || empty('这个种子的随机掷骰没有产生代练委托。')}</ol>
        </section>
      </div>
      <p class="v2-late-note"><strong>同局回避：</strong>同一人的大号和小号同组；同一代打者的本人号、本人小号、全部订单的目标及目标自己的小号，从名单生成起永久同组，<strong>某单尚未启动或已经结单都不解除</strong>。每局从原 20 人窗口抽 10 人后若出现同组重复，保留先抽中者，其余立刻换下；优先从原窗口内尚未入选、不同组的账号中随机补入，只有窗口内无法补足时才沿综合分榜向窗口两侧就近换人。换人在分队、掷发挥前完成，被换下者不算本场出场，每笔换人记录在该局战报中。<br><strong>接单规则与段位快照：</strong>每单在启动局开赛前检查目标实时可见段位，<strong>目标为大师 / 宗师 / 王者即不接单、直接流单</strong>，不激活也不消耗任何出场，并退出该代打者的回避组。低于大师则接单，之后即使目标升入大师也会履行已接订单。每单记录目标的<strong>接单段位</strong>（启动局开赛前的实时可见段位）与<strong>结单段位</strong>（第 N 次代练出场完整结算后的实时可见段位），均按当时实时胜点榜快照，不用终榜倒填；未打满的订单尚未结单。</p>
      <p class="v2-late-note">小号继承大号的真实能力、随机波动规则、能力档位与主播 / 职业 / 超级职业标志；被代练账号保留自己的段位与身份，只在订单覆盖的 ${C.boostDurationGamesMin}–${C.boostDurationGamesMax} 次出场内改用代打大号的能力、档位与波动。同一代打者的多单同局启动，各单分别计场；实际接单 ${fmtInt(st.acceptedBoostOrders)} 单、流单 ${fmtInt(st.declinedBoostOrders)} 单。<strong>「炸鱼」图标规则：</strong>终榜达到大师及以上的小号 / 曾被代打账号只显示中性的「小号」或「代打」，<strong>不显示炸鱼图标</strong>；终榜未上大师的小号 / 曾被代打账号才可在终榜使用炸鱼图标。对局记录还要再满足本局条件：<strong>该账号是己方最佳，或个人发挥达到己方五人平均的 ${C.fishHighlightThresholdPct}%</strong>，才显示炸鱼图标；否则显示中性的「小号」或「代打」。实际被代打的场次另标「代练」。<strong>对曾被别人代打的目标账号，只有本局确实由代打大号操作的出场才显示「炸鱼」或中性「代打」；其余自有对局不再显示这两个标签。</strong></p>
    `;
  }

  // ─────────────────────────────── tier reliability ───────────────────────────────
  function renderReliability() {
    const r = state.season.insights.reliability;
    const pair = (r.pairAgreement * 100).toFixed(2);
    const elite = (r.eliteHitRate * 100).toFixed(1);
    els.reliabilitySection.innerHTML = `
      <div class="v2-rel-top">
        <div class="v2-rel-copy">
          <h2 id="reliabilityTitle">排位段位可靠度</h2>
          <p>最终的排位段位，在多大程度上反映了玩家的真实能力？</p>
          <span class="v2-rel-band">${r.band}</span>
        </div>
        <div class="v2-rel-ring" style="--ring-pct:${r.score.toFixed(1)}%" role="img" aria-label="段位可靠度 ${r.score.toFixed(1)} 分，满分 100 分">
          <div class="v2-rel-ring-inner"><strong>${r.score.toFixed(1)}</strong><span>/ 100</span></div>
        </div>
      </div>
      <div class="v2-rel-metrics">
        <article class="v2-rel-metric">
          <span class="v2-rel-label">段位保序一致率</span>
          <strong>${pair}%</strong>
          <p>段位级别不同的玩家对中，高段位者真实能力也更高的比例。本局比较 ${fmtInt(r.comparable)} 对，同段位不计。</p>
        </article>
        <article class="v2-rel-metric">
          <span class="v2-rel-label">段位—能力秩相关</span>
          <strong>ρ = ${r.spearman.toFixed(3)}</strong>
          <p>把显示的细段位（含大师 / 宗师 / 王者）与真实能力都转成排名后，计算 Spearman 秩相关。</p>
        </article>
        <article class="v2-rel-metric">
          <span class="v2-rel-label">顶尖 20 命中率</span>
          <strong>${elite}%</strong>
          <p>真实能力前 20 中，有 ${r.eliteHits} 人最终也进入终榜前 20。</p>
        </article>
      </div>
      <div class="v2-rel-formula"><span>可靠度公式</span><code>100 × (60% × 保序一致率 + 25% × Spearman ρ + 15% × 顶尖命中率)</code><strong>本局 = ${r.score.toFixed(1)}</strong></div>
      <p class="v2-rel-note">0–100 的一致性指数，不是单场胜负的准确率。100 = 段位与真实能力排序完全一致，分数越低对应越弱；权重为本实验自定。</p>
    `;
  }

  // ─────────────────────────────── tracked-player match log ───────────────────────────────
  const TRACKED_RELATION_VIEW = {
    self: { aria: '追踪选手', tag: '追踪', meLabel: '追踪选手本局发挥', outcomeLabel: '追踪结果' },
    smurf: { aria: '被追踪选手的小号', tag: '其小号', meLabel: '小号本局发挥', outcomeLabel: '小号结果' },
    boost: { aria: '被追踪选手的代练场，被代练账号', tag: '关联代练', meLabel: '被代练账号本局发挥', outcomeLabel: '该账号结果' }
  };

  function trackedMatchHTML(rec) {
    const relationKey = rec.relation === 'smurf' || rec.relation === 'boost' ? rec.relation : 'self';
    const relation = TRACKED_RELATION_VIEW[relationKey];
    const ownerId = rec.trackingOwnerId || rec.trackedId;
    const boostedOrder = relationKey === 'boost' && rec.tracked.boostId
      ? state.season.boosts[rec.tracked.boostId - 1]
      : null;
    const boostedTierInfo = boostedOrder
      ? boostOrderTierInfo(boostedOrder, state.season.players[boostedOrder.targetId - 1])
      : null;
    // A tracked player's OWN card must explicitly record the experience of
    // being boosted. This is still a `self` record (it counts in the personal
    // summary); the banner and the persistent header tally make it visible.
    const selfBoostOrder = relationKey === 'self' && rec.tracked.boostId
      ? state.season.boosts[rec.tracked.boostId - 1]
      : null;
    const selfBoostTierInfo = selfBoostOrder
      ? boostOrderTierInfo(selfBoostOrder, state.season.players[selfBoostOrder.targetId - 1])
      : null;
    const relationBanner = relationKey === 'smurf'
      ? `<div class="v2-match-relation is-smurf">${latePlainTag('alt')}<strong>关联记录 · 小号 #${padId(rec.trackedId)}</strong><span>由被追踪选手 #${padId(ownerId)} 创建，继承其能力并独立定段；完整收录该小号每一场，不计入大号个人摘要。</span></div>`
      : (relationKey === 'boost'
        ? `<div class="v2-match-relation is-boost">${lateTag('boost')}<strong>关联记录 · 代练场</strong><span>被追踪选手 #${padId(ownerId)} 为 #${padId(rec.trackedId)} 代打${boostedOrder ? `（第 ${boostedOrder.boosterOrderIndex}/${boostedOrder.boosterOrderCount} 单，本单覆盖 ${boostedOrder.durationGames} 次出场；接单 ${esc(boostedTierInfo.accepted.label)} → 结单 ${esc(boostedTierInfo.completed.label)}）` : ''}；覆盖期内的实际出场全部收录，不计入大号个人摘要。</span></div>`
        : (selfBoostOrder
          ? `<div class="v2-match-relation is-boost is-received">${latePlainTag('boosted')}<strong>被代打记录 · 计入本人战绩</strong><span>本场由代打大号 #${padId(selfBoostOrder.boosterId)} 操作（第 ${selfBoostOrder.boosterOrderIndex}/${selfBoostOrder.boosterOrderCount} 单，本单覆盖 ${selfBoostOrder.durationGames} 次出场；接单 ${esc(selfBoostTierInfo.accepted.label)} → 结单 ${esc(selfBoostTierInfo.completed.label)}）。被代打经历已保留在该目标的个人日志与摘要中。</span></div>`
          : ''));
    const stageLabel = rec.stage === 'placement' ? `定段赛 · 第 ${rec.cycle} 轮` : `正式赛 · 第 ${fmtInt(rec.round)} 局`;
    const badgeNames = rec.badges.map(key => E.TRACKED_BADGE_DEFS[key].label);
    const badgesHTML = rec.badges.map(key => {
      const hint = key === 'carry'
        ? `Carry局：本局个人发挥 ${fmtCents(rec.tracked.performanceCents)}，达到己方队伍最终总分 ÷ 5（${fmtCents(rec.teamAverageCents)}）的 ${C.carryThresholdPct}% 以上`
        : BADGE_HINTS[key];
      return `<span class="v2-result-badge v2-badge-${key}" title="${esc(hint)}">${matchIcon(key)}<span>${esc(E.TRACKED_BADGE_DEFS[key].label)}</span></span>`;
    }).join('');
    const teamHTML = side => {
      const isWinner = rec.winner === side;
      const role = isWinner ? 'MVP' : 'SVP';
      const team = rec.teams[side];
      const bestId = isWinner ? rec.mvpId : rec.svpId;
      const best = team[0];
      const total = side === 'A' ? rec.scoreA : rec.scoreB;
      const adj = rec.teamAdjustments && rec.teamAdjustments[side];
      const adjustmentBits = [];
      if (adj) {
        adjustmentBits.push(`<span>五人个人发挥合计 <b>${fmtCents(adj.playerPerformanceTotalCents)}</b></span>`);
        if (adj.commandBonusCents > 0) {
          adjustmentBits.push(`<span class="is-up">开麦指挥 <b>+${fmtCents(adj.commandBonusCents)}</b></span>`);
        }
        if (adj.mismatchPenaltyCents > 0) {
          adjustmentBits.push(`<span class="is-down">绝活失配 <b>−${fmtCents(adj.mismatchPenaltyCents)}</b></span>`);
        }
      }
      const adjustmentsHTML = adjustmentBits.length
        ? `<div class="v2-box-adjust" role="note" aria-label="队伍最终总分构成">${adjustmentBits.join('<i>·</i>')}</div>`
        : '';
      const rows = team.map(e => {
        const isMe = e.id === rec.trackedId;
      const isBest = e.id === bestId;
        const tierText = e.tier ? e.tier.label : '未定段';
        const isSmurf = Boolean(e.isSmurf);
        const isBoosted = Boolean(e.boostedBy);
        const lateTags = matchLateTagSet(e.id, e);
        const origin = isSmurf
          ? finalOriginInfo({ smurf: true, mainId: e.smurfOf })
          : (isBoosted ? finalOriginInfo({ boosterId: e.boostedBy }) : '');
        const perfHint = isBoosted
          ? ` title="代练中：本局基础能力与随机波动由代打大号 #${padId(e.boostedBy)} 提供；本局能力（含绝活英雄 +5）为 ${fmtCents(e.matchAbilityCents)}"`
          : (isSmurf ? ` title="继承大号的真实能力、拥有权与波动规则；本局能力（含绝活英雄 +5）为 ${fmtCents(e.matchAbilityCents)}"` : ` title="本局能力（含绝活英雄 +5）：${fmtCents(e.matchAbilityCents)}" `);
        return `<div class="v2-box-row ${isMe ? 'is-me' : ''} ${isBest ? 'is-best' : ''} ${isSmurf ? 'is-smurf' : ''} ${isBoosted ? 'is-boosted' : ''}"${isSmurf ? ` data-smurf-id="${e.id}"` : ''}${isBoosted ? ` data-boosted-by="${e.boostedBy}"` : ''}>
          <div class="v2-box-who">
            <div class="v2-box-idline"><span class="v2-box-id">#${padId(e.id)}${roleTag(e.role)}${isMe ? `<b class="v2-me-tag${relationKey === 'self' ? '' : ` is-${relationKey}`}">${relation.tag}</b>` : ''}${isBest ? `<b class="v2-best-tag">${role}</b>` : ''}</span>${effectTags(e)}${lateTags}${promotionSeriesTag(e.promotionSeries)}</div>
            ${origin ? `<div class="v2-box-origin">${origin}</div>` : ''}
          </div>
          <span class="v2-box-tier" style="color:${e.tier ? e.tier.color : 'var(--dim)'}">${tierText}</span>
          <span class="v2-box-perf"${perfHint}>${fmtCents(e.performanceCents)}<small>${e.roll > 0 ? '+' : ''}${e.roll}</small></span>
        </div>`;
      }).join('');
      return `<div class="v2-box-team ${isWinner ? 'is-winner' : ''}">
        <div class="v2-box-head">
          <div class="v2-box-team-name"><i class="${side === 'A' ? 'is-blue' : 'is-red'}"></i><strong>${side === 'A' ? '蓝队' : '红队'}</strong><span class="v2-box-result ${isWinner ? 'win' : 'loss'}">${isWinner ? '胜' : '负'}</span></div>
          <span class="v2-box-total" title="队伍最终总分（五人个人发挥 + 开麦 − 失配）">${fmtCents(total)}</span>
        </div>
        ${adjustmentsHTML}
        <div class="v2-box-award"><span>${isWinner ? '胜方 MVP' : '败方 SVP'}</span><strong>#${padId(bestId)}</strong><small>${fmtCents(best.performanceCents)} · ${best.promotionSeries ? '晋级赛冻结，不加胜点' : `+${C.mvpSvpLpBonus} 胜点`}</small></div>
        <div class="v2-box-roster">${rows}</div>
      </div>`;
    };
    const trackedRole = rec.tracked.role ? `，身份：${E.ROLE_DEFS[rec.tracked.role].label}` : '';
    const promotionAria = rec.promoted ? '，大段跨界，隐藏分归零' : '';
    const lateAriaParts = [];
    for (const e of [...rec.teams.A, ...rec.teams.B]) {
      if (e.isSmurf) lateAriaParts.push(`玩家 #${padId(e.id)} 是小号，大号 #${padId(e.smurfOf)}`);
      if (e.boostedBy) lateAriaParts.push(`玩家 #${padId(e.id)} 本局由代打大号 #${padId(e.boostedBy)} 代练`);
    }
    const lateAria = lateAriaParts.length ? `，${lateAriaParts.join('；')}` : '';
    return `<article class="v2-match-card ${rec.won ? 'is-win' : 'is-loss'}${relationKey === 'self' ? '' : ` is-related relation-${relationKey}`}" aria-label="总第 ${rec.event} 场，${stageLabel}，${relation.aria}${trackedRole}，${rec.won ? '获胜' : '落败'}${promotionAria}${lateAria}${badgeNames.length ? `，本局表现：${badgeNames.join('、')}` : ''}">
      ${relationBanner}
      <header class="v2-match-head">
        <div class="v2-match-where"><strong>${stageLabel}</strong><span>总第 ${fmtInt(rec.event)} 场</span></div>
        <div class="v2-match-me"><span>${relation.meLabel}</span><strong>${fmtCents(rec.tracked.performanceCents)}</strong><small>${rec.tracked.roll > 0 ? '+' : ''}${rec.tracked.roll}</small></div>
        <div class="v2-match-verdict">
          ${promotionSeriesTag(rec.tracked.promotionSeries)}
          ${rec.promoted ? '<span class="v2-promotion-note" title="本场完整结算后，大段向上晋升、或从大师及以上跌回钻石及以下，隐藏分变为 0；胜点、奖励与段位保留。大师 / 宗师 / 王者之间的席位变化不重置。">大段跨界 · 隐藏分归零</span>' : ''}
          <div class="v2-match-outcome ${rec.won ? 'win' : 'loss'}"><small>${relation.outcomeLabel}</small><strong>${rec.won ? '胜' : '负'}</strong></div>
          ${badgesHTML ? `<div class="v2-result-badges">${badgesHTML}</div>` : ''}
        </div>
      </header>
      <div class="v2-boxscore">${teamHTML('A')}${teamHTML('B')}</div>
    </article>`;
  }

  function renderTracking() {
    const activeId = state.trackedIds.includes(state.trackingActiveId) ? state.trackingActiveId : state.trackedIds[0];
    if (!activeId) return;
    state.trackingActiveId = activeId;
    const logs = state.trackLogs[activeId] || [];
    const tp = state.season.players[activeId - 1];
    const tier = tp.placed ? E.finalTier(tp) : null;
    const tierLabel = tier ? tier.label : `未定段 ${tp.games}/${tp.placementTarget}`;
    const trackedRole = tp.role ? E.ROLE_DEFS[tp.role].label : '';
    const summaries = new Map(state.trackedIds.map(id => [id, E.trackedSummary(state.trackLogs[id] || [], id)]));
    const relatedSummaries = new Map(state.trackedIds.map(id => [id, E.trackedRelatedSummary(state.trackLogs[id] || [], id)]));
    const s = summaries.get(activeId);
    const rs = relatedSummaries.get(activeId);
    const winPct = (s.winRate * 100).toFixed(1);
    const awardPct = (s.mvpSvpRate * 100).toFixed(1);
    let smurfMeetings = 0;
    let boostMeetings = 0;
    for (const rec of logs) {
      if (rec.trackedId !== activeId) continue;
      for (const e of [...rec.teams.A, ...rec.teams.B]) {
        if (e.isSmurf) smurfMeetings += 1;
        if (e.boostedBy) boostMeetings += 1;
      }
    }
    const encounterText = (smurfMeetings || boostMeetings)
      ? ` 当前选手的个人出场中遇到 <strong class="v2-encounter-smurf">小号 ${fmtInt(smurfMeetings)} 人次</strong>、<strong class="v2-encounter-boost">${lateTag('boost')} ${fmtInt(boostMeetings)} 人次</strong>；相关战绩会揭示大号编号与终榜段位。`
      : '';
    const relatedLabels = [
      ...rs.smurfAccounts.map(a => `小号 #${padId(a.id)} 的全部 ${fmtInt(a.games)} 场`),
      ...rs.boostedAccounts.map(a => `被代练账号 #${padId(a.id)} 的 ${fmtInt(a.games)} 场代练`)
    ];
    const relatedText = rs.extraGames
      ? ` 另收录关联记录：${relatedLabels.join('、')}，按实际出场账号的视角混排于下方，不计入当前选手的个人摘要。`
      : '';
    const receivedBoostText = rs.receivedBoostGames
      ? ` 该账号本人已有 <strong>${fmtInt(rs.receivedBoostGames)} 场被代打经历</strong>（${rs.receivedBoostOrders.map(o => `${o.orderId === null ? '代打' : `订单 #${o.orderId}`} · 代打大号 #${padId(o.boosterId)} · ${fmtInt(o.games)} 场`).join('、')}）；逐场标「被代打记录」，并已计入本人的场次、胜负与个人摘要。<strong>「代打」/「炸鱼」图标只标这 ${fmtInt(rs.receivedBoostGames)} 场实际被代打的出场；其余自有对局保持普通战绩样式。</strong>`
      : '';
    els.trackingCaption.innerHTML = `共追踪 ${state.trackedIds.length} 名选手；点击上方编号切换，每位从第一次出场到赛季终场，每一战都在这里。${encounterText}${receivedBoostText}${relatedText}`;
    els.trackedTabs.innerHTML = state.trackedIds.map(id => {
      const p = state.season.players[id - 1];
      const ts = summaries.get(id);
      const trs = relatedSummaries.get(id);
      const tabTier = p.placed ? E.finalTier(p) : null;
      const tabTierLabel = tabTier ? tabTier.label : `未定段 ${p.games}/${p.placementTarget}`;
      const selected = id === activeId;
      const roleName = p.role ? `${E.ROLE_DEFS[p.role].label}，` : '';
      const relationBits = [];
      if (trs.smurfGames) relationBits.push(`小号 ${fmtInt(trs.smurfGames)} 场`);
      if (trs.boostGames) relationBits.push(`代练 ${fmtInt(trs.boostGames)} 场`);
      if (trs.receivedBoostGames) relationBits.push(`本人被代打 ${fmtInt(trs.receivedBoostGames)} 场`);
      const relationLabel = relationBits.length ? `，另记录：${relationBits.join('、')}` : '';
      const relationLine = relationBits.length ? `<span class="v2-track-tab-related">记录 · ${relationBits.join(' · ')}</span>` : '';
      return `<button class="v2-track-tab${selected ? ' is-active' : ''}" type="button" id="track-tab-${id}" data-track-id="${id}" aria-pressed="${selected ? 'true' : 'false'}" aria-label="查看玩家 #${padId(id)} 的追踪资料，${roleName}${fmtInt(ts.games)} 场，${ts.wins} 胜 ${ts.losses} 负，终榜第 ${fmtInt(p.finalRank)} 名，${tabTierLabel}${relationLabel}">
        <span class="v2-track-tab-top"><strong>#${padId(id)}</strong>${roleTag(p.role)}</span>
        <span class="v2-track-tab-mid">${fmtInt(ts.wins)} 胜 ${ts.losses} 负 · ${fmtInt(ts.games)} 场</span>
        <span class="v2-track-tab-tier" style="color:${tabTier ? tabTier.color : 'var(--dim)'}">${tabTierLabel}</span>
        ${relationLine}
      </button>`;
    }).join('');
    els.trackedIdentity.innerHTML = `${avatarHTML(tp.id, 'lg')}
      <div class="v2-tracked-main">
        <span class="v2-tracked-name"><strong class="v2-tracked-id">#${padId(tp.id)}</strong>${roleTag(tp.role)}</span>
        <span>真实能力 ${fmtCents(tp.abilityCents)} · 能力值排名 #${fmtInt(tp.abilityRank)} · 定段 ${tp.placementTarget} 场${trackedRole ? ` · ${trackedRole}` : ''} · 大段跨界归零 ${fmtInt(s.promotions)} 次（钻石 ↔ 大师升降都计；大师以上不重置） · 晋级赛发起 ${fmtInt(s.promotionSeriesStarted)} 次（成功 ${fmtInt(s.promotionSeriesPassed)} / 失败 ${fmtInt(s.promotionSeriesFailed)} / 未完 ${fmtInt(s.promotionSeriesStarted - s.promotionSeriesPassed - s.promotionSeriesFailed)}）</span>
      </div>
      <div class="v2-tracked-final"><small>终榜第 ${fmtInt(tp.finalRank)} 名</small><strong style="color:${tier ? tier.color : 'var(--dim)'}">${tierLabel}</strong></div>
      <div class="v2-tracked-record"><strong>${s.wins} 胜 ${s.losses} 负</strong><small>共 ${fmtInt(s.games)} 场对局</small></div>
      <div class="v2-tracked-metrics">
        <article class="v2-track-stat v2-track-win" aria-label="胜率 ${winPct}%，${s.wins} 胜 ${s.losses} 负，共 ${s.games} 场">
          <div class="v2-track-stat-head"><span>胜率</span><small>全部对局 · 含定段</small></div>
          <div class="v2-track-stat-value"><strong>${winPct}<em>%</em></strong><span>${s.wins} 胜 / ${s.losses} 负</span></div>
          <div class="v2-track-meter v2-meter-win" role="img" aria-label="胜率 ${winPct}%"><i style="width:${(s.winRate * 100).toFixed(2)}%"></i></div>
          <p>胜场 ${s.wins} ÷ 全部 ${fmtInt(s.games)} 场</p>
        </article>
        <article class="v2-track-stat v2-track-award" aria-label="MVP 加 SVP 占比 ${awardPct}%，MVP ${s.mvpCount} 次，SVP ${s.svpCount} 次，共 ${s.mvpSvpCount} 次">
          <div class="v2-track-stat-head"><span>MVP + SVP 占比</span><small>全部对局 · 含定段</small></div>
          <div class="v2-track-stat-value"><strong>${awardPct}<em>%</em></strong><span>共 ${s.mvpSvpCount} 次全场最佳</span></div>
          <div class="v2-track-meter v2-meter-award" role="img" aria-label="MVP 加 SVP 占比 ${awardPct}%"><i style="width:${(s.mvpSvpRate * 100).toFixed(2)}%"></i></div>
          <p>MVP ${s.mvpCount} 次 + SVP ${s.svpCount} 次 = ${s.mvpSvpCount} 次 / ${fmtInt(s.games)} 场</p>
        </article>
      </div>
      <div class="v2-tracked-streaks" role="group" aria-label="最长连胜 ${s.longestWinStreak} 场，最长连败 ${s.longestLossStreak} 场">
        <div class="v2-streak-chip v2-streak-win" title="最长连胜：按 TA 的出场顺序，连续获胜最多 ${s.longestWinStreak} 场">
          <span class="v2-streak-icon">${streakIcon('win')}</span>
          <span class="v2-streak-copy"><small>最长连胜</small><strong>${s.longestWinStreak}<em>场</em></strong></span>
        </div>
        <div class="v2-streak-chip v2-streak-loss" title="最长连败：按 TA 的出场顺序，连续落败最多 ${s.longestLossStreak} 场">
          <span class="v2-streak-icon">${streakIcon('loss')}</span>
          <span class="v2-streak-copy"><small>最长连败</small><strong>${s.longestLossStreak}<em>场</em></strong></span>
        </div>
        <span class="v2-streak-note">按 TA 的出场顺序连续统计 · 含定段</span>
      </div>`;

    const pages = Math.max(1, Math.ceil(logs.length / state.trackingPageSize));
    if (state.trackingPage > pages - 1) state.trackingPage = pages - 1;
    if (state.trackingPage < 0) state.trackingPage = 0;
    const start = state.trackingPage * state.trackingPageSize;
    const slice = logs.slice(start, start + state.trackingPageSize);
    els.trackingLog.innerHTML = slice.length
      ? slice.map(trackedMatchHTML).join('')
      : '<div class="v2-pick-empty">这名选手还没有对局记录。</div>';
    const receivedCountText = rs.receivedBoostGames
      ? ` · 本人被代打 ${fmtInt(rs.receivedBoostGames)} 场` : '';
    els.trackingCount.textContent = rs.extraGames
      ? `当前 #${padId(tp.id)} · 个人 ${fmtInt(s.games)} 场（${s.wins} 胜 ${s.losses} 负）· 关联 ${fmtInt(rs.extraGames)} 场（小号 ${fmtInt(rs.smurfGames)} · 代练 ${fmtInt(rs.boostGames)}）${receivedCountText}· 共 ${fmtInt(logs.length)} 条记录`
      : `当前 #${padId(tp.id)} · 全部 ${fmtInt(s.games)} 场记录 · ${s.wins} 胜 ${s.losses} 负${receivedCountText}`;
    els.trackingPageInfo.textContent = `第 ${state.trackingPage + 1} / ${pages} 页`;
    els.trackPrev.disabled = state.trackingPage === 0;
    els.trackNext.disabled = state.trackingPage >= pages - 1;
  }

  // ─────────────────────────────── boot ───────────────────────────────
  function boot() {
    cacheElements();
    bindEvents();
    loadSeason(initialSeed());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
