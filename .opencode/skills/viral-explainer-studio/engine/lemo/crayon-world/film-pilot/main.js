// Page contract: window.READY, window.render(t), window.DUR.
const M = await import('./tides.js');
await M.init();
window.DUR = M.DUR;
window.render = t => M.frame(t);
window.READY = true;
