import fs from 'node:fs';
import path from 'node:path';

/** Exercise advertised queries and the empty selection dock in the real UI. */
export async function runHeroSearchSmoke({ mainWindow, outputDirectory }) {
  const result = await mainWindow.webContents.executeJavaScript(`(async () => {
    const get = id => document.getElementById(id);
    get('hero-badge').click();
    get('tab-hero-list').click();
    const input = get('hero-search-input');
    const dock = get('hero-selection-dock');
    const search = query => {
      input.value = query; input.dispatchEvent(new Event('input', { bubbles: true }));
      return [...get('heroes-grid').querySelectorAll('.hero-card')].map(card => card.dataset.heroId);
    };
    const examples = [['卡尔', 'invoker'], ['SF', 'shadow_fiend'], ['白牛', 'spirit_breaker'],
      ['蓝猫', 'storm_spirit'], ['AM', 'anti_mage'], ['kaer', 'invoker'],
      ['拍拍熊', 'ursa'], ['蓝胖', 'ogre_magi'], ['兽', 'primal_beast'], ['DK', 'dragon_knight']];
    for (const [query, expected] of examples) {
      const matches = search(query);
      if (!matches.length || matches[0] !== expected) throw new Error('Hero search failed: ' + query);
      if (dock.hidden || getComputedStyle(dock).display === 'none') throw new Error('Matching hero has no selection dock');
    }
    if (search('unknown-hero-xyz').length) throw new Error('Empty query unexpectedly matched');
    if (!dock.hidden || getComputedStyle(dock).display !== 'none') throw new Error('Empty search retained an actionable hero');
    // Filter conflict recovery: Str filter + Invoker search -> reset button restores match
    document.querySelector('#attr-filter-tabs .attr-pill[data-attr="str"]').click();
    if (search('卡尔').length !== 0) throw new Error('Attribute filter did not exclude Invoker');
    const resetBtn = get('heroes-grid').querySelector('.hero-search-reset-btn');
    if (!resetBtn) throw new Error('Missing filter reset button when filter hides matches');
    resetBtn.click();
    if (get('heroes-grid').querySelectorAll('.hero-card')[0]?.dataset.heroId !== 'invoker') throw new Error('Reset filter did not restore Invoker');
    // Escape clears search before closing modal
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (input.value !== '' || get('hero-modal').classList.contains('hidden')) throw new Error('Escape should clear search before closing modal');
    if (get('heroes-grid').querySelectorAll('.hero-card').length !== 127 || dock.hidden) throw new Error('Clear search did not restore gallery');
    search('SF');
    await new Promise(resolve => setTimeout(resolve, 100));
    return { examples: examples.length, emptyDockHidden: true, filterResetRecovery: true, escapeClearsFirst: true, clearRestoresGallery: true };
  })()`);
  fs.writeFileSync(path.join(outputDirectory, 'hero-search.png'), (await mainWindow.webContents.capturePage()).toPNG());
  await mainWindow.webContents.executeJavaScript("document.getElementById('btn-clear-search').click(); document.getElementById('btn-close-modal').click();");
  return result;
}
