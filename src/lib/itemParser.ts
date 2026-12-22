import { EquipSlot, ItemMod, ItemRarity, ParsedItem } from '../types/poe';
import { calculateWeaponStats } from './weaponUtils';

const SECTION_SEPARATOR = '--------';

function mapItemClassToSlot(itemClass: string): EquipSlot | null {
  const normalized = itemClass.toLowerCase();
  if (normalized.includes('helmet')) return 'Helmet';
  if (normalized.includes('body armour')) return 'Body Armour';
  if (normalized.includes('glove')) return 'Gloves';
  if (normalized.includes('boot')) return 'Boots';
  if (normalized.includes('amulet')) return 'Amulet';
  if (normalized.includes('ring')) return 'Ring 1';
  if (normalized.includes('belt')) return 'Belt';
  if (normalized.includes('shield') || normalized.includes('quiver') || normalized.includes('focus')) {
    return 'Weapon 2';
  }
  if (
    normalized.includes('sword') ||
    normalized.includes('axe') ||
    normalized.includes('mace') ||
    normalized.includes('bow') ||
    normalized.includes('crossbow') ||
    normalized.includes('staff') ||
    normalized.includes('quarterstaff') ||
    normalized.includes('wand') ||
    normalized.includes('sceptre') ||
    normalized.includes('claw') ||
    normalized.includes('dagger') ||
    normalized.includes('spear') ||
    normalized.includes('flail')
  ) {
    return 'Weapon 1';
  }
  return null;
}

/**
 * Returns candidate EquipSlots when an item can be equipped in more than one slot
 * (e.g., Rings or one-handed weapons), or null when the slot is unambiguous.
 */
export function getAmbiguousSlotsForItem(item: ParsedItem): EquipSlot[] | null {
  const normalized = item.itemClass.toLowerCase();
  if (normalized.includes('ring')) {
    return ['Ring 1', 'Ring 2'];
  }
  if (
    item.slot === 'Weapon 1' &&
    !normalized.includes('two hand') &&
    !normalized.includes('bow') &&
    !normalized.includes('crossbow') &&
    !normalized.includes('staff') &&
    !normalized.includes('quarterstaff')
  ) {
    return ['Weapon 1', 'Weapon 2'];
  }
  return null;
}

export type CapturedItemResolution =
  | { status: 'invalid' }
  | { status: 'ambiguous'; item: ParsedItem; slots: EquipSlot[] }
  | { status: 'ready'; slot: EquipSlot; item: ParsedItem };

/**
 * Parses raw item text and determines whether it maps unambiguously to a single slot
 * or requires user disambiguation (e.g. Ring 1/2, Weapon 1/2).
 */
export function resolveCapturedItem(
  rawText: string,
  fallbackSlot: EquipSlot = 'Weapon 1'
): CapturedItemResolution {
  const parsed = parsePoe2Item(rawText);
  if (!parsed) return { status: 'invalid' };

  const ambiguous = getAmbiguousSlotsForItem(parsed);
  if (ambiguous) {
    return { status: 'ambiguous', item: parsed, slots: ambiguous };
  }

  const slot = parsed.slot ?? fallbackSlot;
  return {
    status: 'ready',
    slot,
    item: { ...parsed, slot },
  };
}

function parseRange(value: string): [number, number] {
  // Handles single or multiple ranges like "45-80" or "12-24, 30-55"
  let minTotal = 0;
  let maxTotal = 0;
  const matches = value.matchAll(/(\d+)\s*-\s*(\d+)/g);
  for (const match of matches) {
    minTotal += Number(match[1]);
    maxTotal += Number(match[2]);
  }
  return [minTotal, maxTotal];
}

function stripAugmentedTag(line: string): string {
  return line.replace(/\s*\(augmented\)/gi, '').trim();
}

