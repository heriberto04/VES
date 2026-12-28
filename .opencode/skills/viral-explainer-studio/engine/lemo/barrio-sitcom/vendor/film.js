let ctx;
const ink = '#19171a';
function paint(fill, stroke = ink, width = 2.15) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function path(d, fill, stroke = ink, width = 2.15) {
  const shape = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(shape);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  }
}
function oval(x, y, rx, ry, fill, stroke = ink, width = 2.15, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  paint(fill, stroke, width);
}
function rect(x, y, w, h, fill, stroke = ink, r = 0, width = 2.15) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  paint(fill, stroke, width);
}
function transform(x, y, scale, fn, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  fn();
  ctx.restore();
}
const outfits = [
  { hair: '#777671', skin: '#eeb073', top: '#813941', bottom: '#79323c', lip: '#a34436', shoe: '#bd453f' },
  { hair: '#252123', skin: '#da9258', top: '#536d8f', bottom: '#544d38', lip: '#833831', shoe: '#553124' },
  { hair: '#241b20', skin: '#bf714a', top: '#c398bd', bottom: '#713442', lip: '#9c3a42', shoe: '#eee4d9' },
];
function eye(x, y, r, gaze, lid, skin, lashes) {
  transform(x, y, r / 20, () => {
    oval(0, 0, 20, 20, '#fffdf9', ink, 1.8);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, 2 * Math.PI);
    ctx.clip();
    oval(gaze, 3, 3.65, 3.65, ink, null);
    rect(-22, -22, 44, 22 + lid, skin, null);
    path('M-21 ' + lid + 'L21 ' + lid, null, ink, 1.85);
    ctx.restore();
    if (lashes) path('M-18 -5Q-24 -4 -27 -9M-19 -3L-26 -2', null, ink, 1.8);
  });
}
function head(actor, t, talking) {
  const { skin, hair, lip, id } = actor;
  const nod = Math.sin(t * 2.5 + id) * 0.024;
  const lid = (t + 0.65 * id + 0.38) % 3.1 < 0.1 ? 18 : talking ? -8 : 0;
  const gaze = 10 + Math.sin(t * 1.6 + id) * 1.8;
  transform(
    0,
    id === 1 ? -4 : id === 0 ? 30 : 23,
    1,
    () => {
      if (id === 0) {
        path('M-45 -65Q-113 -70 -87 -127Q-85 -179 -35 -189Q35 -202 56 -166L65 -123L48 -88L-31 -55Z', hair);
        path(
          'M-54 -129Q-46 -182 9 -179Q60 -181 62 -136L60 -98Q55 -84 69 -67Q75 -53 45 -32Q27 -15 14 -22L-19 -40L-42 -53L-62 -97Z',
          skin,
          null,
        );
        path(
          'M-54 -129Q-46 -182 9 -179Q60 -181 62 -136L60 -98Q55 -84 69 -67Q75 -53 45 -32Q27 -15 14 -22L5 -27M-24 -41L-42 -53L-62 -97',
          null,
        );
        path(
          'M-41 -53Q-71 -60 -88 -95Q-114 -163 -51 -186Q-7 -207 32 -185Q5 -176 -2 -150Q-15 -124 -29 -109L-26 -65Z',
          hair,
        );
        path(
          'M-65 -117Q-63 -79 -31 -63M-42 -161Q-24 -187 6 -187M-74 -146Q-83 -133 -77 -109',
          null,
          '#3d3940',
          1.7,
        );
      } else if (id === 1) {
        oval(-91, -70, 39, 29, hair);
        path(
          'M-75 -92Q-78 -154 -10 -168Q60 -173 67 -117L78 -90Q110 -54 76 -18Q50 12 2 2Q-63 -5 -77 -53Z',
          skin,
          null,
        );
        path(
          'M-75 -92Q-78 -154 -10 -168Q60 -173 67 -117L78 -90Q110 -54 76 -18Q50 12 2 2M-36 -7Q-63 -15 -77 -53',
          null,
        );
        path('M-73 -61Q-93 -125 -57 -154Q-22 -189 25 -165Q-7 -158 -23 -127L-25 -108L-41 -106L-46 -63Z', hair);
        path('M-36 -26Q-21 -13 1 -10M31 -18Q44 -11 56 -15', null, ink, 1.8);
      } else {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          oval(-53 + Math.cos(a) * 35, -169 + Math.sin(a) * 33, 25, 26, hair);
        }
        oval(-53, -165, 48, 46, hair, null);
        path(
          'M-31 -156Q-68 -133 -62 -72Q-51 -31 -21 -25Q-8 -21 10 -23Q38 -24 58 -58L54 -107Q42 -161 -31 -156Z',
          skin,
          null,
        );
        path('M-23 -26Q-51 -31 -62 -72Q-68 -133 -31 -156Q42 -161 54 -107L58 -58Q38 -24 15 -23', null);
        path(
          'M-59 -65Q-97 -121 -60 -155Q-20 -186 24 -157Q48 -141 48 -128Q11 -140 -13 -129L-38 -140L-37 -85Z',
          hair,
        );
        path('M-33 -160Q-13 -174 -4 -157', null, '#e4bc47', 7);
      }
      const ox = id === 0 ? 7 : id === 1 ? 14 : 0;
      const oy = id === 0 ? -112 : id === 1 ? -110 : -91;
      const r = id === 1 ? 19 : 18;
      eye(ox, oy, r, gaze, lid, skin, id !== 1);
      eye(ox + 37, oy - 4, r * 0.96, gaze, lid, skin, id !== 1);
      path(
        'M' + (ox - 14) + ' ' + (oy - 29) + 'q14 -8 26 -1M' + (ox + 26) + ' ' + (oy - 34) + 'q14 -8 25 -2',
        null,
        ink,
        2,
      );
      if (id === 0) path('M31 -105Q42 -87 76 -81Q91 -78 79 -70Q67 -62 46 -67', skin);
      if (id === 1) path('M34 -106Q66 -95 72 -78Q79 -63 57 -62Q36 -60 26 -73', skin);
      if (id === 2) path('M20 -87Q25 -76 33 -70Q42 -61 20 -59', skin);
      if (actor.glasses) {
        path('M' + (ox - 19) + ' ' + (oy - 7) + 'L' + (ox - 48) + ' ' + (oy - 5), null, ink, 2.3);
        oval(ox, oy, r + 3, r + 3, null, ink, 2.8);
        oval(ox + 37, oy - 4, r + 2, r + 2, null, ink, 2.8);
      }
      const earX = id === 0 ? -35 : -50;
      const earY = id === 0 ? -83 : id === 1 ? -81 : -64;
      transform(earX, earY, 1, () => {
        path('M9 -9Q-8 -23 -14 -6Q-15 10 3 12', skin);
        path('M-6 -5Q5 -7 1 4', null, ink, 1.5);
        if (id === 0) oval(-6, 19, 8, 12, null, '#e4b447', 5);
        if (id === 2) oval(-6, 12, 6, 6, '#f7d15a', ink, 1.6);
      });
      const mouthX = id === 0 ? 36 : id === 1 ? 49 : 18;
      const mouthY = id === 0 ? -53 : id === 1 ? -45 : -43;
      transform(
        mouthX,
        mouthY,
        1,
        () => {
          if (talking) {
            const q = 10 + 7 * Math.sin(14 * t);
            path(
              'M-18 -3Q-5 -8 14 -3Q17 ' + q + ' 1 ' + (q + 3) + 'Q-14 ' + (q + 1) + ' -18 -3Z',
              '#2b1921',
              ink,
              1.5,
            );
            path(
              'M-10 ' + (q - 2) + 'Q-3 ' + (q - 7) + ' 6 ' + q + 'Q-1 ' + (q + 4) + ' -10 ' + (q - 2) + 'Z',
              '#e67873',
              null,
            );
          } else {
            path('M-19 0Q-9 -1 -3 -4Q4 -4 13 -1Q22 0 17 3Q6 11 -6 5Z', id === 1 ? skin : lip, ink, 1.6);
            path('M-20 -1Q-4 3 17 1', null, ink, 1.7);
          }
        },
        0.02,
      );
    },
    nod,
  );
}
function shoe(x, y, style, scale = 1) {
  transform(x, y, scale, () => {
    if (style === 1) {
      path('M-37 -22Q-44 -4 -40 11Q-29 23 12 21L59 20Q86 17 79 0Q67 -17 41 -17L22 -24Z', '#4b2c21');
      path('M-40 10Q-9 19 38 14Q66 14 79 9L76 17Q55 24 -21 22L-40 18Z', '#33221c');
      path('M-4 -7Q22 -18 39 -11L49 -4Q22 7 -8 3Z', '#6e4033', ink, 1.7);
      path('M36 -11Q48 -5 48 3', null, ink, 1.4);
    } else {
      const leather = style === 0 ? '#bc3a34' : '#f9f5ea';
      path('M-29 -22Q-34 -10 -31 11Q-28 20 -7 18L59 18Q72 15 67 2Q55 -11 32 -11L16 -22Z', leather);
      path('M-31 10Q1 14 35 12Q59 12 68 8L64 17Q43 22 -25 20L-32 17Z', '#fcf8ef', ink, 1.9);
      path('M36 12Q35 -3 52 -7Q68 -5 68 9Z', '#f5f2e6');
      path('M6 -13L22 -6M15 -15L29 -8M24 -17L35 -10', null, style === 0 ? '#ffecea' : ink, 3.4);
      path('M-21 -7Q-10 -1 -4 1', null, ink, 1.6);
    }
  });
}
function legs(actor) {
  const { bottom, skin, top, id } = actor;
  if (id === 0) {
    shoe(30, 461, 0, 0.9);
    path('M-6 403L-7 446Q10 456 29 439L31 407Z', skin);
    path(
      'M-16 211Q43 201 62 229Q68 285 57 320L50 347L42 422L-15 426Q-17 397 -9 349L-7 316Q-18 270 -16 211Z',
      bottom,
    );
    path('M-15 414Q13 420 43 411L43 431Q16 442 -16 433Z', top);
    path('M37 317L49 326M25 321L42 332', null, ink, 1.5);
    shoe(-53, 468, 0, 1);
    path('M-66 413L-66 454L-38 459L-32 423Z', skin);
    path(
      'M-65 209Q-77 268 -66 325L-73 358Q-75 381 -69 432L-20 434Q-15 401 -19 374Q-19 347 -8 331Q7 289 5 233L-18 209Z',
      bottom,
    );
    path('M-71 417Q-36 423 -19 418L-19 439Q-45 444 -71 438Z', top);
    path('M-53 327Q-25 334 -16 327M-40 337L-26 342M-43 258Q-40 285 -45 306', null, ink, 1.6);
    path('M-46 214Q-34 244 3 248Q20 248 29 219', bottom);
  } else if (id === 1) {
    shoe(53, 459, 1, 1.05);
    path(
      'M-31 225Q28 194 111 218Q120 277 112 306Q96 347 94 373L97 435Q67 453 15 444Q6 424 11 391L8 346Q6 304 -31 225Z',
      bottom,
    );
    path('M12 419Q17 445 48 439M62 433L81 432M55 320Q81 314 90 300', null, ink, 1.6);
    shoe(-77, 466, 1, 1.12);
    path(
      'M-110 225Q-132 284 -103 339Q-107 379 -110 410L-101 453Q-55 464 -9 448L-19 394L-11 345Q-2 307 10 288L13 230Z',
      bottom,
    );
    path('M-101 424Q-77 444 -38 433M-83 427Q-61 433 -49 429M-75 266Q-52 284 -35 275', null, ink, 1.7);
    path('M-109 230L-61 252Q-12 277 96 229L110 236L23 300L5 319L-8 310L-57 288Z', bottom, null);
    path('M15 258Q14 287 -8 306L-24 318', null, ink, 1.7);
  } else {
    shoe(51, 458, 2, 0.95);
    path('M-4 209L64 218Q78 272 63 306L58 325L92 437Q62 455 16 449L2 353Q-1 297 -17 261Z', bottom);
    path('M55 329Q39 350 36 355M52 335L42 358', null, ink, 1.4);
    shoe(-57, 467, 2, 1);
    path('M-67 207Q-95 260 -64 319L-74 344L-87 451Q-49 462 -12 453L-7 396Q-1 351 3 320L16 228Z', bottom);
    path('M-64 322Q-41 345 -22 335M-56 337L-42 345M-71 441Q-49 447 -19 443', null, ink, 1.6);
    path('M-38 205L30 207L11 294L-6 318L-34 288Z', bottom, null);
    path('M-6 317L9 285L27 266', null, ink, 1.8);
  }
}
function body(actor) {
  const { skin, top, id } = actor;
  const fat = id === 1;
  legs(actor);
  if (fat) {
    path('M-40 -40L-33 8L13 31L37 4L39 -30Z', skin);
  } else {
    path('M-31 -43Q-24 -21 -24 8L-3 32Q15 29 21 7L15 -44Z', skin);
  }
  if (fat) {
    path(
      'M-75 4Q-129 28 -148 97Q-151 138 -145 183Q-148 238 -103 251Q-8 267 114 246Q154 239 149 186Q147 76 116 38Q84 5 45 0L14 28L-36 -7Z',
      top,
    );
    path('M-113 245Q-13 275 116 245L109 259Q3 281 -112 260Z', '#45332c');
    rect(-9, 252, 42, 21, '#c4b3a0', ink, 4);
    path('M-32 1L13 28L-36 55L-68 10Z M15 28L50 1L70 19L46 54Z', top);
    path('M15 28Q31 95 20 243M-65 234Q-39 245 -18 242M94 235Q77 237 68 242', null, ink, 1.8);
    for (let n = 0; n < 4; n++) oval(24, 67 + n * 48, 3, 3, '#f5d2a0', ink, 1.6);
    rect(59, 93, 50, 47, top, ink, 8);
    path('M59 103L109 103', null, ink, 1.7);
  } else if (id === 0) {
    path(
      'M-25 -2Q-62 3 -76 39Q-73 110 -53 159L-71 225L-57 246L52 249Q70 238 59 209L52 157Q62 132 79 108Q91 86 70 60Q66 22 22 2L12 16Z',
      top,
    );
    path('M-28 -4Q-13 20 29 31L3 48L-48 9Z M26 -2L44 17L51 45L29 31Z', top);
    path('M29 31Q50 114 28 165L33 216M-43 138Q-16 146 2 149M38 138L47 140', null, ink, 1.8);
    path('M-21 70L20 67L24 101Q11 115 -17 107Z', top);
    path('M-21 80L21 77', null, ink, 1.6);
    path('M60 64L73 66L80 95Q77 103 63 101Z', top);
    path('M61 74L76 76', null, ink, 1.5);
    path('M-62 210Q5 225 59 208L62 224Q6 239 -65 225Z', '#724335');
    rect(18, 211, 25, 18, '#c5a962', ink, 4);
    path('M-48 231Q-28 231 -12 245M18 243L29 231', null, ink, 1.5);
  } else {
    path(
      'M-24 -1Q-73 1 -83 40Q-93 83 -67 143L-83 234Q-62 249 -30 242L58 244L76 219L65 149Q86 117 81 79Q75 21 20 2L7 25Z',
      top,
    );
    path('M-26 6Q-9 20 13 27Q25 24 36 14L55 87L53 209L-8 212L6 73Z', '#fff2d7');
    path('M-38 1L-10 39L6 81L-8 249Q-46 265 -84 245L-68 136L-78 75L-65 17Z', top);
    path('M32 7Q51 49 56 83L50 244Q69 254 81 241L67 154Q93 117 79 75L64 31Z', top);
    path('M-35 1L-47 24L-23 69L-4 89M42 10L61 47L55 79', null, ink, 1.7);
    path('M-70 181L-18 181L-23 224L-68 228Z', top);
    path('M-65 186L-19 185M60 184L74 188L75 221L58 221Z', null, ink, 1.6);
    for (let n = 0; n < 4; n++) oval(-10, 95 + n * 41, 4, 4, '#dbd2cd', ink, 1.6);
    path('M-51 17L-31 81M52 28L58 72', null, ink, 2);
    rect(-35, 73, 8, 15, '#fbebe1', ink, 3, 1.4);
    rect(54, 66, 8, 15, '#fbebe1', ink, 3, 1.4);
  }
}

