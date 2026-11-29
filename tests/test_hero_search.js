import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  heroMatchesSearch,
  scoreHeroMatch,
  searchHeroes,
  getHeroAliases,
  resolveHeroAliasKey,
  HERO_SEARCH_ALIASES,
} from '../src/services/heroSearch.js';
import { filterLessons } from '../src/learning/model.js';

const heroes = JSON.parse(fs.readFileSync(new URL('../heroes.config.json', import.meta.url), 'utf8')).heroes;
const learningCatalog = JSON.parse(fs.readFileSync(new URL('../src/learning/catalog.json', import.meta.url), 'utf8'));
const learningHeroes = learningCatalog.lessons.filter(l => l.kind === 'hero');
const search = query => searchHeroes(heroes, query).map(hero => hero.id);

test('every search example and common acronym resolves to the intended configured hero', () => {
  for (const [query, id] of [['卡尔', 'invoker'], ['SF', 'shadow_fiend'], ['白牛', 'spirit_breaker'],
    ['蓝猫', 'storm_spirit'], ['AM', 'anti_mage'], ['PA', 'phantom_assassin'], ['TA', 'templar_assassin']]) {
    assert.deepEqual(search(query), [id], query);
  }
});

test('names, canonical ids, curated pinyin and punctuation work together', () => {
  for (const query of ['祈求者', ' invoker ', 'kaer']) assert.ok(search(query).includes('invoker'));
  for (const query of ['Anti Mage', 'ANTI-MAGE', 'anti_mage', 'ＡＭ']) assert.ok(search(query).includes('anti_mage'));
  for (const query of ["Nature's Prophet", 'Nature’s Prophet', 'Natures Prophet', 'NP', 'furion']) {
    assert.ok(search(query).includes('natures_prophet'), query);
  }
  assert.ok(search('bainiu').includes('spirit_breaker'));
  assert.equal(search('').length, Object.keys(heroes).length);
  assert.deepEqual(search('unknown-hero-xyz'), []);
  assert.equal(heroMatchesSearch({ id: 'custom', aliases: ['自定义昵称'] }, '昵称'), true);
});

test('all 127 configured heroes have curated alias entries and every alias is searchable', () => {
  for (const id of Object.keys(heroes)) {
    assert.ok(Array.isArray(HERO_SEARCH_ALIASES[id]) && HERO_SEARCH_ALIASES[id].length > 0, `missing aliases for ${id}`);
  }
  for (const [id, aliases] of Object.entries(HERO_SEARCH_ALIASES)) {
    assert.ok(heroes[id], id);
    for (const alias of aliases) {
      assert.equal(heroMatchesSearch(heroes[id], alias), true, `${id}: ${alias}`);
    }
  }
});

test('popular Chinese nicknames, legacy names, and Simplified/Traditional variants resolve cleanly', () => {
  const cases = [
    ['兽', 'primal_beast'],
    ['拍拍熊', 'ursa'],
    ['蓝胖', 'ogre_magi'],
    ['小鱼人', 'slark'],
    ['炸弹人', 'techies'],
    ['大牛', 'elder_titan'],
    ['毒龙', 'viper'],
    ['龙骑', 'dragon_knight'],
    ['DK', 'dragon_knight'],
    ['电棍', 'razor'],
    ['火枪', 'sniper'],
    ['火女', 'lina'],
    ['大鱼人', 'slardar'],
    ['隐刺', 'riki'],
    ['死灵法师', 'necrophos'],
    ['骨法', 'pugna'],
    ['月骑', 'luna'],
    ['暗牧', 'dazzle'],
    ['老鹿', 'leshrac'],
    ['小骷髅', 'clinkz'],
    ['夜魔', 'night_stalker'],
    ['蜘蛛', 'broodmother'],
    ['蚂蚁', 'weaver'],
    ['双头龙', 'jakiro'],
    ['飞机', 'gyrocopter'],
    ['毒狗', 'shadow_demon'],
    ['熊德', 'lone_druid'],
    ['地卜师', 'meepo'],
    ['大树', 'treant_protector'],
    ['萨尔', 'disruptor'],
    ['小强', 'nyx_assassin'],
    ['小精灵', 'io'],
    ['人马', 'centaur_warrunner'],
    ['猛犸', 'magnus'],
    ['钢背', 'bristleback'],
    ['海民', 'tusk'],
    ['冰龙', 'winter_wyvern'],
    ['电狗', 'arc_warden'],
    ['大屁股', 'underlord'],
    ['大圣', 'monkey_king'],
    ['滚滚', 'pangolier'],
    ['花仙子', 'dark_willow'],
    ['老奶奶', 'snapfire'],
    ['小松鼠', 'hoodwink'],
    ['大锤', 'dawnbreaker'],
    ['奶绿', 'muerta'],
    ['小丑', 'ringmaster'],
    ['Windrunner', 'windranger'],
    ['Outworld Devourer', 'outworld_destroyer'],
    ['Skeleton King', 'wraith_king'],
    ['Necrolyte', 'necrophos'],
    ['Wisp', 'io'],
    ['Pit Lord', 'underlord'],
    ['Naix', 'lifestealer'],
    ['POTM', 'mirana'],
    ['rhasta', 'shadow_shaman'],
    ['bara', 'spirit_breaker'],
    ['zet', 'arc_warden'],
    ['SG', 'slardar'],
    ['KK', 'kunkka'],
    ['traxex', 'drow_ranger'],
    ['rylai', 'crystal_maiden'],
    ['butcher', 'pudge'],
    ['akasha', 'queen_of_pain'],
    ['leoric', 'wraith_king'],
    ['lanaya', 'templar_assassin'],
    ['mortred', 'phantom_assassin'],
    ['rikimaru', 'riki'],
    ['bone fletcher', 'clinkz'],
    ['没境', 'outworld_destroyer'],
    ['轹格', 'anti_mage'],
    ['carl', 'invoker'],
  ];
  for (const [query, expectedId] of cases) {
    const results = search(query);
    assert.ok(results.includes(expectedId), `${query} should match ${expectedId}, got ${JSON.stringify(results)}`);
  }
});

