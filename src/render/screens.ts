import { BOSSES, type BossId } from '../data/bosses.ts';
import { LEVELS } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import { STATS } from '../data/upgrades.ts';
import { MAX_WEAPON_LEVEL, WEAPONS, weaponLevelText, type WeaponId } from '../data/weapons.ts';
import type { Run } from '../game/run.ts';
import type { Card, ShopOffer } from '../game/types.ts';
import type { Save, Settings } from '../systems/storage.ts';
import { iconUrl } from './icons.ts';

export type Action = (name: string, value: string) => void;

const COLORS = [PALETTE.pink, PALETTE.marigold, PALETTE.green, PALETTE.violet, PALETTE.sky];

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const btn = (act: string, text: string, cls = '', value = ''): string =>
  `<button class="btn ${cls}" data-act="${act}" data-value="${value}">${text}</button>`;

function cardFace(card: Card | ShopOffer): { icon: string; gold: boolean; tag: string; tagClass: string; name: string; text: string } {
  if (card.type === 'stat') {
    const s = STATS[card.stat];
    return { icon: s.icon, gold: false, tag: 'picks' in card ? `${card.picks} of ${s.max}` : 'Stat', tagClass: '', name: s.name, text: s.text };
  }
  if (card.type === 'weapon') {
    const w = WEAPONS[card.weapon];
    const gold = card.level >= MAX_WEAPON_LEVEL;
    return {
      icon: w.id, gold, tag: card.level === 1 ? 'New weapon' : gold ? 'Gold!' : `Level ${card.level}`,
      tagClass: card.level === 1 ? 'new' : gold ? 'gold' : '', name: w.name, text: weaponLevelText(w.id, card.level),
    };
  }
  const treat = {
    heal: { icon: 'laddoo', name: 'Fresh Laddoo', text: 'Heal 40 HP' },
    coins: { icon: 'coin', name: 'Pocket Money', text: '+5 coins' },
    reroll: { icon: 'reroll', name: 'Second Thoughts', text: 'One extra card reroll' },
  }[card.treat];
  return { ...treat, gold: false, tag: 'Treat', tagClass: '' };
}

/** Menus and panels, as plain HTML over the canvas. */
export class Screens {
  private readonly root: HTMLElement;
  current = '';

  constructor(root: HTMLElement, act: Action) {
    this.root = root;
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
        <div class="logo"><h1 aria-label="Rang Gang">${letters('RANG', 0)}<br>${letters('GANG', 3)}</h1><p>Holi Survivor</p></div>
        <div class="menu">
          ${btn('play', 'Play', 'main')}
          ${p ? btn('continue', `Continue<small>Level ${p.level + 1}: ${LEVELS[p.level]!.name}</small>`) : ''}
          <div class="brk"></div>
          ${btn('how', 'How to play')}${btn('settings', 'Settings')}${btn('mute', save.settings.muted ? 'Sound: off' : 'Sound: on')}${btn('credits', 'Credits')}
        </div>
      </div>`, false);
  }

  cards(run: Run): void {
    const html = (run.cards ?? []).map((card, i) => {
      const f = cardFace(card);
      return `<button class="card" data-act="card" data-value="${i}"><span class="key">${i + 1}</span>
        <img class="pic" src="${iconUrl(f.icon, f.gold)}" alt=""><span class="tag ${f.tagClass}">${f.tag}</span><h3>${f.name}</h3><p>${f.text}</p></button>`;
    }).join('');
    const extra = run.build.rerolls - 1;
    this.put('cards', `<div class="sheet wide"><h2>Pick one!</h2><p class="sub">Everything waits while you choose.</p>
      <div class="cards">${html}</div>
      <div class="row"><button class="btn" data-act="reroll" ${run.canReroll ? '' : 'disabled'}>${
        run.freeReroll ? 'Reroll (free)' : extra > 0 ? `Reroll (${extra} left)` : 'Reroll used'}</button></div></div>`);
  }

  shop(run: Run): void {
    const coins = run.build.coins;
    const html = run.shop.map((o, i) => {
      const f = cardFace(o);
      return `<button class="card" data-act="buy" data-value="${i}" ${o.sold || coins < o.price ? 'disabled' : ''}>
        <img class="pic" src="${iconUrl(f.icon, f.gold)}" alt=""><span class="tag ${f.tagClass}">${f.tag}</span><h3>${f.name}</h3><p>${f.text}</p>
        <span class="price">${o.sold ? 'Sold!' : `<img src="${iconUrl('coin')}" alt="coins">${o.price}`}</span></button>`;
    }).join('');
    this.put('shop', `<div class="sheet wide"><h2>Mithai Shop</h2>
      <p class="sub">You have <b>${coins} coins</b> and ${Math.ceil(run.player.hp)} of ${run.player.stat('maxHp')} HP. Take your time.</p>
      <div class="cards">${html}</div><div class="row">${btn('leaveShop', 'Onwards', 'main')}</div></div>`);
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
    this.put('pause', `<div class="sheet"><h2>Paused</h2><p class="sub">${run.level.name}. ${run.build.kills} coloured in ${mins}.</p>
      <div class="row">${btn('resume', 'Resume', 'main')}${btn('settings', 'Settings')}${btn('quit', 'Quit to title')}</div></div>`);
  }

  settings(s: Settings): void {
    const range = (k: 'music' | 'effects', label: string): string =>
      `<label class="opt">${label}<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
    const check = (k: 'muted' | 'vibration' | 'calm', label: string): string =>
      `<label class="opt">${label}<input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"></label>`;
    this.put('settings', `<div class="sheet"><h2>Settings</h2>${range('music', 'Music')}${range('effects', 'Sound effects')}
      ${check('muted', 'Mute everything')}${check('vibration', 'Vibrate when hit (phones)')}${check('calm', 'Less shaking and flashing')}
      <div class="row">${btn('back', 'Done', 'main')}</div></div>`);
  }

