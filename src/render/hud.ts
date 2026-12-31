import { Safedi9000 } from '../bosses/safedi9000.ts';
import { DjDhamaka } from '../bosses/djDhamaka.ts';
import { BOSSES } from '../data/bosses.ts';
import { PLAYER, xpForLevel } from '../data/player.ts';
import { isFusion, WEAPONS } from '../data/weapons.ts';
import type { Run } from '../game/run.ts';
import type { Input } from '../systems/input.ts';
import { iconUrl } from './icons.ts';

/** Bars, slots and buttons drawn over the canvas. Only touches the page when a value changes. */
export class Hud {
  readonly root: HTMLElement;
  private readonly el: Record<string, HTMLElement> = {};
  private readonly last = new Map<string, string>();
  private moved = 0;
  private blastUsed = false;

  constructor(root: HTMLElement, input: Input, onPause: () => void) {
    this.root = root;
    root.innerHTML = `
      <div class="xp"><i data-e="xp"></i></div><div class="lvl" data-e="lvl"></div>
      <div class="tl"><div class="hp" data-e="hpBox"><i data-e="hp"></i><b data-e="hpText"></b></div><div class="slots" data-e="slots"></div></div>
      <div class="mid"><div class="clock" data-e="clock"></div><div class="where" data-e="where"></div><div class="event" data-e="event" hidden></div></div>
      <div class="tr"><div class="coins"><img src="${iconUrl('coin')}" alt="Coins"><span data-e="coins"></span></div>
        <button class="pause" data-e="pause" aria-label="Pause"><span></span></button></div>
      <div class="boss" data-e="boss" hidden><div class="name" data-e="bossName"></div><div class="bar"><i data-e="bossHp"></i></div><div class="note" data-e="bossNote"></div></div>
      <button class="act helper" data-e="helper" hidden aria-label="Call helper"><img src="${iconUrl('star')}" alt=""><small data-e="helperName"></small></button>
      <button class="act blast" data-e="blast" aria-label="Gulal Blast"><img src="${iconUrl('drop')}" alt=""><span class="cool" data-e="cool"></span><small data-e="blastKey">BLAST</small></button>
      <div class="hint" data-e="hint" hidden></div>
      <div class="stick" data-e="stick" hidden><i data-e="knob"></i></div>`;
    root.querySelectorAll<HTMLElement>('[data-e]').forEach((n) => (this.el[n.dataset['e']!] = n));
    const tap = (name: string, act: () => void): void => {
      this.el[name]!.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.onFirst();
        act();
      });
    };
    // With a keyboard these two only show what is ready.
    if (input.touch) {
      tap('blast', () => input.press('blast'));
      tap('helper', () => input.press('helper'));
    } else for (const name of ['blast', 'helper']) this.el[name]!.tabIndex = -1;
    this.el['pause']!.addEventListener('click', onPause);
  }

  reset(): void {
    this.moved = 0;
  }

  private set(key: string, value: string, apply: (n: HTMLElement) => void, name = key): void {
    if (this.last.get(key) === value) return;
    this.last.set(key, value);
    apply(this.el[name]!);
  }

  private text(name: string, value: string): void {
    this.set(name, value, (n) => (n.textContent = value));
  }

  private show(name: string, on: boolean): void {
    this.set(`${name}?`, String(on), (n) => (n.hidden = !on), name);
  }

  private width(name: string, k: number): void {
    const v = `${(Math.max(0, Math.min(1, k)) * 100).toFixed(1)}%`;
    this.set(name, v, (n) => (n.style.width = v));
  }

  update(run: Run, input: Input, dt: number): void {
    const p = run.player;
    const b = run.build;
    const max = p.stat('maxHp');
    this.width('xp', b.xp / xpForLevel(b.xpLevel));
    this.text('lvl', `Power ${b.xpLevel + 1}`);
    this.width('hp', p.hp / max);
    this.text('hpText', `${Math.ceil(p.hp)} / ${max}`);
    this.set('low', String(p.hp / max < 0.35), (n) => n.classList.toggle('low', p.hp / max < 0.35), 'hpBox');
    this.text('coins', String(b.coins));

    const slots = p.weapons.map((w) => `${w.id}${w.level}`).join();
    this.set('slots', slots, (n) => {
      n.innerHTML = Array.from({ length: PLAYER.slots }, (_, i) => {
        const w = p.weapons[i];
        return w
          ? `<div class="slot${w.level >= 4 ? ' gold' : ''}"><img src="${iconUrl(w.id, w.level >= 4)}" alt="${WEAPONS[w.id].name}"><s>${isFusion(w.id) ? '+' : w.level}</s></div>`
          : '<div class="slot empty"></div>';
      }).join('');
    });

    const left = Math.ceil(run.timeLeft);
    this.text('clock', run.phase === 'wave' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '');
    this.text('where', `${run.levelIndex + 1}. ${run.level.name}`);

    const now = run.streets.now;
    this.show('event', !!now);
    if (now) {
      const sec = `${Math.ceil(now.dur - now.t)} s`;
      this.text('event', now.kind === 'chase' ? `Catch the balloon! ${sec}` : now.kind === 'square' ? `Paint the square! ${sec}` : `Rush hour! ${sec}`);
    }

    const boss = run.phase === 'boss' ? run.boss : null;
    this.show('boss', !!boss);
    this.set('bossOn', String(!!boss), () => this.root.classList.toggle('boss-on', !!boss), 'boss');
    if (boss) {
      this.text('bossName', boss.def.name);
      this.set('bossColor', boss.def.color, (n) => n.style.setProperty('--boss', boss.def.color), 'boss');
      this.width('bossHp', boss.share);
      let note = boss.weak ? 'WEAK! Double damage!' : '';
      if (boss instanceof DjDhamaka && boss.shielded) note = 'Break the speakers first!';
      if (boss instanceof Safedi9000) {
        const pct = Math.round(boss.pink * 100);
        note = boss.armour < 1 ? `Floor ${pct}% pink: ARMOURED. Paint more!` : boss.armour > 1 ? `Floor ${pct}% pink: DOUBLE DAMAGE!` : `Floor ${pct}% pink: normal damage`;
      }
      this.show('bossNote', note !== '');
      this.text('bossNote', note);
      const hot = boss.weak || (boss instanceof Safedi9000 && boss.armour > 1);
      this.set('bossHot', String(hot), (n) => n.classList.toggle('weak', hot), 'bossNote');
    }

    const cool = `${((p.blastCd / PLAYER.blast.cooldown) * 100).toFixed(0)}%`;
    if (p.blastCd > 0) this.blastUsed = true;
    this.set('cool', cool, (n) => n.style.setProperty('--k', cool));
    this.text('blastKey', input.touch ? 'BLAST' : 'SPACE');
    // Until the first blast, the button asks to be pressed once things get busy.
    const nudge = !this.blastUsed && run.phase === 'wave' && run.phaseTime > 14;
    this.set('nudge', String(nudge), (n) => n.classList.toggle('nudge', nudge), 'blast');

    this.show('helper', !!run.helper);
    if (run.helper) {
      this.text('helperName', input.touch ? BOSSES[run.helper].helperName : `E: ${BOSSES[run.helper].helperName}`);
      this.set('used', String(run.helperUsed), (n) => n.classList.toggle('used', run.helperUsed), 'helper');
    }

    if (Math.hypot(p.vx, p.vy) > 60) this.moved += dt;
    const hint = run.levelIndex === 0 && run.phase === 'wave' && run.phaseTime > 0.6 && run.phaseTime < 12 && this.moved < 2;
    // The loop is shown once the first upgrade is behind you, until you close one.
    const teach = !hint && run.levelIndex === 0 && run.phase === 'wave' && run.phaseTime > 16 && run.phaseTime < 34 && run.loop.closed === 0 && !run.streets.now;
    this.show('hint', hint || teach);
    if (teach) this.set('hint', 'loop', (n) => (n.innerHTML = 'Run a circle around them!<em>Close your white trail to splash everyone inside</em>'));
    if (hint) {
      const how = input.touch ? 'Drag anywhere on the screen' : 'WASD, arrows, or hold the mouse';
      this.set('hint', how, (n) => (n.innerHTML = `Move! You shoot automatically.<em>${how}</em>`));
    }

    const s = input.stick;
    this.show('stick', !!s);
    if (s) {
      this.el['stick']!.style.transform = `translate(${s.x}px, ${s.y}px)`;
      this.el['knob']!.style.transform = `translate(${s.dx}px, ${s.dy}px)`;
    }
  }
}