test('multi-token queries, multi-hero acronyms, and relevance ranking work as expected', () => {
  assert.ok(search('keeper light').includes('keeper_of_the_light'));
  assert.ok(search('queen pain').includes('queen_of_pain'));

  const esResults = search('ES');
  for (const id of ['earthshaker', 'ember_spirit', 'earth_spirit']) {
    assert.ok(esResults.includes(id), `ES should include ${id}`);
  }

  // Exact alias '先知' (natures_prophet) ranks above substring '死亡先知' (death_prophet)
  const prophetResults = search('先知');
  assert.equal(prophetResults[0], 'natures_prophet');
  assert.ok(prophetResults.includes('death_prophet'));

  // Exact hero name ranks above prefix/substring matches
  assert.equal(search('lion')[0], 'lion');
  assert.equal(search('io')[0], 'io');
  assert.ok(scoreHeroMatch(heroes.natures_prophet, '先知') > scoreHeroMatch(heroes.death_prophet, '先知'));
});

test('learning catalog hero objects resolve canonical alias keys and match aliases', () => {
  assert.equal(learningHeroes.length, Object.keys(heroes).length);
  for (const lesson of learningHeroes) {
    const key = resolveHeroAliasKey(lesson);
    assert.ok(key && HERO_SEARCH_ALIASES[key], `learning hero ${lesson.en} should resolve`);
    assert.ok(getHeroAliases(lesson).length > 0, `learning hero ${lesson.en} should expose aliases`);
  }
  const byQuery = query => searchHeroes(learningHeroes, query).map(l => l.en);
  assert.deepEqual(byQuery('卡尔'), ['Invoker']);
  assert.deepEqual(byQuery('SF'), ['Shadow Fiend']);
  assert.ok(byQuery('兽').includes('Primal Beast'));
  assert.ok(byQuery('拍拍熊').includes('Ursa'));
  assert.ok(byQuery('蓝胖').includes('Ogre Magi'));
});

test('filterLessons matches learning heroes and their abilities by hero aliases', () => {
  const sfHeroes = filterLessons(learningCatalog.lessons, { kind: 'hero', search: 'SF' });
  assert.deepEqual(sfHeroes.map(l => l.en), ['Shadow Fiend']);

  const sfAbilities = filterLessons(learningCatalog.lessons, { kind: 'ability', search: 'SF' });
  assert.ok(sfAbilities.length > 0);
  assert.ok(sfAbilities.every(l => l.parent.startsWith('Shadow Fiend')));

  const kaerAll = filterLessons(learningCatalog.lessons, { kind: 'all', search: '卡尔' });
  assert.ok(kaerAll.some(l => l.kind === 'hero' && l.en === 'Invoker'));
  assert.ok(kaerAll.some(l => l.kind === 'ability' && l.parent.startsWith('Invoker')));

  const primal = filterLessons(learningCatalog.lessons, { kind: 'hero', search: '兽' });
  assert.ok(primal.some(l => l.en === 'Primal Beast'));

  const dk = filterLessons(learningCatalog.lessons, { kind: 'hero', search: 'DK' });
  assert.deepEqual(dk.map(l => l.en), ['Dragon Knight']);
});
