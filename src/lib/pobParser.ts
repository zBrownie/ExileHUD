import { Inflate } from 'pako';
import {
  BuildConfig,
  CharacterBuild,
  EnemyBossTier,
  EquipSlot,
  ParsedItem,
  SkillGem,
  SkillGroup,
  SkillSummary,
} from '../types/poe';
import { parsePoe2Item } from './itemParser';

const POB_SLOT_MAP: Record<string, EquipSlot> = {
  'Weapon 1': 'Weapon 1',
  'Weapon 2': 'Weapon 2',
  Helmet: 'Helmet',
  'Body Armour': 'Body Armour',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Amulet: 'Amulet',
  'Ring 1': 'Ring 1',
  'Ring 2': 'Ring 2',
  Belt: 'Belt',
};

function decodeBase64UrlToUint8Array(code: string): Uint8Array {
  const cleaned = code.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parsePobGem(gemEl: Element, socketIndex: number, forceSupport: boolean): SkillGem {
  const name =
    gemEl.getAttribute('nameSpec')?.trim() ||
    gemEl.getAttribute('skillId')?.trim() ||
    'Skill';
  const skillId = gemEl.getAttribute('skillId')?.trim() || undefined;
  const levelAttr = Number(gemEl.getAttribute('level'));
  const qualityAttr = Number(gemEl.getAttribute('quality'));
  const enabled = gemEl.getAttribute('enabled') !== 'false';
  const looksSupport =
    forceSupport ||
    Boolean(skillId && /support/i.test(skillId)) ||
    /\bsupport$/i.test(name);

  return {
    name,
    skillId,
    isSupport: looksSupport,
    level: Number.isFinite(levelAttr) && levelAttr > 0 ? levelAttr : undefined,
    quality: Number.isFinite(qualityAttr) && qualityAttr > 0 ? qualityAttr : undefined,
    enabled,
    socketIndex,
  };
}

function extractSkillGroups(
  doc: Document,
  buildEl: Element | null
): { skills: SkillGroup[]; mainSkill?: SkillSummary } {
  const mainGroupIdx = Math.max(1, Number(buildEl?.getAttribute('mainSocketGroup') ?? 1) || 1);
  const skillsEl = doc.querySelector('Skills');
  if (!skillsEl) return { skills: [] };

  const activeSkillSetId = skillsEl.getAttribute('activeSkillSet');
  const skillSets = Array.from(skillsEl.querySelectorAll(':scope > SkillSet'));
  const skillContainer =
    (activeSkillSetId
      ? skillSets.find((el) => el.getAttribute('id') === activeSkillSetId)
      : undefined) ||
    skillSets[0] ||
    skillsEl;

  const skillEls = Array.from(skillContainer.querySelectorAll(':scope > Skill'));
  const skills: SkillGroup[] = [];

  skillEls.forEach((skillEl, idx) => {
    const gemEls = Array.from(skillEl.querySelectorAll(':scope > Gem'));
    if (gemEls.length === 0) return;

    const groupEnabled = skillEl.getAttribute('enabled') !== 'false';
    const slot = skillEl.getAttribute('slot')?.trim() || undefined;
    const label = skillEl.getAttribute('label')?.trim() || undefined;
    const mainActiveIdx = Number(skillEl.getAttribute('mainActiveSkill') ?? 1) || 1;

    const parsedGems = gemEls.map((g, gIdx) => parsePobGem(g, gIdx, false));
    const activeCandidates = parsedGems.filter((g) => !g.isSupport);
    const activeGem =
      activeCandidates[mainActiveIdx - 1] ?? activeCandidates[0] ?? parsedGems[0] ?? null;

    const supports = parsedGems
      .filter((g) => g !== activeGem)
      .map((g, sIdx) => ({
        ...g,
        isSupport: true,
        socketIndex: sIdx,
      }));

    if (activeGem) {
      activeGem.isSupport = false;
    }

    skills.push({
      id: `skill-group-${idx + 1}`,
      slotIndex: idx + 1,
      label,
      slot,
      activeGem,
      supports,
      isMainSkill: idx === mainGroupIdx - 1,
      enabled: groupEnabled,
    });
  });

  if (skills.length === 0) return { skills };

  const mainGroup =
    skills.find((g) => g.isMainSkill && g.enabled) ??
    skills.find((g) => g.isMainSkill) ??
    skills.find((g) => g.enabled) ??
    skills[0];

  if (!mainGroup?.activeGem) return { skills };

  const enabledSupports = mainGroup.supports.filter((s) => s.enabled).map((s) => s.name);
  return {
    skills,
    mainSkill: {
      mainSkill: mainGroup.activeGem.name,
      supportCount: enabledSupports.length,
      supports: enabledSupports,
    },
  };
}

function normalizeBossTier(raw: string | undefined): EnemyBossTier | undefined {
  if (!raw) return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === 'none') return 'None';
  if (lower === 'boss' || lower === 'uber atziri') return 'Boss';
  if (lower === 'pinnacle' || lower === 'shaper' || lower === 'sirus') return 'Pinnacle';
  if (lower === 'uber') return 'Uber';
  return undefined;
}

