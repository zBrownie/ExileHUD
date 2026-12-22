import { ItemWeaponStats } from '../types/poe';

export interface RawWeaponNumbers {
  physMin: number;
  physMax: number;
  elemMin: number;
  elemMax: number;
  chaosMin?: number;
  chaosMax?: number;
  attacksPerSecond: number;
  critChance: number;
}

export function calculateWeaponStats(input: RawWeaponNumbers): ItemWeaponStats | undefined {
  const chaosMin = input.chaosMin ?? 0;
  const chaosMax = input.chaosMax ?? 0;
  if (
    input.attacksPerSecond <= 0 ||
    (input.physMax <= 0 && input.elemMax <= 0 && chaosMax <= 0)
  ) {
    return undefined;
  }

  const physDps = ((input.physMin + input.physMax) / 2) * input.attacksPerSecond;
  const elemDps = ((input.elemMin + input.elemMax) / 2) * input.attacksPerSecond;
  const chaosDps = ((chaosMin + chaosMax) / 2) * input.attacksPerSecond;

  return {
    physMin: input.physMin,
    physMax: input.physMax,
    elemMin: input.elemMin,
    elemMax: input.elemMax,
    chaosMin,
    chaosMax,
    attacksPerSecond: input.attacksPerSecond,
    critChance: input.critChance,
    physDps: Math.round(physDps * 10) / 10,
    elemDps: Math.round(elemDps * 10) / 10,
    totalDps: Math.round((physDps + elemDps + chaosDps) * 10) / 10,
  };
}
