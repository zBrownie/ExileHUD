import { invoke } from '@tauri-apps/api/core';
import {
  CharacterBuild,
  EquipSlot,
  ItemMod,
  ItemRarity,
  ParsedItem,
  SkillGem,
  SkillGroup,
  SkillSummary,
  resolveClassAndAscendancy,
} from '../types/poe';
import { calculateWeaponStats } from './weaponUtils';

export interface GggSessionInfo {
  authenticated: boolean;
  persisted?: boolean;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  username?: string;
}

export interface GggAuthStatus {
  authenticated: boolean;
}

export interface GggCharacterSummary {
  id: string;
  name: string;
  realm: string;
  class: string;
  league?: string;
  level: number;
}

const GGG_SLOT_MAP: Record<string, EquipSlot> = {
  Weapon: 'Weapon 1',
  Offhand: 'Weapon 2',
  Helm: 'Helmet',
  BodyArmour: 'Body Armour',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Amulet: 'Amulet',
  Ring: 'Ring 1',
  Ring2: 'Ring 2',
  Belt: 'Belt',
};

const RARITY_MAP: Record<string, ItemRarity> = {
  normal: 'Normal',
  magic: 'Magic',
  rare: 'Rare',
  unique: 'Unique',
};

export async function startGggOAuth(clientId: string): Promise<GggSessionInfo> {
  return invoke<GggSessionInfo>('start_ggg_oauth', { clientId });
}

export async function getGggAuthStatus(): Promise<GggAuthStatus> {
  return invoke<GggAuthStatus>('get_ggg_auth_status');
}

export async function logoutGgg(): Promise<void> {
  return invoke<void>('logout_ggg');
}

export async function fetchGggCharacters(
  clientId: string
): Promise<GggCharacterSummary[]> {
  const data = await invoke<{ characters?: GggCharacterSummary[] }>('fetch_ggg_characters', {
    clientId,
  });
  return data.characters ?? [];
}

interface GggRawProperty {
  name?: string;
  values?: [string, number][];
}

interface GggRawGem {
  id?: string;
  name?: string;
  typeLine?: string;
  baseType?: string;
  support?: boolean;
  socket?: number;
  descrText?: string;
  secDescrText?: string;
  properties?: GggRawProperty[];
}

interface GggRawItem {
  id?: string;
  name?: string;
  typeLine?: string;
  baseType?: string;
  rarity?: string;
  ilvl?: number;
  corrupted?: boolean;
  inventoryId?: string;
  properties?: GggRawProperty[];
  implicitMods?: string[];
  explicitMods?: string[];
  enchantMods?: string[];
  runeMods?: string[];
  socketedItems?: GggRawGem[];
}

function parseGggItem(raw: GggRawItem, slot: EquipSlot): ParsedItem {
  const mods: ItemMod[] = [];
  raw.enchantMods?.forEach((text) => mods.push({ text, type: 'enchant' }));
  raw.implicitMods?.forEach((text) => mods.push({ text, type: 'implicit' }));
  raw.runeMods?.forEach((text) => mods.push({ text, type: 'rune' }));
  raw.explicitMods?.forEach((text) => mods.push({ text, type: 'explicit' }));

  const defenses = { armour: 0, evasion: 0, energyShield: 0, blockChance: 0 };
  let spirit = 0;
  let physMin = 0;
  let physMax = 0;
  let elemMin = 0;
  let elemMax = 0;
  let aps = 0;
  let crit = 0;

  for (const prop of raw.properties ?? []) {
    const valStr = prop.values?.[0]?.[0] ?? '';
    const num = parseFloat(valStr) || 0;
    const pname = (prop.name ?? '').toLowerCase();
    if (pname.includes('armour')) defenses.armour = num;
    else if (pname.includes('evasion')) defenses.evasion = num;
    else if (pname.includes('energy shield')) defenses.energyShield = num;
    else if (pname.includes('block')) defenses.blockChance = num;
    else if (pname.includes('spirit')) spirit = num;
    else if (pname.includes('attacks per second')) aps = num;
    else if (pname.includes('critical')) crit = num;
    else if (pname.includes('physical damage')) {
      const m = valStr.match(/(\d+)\s*-\s*(\d+)/);
      if (m) {
        physMin = Number(m[1]);
        physMax = Number(m[2]);
      }
    } else if (pname.includes('elemental damage')) {
      for (const [v] of prop.values ?? []) {
        const m = v.match(/(\d+)\s*-\s*(\d+)/);
        if (m) {
          elemMin += Number(m[1]);
          elemMax += Number(m[2]);
        }
      }
    }
  }

  const weapon = calculateWeaponStats({
    physMin,
    physMax,
    elemMin,
    elemMax,
    attacksPerSecond: aps,
    critChance: crit,
  });

  const rarityKey = (raw.rarity ?? 'rare').toLowerCase();
  const displayName = raw.name || raw.typeLine || raw.baseType || 'Unknown Item';
  const baseType = raw.baseType || raw.typeLine || displayName;

  return {
    id: raw.id || crypto.randomUUID(),
    name: displayName,
    baseType,
    itemClass: slot,
    slot,
    rarity: RARITY_MAP[rarityKey] ?? 'Rare',
    itemLevel: raw.ilvl,
    spirit,
    defenses,
    weapon,
    mods,
    corrupted: Boolean(raw.corrupted),
    rawText: `${displayName}\n${baseType}\n${mods.map((m) => m.text).join('\n')}`,
  };
}