function cupArm(actor, t) {
  const { skin, top } = actor;
  const sx = -104,
    sy = 60;
  const theta = Math.PI / 2 + 0.19 + 0.024 * Math.sin(2.4 * t);
  const bend = -0.28 + 0.08 * Math.sin(2 * t);
  const upper = 118,
    lower = 120;
  const elbowX = sx + upper * Math.cos(theta);
  const elbowY = sy + upper * Math.sin(theta);
  const wristX = elbowX + lower * Math.cos(bend);
  const wristY = elbowY + lower * Math.sin(bend);
  const width = 26;
  const wrist = 19;
  const sleeve = 49;
  const upperPoint = (distance, side) => [
    sx + distance * Math.cos(theta) - side * Math.sin(theta),
    sy + distance * Math.sin(theta) + side * Math.cos(theta),
  ];
  const lowerPoint = (distance, side) => [
    elbowX + distance * Math.cos(bend) - side * Math.sin(bend),
    elbowY + distance * Math.sin(bend) + side * Math.cos(bend),
  ];

  const armPath = new Path2D();
  const start = upperPoint(sleeve, width);
  armPath.moveTo(...start);
  armPath.bezierCurveTo(
    ...upperPoint(upper * 0.64, width * 1.08),
    ...upperPoint(upper * 0.86, width * 0.98),
    ...upperPoint(upper, width * 0.92),
  );
  armPath.bezierCurveTo(
    ...upperPoint(upper + width * 0.76, width * 0.75),
    ...lowerPoint(-width * 0.25, width * 0.9),
    ...lowerPoint(width * 0.4, width * 0.91),
  );
  armPath.bezierCurveTo(
    ...lowerPoint(lower * 0.42, width * 1.02),
    ...lowerPoint(lower * 0.79, wrist * 1.16),
    ...lowerPoint(lower, wrist),
  );
  armPath.lineTo(...lowerPoint(lower, -wrist));
  armPath.bezierCurveTo(
    ...lowerPoint(lower * 0.75, -wrist * 1.1),
    ...lowerPoint(lower * 0.57, -width * 1.06),
    ...lowerPoint(Math.max(lower * 0.34, width * 0.88 * Math.tan((theta - bend) / 2) + 6), -width * 0.88),
  );
  const distance = width * 0.88 * Math.tan((theta - bend) / 2);
  const inside = upperPoint(upper - distance, -width * 0.88);
  armPath.quadraticCurveTo(...inside, ...upperPoint(upper - distance - 6, -width * 0.91));
  armPath.quadraticCurveTo(...upperPoint(upper * 0.64, -width * 1.01), ...upperPoint(sleeve, -width));
  armPath.closePath();
  ctx.fillStyle = skin;
  ctx.fill(armPath);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.stroke(armPath);
  transform(
    sx,
    sy,
    1,
    () => {
      path('M-44 6Q-34 -29 -5 -27Q32 -24 39 2L37 53Q-1 43 -40 59Z', top);
      path('M-39 48Q-12 34 36 43M17 18Q27 24 25 33', null, ink, 1.6);
    },
    theta - Math.PI / 2,
  );
  transform(wristX, wristY, 1, () => {
    const color = '#fff4d9';
    path('M48 -21Q15 -30 15 -5Q14 17 45 17', null, ink, 9);
    path('M48 -21Q15 -30 15 -5Q14 17 45 17', null, color, 5);
    path('M39 -29L43 27Q66 36 91 27L94 -29Z', color);
    oval(66, -28, 28, 7, '#faf8ed');
    oval(66, -26, 21, 4, '#79442b', null);
    path(
      'M-13 -17Q0 -31 12 -27L26 -23Q36 -19 30 -13L25 -9Q36 -8 31 2L26 6Q31 11 25 16L20 18Q19 28 7 25L-11 20Q-18 12 -10 -20Z',
      skin,
    );
    path('M8 -11L25 -9M7 3L26 6M6 15L20 18M-5 -22Q4 -33 15 -30Q28 -27 21 -21L9 -19', null, ink, 1.8);
  });
}
function nearSide(actor, t) {
  const { skin, top, id } = actor;
  if (id === 0) {
    // Elbow is nearer the camera; the wrist crosses the waist.
    path(
      'M-91 66Q-107 95 -125 147Q-131 166 -116 179Q-87 191 -53 190L-44 167Q-67 155 -92 151Q-78 132 -58 98Z',
      skin,
    );
    path('M-111 152Q-102 148 -91 151', null, ink, 1.5);
    path('M-66 17Q-97 23 -105 56L-120 97Q-99 113 -72 113L-47 71Q-30 26 -66 17Z', top);
    path('M-115 83Q-88 99 -66 99L-73 116Q-107 113 -121 101Z', top);
    path('M-84 74L-86 90M-76 74L-72 91', null, ink, 1.6);
    path(
      'M-52 165Q-42 154 -26 161L-16 166Q-8 171 -16 177L-9 189Q-9 196 -17 194Q-16 204 -27 198Q-31 207 -41 200Q-50 198 -54 188',
      skin,
    );
    path('M-39 174L-16 177M-35 181L-17 194M-42 190L-27 198', null, ink, 1.7);
    path('M-61 156L-51 162L-58 191L-71 190Z', '#bc8c4d', ink, 1.5);
    oval(-56, 173, 8, 10, '#fceac4', ink, 1.5);
  } else {
    // Relaxed hand on the outside of the jacket.
    const a = 0.015 * Math.sin(2 * t);
    transform(
      -57,
      44,
      1,
      () => {
        path('M-20 40Q-33 79 -29 121Q-17 159 10 201L30 201Q5 155 3 117L12 62Z', skin);
        path('M-29 119Q-20 124 -12 121', null, ink, 1.6);
        path('M-19 -19Q-39 -9 -41 35L-40 77Q-10 88 19 83L26 31Q28 -20 2 -23Z', top);
        path('M-40 65Q-11 76 20 70L19 84Q-13 91 -41 78Z', top);
        path('M-30 42Q-24 53 -10 54M-26 41L-20 44', null, ink, 1.7);
        path(
          'M9 199Q4 216 12 229L19 243Q23 249 28 243Q37 248 38 234Q48 233 44 215L38 208Q50 221 51 212Q48 199 28 191',
          skin,
        );
        path('M18 221L28 243M27 223L38 234M17 201Q24 198 32 200', null, ink, 1.6);
        path('M6 191Q17 191 28 181L34 193Q26 202 11 202Z', '#f1c36f', ink, 1.6);
      },
      a,
    );
  }
}
function farSide(actor, t) {
  const { skin, top, id } = actor;
  if (id === 0) {
    // The torso occludes the inside shoulder and most of this upper arm.
    path('M28 22Q74 24 81 72Q91 125 92 147Q99 189 82 250L60 250L62 188L54 98Z', skin);
    path('M27 18Q60 2 75 45Q87 76 92 99Q76 110 58 108L38 75Z', top);
    path('M60 96Q78 98 89 89L93 102Q73 112 59 106Z', top);
    path('M62 234Q58 256 66 274Q72 288 81 281Q90 279 86 256L82 246Z', skin);
    path('M73 264L76 281M80 264L81 279', null, ink, 1.7);
  } else {
    const angle = -0.66 + 0.16 * Math.sin(3 * t);
    const ex = 105,
      ey = 148;
    const wx = ex + 101 * Math.cos(angle),
      wy = ey + 101 * Math.sin(angle);
    const point = (length, side) => [
      ex + length * Math.cos(angle) - side * Math.sin(angle),
      ey + length * Math.sin(angle) + side * Math.cos(angle),
    ];
    const shape = new Path2D();
    shape.moveTo(60, 80);
    shape.quadraticCurveTo(80, 124, 88, 150);
    shape.quadraticCurveTo(96, 174, ...point(15, 16));
    shape.bezierCurveTo(...point(40, 18), ...point(84, 12), ...point(101, 10));
    shape.lineTo(...point(101, -10));
    shape.bezierCurveTo(...point(71, -12), ...point(40, -18), ...point(21, -15));
    shape.quadraticCurveTo(114, 133, 112, 121);
    shape.quadraticCurveTo(102, 80, 90, 47);
    shape.closePath();
    ctx.fillStyle = skin;
    ctx.fill(shape);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.15;
    ctx.stroke(shape);
    path('M40 22Q67 1 81 30Q97 67 104 102Q91 118 67 112L47 77Z', top);
    path('M68 100Q88 104 100 90L105 105Q90 117 65 114Z', top);
    path('M97 145Q104 146 109 153', null, ink, 1.5);
    transform(
      wx,
      wy,
      0.84,
      () => {
        path(
          'M-5 -11Q2 -21 13 -23L21 -40Q26 -49 32 -42Q35 -37 30 -25L29 -21Q39 -18 55 -18Q65 -18 60 -10L53 -6Q64 -4 61 3L55 6Q58 14 43 15L33 15Q27 22 16 18L2 14Q-8 11 -8 7Z',
          skin,
        );
        path('M29 -7L53 -6M28 5L55 6M6 -17Q15 -12 18 -5', null, ink, 1.6);
      },
      -0.2 + 0.12 * Math.sin(3 * t),
    );
  }
}
function neighborFarArm(actor) {
  const { skin, top } = actor;

  path(
    'M107 31Q133 30 148 59Q168 108 166 154Q179 212 158 241Q155 264 144 270Q137 274 131 265Q126 270 119 263Q108 263 108 254L104 244Q96 246 92 240L99 206Q116 168 116 154L100 75Z',
    skin,
  );
  path('M116 235Q122 240 120 255M133 248L131 265M145 249L143 267M140 143L152 151', null, ink, 1.65);
  path('M99 23Q131 22 154 64Q167 97 166 115Q146 129 121 124L111 109L95 71Z', top);
  path('M117 109Q142 117 164 103', null, ink, 1.8);
}

