import { BOSSES, type BossId } from '../data/bosses.ts';
import { LEVELS } from '../data/levels.ts';
import { HERO_IDS, HEROES, type HeroId } from '../data/heroes.ts';
import { PALETTE } from '../data/palette.ts';
import { STATS } from '../data/upgrades.ts';
import { FUSION_IDS, FUSIONS, MAX_WEAPON_LEVEL, WEAPONS, weaponLevelText, type WeaponId } from '../data/weapons.ts';
import type { Run } from '../game/run.ts';
import type { Build, Card, ShopOffer } from '../game/types.ts';
import type { Save, Settings } from '../systems/storage.ts';
import { heroUrl, iconUrl } from './icons.ts';

/** The name on the title screen. It must match the name in the publication request. */
export const SUBTITLE = 'Colour Survivor';

export type Action = (name: string, value: string) => void;

const COLORS = [PALETTE.pink, PALETTE.marigold, PALETTE.green, PALETTE.violet, PALETTE.sky];

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const btn = (act: string, text: string, cls = '', value = ''): string =>
  `<button class="btn ${cls}" data-act="${act}" data-value="${value}">${text}</button>`;

/** Names the owned weapons that `id` could melt with, so gold weapons are worth planning. */
function meltsWith(id: WeaponId, build: Build): string {
  const names = FUSION_IDS.flatMap((f) => {
    const parts: readonly WeaponId[] = FUSIONS[f];
    return parts.includes(id) ? parts.filter((p) => p !== id && build.weapons.some((w) => w.id === p)) : [];
  }).map((p) => WEAPONS[p].name);
  return names.length ? `<em>Gold + gold: melts with ${names.join(' or ')}</em>` : '';
}

function cardFace(card: Card | ShopOffer, build: Build): { icon: string; gold: boolean; tag: string; tagClass: string; name: string; text: string } {
  if (card.type === 'stat') {
    const s = STATS[card.stat];
    return { icon: s.icon, gold: false, tag: 'picks' in card ? `${card.picks} of ${s.max}` : 'Stat', tagClass: '', name: s.name, text: s.text };
  }
  if (card.type === 'weapon') {
    const w = WEAPONS[card.weapon];
    const gold = card.level >= MAX_WEAPON_LEVEL;
    return {
      icon: w.id, gold, tag: card.level === 1 ? 'New weapon' : gold ? 'Gold!' : `Level ${card.level}`,
      tagClass: card.level === 1 ? 'new' : gold ? 'gold' : '', name: w.name, text: weaponLevelText(w.id, card.level) + meltsWith(w.id, build),
    };
  }
  if (card.type === 'fusion') {
    const [a, b] = FUSIONS[card.weapon];
    return {
      icon: card.weapon, gold: true, tag: 'FUSION!', tagClass: 'fusion', name: WEAPONS[card.weapon].name,
      text: `${WEAPONS[card.weapon].blurb}<em>${WEAPONS[a].name} + ${WEAPONS[b].name} become one</em>`,
    };
  }
  const treat = {
    heal: { icon: 'laddoo', name: 'Fresh Laddoo', text: 'Heal 40 HP' },
    coins: { icon: 'coin', name: 'Pocket Money', text: '+5 coins' },
    reroll: { icon: 'reroll', name: 'Second Thoughts', text: 'One extra card reroll' },
  }[card.treat];
  return { ...treat, gold: false, tag: 'Treat', tagClass: '' };
}

/** Marks a button that opens an ad. */
const AD_ICON = '<svg class="ad" viewBox="0 0 32 26" aria-hidden="true"><rect x="2" y="2" width="28" height="22" rx="5" fill="#fff" stroke="#2A1230" stroke-width="3.5"/><path d="M13 8l8 5-8 5z" fill="#2A1230"/></svg>';

