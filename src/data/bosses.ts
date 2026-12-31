import { PALETTE } from './palette.ts';

export type BossId = 'bunty' | 'dj' | 'professor' | 'chachi' | 'safedi';

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  hp: number;
  touch: number;
  color: string;
  defeatLine: string;
  helperName: string;
  helperText: string;
}

export const BOSSES: Record<BossId, BossDef> = {
  bunty: {
    id: 'bunty', name: 'BALLOON BUNTY', title: 'King of the wobbling balloon', hp: 3400, touch: 12,
    color: PALETTE.green, defeatLine: 'Okay okay! I am on YOUR team now!',
    helperName: 'Mega Balloon', helperText: 'Drops one giant balloon on the biggest group',
  },
  dj: {
    id: 'dj', name: 'DJ DHAMAKA', title: 'Everything drops on the beat', hp: 4700, touch: 12,
    color: PALETTE.violet, defeatLine: 'You have rhythm, yaar. Next set is yours!',
    helperName: 'Bass Rings', helperText: 'Four beats of stunning sound rings',
  },
  professor: {
    id: 'professor', name: 'PROFESSOR PAKKA RANG', title: 'His colour never washes off', hp: 18000, touch: 14,
    color: PALETTE.sky, defeatLine: 'Full marks! I shall assist your experiment!',
    helperName: 'Pink Reaction', helperText: 'Turns all nearby enemy paint pink',
  },
  chachi: {
    id: 'chachi', name: 'TANKER CHACHI', title: 'Slippers at the ready', hp: 41000, touch: 16,
    color: PALETTE.marigold, defeatLine: 'Ha! Get in, beta. I am driving.',
    helperName: 'Tanker Charge', helperText: 'Charges straight across the screen',
  },
  safedi: {
    id: 'safedi', name: 'SAFEDI 9000', title: 'Everything white. Forever.', hp: 70000, touch: 14,
    color: '#8FD3FF', defeatLine: '', helperName: '', helperText: '',
  },
};

/** SAFEDI's armour depends on how much of the arena is pink. */
export const SAFEDI_ARMOUR = { low: 0.35, high: 0.6, lowMul: 0.3, midMul: 1, highMul: 2 } as const;

export function safediDamageMultiplier(pink: number): number {
  if (pink < SAFEDI_ARMOUR.low) return SAFEDI_ARMOUR.lowMul;
  if (pink > SAFEDI_ARMOUR.high) return SAFEDI_ARMOUR.highMul;
  return SAFEDI_ARMOUR.midMul;
}