function parseNumber(line: string): number {
  const clean = stripAugmentedTag(line);
  const match = clean.match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

function isMetadataLine(line: string): boolean {
  return (
    line.startsWith('Requirements:') ||
    line.startsWith('Level:') ||
    line.startsWith('Str:') ||
    line.startsWith('Dex:') ||
    line.startsWith('Int:') ||
    line.startsWith('Sockets:') ||
    line.startsWith('Item Level:') ||
    line.startsWith('Quality:') ||
    line.startsWith('Armour:') ||
    line.startsWith('Evasion Rating:') ||
    line.startsWith('Energy Shield:') ||
    line.startsWith('Block chance:') ||
    line.startsWith('Spirit:') ||
    line.startsWith('Physical Damage:') ||
    line.startsWith('Elemental Damage:') ||
    line.startsWith('Chaos Damage:') ||
    line.startsWith('Critical Hit Chance:') ||
    line.startsWith('Attacks per Second:') ||
    line.startsWith('Reload Time:') ||
    line.startsWith('Weapon Range:') ||
    line.startsWith('Place into') ||
    line.startsWith('Right click') ||
    line === 'Unidentified' ||
    line === 'Mirrored'
  );
}

/**
 * Parses raw Path of Exile 2 item text (from Ctrl+C in-game or Trade site, or PoB2 XML item block).
 */
export function parsePoe2Item(rawText: string, explicitSlot?: EquipSlot): ParsedItem | null {
  const trimmed = rawText.replace(/\r\n/g, '\n').trim();
  if (!trimmed) return null;

  const sections = trimmed
    .split(SECTION_SEPARATOR)
    .map((s) =>
      s
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    )
    .filter((s) => s.length > 0);

  if (sections.length === 0) return null;

  let itemClass = '';
  let rarity: ItemRarity = 'Rare';
  let name: string;
  let baseType: string;
  let itemLevel: number | undefined;
  let spirit = 0;
  let corrupted = false;

  const defenses = {
    armour: 0,
    evasion: 0,
    energyShield: 0,
    blockChance: 0,
  };

  let physMin = 0;
  let physMax = 0;
  let elemMin = 0;
  let elemMax = 0;
  let chaosMin = 0;
  let chaosMax = 0;
  let attacksPerSecond = 0;
  let critChance = 0;

  // Section 0: Header (Item Class, Rarity, Name, BaseType)
  const header = sections[0];
  const remainingHeaderLines: string[] = [];

  for (const line of header) {
    if (line.startsWith('Item Class:')) {
      itemClass = line.replace('Item Class:', '').trim();
    } else if (line.startsWith('Rarity:')) {
      const r = line.replace('Rarity:', '').trim() as ItemRarity;
      rarity = r;
    } else {
      remainingHeaderLines.push(line);
    }
  }

  if (remainingHeaderLines.length >= 2) {
    name = remainingHeaderLines[0];
    baseType = remainingHeaderLines[1];
  } else if (remainingHeaderLines.length === 1) {
    name = remainingHeaderLines[0];
    baseType = remainingHeaderLines[0];
  } else {
    return null;
  }

  const mods: ItemMod[] = [];

  for (let i = 1; i < sections.length; i++) {
    const lines = sections[i];
    for (const line of lines) {
      if (line === 'Corrupted') {
        corrupted = true;
        continue;
      }
      if (line.startsWith('Item Level:')) {
        itemLevel = parseNumber(line);
        continue;
      }
      if (line.startsWith('Armour:')) {
        defenses.armour = parseNumber(line);
        continue;
      }
      if (line.startsWith('Evasion Rating:')) {
        defenses.evasion = parseNumber(line);
        continue;
      }
      if (line.startsWith('Energy Shield:')) {
        defenses.energyShield = parseNumber(line);
        continue;
      }
      if (line.startsWith('Block chance:')) {
        defenses.blockChance = parseNumber(line);
        continue;
      }
      if (line.startsWith('Spirit:')) {
        spirit = parseNumber(line);
        continue;
      }
      if (line.startsWith('Physical Damage:')) {
        [physMin, physMax] = parseRange(stripAugmentedTag(line));
        continue;
      }
      if (line.startsWith('Elemental Damage:')) {
        [elemMin, elemMax] = parseRange(stripAugmentedTag(line));
        continue;
      }
      if (line.startsWith('Chaos Damage:')) {
        [chaosMin, chaosMax] = parseRange(stripAugmentedTag(line));
        continue;
      }
      if (line.startsWith('Attacks per Second:')) {
        attacksPerSecond = parseNumber(line);
        continue;
      }
      if (line.startsWith('Critical Hit Chance:')) {
        critChance = parseNumber(line);
        continue;
      }

      if (isMetadataLine(line)) {
        continue;
      }

      // Skip flavour text on uniques (usually last section if no numbers and not a mod, heuristic)
      if (line.endsWith('(rune)')) {
        mods.push({ text: line.replace(/\s*\(rune\)$/i, '').trim(), type: 'rune' });
      } else if (line.endsWith('(implicit)')) {
        mods.push({ text: line.replace(/\s*\(implicit\)$/i, '').trim(), type: 'implicit' });
      } else if (line.endsWith('(enchant)')) {
        mods.push({ text: line.replace(/\s*\(enchant\)$/i, '').trim(), type: 'enchant' });
      } else if (line.endsWith('(crafted)')) {
        mods.push({ text: line.replace(/\s*\(crafted\)$/i, '').trim(), type: 'explicit' });
      } else {
        // Basic filter against pure flavour text lines without numbers or PoE keywords
        const looksLikeMod =
          /\d/.test(line) ||
          /Grants|Immune|Cannot|Always|Never|Gain|Enemies|Skills|Socketed/i.test(line);
        if (looksLikeMod) {
          mods.push({ text: line, type: 'explicit' });
        }
      }
    }
  }

  const weapon = calculateWeaponStats({
    physMin,
    physMax,
    elemMin,
    elemMax,
    chaosMin,
    chaosMax,
    attacksPerSecond,
    critChance,
  });

  return {
    id: crypto.randomUUID(),
    name,
    baseType,
    itemClass: itemClass || 'Unknown',
    slot: explicitSlot ?? mapItemClassToSlot(itemClass),
    rarity,
    itemLevel,
    spirit,
    defenses,
    weapon,
    mods,
    corrupted,
    rawText: trimmed,
  };
}