const rigs = ['mechanic', 'neighbor', 'visitor'];
const colors = ['skin', 'hair', 'top', 'bottom', 'lip', 'shoe'];

function buildCast(cast) {
  if (!cast || typeof cast !== 'object' || Array.isArray(cast)) {
    throw new Error('Supply the cast by character ID.');
  }
  const actors = new Map();
  for (const [name, config] of Object.entries(cast)) {
    const id = rigs.indexOf(config?.rig);
    if (id < 0) throw new Error(name + ': choose mechanic, neighbor or visitor.');
    const actor = { ...outfits[id], id, name, glasses: config.glasses === true };
    for (const field of colors) {
      if (config[field] === undefined) continue;
      if (!/^#[0-9a-f]{6}$/i.test(config[field])) {
        throw new Error(name + ': use a six-digit hex color for ' + field);
      }
      actor[field] = config[field];
    }
    actors.set(name, actor);
  }
  return actors;
}

function stage(scene, cast) {
  const names = scene.charactersPresent;
  if (!Array.isArray(names) || !names.length || names.length > 3 || new Set(names).size !== names.length) {
    throw new Error(scene.beatId + ': list one to three different characters.');
  }
  const actors = names.map((name) => {
    if (!cast.has(name)) throw new Error(scene.beatId + ': unknown character ' + name);
    return cast.get(name);
  });
  const speaking = scene.speakingCharacter ?? scene.speakingCharacters;
  if (Array.isArray(speaking) && speaking.length > 1) {
    throw new Error(scene.beatId + ': give each speaking character a separate beat.');
  }
  const speaker = Array.isArray(speaking) ? speaking[0] : speaking;
  if (speaker && !names.includes(speaker)) throw new Error(scene.beatId + ': speaker is off camera.');
  const { facing = 'right', background, gesture } = scene.model || {};
  const camera = { group: 'wide', wide: 'wide', medium: 'medium', 'close-up': 'close' };
  const shot = scene.model?.shot ?? camera[scene.shot?.type] ?? 'wide';
  if (camera[scene.shot?.type] && camera[scene.shot.type] !== shot) {
    throw new Error(scene.beatId + ': the camera and model must use the same shot size.');
  }
  if (!['wide', 'medium', 'close'].includes(shot) || (shot !== 'wide' && actors.length > 1)) {
    throw new Error(scene.beatId + ': use wide for groups or medium/close for a solo shot.');
  }
  if (!['left', 'right'].includes(facing)) throw new Error('Use left or right for facing.');
  if (background !== undefined && !/^[a-zA-Z0-9_-]{1,64}$/.test(background)) {
    throw new Error('Use a local artwork ID for the background.');
  }
  if (gesture && (gesture !== 'cup' || !actors.some((actor) => actor.id === 1))) {
    throw new Error('The cup gesture requires a neighbor in the scene.');
  }
  const transition = scene.transitionToNext;
  if (transition && !['cut', 'dissolve'].includes(transition)) {
    throw new Error('Choose cut or dissolve.');
  }
  return { ...scene, actors, shot, facing, background, gesture, speakingCharacter: speaker };
}