function extractBuildConfig(doc: Document): BuildConfig | undefined {
  const configEl = doc.querySelector('Config');
  if (!configEl) return undefined;

  const activeConfigSetId = configEl.getAttribute('activeConfigSet');
  const configSets = Array.from(configEl.querySelectorAll(':scope > ConfigSet'));
  const container =
    (activeConfigSetId
      ? configSets.find((el) => el.getAttribute('id') === activeConfigSetId)
      : undefined) ||
    configSets[0] ||
    configEl;

  const inputs = new Map<string, string | number | boolean>();
  container.querySelectorAll(':scope > Input').forEach((el) => {
    const name = el.getAttribute('name')?.trim();
    if (!name) return;
    const numAttr = el.getAttribute('number');
    const boolAttr = el.getAttribute('boolean');
    const strAttr = el.getAttribute('string');
    if (numAttr !== null) {
      const n = Number(numAttr);
      if (Number.isFinite(n)) inputs.set(name, n);
    } else if (boolAttr !== null) {
      inputs.set(name, boolAttr === 'true');
    } else if (strAttr !== null) {
      inputs.set(name, strAttr);
    }
  });

  const customMods: string[] = [];
  container.querySelectorAll(':scope > CustomModifierBlock').forEach((el) => {
    if (el.getAttribute('enabled') === 'false') return;
    const text = el.textContent?.trim();
    if (!text) return;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('--') && !trimmed.startsWith('#')) {
        customMods.push(trimmed);
      }
    }
  });

  const config: BuildConfig = {};
  const resPenalty = inputs.get('resistancePenalty');
  if (typeof resPenalty === 'number') config.resistancePenalty = resPenalty;

  const bossTier = normalizeBossTier(
    typeof inputs.get('enemyIsBoss') === 'string' ? (inputs.get('enemyIsBoss') as string) : undefined
  );
  if (bossTier) config.enemyIsBoss = bossTier;

  const enemyLevel = inputs.get('enemyLevel');
  if (typeof enemyLevel === 'number' && enemyLevel > 0) config.enemyLevel = enemyLevel;

  const eFire = inputs.get('enemyFireResist');
  if (typeof eFire === 'number') config.enemyFireResist = eFire;
  const eCold = inputs.get('enemyColdResist');
  if (typeof eCold === 'number') config.enemyColdResist = eCold;
  const eLight = inputs.get('enemyLightningResist');
  if (typeof eLight === 'number') config.enemyLightningResist = eLight;
  const eChaos = inputs.get('enemyChaosResist');
  if (typeof eChaos === 'number') config.enemyChaosResist = eChaos;

  if (inputs.get('buffOnslaught') === true) config.buffOnslaught = true;
  if (inputs.get('buffArcaneSurge') === true) config.buffArcaneSurge = true;

  const tailwind = inputs.get('tailwindStacks') ?? inputs.get('multiplierTailwind');
  if (typeof tailwind === 'number' && tailwind > 0) config.tailwindStacks = tailwind;

  if (inputs.get('conditionEnemyShocked') === true) config.conditionEnemyShocked = true;
  const shockEff = inputs.get('conditionShockEffect');
  if (typeof shockEff === 'number' && shockEff > 0) config.conditionShockEffect = shockEff;

  if (inputs.get('enemyFireExposure') === true || inputs.get('conditionEnemyFireExposure') === true) {
    config.enemyFireExposure = true;
  }
  if (inputs.get('enemyColdExposure') === true || inputs.get('conditionEnemyColdExposure') === true) {
    config.enemyColdExposure = true;
  }
  if (
    inputs.get('enemyLightningExposure') === true ||
    inputs.get('conditionEnemyLightningExposure') === true
  ) {
    config.enemyLightningExposure = true;
  }

  if (customMods.length > 0) config.customMods = customMods;

  return Object.keys(config).length > 0 ? config : undefined;
}

/**
 * Parses raw Path of Building 2 XML (either from local .xml file or decoded Base64).
 */
