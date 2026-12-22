/* Bounded polyline playback for the board media, in normalized board coordinates. */
(() => {
  const plans = new WeakMap();
  function plan(strokes) {
    if (!plans.has(strokes)) {
      let duration = 0;
      const steps = strokes.map(({points, ink, weight}) => {
        const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
        const length = lengths.reduce((total, part) => total + part, 0);
        const from = duration;
        duration += length + 3;
        return {points, ink, weight, lengths, length, from};
      });
      plans.set(strokes, {steps, duration});
    }
    return plans.get(strokes);
  }

  function draw(ctx, strokes, x, y, w, h, progress, palette, chalk = false) {
    const {steps, duration} = plan(strokes);
    const time = progress * duration;
    const unit = Math.min(w,h) / 100;
    const point = ([px, py]) => [x + px * w / 100, y + py * h / 100];
    const marks = [];
    let nib;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const step of steps) {
      if (time <= step.from) break;
      const u = Math.min(1,(time - step.from) / step.length);
      let left = (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI) * .64) * step.length;
      const first = point(step.points[0]);
      let last = first;
      ctx.beginPath();
      ctx.moveTo(...first);
      for (const [i, length] of step.lengths.entries()) {
        const target = point(step.points[i + 1]);
        if (length > left) {
          last = [last[0] + (target[0] - last[0]) * left / length,
                  last[1] + (target[1] - last[1]) * left / length];
          ctx.lineTo(...last);
          break;
        }
        ctx.lineTo(...target);
        last = target;
        left -= length;
      }
      ctx.strokeStyle = palette[step.ink];
      ctx.lineWidth = unit * step.weight;
      ctx.globalAlpha = chalk ? .83 : .94;
      ctx.stroke();
      if (chalk) {
        marks.push([last, step.ink, step.weight]);
        ctx.lineWidth *= 1.35;
        ctx.globalAlpha = .13;
        ctx.stroke();
      } else if (u < 1) {
        nib = {x:last[0],y:last[1],color:palette[step.ink]};
      }
    }
    if (chalk) {
      ctx.globalAlpha = .35;
      for (const [[px,py], color, weight] of marks) {
        ctx.fillStyle = palette[color];
        for (let i = 1; i <= 4; i++) {
          ctx.fillRect(px + Math.sin(i * 9) * weight * unit, py + Math.cos(i * 9) * weight * unit,
            unit * .14, unit * .14);
        }
      }
    }
    ctx.restore();
    return nib;
  }
  VES.boardInk = {draw};
})();
