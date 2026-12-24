/* Board rules shared by mouse, touch and keyboard. Coordinates are grid cells. */
const BlockBoard = (() => {
  const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const key = (x, y) => `${x},${y}`;
  const onMat = block => block.x !== null;

  // The tray has four five-frames, twenty spots in all, and starts full. A tray block keeps
  // its spot in \`slot\` (0 to 19, five to a frame); a block on the mat has no slot.
  function create() {
    return {
      nextFrame: 1,
      blocks: Array.from({ length: 20 }, (_, id) => ({ id, x: null, y: null, frame: null, slot: id })),
    };
  }

  function connectedGroups(blocks) {
    const remaining = new Map(blocks.map(block => [key(block.x, block.y), block]));
    const groups = [];
    while (remaining.size) {
      const first = remaining.values().next().value;
      remaining.delete(key(first.x, first.y));
      const group = [first];
      for (const block of group) {
        for (const [dx, dy] of neighbors) {
          const position = key(block.x + dx, block.y + dy);
          const neighbor = remaining.get(position);
          if (neighbor) {
            remaining.delete(position);
            group.push(neighbor);
          }
        }
      }
      groups.push(group);
    }
    return groups;
  }

  function looseGroups(blocks) {
    return connectedGroups(blocks.filter(block => onMat(block) && block.frame === null));
  }

  function fits(state, selected, cells, columns, rows) {
    const occupied = new Set(state.blocks
      .filter(block => onMat(block) && !selected.has(block.id))
      .map(block => key(block.x, block.y)));
    return cells.every(({ x, y }) =>
      x >= 0 && y >= 0 && x < columns && y < rows && !occupied.has(key(x, y)));
  }

  function touches(state, selected, cells) {
    const occupied = new Set(state.blocks
      .filter(block => onMat(block) && !selected.has(block.id))
      .map(block => key(block.x, block.y)));
    return state.blocks.some(block => {
      const cell = cells.get(block.id);
      return cell && (cell.x !== block.x || cell.y !== block.y)
        && neighbors.some(([dx, dy]) => occupied.has(key(cell.x + dx, cell.y + dy)));
    });
  }

  function chooseFive(component, previousGroups) {
    const members = new Set(component.map(block => block.id));
    const candidates = previousGroups.flatMap(group =>
      connectedGroups(group.filter(block => members.has(block.id))));
    candidates.sort((a, b) => b.length - a.length);
    const five = [...(candidates[0] || component.slice(0, 1))].slice(0, 5);
    const used = new Set(five.map(block => block.id));
    const byPosition = new Map(component.map(block => [key(block.x, block.y), block]));
    for (let index = 0; five.length < 5; index += 1) {
      const block = five[index];
      for (const [dx, dy] of neighbors) {
        const next = byPosition.get(key(block.x + dx, block.y + dy));
        if (next && !used.has(next.id)) {
          five.push(next);
          used.add(next.id);
          if (five.length === 5) break;
        }
      }
    }
    return five;
  }

  function move(state, selected, cells) {
    const blocks = state.blocks.map(block => ({ ...block }));
    const moving = blocks.filter(block => selected.has(block.id));
    const stationary = blocks.filter(block => onMat(block) && !selected.has(block.id));
    const lostFrames = new Set();
    for (const { frame } of moving) {
      if (frame !== null && (cells === null
          || blocks.some(block => block.frame === frame && !selected.has(block.id)))) {
        lostFrames.add(frame);
      }
    }
    for (const block of blocks) {
      if (lostFrames.has(block.frame)) block.frame = null;
    }
    const previousGroups = looseGroups(stationary);
    // Blocks put back in the tray fill its empty spots in order: the top row's frames first,
    // left to right, then the next row. A block leaving the tray gives up its spot.
    const taken = new Set(blocks.filter(block => !onMat(block) && !selected.has(block.id)).map(block => block.slot));
    const openSlots = Array.from({ length: 20 }, (_, slot) => slot).filter(slot => !taken.has(slot));
    const order = (a, b) => onMat(a) || onMat(b) ? (a.y ?? -1) - (b.y ?? -1) || (a.x ?? -1) - (b.x ?? -1) : a.slot - b.slot;
    for (const block of [...moving].sort(order)) {
      const cell = cells?.get(block.id);
      block.x = cell?.x ?? null;
      block.y = cell?.y ?? null;
      block.slot = cell ? null : openSlots.shift();
    }

    let nextFrame = state.nextFrame;
    const created = [];
    let component = looseGroups(blocks).find(group => group.length >= 5);
    while (component) {
      const frame = nextFrame++;
      chooseFive(component, previousGroups).forEach(block => { block.frame = frame; });
      created.push(frame);
      component = looseGroups(blocks).find(group => group.length >= 5);
    }
    return { state: { blocks, nextFrame }, created };
  }

  function cubeSilhouette(block, depth, clearance) {
    const left = block.x - clearance;
    const top = block.y - clearance;
    const right = block.x + 1 + clearance;
    const bottom = block.y + 1 + clearance;
    if (!depth) return [[left, top], [right, top], [right, bottom], [left, bottom]];
    return [
      [left, top], [left + depth, top - depth], [right + depth, top - depth],
      [right + depth, bottom - depth], [right, bottom], [left, bottom],
    ];
  }

  // Restrict the part of a line inside each half-plane of a clockwise convex outline.
  function coveredInterval([x, y], [dx, dy], outline) {
    let start = 0;
    let end = 1;
    for (let i = 0; i < outline.length; i += 1) {
      const [ax, ay] = outline[i];
      const [bx, by] = outline[(i + 1) % outline.length];
      const value = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      const rate = (bx - ax) * dy - (by - ay) * dx;
      if (Math.abs(rate) < 1e-8) {
        if (value < 0) return null;
        continue;
      }
      const crossing = -value / rate;
      if (rate > 0) start = Math.max(start, crossing);
      else end = Math.min(end, crossing);
      if (start >= end) return null;
    }
    return [start, end];
  }

  function frameEdges(blocks, depth, clearance) {
    const outlines = blocks.map(block => cubeSilhouette(block, depth, clearance));
    const boundary = [];
    for (const [index, outline] of outlines.entries()) {
      for (const [edge, [x, y]] of outline.entries()) {
        const [nextX, nextY] = outline[(edge + 1) % outline.length];
        const dx = nextX - x;
        const dy = nextY - y;
        const tolerance = 1e-6 / Math.hypot(dx, dy);
        const covered = outlines.flatMap((other, otherIndex) => {
          if (otherIndex === index) return [];
          // Test just outside this edge. The first outline owns any shared boundary.
          const offset = otherIndex < index ? -tolerance : tolerance;
          const interval = coveredInterval([x + dy * offset, y - dx * offset], [dx, dy], other);
          return interval ? [interval] : [];
        }).sort((first, second) => first[0] - second[0]);

        let visibleFrom = 0;
        const addVisible = until => {
          if (until - visibleFrom <= 1e-5) return;
          boundary.push([x + dx * visibleFrom, y + dy * visibleFrom, x + dx * until, y + dy * until]);
        };
        for (const [start, end] of covered) {
          addVisible(start);
          visibleFrom = Math.max(visibleFrom, end);
        }
        addVisible(1);
      }
    }
    return boundary;
  }

  return { create, onMat, fits, move, frameEdges, touches };
})();