const LOOP_ICON = '<svg viewBox="0 0 48 48" width="100%" aria-hidden="true"><path d="M8 42C16 34 40 30 40 17 40 8 31 5 24 5 15 5 8 10 8 18c0 11 18 14 32 22" fill="#FF2E88" stroke="#2A1230" stroke-width="8" stroke-linecap="round"/><path d="M8 42C16 34 40 30 40 17 40 8 31 5 24 5 15 5 8 10 8 18c0 11 18 14 32 22" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>';

/** Menus and panels, as plain HTML over the canvas. */
export class Screens {
  private readonly root: HTMLElement;
  private readonly touch: boolean;
  current = '';

  constructor(root: HTMLElement, act: Action, touch: boolean) {
    this.root = root;
    this.touch = touch;
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
      if (b && !b.disabled) act(b.dataset['act']!, b.dataset['value'] ?? '');
    });
    // Enter presses the main button. Nothing is focused in advance, so a held Space cannot pick by accident.
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter' || e.repeat || this.root.contains(document.activeElement)) return;
      this.root.querySelector<HTMLButtonElement>('.btn.main')?.click();
    });
    root.addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement;
      if (i.dataset['set']) act('set', `${i.dataset['set']}=${i.type === 'checkbox' ? i.checked : i.value}`);
    });
  }

  private put(name: string, html: string, dim = true): void {
    this.current = name;
    this.root.innerHTML = `<div class="panel scroll${dim ? ' dim' : ''}" data-screen="${name}">${html}</div>`;
  }

  hide(): void {
    if (!this.current) return;
    this.current = '';
    this.root.innerHTML = '';
  }

  title(save: Save): void {
    const letters = (word: string, from: number): string =>
      [...word].map((l, i) => `<span style="color:${COLORS[(i + from) % 5]}">${l}</span>`).join('');
    const p = save.progress;
    this.put('title', `
      <div class="title">
        <div class="logo"><h1 aria-label="Splat Gang">${letters('SPLAT', 0)}<br>${letters('GANG', 3)}</h1><p>${SUBTITLE}</p></div>
        <div class="menu">
          ${btn('play', 'Play', 'main')}
          ${p ? btn('continue', `Continue<small>Level ${p.level + 1}: ${LEVELS[p.level]!.name}</small>`) : ''}
          <button class="btn hero" data-act="heroes"><img src="${heroUrl(save.hero)}" alt=""><span>${HEROES[save.hero].name}<small>Change hero</small></span></button>
          <div class="brk"></div>
          ${btn('how', 'How to play')}${btn('settings', 'Settings')}${btn('mute', save.settings.muted ? 'Sound: off' : 'Sound: on')}${btn('credits', 'Credits')}
        </div>
      </div>`, false);
  }

  heroes(chosen: HeroId): void {
    const html = HERO_IDS.map((id) => {
      const h = HEROES[id];
      return `<button class="hero-card ${id === chosen ? 'on' : ''}" style="--c:${h.color}" data-act="hero" data-value="${id}" aria-pressed="${id === chosen}">
        <img class="face" src="${heroUrl(id)}" alt=""><span><b>${h.name}</b><i><img src="${iconUrl(h.weapon)}" alt="">${WEAPONS[h.weapon].name}</i><small>${h.rule}</small></span></button>`;
    }).join('');
    this.put('heroes', `<div class="sheet wide"><h2>Who runs today?</h2><p class="sub">Everyone plays differently. Nobody is stronger.</p>
      <div class="heroes">${html}</div><div class="row">${btn('play', 'Play', 'main')}${btn('back', 'Done')}</div></div>`);
  }

  cards(run: Run): void {
    const html = (run.cards ?? []).map((card, i) => {
      const f = cardFace(card, run.build);
      return `<button class="card" data-act="card" data-value="${i}"><span class="key">${i + 1}</span>
        <img class="pic" src="${iconUrl(f.icon, f.gold)}" alt=""><span class="tag ${f.tagClass}">${f.tag}</span><h3>${f.name}</h3><p>${f.text}</p></button>`;
    }).join('');
    const extra = run.build.rerolls - 1;
    this.put('cards', `<div class="sheet wide"><h2>Pick one!</h2><p class="sub">Everything waits while you choose.</p>
      <div class="cards">${html}</div>
      <div class="row"><button class="btn" data-act="reroll" ${run.canReroll ? '' : 'disabled'}>${
        run.freeReroll ? 'Reroll (free)' : extra > 0 ? `Reroll (${extra} left)` : 'Reroll used'}</button></div></div>`);
  }

  /** `adCoins`: coins offered for watching an ad, 0 for no offer. */
  shop(run: Run, adCoins: number): void {
    const coins = run.build.coins;
    const html = run.shop.map((o, i) => {
      const f = cardFace(o, run.build);
      return `<button class="card" data-act="buy" data-value="${i}" ${o.sold || coins < o.price ? 'disabled' : ''}>
        <img class="pic" src="${iconUrl(f.icon, f.gold)}" alt=""><span class="tag ${f.tagClass}">${f.tag}</span><h3>${f.name}</h3><p>${f.text}</p>
        <span class="price">${o.sold ? 'Sold!' : `<img src="${iconUrl('coin')}" alt="coins">${o.price}`}</span></button>`;
    }).join('');
    this.put('shop', `<div class="sheet wide"><h2>Mithai Shop</h2>
      <p class="sub">You have <b>${coins} coins</b> and ${Math.ceil(run.player.hp)} of ${run.player.stat('maxHp')} HP. Take your time.</p>
      <div class="cards">${html}</div><div class="row">${adCoins ? btn('coinAd', `${AD_ICON}Watch an ad: +${adCoins} coins`, 'gold') : ''}${btn('leaveShop', 'Onwards', 'main')}</div></div>`);
  }

  map(run: Run, chosen: BossId): void {
    const next = run.levelIndex + 1;
    const stops = LEVELS.map((l, i) => {
      const state = i < next ? 'done' : i === next ? 'now' : '';
      return `<div class="stop ${state}" style="--c:${COLORS[i]}"><i>${i + 1}</i>${l.short}</div>`;
    }).join('');
    const picks = run.build.beaten.map((id) =>
      `<button class="pick ${id === chosen ? 'on' : ''}" data-act="helper" data-value="${id}" aria-pressed="${id === chosen}">${BOSSES[id].helperName}<small><b>${BOSSES[id].name}</b><br>${BOSSES[id].helperText}</small></button>`).join('');
    this.put('map', `<div class="sheet wide"><h2>Next: ${LEVELS[next]!.name}</h2>
      <div class="path">${stops}</div>
      <p class="sub">Who comes with you? One call per level.</p><div class="helpers">${picks}</div>
      <div class="row">${btn('go', 'Go!', 'main')}</div></div>`);
  }

  pause(run: Run): void {
    const mins = clock(run.build.time);
    this.put('pause', `<div class="sheet"><h2>Paused</h2><p class="sub">${run.level.name}. ${run.build.kills} splashed in ${mins}.</p>
      <div class="row">${btn('resume', 'Resume', 'main')}${btn('settings', 'Settings')}${btn('quit', 'Quit to title')}</div></div>`);
  }

  settings(s: Settings): void {
    const range = (k: 'music' | 'effects', label: string): string =>
      `<label class="opt">${label}<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
    const check = (k: 'muted' | 'vibration' | 'calm', label: string): string =>
      `<label class="opt">${label}<input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"></label>`;
    this.put('settings', `<div class="sheet"><h2>Settings</h2>${range('music', 'Music')}${range('effects', 'Sound effects')}
      ${check('muted', 'Mute everything')}${this.touch ? check('vibration', 'Vibrate when hit') : ''}${check('calm', 'Less shaking and flashing')}
      <div class="row">${btn('back', 'Done', 'main')}</div></div>`);
  }

  how(): void {
    const item = (pic: string, title: string, text: string): string => `<li>${pic}<div><b>${title}</b><br>${text}</div></li>`;
    const img = (id: string): string => `<img src="${iconUrl(id)}" alt="">`;
    const dot = (color: string): string => `<div class="dot" style="background:${color}"></div>`;
    this.put('how', `<div class="sheet"><h2>How to play</h2><ul class="how" style="margin-top:12px">
      ${item(img('pichkari'), 'Just move', `Weapons aim and fire by themselves. ${this.touch ? 'Drag anywhere to run.' : 'Use WASD, the arrow keys, or hold the mouse button.'}`)}
      ${item(img('drop'), 'Gulal Blast', `${this.touch ? 'The big pink button' : 'Press Space'}. Clears shots and pushes everyone back.`)}
      ${item(LOOP_ICON, 'Colour Loop', 'Run a circle around a crowd. When your trail meets itself, everyone inside gets splashed.')}
      ${item(dot(PALETTE.pink), 'Pink ground is yours', 'You run faster on it and slowly heal. Other colours slow you down.')}
      ${item(img('star'), 'Bosses become friends', `Beat one, then call it with ${this.touch ? 'the yellow button' : 'the E key'}. Once per level.`)}
      ${this.touch ? '' : '<li><div class="keycap">P</div><div><b>Pause</b><br>Pick upgrades with 1, 2 and 3, or click them.</div></li>'}
      </ul><div class="row">${btn('back', 'Got it', 'main')}</div></div>`);
  }

  credits(): void {
    this.put('credits', `<div class="sheet"><h2>Credits</h2><p class="sub">Made by Nikhil Kumar Singh.<br><br>
      Fonts: Baloo 2 (Ek Type) and Nunito (The Nunito Project Authors), SIL Open Font License.<br><br>
      Tunes made for this game, played on recorded instruments from VSCO 2 Community Edition (Versilian Studios) and the Sonic Pi tabla set.
      Effects mixed from recordings by Kenney, rubberduck and Ben Burnes. All CC0.<br><br>Runs on the Playgama Bridge, LGPL 3.0 (licence in the licences folder).</p>
      <div class="row">${btn('back', 'Back', 'main')}</div></div>`);
  }

  lost(run: Run, canRevive: boolean): void {
    this.put('lost', `<div class="sheet"><h2>Totally splashed!</h2><p class="sub">Soaked in colour by <b>${run.lostTo}</b>.</p>
      <div class="stats"><div><b>${run.levelIndex + 1} of 5</b>${run.level.name}</div><div><b>${clock(run.build.time)}</b>time</div><div><b>${run.build.kills}</b>splashed</div></div>
      <div class="row">${canRevive ? btn('revive', `${AD_ICON}Watch an ad: back up with half HP`, 'gold') : ''}${btn('retry', 'Retry level', 'main')}${btn('play', 'New run')}${btn('quit', 'Title')}</div></div>`);
  }

  won(run: Run, save: Save, record: boolean): void {
    const by = Object.entries(run.build.damageBy) as [WeaponId, number][];
    const favourite = by.sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pichkari';
    const stat = (value: string, name: string): string => `<div><b>${value}</b>${name}</div>`;
    this.put('won', `<div class="sheet"><h2>The colours are back!</h2><p class="sub">SAFEDI 9000 is a fountain now, and everyone is dancing.</p>
      <div class="stats three">${stat(clock(run.build.time), record ? 'new best time!' : 'total time')}${stat(clock(save.best.time ?? run.build.time), 'best time')}
      ${stat(String(run.build.kills), 'splashed')}${stat(`${Math.round(run.painted * 100)}%`, 'factory painted by you')}${stat(String(run.build.xpLevel + 1), 'power reached')}</div>
      <p class="sub" style="margin:12px auto 0">Favourite weapon: <b>${WEAPONS[favourite].name}</b></p>
      <div class="row">${btn('play', 'Play again', 'main')}${btn('quit', 'Title')}</div></div>`);
  }
}