function parseGggGem(raw: GggRawGem, idx: number): SkillGem {
  let level: number | undefined;
  let quality: number | undefined;
  let cost: string | undefined;

  for (const prop of raw.properties ?? []) {
    const pname = (prop.name ?? '').toLowerCase();
    const val = prop.values?.[0]?.[0] ?? '';
    if (pname === 'level') {
      const n = parseInt(val, 10);
      if (Number.isFinite(n)) level = n;
    } else if (pname === 'quality') {
      const n = parseInt(val.replace(/[^\d]/g, ''), 10);
      if (Number.isFinite(n)) quality = n;
    } else if (pname.includes('cost') || pname.includes('reservation')) {
      if (val) cost = `${prop.name}: ${val}`;
    }
  }

  return {
    name: raw.typeLine || raw.baseType || raw.name || 'Skill Gem',
    isSupport: Boolean(raw.support),
    level,
    quality,
    enabled: true,
    socketIndex: raw.socket ?? idx,
    description: raw.secDescrText || raw.descrText,
    cost,
  };
}

export async function fetchGggCharacterBuild(
  clientId: string,
  characterName: string
): Promise<CharacterBuild> {
  const data = await invoke<{
    character?: {
      name: string;
      class: string;
      level: number;
      equipment?: GggRawItem[];
    };
  }>('fetch_ggg_character_detail', {
    clientId,
    characterName,
  });

  const ch = data.character;
  if (!ch) {
    throw new Error('Resposta da API GGG não contém dados do personagem.');
  }

  const equipment: Partial<Record<EquipSlot, ParsedItem>> = {};
  const skills: SkillGroup[] = [];

  for (const rawItem of ch.equipment ?? []) {
    const slot = GGG_SLOT_MAP[rawItem.inventoryId ?? ''];
    if (slot) {
      equipment[slot] = parseGggItem(rawItem, slot);
    }

    if (rawItem.socketedItems && rawItem.socketedItems.length > 0) {
      const gems = rawItem.socketedItems.map((g, idx) => parseGggGem(g, idx));
      const activeGem = gems.find((g) => !g.isSupport) ?? gems[0] ?? null;
      const supports = gems.filter((g) => g !== activeGem);
      skills.push({
        id: `ggg-skill-${skills.length + 1}`,
        slotIndex: skills.length + 1,
        slot: slot ?? rawItem.inventoryId,
        activeGem,
        supports,
        isMainSkill: skills.length === 0,
        enabled: true,
      });
    }
  }

  const mainGroup = skills[0];
  const mainSkill: SkillSummary | undefined = mainGroup?.activeGem
    ? {
        mainSkill: mainGroup.activeGem.name,
        supportCount: mainGroup.supports.length,
        supports: mainGroup.supports.map((s) => s.name),
      }
    : undefined;

  const resolvedClass = resolveClassAndAscendancy(ch.class);

  return {
    name: ch.name,
    className: resolvedClass.className,
    ascendancy: resolvedClass.ascendancy,
    level: ch.level,
    source: 'ggg-oauth',
    baseLife: 40 + (ch.level - 1) * 12,
    baseMana: 34 + (ch.level - 1) * 4,
    baseSpirit: 100,
    mainSkill,
    skills,
    equipment,
  };
}
