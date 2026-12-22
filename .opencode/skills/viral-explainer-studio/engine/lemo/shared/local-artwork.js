/* Project-local raster inputs. No URL fetching or executable artwork. */
(() => {
  let assets = new Map();

  async function load(entries) {
    const decoded = await Promise.all(Object.entries(entries).map(async ([id, {data, chromaKey}]) => {
      const image = new Image();
      image.src = data;
      await image.decode();
      if (!chromaKey) return [id, image];
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const rgba = pixels.data;
      for (let i = 0; i < rgba.length; i += 4) {
        const other = Math.max(rgba[i], rgba[i + 2]);
        const green = rgba[i + 1] - other;
        if (rgba[i + 1] > 100 && green > 42) {
          rgba[i + 3] *= Math.max(0, 1 - (green - 42) / 48);
          rgba[i + 1] = Math.min(rgba[i + 1], other + 20);
        }
      }
      ctx.putImageData(pixels, 0, 0);
      return [id, canvas];
    }));
    assets = new Map(decoded);
  }

  function place(ctx, image, x, y, w, h, cover = false) {
    const fit = cover ? Math.max : Math.min;
    const scale = fit(w / image.width, h / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
  }
  VES.localArtwork = {load, get: id => assets.get(id), place};
})();
