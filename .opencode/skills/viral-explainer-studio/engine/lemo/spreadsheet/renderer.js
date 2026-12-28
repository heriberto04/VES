/* Fictional spreadsheet shell. Cells are wide (about 2.9:1), the formula
   bar types the line, Enter drops the computed result into the hero cell,
   and conditional formatting paints the inputs. Numeric results use a
   closed set of local operations; nothing is precomputed by the author. */
(() => {
  const operations = {
    SUM: values => values.reduce((a, b) => a + b, 0),
    AVERAGE: values => values.reduce((a, b) => a + b, 0) / values.length,
    MIN: values => Math.min(...values),
    MAX: values => Math.max(...values),
    COUNT: values => values.length,
  };
  const ink = '#232420', shell = '#e5e5df', ruled = '#d7d7d0';
  const fmt = v => String(Number(v.toPrecision(7)));
  const clamp = n => Math.max(0, Math.min(1, n));
  VES.registerStyle('lemo:spreadsheet', { draw(ctx, w, h, scene, t, progress) {
    const { functionName, values, label, cues: mCues } = scene.lemo;
    const u = Math.min(w, h), vertical = h > w;
    /* progress drives the beat; t (seconds) only blinks/marches. Fall back
       to scene duration so the formula can never divide by undefined. */
    const p = progress == null
      ? clamp(t / Math.max(1, Number(scene.durationSec) || 5)) : clamp(progress);
    const x = w * .035, y = h * .04, width = w * .93;
    const bottom = h * (vertical ? .815 : .87);
    const titleH = u * .062, toolH = u * .052, barH = u * .06;
    const footerH = u * .052, statusH = u * .042, rowHeader = u * .05;
    const gridY = y + titleH + toolH + barH;
    const gridH = bottom - gridY - footerH - statusH;
    const columns = vertical ? 3 : 4;
    const colW = (width - rowHeader) / columns;
    /* rows: header letters, INPUT/RESULT, values, merged label, breathing
       rows so cell proportions stay wide instead of stretching tall */
    const dataRows = values.length;
    const rows = Math.max(dataRows + 4, Math.round(gridH / (colW / 2.9)));
    const rowH = gridH / rows;
    const gridX = x + rowHeader;
    const formula = `=${functionName}(A2:A${dataRows + 1})`;
    /* reveals spread to 85%: formula types to .42, Enter at .46, then
       conditional fills/share bars sweep row by row, last done at .85.
       m.cues (parallel beat fractions) overrides a row's start. */
    const typed = clamp((p - .04) / .38);
    const entered = p >= .46;
    const rowPhase = i => {
      const cue = Array.isArray(mCues) && typeof mCues[i] === 'number'
        ? clamp(mCues[i]) : null;
      if (cue != null) return clamp((p - cue) / .15);
      const start = dataRows === 1 ? .5
        : .5 + (.85 - .15 - .5) * i / (dataRows - 1);
      return clamp((p - start) / .15);
    };
    const ease = v => v * v * (3 - 2 * v);
    /* idle cursor tour: inputs in order, then the result cell, looping
       in real seconds; segment = dwell, then glide to the next cell */
    const tourLen = dataRows + 1;
    const tourPos = (t / .85) % tourLen;
    const tourIdx = Math.floor(tourPos);
    const tourFrac = tourPos - tourIdx;
    const tourNext = (tourIdx + 1) % tourLen;
    const glide = ease(clamp((tourFrac - .38) / .62));
    const result = operations[functionName](values);
    const lo = Math.min(...values), hi = Math.max(...values);
    const total = values.reduce((a, b) => a + Math.abs(b), 0) || 1;
    /* shell fills the frame above the caption zone */
    ctx.fillStyle = '#a9adb0'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = shell; ctx.fillRect(x, y, width, bottom - y);
    ctx.strokeStyle = '#8f9296'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, width, bottom - y);
    /* title bar */
    ctx.fillStyle = '#353f4c'; ctx.fillRect(x, y, width, titleH);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.font = `600 ${u * .03}px sans-serif`;
    ctx.fillText(scene.title, x + u * .022, y + titleH * .67, width * .88);
    /* generic toolbar: text-style letters, alignment lines, fill swatches */
    const toolY = y + titleH;
    ctx.fillStyle = '#efeee8'; ctx.fillRect(x, toolY, width, toolH);
    ctx.strokeStyle = ruled; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, toolY + toolH); ctx.lineTo(x + width, toolY + toolH); ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center';
    ctx.font = `800 ${u * .026}px Georgia, serif`;
    ctx.fillText('B', x + u * .04, toolY + toolH * .68);
    ctx.font = `italic 600 ${u * .026}px Georgia, serif`;
    ctx.fillText('I', x + u * .085, toolY + toolH * .68);
    ctx.font = `600 ${u * .026}px Georgia, serif`;
    ctx.fillText('U', x + u * .13, toolY + toolH * .68);
    ctx.strokeStyle = '#9a9a92';
    for (let g = 0; g < 3; g++) {
      const gx = x + u * (.19 + g * .075);
      for (let ln = 0; ln < 3; ln++) {
        const lw = u * .045 * (g === 1 ? 1 - ln * .22 : g === 2 ? .55 + ln * .22 : 1);
        const lx = g === 2 ? gx + u * .045 - lw : gx;
        ctx.beginPath();
        ctx.moveTo(lx, toolY + toolH * (.32 + ln * .2));
        ctx.lineTo(lx + lw, toolY + toolH * (.32 + ln * .2)); ctx.stroke();
      }
    }
    ['#b8f25a', '#ffb21f', '#a4bddd', '#e8382d'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + u * (.44 + i * .055), toolY + toolH * .26, u * .04, toolH * .48);
      ctx.strokeStyle = 'rgba(35,36,32,.35)';
      ctx.strokeRect(x + u * (.44 + i * .055), toolY + toolH * .26, u * .04, toolH * .48);
    });
    ctx.fillStyle = '#6a6a62'; ctx.font = `600 ${u * .022}px monospace`; ctx.textAlign = 'right';
    ctx.fillText('100%', x + width - u * .025, toolY + toolH * .67);
    /* name box + formula bar */
    const barY = toolY + toolH;
    ctx.fillStyle = '#fff'; ctx.fillRect(x, barY, width, barH);
    ctx.strokeStyle = ruled;
    ctx.strokeRect(x, barY, width, barH);
    ctx.beginPath(); ctx.moveTo(gridX, barY); ctx.lineTo(gridX, barY + barH); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = `600 ${u * .026}px monospace`; ctx.textAlign = 'center';
    const cursorCell = glide > .5 ? tourNext : tourIdx;
    ctx.fillText(entered && cursorCell < dataRows ? `A${cursorCell + 2}` : 'B2',
      x + rowHeader / 2, barY + barH * .67, rowHeader * .92);
    ctx.textAlign = 'left';
    const visible = formula.slice(0, Math.ceil(typed * formula.length));
    /* formula in ink, referenced range in the reference-box hue */
    ctx.font = `600 ${u * .03}px monospace`;
    let fx = gridX + u * .02;
    ctx.fillStyle = '#8a8a80'; ctx.fillText('fx', fx, barY + barH * .67);
    fx += ctx.measureText('fx  ').width;
    const rangeAt = visible.indexOf('(');
    if (rangeAt >= 0) {
      ctx.fillStyle = ink;
      ctx.fillText(visible.slice(0, rangeAt + 1), fx, barY + barH * .67);
      fx += ctx.measureText(visible.slice(0, rangeAt + 1)).width;
      ctx.fillStyle = '#2a5f9e';
      ctx.fillText(visible.slice(rangeAt + 1), fx, barY + barH * .67);
      fx += ctx.measureText(visible.slice(rangeAt + 1)).width;
    } else {
      ctx.fillStyle = ink; ctx.fillText(visible, fx, barY + barH * .67);
      fx += ctx.measureText(visible).width;
    }
    if (!entered && Math.floor(t * 4) % 2 === 0) {
      ctx.fillStyle = ink; ctx.fillRect(fx + 2, barY + barH * .24, 2.5, barH * .52);
    }
    /* grid */
    ctx.save();
    ctx.beginPath(); ctx.rect(x, gridY, width, gridH); ctx.clip();
    ctx.fillStyle = '#fff'; ctx.fillRect(x, gridY, width, gridH);
    ctx.fillStyle = shell;
    ctx.fillRect(x, gridY, rowHeader, gridH);
    ctx.fillRect(gridX, gridY, width - rowHeader, rowH);
    const sx = gridX + colW, sy = gridY + rowH * 2;
    /* conditional fills sweep down the inputs after Enter; colour is a
       value scale (low sky, mid amber, high lime; negative red) */
    const scaleColor = v => {
      if (v < 0) return '#f2b8ae';
      const f = hi === lo ? .5 : (v - lo) / (hi - lo);
      return f < .34 ? '#c9dcf2' : f < .67 ? '#ffe1a8' : '#cdeea6';
    };
    values.forEach((value, i) => {
      const phase = entered ? rowPhase(i) : 0;
      if (phase > 0) {
        /* conditional fill sweeps across the cell as its row lands */
        ctx.save(); ctx.globalAlpha = .35 + .65 * phase;
        ctx.fillStyle = scaleColor(value);
        ctx.fillRect(gridX, gridY + (i + 2) * rowH, colW * ease(phase), rowH);
        ctx.restore();
        /* in-cell share bar in column C, growing with the row, then a
           light band shimmers along it for the rest of the beat */
        const share = Math.abs(value) / Math.max(...values.map(v => Math.abs(v)), 1);
        const barX = gridX + colW * 2 + u * .014;
        const barY2 = gridY + (i + 2) * rowH + rowH * .3;
        const barW = Math.max(u * .012, (colW - u * .115) * share) * ease(phase);
        ctx.fillStyle = 'rgba(42,95,158,.75)';
        ctx.fillRect(barX, barY2, barW, rowH * .4);
        if (phase >= 1 && barW > u * .03) {
          ctx.save();
          ctx.beginPath(); ctx.rect(barX, barY2, barW, rowH * .4); ctx.clip();
          const shX = barX - u * .05 + ((t * .45 + i * .19) % 1) * (barW + u * .1);
          const shimmer = ctx.createLinearGradient(shX - u * .035, 0, shX + u * .035, 0);
          shimmer.addColorStop(0, 'rgba(255,255,255,0)');
          shimmer.addColorStop(.5, 'rgba(255,255,255,.75)');
          shimmer.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = shimmer;
          ctx.fillRect(shX - u * .035, barY2, u * .07, rowH * .4);
          ctx.restore();
        }
      }
    });
    if (entered) {
      /* result fill breathes so the hero cell never sits dead */
      ctx.fillStyle = `rgba(150,214,110,${.72 + .28 * (.5 + .5 * Math.sin(t * 2.4))})`;
      ctx.fillRect(sx, sy, colW, rowH);
    }
    /* merged label row under the data */
    const labelRow = dataRows + 2;
    ctx.fillStyle = '#f4f1e4';
    ctx.fillRect(gridX, gridY + labelRow * rowH, colW * Math.min(3, columns), rowH);
    /* grid lines over fills: shared edges, no seams */
    ctx.strokeStyle = ruled; ctx.lineWidth = Math.max(1, u * .0012);
    for (let c = 0; c <= columns; c++) {
      ctx.beginPath(); ctx.moveTo(gridX + c * colW, gridY); ctx.lineTo(gridX + c * colW, gridY + gridH); ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(x, gridY + r * rowH); ctx.lineTo(x + width, gridY + r * rowH); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x, gridY); ctx.lineTo(x, gridY + gridH); ctx.stroke();
    /* headers centred in their cells */
    ctx.fillStyle = ink; ctx.textAlign = 'center';
    ctx.font = `600 ${Math.min(rowH * .52, u * .026)}px monospace`;
    for (let c = 0; c < columns; c++)
      ctx.fillText(String.fromCharCode(65 + c), gridX + (c + .5) * colW, gridY + rowH * .68);
    ctx.font = `${Math.min(rowH * .48, u * .023)}px monospace`;
    for (let r = 1; r < rows; r++)
      ctx.fillText(String(r), x + rowHeader / 2, gridY + (r + .5) * rowH + rowH * .17, rowHeader * .92);
    /* column heads */
    ctx.textAlign = 'left';
    ctx.font = `700 ${Math.min(rowH * .52, u * .027)}px monospace`;
    ctx.fillText('INPUT', gridX + u * .016, gridY + rowH * 1.68, colW - u * .03);
    ctx.fillText('RESULT', sx + u * .016, gridY + rowH * 1.68, colW - u * .03);
    if (columns >= 3) ctx.fillText('SHARE', gridX + colW * 2 + u * .016, gridY + rowH * 1.68, colW - u * .03);
    if (columns >= 4) ctx.fillText('RANK', gridX + colW * 3 + u * .016, gridY + rowH * 1.68, colW - u * .03);
    /* values right-aligned with padding, share % beside its bar */
    ctx.textAlign = 'right';
    ctx.font = `600 ${Math.min(rowH * .55, u * .03)}px monospace`;
    values.forEach((value, i) => {
      const cy = gridY + (i + 2) * rowH;
      ctx.fillStyle = ink;
      ctx.fillText(fmt(value), gridX + colW - u * .018, cy + rowH * .68, colW - u * .032);
      const phase = entered ? rowPhase(i) : 0;
      if (phase > 0 && columns >= 3) {
        ctx.save(); ctx.globalAlpha = phase;
        ctx.font = `600 ${Math.min(rowH * .44, u * .024)}px monospace`;
        ctx.fillText(`${Math.round(Math.abs(value) / total * 100)}%`,
          gridX + colW * 3 - u * .014, cy + rowH * .66, u * .07);
        ctx.restore();
        ctx.font = `600 ${Math.min(rowH * .55, u * .03)}px monospace`;
      }
      if (phase > 0 && columns >= 4) {
        const rank = 1 + values.filter(v => v > value).length;
        ctx.save(); ctx.globalAlpha = phase;
        ctx.textAlign = 'left';
        ctx.fillText(`#${rank}`, gridX + colW * 3 + u * .016, cy + rowH * .68, colW - u * .03);
        ctx.textAlign = 'right';
        ctx.restore();
      }
    });
    /* merged label text */
    ctx.textAlign = 'left'; ctx.fillStyle = '#55554c';
    ctx.font = `italic 600 ${Math.min(rowH * .5, u * .026)}px Georgia, serif`;
    ctx.fillText(label, gridX + u * .016, gridY + (labelRow + .68) * rowH,
      colW * Math.min(3, columns) - u * .03);
    /* reference box around the input range, in the formula's hue */
    if (typed > .55) {
      ctx.strokeStyle = '#2a5f9e'; ctx.lineWidth = Math.max(1.8, u * .0032);
      ctx.strokeRect(gridX + 1.5, gridY + rowH * 2 + 1.5, colW - 3, rowH * dataRows - 3);
    }
    /* hero result cell: thick border, marching ants, fill handle, pop */
    if (entered) {
      const pop = 1 + Math.max(0, .3 - (p - .46) * 2.2) * .5;
      ctx.save();
      ctx.translate(sx + colW / 2, sy + rowH / 2); ctx.scale(pop, pop);
      ctx.translate(-(sx + colW / 2), -(sy + rowH / 2));
      ctx.fillStyle = ink; ctx.textAlign = 'right';
      ctx.font = `800 ${Math.min(rowH * .62, u * .036)}px monospace`;
      ctx.fillText(fmt(result), sx + colW - u * .018, sy + rowH * .7, colW - u * .032);
      ctx.restore();
    }
    ctx.strokeStyle = '#224837'; ctx.lineWidth = Math.max(2.2, u * .0038);
    ctx.strokeRect(sx + 1.5, sy + 1.5, colW - 3, rowH - 3);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1.2, u * .002);
    ctx.setLineDash([u * .013, u * .01]); ctx.lineDashOffset = -t * u * .035;
    ctx.strokeRect(sx + 1.5, sy + 1.5, colW - 3, rowH - 3);
    ctx.setLineDash([]);
    ctx.fillStyle = '#224837';
    ctx.fillRect(sx + colW - u * .007, sy + rowH - u * .007, u * .014, u * .014);
    /* visited-cell highlight travels with the cursor tour */
    const cellRect = idx => idx < dataRows
      ? [gridX, gridY + (idx + 2) * rowH] : [sx, sy];
    if (entered) {
      const [hx, hy] = cellRect(cursorCell);
      ctx.save();
      ctx.globalAlpha = .16 + .1 * Math.sin(t * 4);
      ctx.fillStyle = '#2a5f9e'; ctx.fillRect(hx, hy, colW, rowH);
      ctx.globalAlpha = .9;
      ctx.strokeStyle = '#2a5f9e'; ctx.lineWidth = Math.max(2, u * .0034);
      ctx.strokeRect(hx + 1.5, hy + 1.5, colW - 3, rowH - 3);
      ctx.restore();
    }
    ctx.restore();
    /* mouse cursor: hovers the formula while typing, then tours the
       input cells and result, gliding between dwells (inside the sheet,
       clear of the caption zone below it) */
    const waypoint = idx => {
      const [cx0, cy0] = cellRect(idx);
      return [cx0 + colW * .62, cy0 + rowH * .58];
    };
    let cursorX, cursorY;
    if (!entered) {
      cursorX = fx + u * .035 + Math.sin(t * 2.2) * u * .006;
      cursorY = barY + barH * .72 + Math.cos(t * 2.7) * u * .005;
    } else {
      const [ax, ay] = waypoint(tourIdx), [bx2, by2] = waypoint(tourNext);
      cursorX = ax + (bx2 - ax) * glide;
      cursorY = ay + (by2 - ay) * glide
        - Math.sin(glide * Math.PI) * rowH * .35
        + Math.sin(t * 3.1) * u * .003;
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = u * .008;
    ctx.shadowOffsetY = u * .004;
    const cs = u * .034;
    ctx.beginPath();
    ctx.moveTo(cursorX, cursorY);
    ctx.lineTo(cursorX, cursorY + cs);
    ctx.lineTo(cursorX + cs * .34, cursorY + cs * .76);
    ctx.lineTo(cursorX + cs * .52, cursorY + cs * 1.08);
    ctx.lineTo(cursorX + cs * .68, cursorY + cs);
    ctx.lineTo(cursorX + cs * .5, cursorY + cs * .68);
    ctx.lineTo(cursorX + cs * .82, cursorY + cs * .68);
    ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, u * .0024);
    ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    /* sheet tab + status bar */
    const footY = bottom - footerH - statusH;
    ctx.fillStyle = '#cfcfc8'; ctx.fillRect(x, footY, width, footerH);
    ctx.fillStyle = '#fff';
    const tabW = Math.min(width * .4, u * .3);
    ctx.fillRect(x + u * .014, footY, tabW, footerH);
    ctx.strokeStyle = ruled; ctx.lineWidth = 1;
    ctx.strokeRect(x + u * .014, footY, tabW, footerH);
    ctx.fillStyle = ink; ctx.textAlign = 'left';
    ctx.font = `600 ${u * .024}px sans-serif`;
    ctx.fillText('Sheet 1', x + u * .032, footY + footerH * .66, tabW - u * .04);
    ctx.fillStyle = '#e9e8e2'; ctx.fillRect(x, bottom - statusH, width, statusH);
    ctx.fillStyle = '#55554c'; ctx.font = `600 ${u * .023}px monospace`;
    ctx.fillText(entered ? `${functionName}  =  ${fmt(result)}` : 'Ready',
      x + u * .022, bottom - statusH * .32, width * .6);
    ctx.textAlign = 'right';
    ctx.fillText(`n = ${dataRows}`, x + width - u * .025, bottom - statusH * .32);
    /* live-status dot pulses in the status bar */
    ctx.fillStyle = `rgba(34,140,70,${.55 + .45 * (.5 + .5 * Math.sin(t * 3.4))})`;
    ctx.beginPath();
    ctx.arc(x + width - u * .085, bottom - statusH * .42,
      u * .009 * (1 + .25 * Math.sin(t * 3.4)), 0, Math.PI * 2);
    ctx.fill();
  }});
})();
