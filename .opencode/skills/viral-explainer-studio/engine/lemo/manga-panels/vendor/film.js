import { createIllustrationFilm } from '/shared/illustrated.js';
import { makeGrain, grain, TX } from './kit.js';

export function createFilm(scenes) {
  const film = createIllustrationFilm('manga-panels', scenes);
  return {
    async init() {
      await film.init();
      makeGrain();
    },
    frame(t) {
      TX.length = 0;
      film.frame(t);
      grain();
    },
    texts: () => TX
  };
}