export function parsePob2Xml(xmlText: string): CharacterBuild {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('XML inválido do Path of Building 2.');
  }

  const buildEl = doc.querySelector('Build');
  const level = Number(buildEl?.getAttribute('level') ?? 1) || 1;
  const className = buildEl?.getAttribute('className') ?? 'Mercenary';
  const ascendancy = buildEl?.getAttribute('ascendClassName') ?? 'None';
  const name =
    buildEl?.getAttribute('characterName') ||
    `${ascendancy !== 'None' ? ascendancy : className} (Lv ${level})`;

  // Passive tree node IDs & count
  const specEl = doc.querySelector('Tree > Spec');
  const nodesAttr = specEl?.getAttribute('nodes') ?? '';
  const passiveNodes = nodesAttr
    ? nodesAttr
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const passiveNodeCount = passiveNodes.length;

  const { skills, mainSkill } = extractSkillGroups(doc, buildEl);
  const config = extractBuildConfig(doc);

  // Map PoB2 Item elements by id
  const itemsById = new Map<string, string>();
  doc.querySelectorAll('Items > Item').forEach((itemEl) => {
    const id = itemEl.getAttribute('id');
    const text = itemEl.textContent?.trim();
    if (id && text) {
      itemsById.set(id, text);
    }
  });

  // Read active ItemSet or direct Slot children
  const activeItemSetId = doc.querySelector('Items')?.getAttribute('activeItemSet');
  const itemSets = Array.from(doc.querySelectorAll('Items > ItemSet'));
  const slotContainer =
    (activeItemSetId
      ? itemSets.find((el) => el.getAttribute('id') === activeItemSetId)
      : undefined) ||
    itemSets[0] ||
    doc.querySelector('Items');

  const equipment: Partial<Record<EquipSlot, ParsedItem>> = {};

  slotContainer?.querySelectorAll(':scope > Slot').forEach((slotEl) => {
    const slotName = slotEl.getAttribute('name') ?? '';
    const itemId = slotEl.getAttribute('itemId');
    const mappedSlot = POB_SLOT_MAP[slotName];
    if (!mappedSlot || !itemId || itemId === '0') return;

    const rawItem = itemsById.get(itemId);
    if (!rawItem) return;

    const parsed = parsePoe2Item(rawItem, mappedSlot);
    if (parsed) {
      equipment[mappedSlot] = parsed;
    }
  });

  return {
    name,
    className,
    ascendancy,
    level,
    source: 'pob2',
    baseLife: 40 + (level - 1) * 12,
    baseMana: 34 + (level - 1) * 4,
    baseSpirit: 100,
    passiveNodeCount,
    passiveNodes,
    config,
    mainSkill,
    skills,
    equipment,
  };
}

const MAX_POB_XML_BYTES = 10 * 1024 * 1024;
const MAX_POB_CODE_CHARS = 4 * 1024 * 1024;

function inflateWithLimit(compressed: Uint8Array, maxBytes: number): Uint8Array {
  const inflator = new Inflate();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let limitExceeded = false;

  inflator.onData = (chunk: Uint8Array) => {
    if (limitExceeded) return;
    totalBytes += chunk.byteLength;
    if (totalBytes > maxBytes) {
      limitExceeded = true;
      return;
    }
    chunks.push(chunk);
  };

  const FEED_CHUNK = 64 * 1024;
  for (let offset = 0; offset < compressed.byteLength; offset += FEED_CHUNK) {
    const end = Math.min(offset + FEED_CHUNK, compressed.byteLength);
    const isLast = end >= compressed.byteLength;
    inflator.push(compressed.subarray(offset, end), isLast);
    if (limitExceeded) {
      throw new Error('Código PoB2 excede o tamanho máximo permitido (10 MB).');
    }
    if (inflator.err) {
      throw new Error(inflator.msg || 'Falha ao descomprimir código PoB2.');
    }
  }

  const out = new Uint8Array(totalBytes);
  let writeOffset = 0;
  for (const chunk of chunks) {
    out.set(chunk, writeOffset);
    writeOffset += chunk.byteLength;
  }
  return out;
}

/**
 * Decodes a Path of Building 2 (PoB2) export code (zlib-compressed XML in URL-safe Base64).
 */
export function parsePob2Code(code: string): CharacterBuild {
  if (code.length > MAX_POB_CODE_CHARS) {
    throw new Error('Código PoB2 excede o tamanho máximo permitido.');
  }
  const compressed = decodeBase64UrlToUint8Array(code);
  const inflated = inflateWithLimit(compressed, MAX_POB_XML_BYTES);
  const xmlText = new TextDecoder().decode(inflated);
  return parsePob2Xml(xmlText);
}
