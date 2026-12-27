import type { BossId } from '../data/bosses.ts';
import type { Run } from '../game/run.ts';
import { BalloonBunty } from './balloonBunty.ts';
import type { Boss } from './boss.ts';
import { DjDhamaka } from './djDhamaka.ts';
import { ProfessorPakkaRang } from './professor.ts';
import { Safedi9000 } from './safedi9000.ts';
import { TankerChachi } from './tankerChachi.ts';

const CLASSES: Record<BossId, new (run: Run, x: number, y: number) => Boss> = {
  bunty: BalloonBunty,
  dj: DjDhamaka,
  professor: ProfessorPakkaRang,
  chachi: TankerChachi,
  safedi: Safedi9000,
};

export const createBoss = (run: Run, id: BossId, x: number, y: number): Boss => new CLASSES[id](run, x, y);
