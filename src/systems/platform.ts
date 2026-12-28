import type {} from '@playgama/bridge/global';

type LevelMessage = 'level_started' | 'level_completed' | 'level_failed' | 'level_paused' | 'level_resumed';

/** If an ad neither opens nor fails in this time, the game goes on without it. */
const GIVE_UP = { interstitial: 6000, rewarded: 15_000 };

let ready = false;

/** Runs a call to the Bridge that must never stop the game. */
function attempt<T>(call: () => T, otherwise: T): T {
  if (!ready) return otherwise;
  try {
    return call();
  } catch {
    return otherwise;
  }
}

/** The Bridge rejects messages it does not expect, such as a second "game_ready". That is no reason to complain. */
function send(message: LevelMessage | 'game_ready' | 'player_got_achievement', data?: { level: string }): void {
  void attempt(() => Promise.resolve(bridge.platform.sendMessage(message, data)).catch(() => {}), undefined);
}

/** Shows a full-screen ad and waits until it is over. Resolves to true if the reward was earned. */
function showAd(kind: 'interstitial' | 'rewarded', placement: string): Promise<boolean> {
  return new Promise((resolve) => {
    const ads = bridge.advertisement;
    const event = kind === 'rewarded' ? bridge.EVENT_NAME.REWARDED_STATE_CHANGED : bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED;
    let earned = false;
    const finish = (): void => {
      clearTimeout(timer);
      ads.off(event, onState);
      resolve(earned);
    };
    const onState = (state: unknown): void => {
      if (state === 'opened') clearTimeout(timer);
      else if (state === 'rewarded') earned = true;
      else if (state === 'closed' || state === 'failed') finish();
    };
    const timer = setTimeout(finish, GIVE_UP[kind]);
    try {
      ads.on(event, onState);
      if (kind === 'rewarded') ads.showRewarded(placement);
      else ads.showInterstitial(placement);
    } catch {
      finish();
    }
  });
}

/** Everything the game asks of the site it runs on, through the Playgama Bridge. */
export const platform = {
  /** Must finish before anything of the game loads. The game still works if the Bridge does not. */
  async init(): Promise<void> {
    try {
      await bridge.initialize();
      ready = true;
    } catch (e) {
      console.warn('Playgama Bridge did not start', e);
    }
  },

  progress: (percent: number): void => attempt(() => bridge.setGameLoadingProgress(percent), undefined),
  gameReady: (): void => send('game_ready'),
  level: (message: LevelMessage, level: number): void => send(message, { level: String(level) }),
  achievement: (): void => send('player_got_achievement'),

  /** Phones and tablets get touch controls, everything else keyboard and mouse. */
  get touch(): boolean {
    return attempt(() => ['mobile', 'tablet'].includes(bridge.device.type), matchMedia('(pointer: coarse)').matches);
  },

  /** ISO 639-1 code. The only place the game may take the player's language from. */
  get language(): string {
    return attempt(() => bridge.platform.language, 'en');
  },

  get audioOn(): boolean {
    return attempt(() => bridge.platform.isAudioEnabled, true);
  },

  onAudio: (listen: (on: boolean) => void): void =>
    void attempt(() => bridge.platform.on(bridge.EVENT_NAME.AUDIO_STATE_CHANGED, (on: unknown) => listen(!!on)), undefined),
  /** Also reports a pause that began before the game was ready to listen. */
  onPause: (listen: (paused: boolean) => void): void => attempt(() => {
    bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, (paused: unknown) => listen(!!paused));
    if (bridge.platform.isPaused) listen(true);
  }, undefined),

  async read(key: string): Promise<unknown> {
    try {
      const values: unknown = ready ? await bridge.storage.get([key]) : null;
      return Array.isArray(values) ? values[0] : null;
    } catch {
      return null;
    }
  },

  /** Resolves to false if the site did not take the value. */
  async write(key: string, value: string): Promise<boolean> {
    if (!ready) return true;
    try {
      await bridge.storage.set([key], [value]);
      return true;
    } catch {
      return false;
    }
  },

  /** Offers the site a natural break. The Bridge decides whether an ad is due. */
  async adBreak(placement: string): Promise<void> {
    if (attempt(() => bridge.advertisement.isInterstitialSupported, false)) await showAd('interstitial', placement);
  },

  get canReward(): boolean {
    return attempt(() => bridge.advertisement.isRewardedSupported, false);
  },

  rewardedAd: (placement: string): Promise<boolean> => (platform.canReward ? showAd('rewarded', placement) : Promise.resolve(false)),
};
