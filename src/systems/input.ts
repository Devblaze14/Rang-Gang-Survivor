import type { StepInput } from '../game/types.ts';

const JOYSTICK = { radius: 60, fullAt: 0.7, dead: 0.12 } as const;

const MOVE_KEYS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export interface Stick { x: number; y: number; dx: number; dy: number }

/** Keyboard, mouse and touch turned into one move vector plus two buttons. */
export class Input {
  private readonly keys = new Set<string>();
  private touchId: number | null = null;
  private mouse: { x: number; y: number } | null = null;
  stick: Stick | null = null;
  private blast = false;
  private helper = false;
  enabled = false;
  onPause: () => void = () => {};
  onDigit: (n: number) => void = () => {};
  onFirst: () => void = () => {};
  /** Touch controls and hints, or keyboard and mouse. */
  readonly touch: boolean;

  constructor(surface: HTMLElement, touch: boolean) {
    this.touch = touch;
    // On a computer a touch screen steers like the mouse, without a joystick.
    const isMouse = (e: PointerEvent): boolean => !touch || e.pointerType === 'mouse';
    window.addEventListener('keydown', (e) => {
      this.onFirst();
      if (e.code === 'KeyP') {
        if (!e.repeat) this.onPause();
        return;
      }
      if (/^(Digit|Numpad)[1-3]$/.test(e.code) && !e.repeat) this.onDigit(Number(e.code.slice(-1)) - 1);
      if (!this.enabled) return;
      if (e.code in MOVE_KEYS) this.keys.add(e.code);
      else if (e.code === 'Space') this.blast = true;
      else if (e.code === 'KeyE') this.helper = true;
      else return;
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (e) => {
      this.onFirst();
      if (isMouse(e)) {
        if (e.button === 0) this.mouse = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this.touchId !== null) return;
      this.touchId = e.pointerId;
      this.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    });
    window.addEventListener('pointermove', (e) => {
      if (isMouse(e)) {
        if (this.mouse) this.mouse = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.pointerId !== this.touchId || !this.stick) return;
      const s = this.stick;
      s.dx = e.clientX - s.x;
      s.dy = e.clientY - s.y;
      const d = Math.hypot(s.dx, s.dy);
      if (d > JOYSTICK.radius) {
        // The base trails the thumb, so turning round is always quick.
        const over = d - JOYSTICK.radius;
        s.x += (s.dx / d) * over;
        s.y += (s.dy / d) * over;
        s.dx *= JOYSTICK.radius / d;
        s.dy *= JOYSTICK.radius / d;
      }
    });
    const up = (e: PointerEvent): void => {
      if (isMouse(e)) this.mouse = null;
      else if (e.pointerId === this.touchId) {
        this.touchId = null;
        this.stick = null;
      }
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // No page scroll, pinch zoom, selection or long-press menus.
    for (const type of ['contextmenu', 'selectstart', 'gesturestart', 'dragstart']) {
      document.addEventListener(type, (e) => e.preventDefault());
    }
    document.addEventListener('touchmove', (e) => {
      if (!(e.target as HTMLElement).closest?.('.scroll')) e.preventDefault();
    }, { passive: false });
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  press(button: 'blast' | 'helper'): void {
    this[button] = true;
  }

  release(): void {
    this.keys.clear();
    this.mouse = null;
    this.touchId = null;
    this.stick = null;
    this.blast = false;
    this.helper = false;
  }

  /** `px`, `py`: where the player is on screen, for mouse steering. */
  read(px: number, py: number): StepInput {
    let x = 0;
    let y = 0;
    for (const k of this.keys) {
      const m = MOVE_KEYS[k];
      if (m) {
        x += m[0];
        y += m[1];
      }
    }
    if (this.stick) {
      const d = Math.hypot(this.stick.dx, this.stick.dy) / JOYSTICK.radius;
      if (d > JOYSTICK.dead) {
        const push = Math.min(1, d / JOYSTICK.fullAt);
        x = (this.stick.dx / JOYSTICK.radius / d) * push;
        y = (this.stick.dy / JOYSTICK.radius / d) * push;
      }
    } else if (this.mouse && x === 0 && y === 0) {
      const dx = this.mouse.x - px;
      const dy = this.mouse.y - py;
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        const push = Math.min(1, d / 60);
        x = (dx / d) * push;
        y = (dy / d) * push;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const out = { x, y, blast: this.blast, helper: this.helper };
    this.blast = false;
    this.helper = false;
    return out;
  }
}