function drawActor(actor, x, y, scale, direction, t, speaking, cup) {
  const big = actor.id === 1;
  oval(x + 11, y + 5, scale * (big ? 165 : 115), 18, '#4f3b3760', null);
  transform(x, y - 488 * scale, scale, () => {
    ctx.scale(direction, 1);
    // The far shoulder sits behind the clothes. Mirroring the entire
    // figure keeps the near arm in front when the character turns.
    if (big) neighborFarArm(actor);
    else farSide(actor, t);
    body(actor);
    if (big) {
      if (cup) cupArm(actor, t);
      else restingArm(actor);
    } else nearSide(actor, t);
    head(actor, t, speaking);
  });
}

function restingArm(actor) {
  const { skin, top } = actor;
  path(
    'M-120 63Q-161 118 -149 174L-133 235Q-141 258 -122 270Q-110 277 -105 265Q-95 265 -95 248L-107 229L-116 168L-97 80Z',
    skin,
  );
  path('M-125 236Q-116 249 -109 265M-116 235L-105 255', null, ink, 1.8);
  path('M-120 30Q-153 38 -161 93L-164 115Q-136 126 -107 117L-95 84Q-80 42 -120 30Z', top);
  path('M-159 104Q-128 118 -106 106', null, ink, 1.7);
}