  how(): void {
    const item = (pic: string, title: string, text: string): string => `<li>${pic}<div><b>${title}</b><br>${text}</div></li>`;
    const img = (id: string): string => `<img src="${iconUrl(id)}" alt="">`;
    const dot = (color: string): string => `<div class="dot" style="background:${color}"></div>`;
    this.put('how', `<div class="sheet"><h2>How to play</h2><ul class="how" style="margin-top:12px">
      ${item(img('pichkari'), 'Just move', 'Weapons aim and fire by themselves. PC: WASD, arrows or hold the mouse. Phone: drag anywhere.')}
      ${item(img('drop'), 'Gulal Blast', 'Space, or the big button. Clears shots and pushes everyone back.')}
      ${item(dot(PALETTE.pink), 'Pink ground is yours', 'You run faster on it and slowly heal.')}
      ${item(dot(PALETTE.green), 'Other colours are theirs', 'They slow you down. Paint over them.')}
      ${item(img('star'), 'Bosses become friends', 'Beat one, then call it with E or the yellow button. Once per level.')}
      </ul><div class="row">${btn('back', 'Got it', 'main')}</div></div>`);
  }

  credits(): void {
    this.put('credits', `<div class="sheet"><h2>Credits</h2><p class="sub">Made by Nikhil Kumar Singh for Holi, with help from Claude.<br><br>
      Fonts: Baloo 2 (Ek Type) and Nunito (The Nunito Project Authors), SIL Open Font License.<br><br>
      All drawings, sounds and tunes are made by the game's own code. The bosses, weapons and paint rules are invented for fun; colours, dhol, gujiya and thandai are real parts of Holi.</p>
      <div class="row">${btn('back', 'Back', 'main')}</div></div>`);
  }

  lost(run: Run): void {
    this.put('lost', `<div class="sheet"><h2>Poora rang diya!</h2><p class="sub">Fully coloured by <b>${run.lostTo}</b>.</p>
      <div class="stats"><div><b>${run.levelIndex + 1} of 5</b>${run.level.name}</div><div><b>${clock(run.build.time)}</b>time</div><div><b>${run.build.kills}</b>coloured</div></div>
      <div class="row">${btn('retry', 'Retry level', 'main')}${btn('play', 'New run')}${btn('quit', 'Title')}</div></div>`);
  }

  won(run: Run, save: Save, record: boolean): void {
    const by = Object.entries(run.build.damageBy) as [WeaponId, number][];
    const favourite = by.sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pichkari';
    const stat = (value: string, name: string): string => `<div><b>${value}</b>${name}</div>`;
    this.put('won', `<div class="sheet"><h2>Bura na mano, Holi hai!</h2><p class="sub">SAFEDI 9000 is a fountain now, and the whole world has its colour back.</p>
      <div class="stats three">${stat(clock(run.build.time), record ? 'new best time!' : 'total time')}${stat(clock(save.best.time ?? run.build.time), 'best time')}
      ${stat(String(run.build.kills), 'kids coloured')}${stat(`${Math.round(run.painted * 100)}%`, 'factory painted by you')}${stat(String(run.build.xpLevel + 1), 'power reached')}</div>
      <p class="sub" style="margin:12px auto 0">Favourite weapon: <b>${WEAPONS[favourite].name}</b></p>
      <div class="row">${btn('play', 'Play again', 'main')}${btn('quit', 'Title')}</div></div>`);
  }
}
