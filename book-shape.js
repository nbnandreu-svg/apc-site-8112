const { sin, cos, PI } = Math;
const gutter = -131;

// Each sheet opens from the same fold. The cover lies flatter and extends
// past the paper on all three sides. A small curl lifts the free corners.
function page(side, layer, u, v) {
  const arch = sin(PI * u);
  const rise = (48 - 14 * layer) * (1 - (1 - u) ** 3);
  const curl = (1 - layer) * u ** 3 * (6 * v * v + 3 * side * v);
  return [
    side * (225 + 37 * layer) * u,
    gutter - 24 * layer + rise + arch * (47 - 26 * layer + 3 * side * v) + curl,
    (117 + 15 * layer) * v
  ];
}

// Follow the three exposed edges continuously. Only the edges of the
// intermediate sheets need glass, so light still passes between the pages.
function pageEdge(side, layer, thickness) {
  return (u, v) => {
    const t = 3 * u;
    const p = page(side, layer, Math.min(t, 1, 3 - t), Math.max(-1, Math.min(1, 3 - 2 * t)));
    p[1] -= thickness * (side > 0 ? 1 - v : v);
    return p;
  };
}

function stem(u) {
  return [
    14 * sin(4.95 * u) - 2 * u + 5 * u ** 8,
    gutter + 193 * u,
    7 * sin(PI * u)
  ];
}

function leaf(add, side, base, length, height, radius) {
  const [x, y, z] = stem(base);
  const span = Math.hypot(length, height);
  const nx = -side * height / span, ny = length / span;

  // The blade turns about the rib and cups forward. Use the same curve for
  // both halves and the raised vein to keep them joined through the turn.
  function rib(u) {
    const bend = sin(PI * u);
    return [
      x + side * (length * u - 18 * bend),
      y + height * u + 21 * bend,
      z * (1 - u) + 17 * bend + side * 5 * u
    ];
  }

  for (const half of [-1, 1]) {
    add({
      point(u, v) {
        const [cx, cy, cz] = rib(u);
        const t = half === side ? v : 1 - v;
        const blade = Math.max(0, sin(PI * u)) ** .92;
        const width = .18 + 2.6 * (1 - u) ** 5 + radius * blade * (1.18 - .36 * u);
        const w = half * t * width;
        const sweep = .27 * width * t * t;
        const twist = side * (.52 * u - .24);
        return [
          cx + nx * w + side * sweep,
          cy + ny * w + sweep,
          cz + twist * w - width * t * (.26 + .31 * t)
        ];
      },
      section: half > 0 ? .04 : .46, steps: 64, across: 15,
      lines: 26, count: side > 0 ? 950 : 770, depth: 3.5, opacity: 1
    });
  }
  add({
    point(u, v) {
      const [cx, cy, cz] = rib(u);
      const r = .14 + 2.55 * Math.max(0, 1 - u) ** 1.25;
      const w = r * cos(2 * PI * v);
      return [cx + nx * w, cy + ny * w, cz - side * r * sin(2 * PI * v)];
    },
    section: 0, steps: 58, across: 8, lines: 5, count: 105, depth: .75, opacity: .9
  });
}

export function buildBook(add) {
  const sides = [-1, 1];
  for (const side of sides) {
    add({
      point: (u, v) => page(side, 1, u, side * (1 - 2 * v)),
      section: 1.95, steps: 64, across: 10, lines: 15, count: 520, depth: 4, opacity: .48
    });
  }
  for (const layer of [1, .78, .57, .37, .18, 0]) {
    for (const side of sides) {
      const cover = layer === 1;
      add({
        point: pageEdge(side, layer, cover ? 5 : 1.65),
        section: 1.05 + .95 * layer, steps: 144, across: 2, lines: 3,
        count: cover ? 315 : 195, depth: cover ? 2 : 1.35, opacity: cover ? 1 : .86
      });
    }
  }
  for (const side of sides) {
    add({
      point: (u, v) => page(side, 0, u, side * (1 - 2 * v)),
      section: side > 0 ? 1.15 : .92, steps: 80, across: 20,
      lines: 44, count: 1560, depth: 4, opacity: 1
    });
  }

  // Rounded binding underneath the fold, with a lip at the front.
  add({
    point(u, v) {
      const a = PI * (v - .5);
      return [17 * sin(a), gutter - 16 - 18 * cos(a), 132 * (2 * u - 1)];
    },
    section: 1.85, steps: 42, across: 16, lines: 9, count: 240, depth: 2, opacity: .86
  });
  add({
    point(u, v) {
      const a = PI * (u - .5);
      return [17 * sin(a), gutter - 16 - (18 - 8 * v) * cos(a), 132 + 2 * v];
    },
    section: 1.68, steps: 30, across: 5, lines: 4, count: 115, depth: 1, opacity: .95
  });
  add({
    point(u, v) {
      const [x, y, z] = stem(u);
      const r = 7.6 - 4.5 * u;
      return [x + r * cos(2 * PI * v), y, z + r * sin(2 * PI * v)];
    },
    section: .12, steps: 70, across: 16, lines: 15, count: 560, depth: 1.5, opacity: 1
  });
  leaf(add, -1, .69, 156, 142, 49);
  leaf(add, 1, 1, 171, 163, 58);
}