function compose(scene, image, t, width, height) {
  const vertical = height > width;
  const progress = Math.max(0, Math.min(1, (t - scene.start) / (scene.end - scene.start)));
  const shot = scene.shot;
  const count = scene.actors.length;
  const span = count === 3 ? 1220 : count === 2 ? 855 : 520;
  const viewHeight = shot === 'wide' ? 746 : shot === 'medium' ? 435 : 285;
  const fit = Math.min((width * 0.94) / span, (height * (vertical ? 0.54 : 0.8)) / viewHeight);
  const medium = vertical
    ? Math.min((height * 0.54) / viewHeight, width / 400)
    : (height * 0.83) / viewHeight;
  const scale = (shot === 'wide' ? fit : medium) * (0.96 + progress * 0.04);
  const ground = vertical ? height * 0.66 : height * (window.__VES_BURNED_CAPTIONS ? 0.81 : 0.92);
  const headroom = vertical ? height * 0.145 : height * 0.062;
  const desiredHeight = shot === 'wide' ? ground : headroom + 700 * scale;
  const zoom = shot === 'wide' ? 1 : shot === 'medium' ? 1.35 : 1.75;
  const backgroundScale = Math.max(width / image.width, height / image.height) * zoom;
  const offsetX = (width - image.width * backgroundScale) * 0.5;
  const offsetY = (height - image.height * backgroundScale) * 0.52;
  ctx.drawImage(image, offsetX, offsetY, image.width * backgroundScale, image.height * backgroundScale);
  const positions = count === 3 ? [-395, 0, 395] : count === 2 ? [-198, 198] : [0];
  // The caption track is composited after the picture. Reserve its area
  // in the foreground for closer shots where the actor extends off screen.
  const reserve = window.__VES_BURNED_CAPTIONS && shot !== 'wide';
  const edge = reserve ? height * (vertical ? 0.675 : 0.82) : height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, edge);
  ctx.clip();
  const subjects = [];
  scene.actors.forEach((actor, i) => {
    const dir = count === 1 ? (scene.facing === 'left' ? -1 : 1) : i === count - 1 ? -1 : 1;
    const gestureOffset = actor.id === 2 ? 48 : actor.id === 1 && scene.gesture === 'cup' ? 11 : 0;
    const center = vertical && count === 1 && shot === 'medium' ? -dir * gestureOffset : 0;
    const x = width * 0.5 + (positions[i] + center) * scale;
    const y = desiredHeight;
    const subjectTop = actor.id === 2 ? 680 : 665;
    const size = scale * (shot === 'wide' ? [1.02, 0.96, 0.91][actor.id] : 1);
    const talking = scene.speakingCharacter === actor.name;
    drawActor(actor, x, y, size, dir, t, talking, scene.gesture === 'cup');
    const extent = actor.id === 1 ? 172 : 135;
    const left = Math.max(0, x - extent * size);
    const top = Math.max(0, y - subjectTop * size);
    subjects.push({
      x: left,
      y: top,
      w: Math.min(width, x + extent * size) - left,
      h: Math.min(edge, y) - top,
    });
  });
  ctx.restore();
  if (reserve) {
    ctx.fillStyle = '#20232a';
    ctx.fillRect(0, edge, width, height - edge);
  }
  window.__VES_LAYOUT_REPORT__ = { subjects };
}

export function createFilm(scenes, cast) {
  const actors = buildCast(cast);
  const shots = scenes.map((scene) => stage(scene, actors));
  const images = new Map();
  const canvas = document.getElementById('gl');
  ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  async function init() {
    for (const { background } of shots) {
      if (images.has(background)) continue;
      const image = new Image();
      const workshop = height > width ? 'workshop-portrait.png' : 'workshop.png';
      image.src = background ? '/artwork/' + background : '/vendor/' + workshop;
      await image.decode();
      images.set(background, image);
    }
  }
  function frame(t) {
    const index = shots.findIndex((scene) => t < scene.end);
    const i = index < 0 ? shots.length - 1 : index;
    const current = shots[i];
    const previous = shots[i - 1];
    ctx.save();
    ctx.resetTransform();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const fade = previous?.transitionToNext === 'dissolve' && t - current.start < 0.32;
    if (fade) {
      compose(previous, images.get(previous.background), previous.end, width, height);
      ctx.globalAlpha = Math.max(0, (t - current.start) / 0.32);
    }
    compose(current, images.get(current.background), t, width, height);
    ctx.restore();
  }
  return { init, frame };
}
