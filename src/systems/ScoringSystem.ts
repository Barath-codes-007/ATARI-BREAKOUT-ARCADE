import { GameRulesConfig } from '../core/Config.ts';
import { PlayerSession, SimEvent } from '../core/GameState.ts';

export class ScoringSystem {
  public rallyCombo = 0;
  public maxCombo = 0;

  public resetRallyCombo(): void {
    this.rallyCombo = 0;
  }

  public resetRun(): void {
    this.rallyCombo = 0;
    this.maxCombo = 0;
  }

  public getMultiplier(rules: GameRulesConfig): number {
    if (!rules.enableComboMultiplier) return 1;
    if (this.rallyCombo >= 12) return 4;
    if (this.rallyCombo >= 8) return 3;
    if (this.rallyCombo >= 4) return 2;
    return 1;
  }

  public scoreBrickHit(
    player: PlayerSession,
    basePoints: number,
    rules: GameRulesConfig,
    events: SimEvent[]
  ): { pointsAwarded: number; combo: number } {
    if (rules.enableComboMultiplier) {
      this.rallyCombo++;
      if (this.rallyCombo > this.maxCombo) {
        this.maxCombo = this.rallyCombo;
      }
    }

    const mult = this.getMultiplier(rules);
    const pointsAwarded = basePoints * mult;
    player.score += pointsAwarded;

    this.checkClassicBonusThreshold(player, rules, events);

    return {
      pointsAwarded,
      combo: rules.enableComboMultiplier ? this.rallyCombo : 1,
    };
  }

  public awardBonusPoints(
    player: PlayerSession,
    amount: number,
    rules: GameRulesConfig,
    events: SimEvent[]
  ): void {
    player.score += amount;
    this.checkClassicBonusThreshold(player, rules, events);
  }

  public computeLevelClearBonus(
    player: PlayerSession,
    rules: GameRulesConfig
  ): number {
    if (rules.mode === 'CLASSIC_1976') {
      return 0; // Classic 1976 awards exact brick sum only (448 / 896)
    }
    return player.ballsRemaining * 50 + player.wallIndex * 100;
  }

  private checkClassicBonusThreshold(
    player: PlayerSession,
    rules: GameRulesConfig,
    events: SimEvent[]
  ): void {
    if (
      rules.bonusFreeGameThreshold > 0 &&
      !player.bonusAwarded &&
      player.score >= rules.bonusFreeGameThreshold
    ) {
      player.bonusAwarded = true;
      events.push({ type: 'FREE_GAME_AWARDED', playerId: player.id });
    }
  }
}
