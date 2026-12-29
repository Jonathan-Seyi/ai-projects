"use strict";

// Compile both directions once. A line's schedule applies at each terminus.
function buildRouter({ stations, lines }) {
  const stops = new Set(Object.keys(stations));
  const byStop = new Map([...stops].map(id => [id, []]));
  const ids = new Set();

  for (const line of lines) {
    const { id, first, last, every, minutes } = line;
    if (!id || ids.has(id) || line.stops.length < 2 ||
        new Set(line.stops).size !== line.stops.length ||
        line.stops.some(stop => !stops.has(stop)) ||
        minutes.length !== line.stops.length - 1 ||
        ![first, last, every, ...minutes].every(Number.isSafeInteger) ||
        first < 0 || first > last || every < 1 || minutes.some(m => m < 1) ||
        last + minutes.reduce((sum, m) => sum + m, 0) >= 1440) {
      throw new RangeError("Invalid line or timetable: " + id);
    }
    ids.add(id);

    for (const reverse of [false, true]) {
      const order = [...line.stops];
      const durations = [...minutes];
      if (reverse) {
        order.reverse();
        durations.reverse();
      }
      const offsets = [0];
      for (const duration of durations) offsets.push(offsets.at(-1) + duration);
      for (let i = 0; i < order.length - 1; i++) {
        byStop.get(order[i]).push({ id, order, offsets, i, first, last, every });
      }
    }
  }

  return function plan({ from, to, leave, transfer = 3, closed = [] }) {
    if (!stops.has(from) || !stops.has(to) || !Number.isInteger(leave) ||
        leave < 0 || leave >= 1440 || !Number.isInteger(transfer) ||
        transfer < 0 || transfer >= 1440 || !Array.isArray(closed) ||
        closed.some(id => !ids.has(id))) {
      throw new RangeError("Invalid station, departure, transfer or line");
    }
    if (from === to) return [{ arrive: leave, legs: [] }];

    const disabled = new Set(closed);
    const journeys = [];
    const earliest = new Map([[from, leave]]);
    let frontier = new Map([[from, { arrive: leave, previous: null }]]);

    // Each round adds one boarding. An earlier arrival using no more rides
    // can always wait for the same departure, so discard dominated labels.
    while (frontier.size) {
      const next = new Map();
      for (const [stop, previous] of frontier) {
        const ready = previous.arrive + (previous.previous ? transfer : 0);
        for (const service of byStop.get(stop)) {
          const { id, order, offsets, i, first, last, every } = service;
          if (disabled.has(id)) continue;
          const run = Math.max(0, Math.ceil((ready - offsets[i] - first) / every));
          const start = first + run * every;
          if (start > last) continue;

          for (let j = i + 1; j < order.length; j++) {
            const dest = order[j];
            const arrive = start + offsets[j];
            if (arrive >= (earliest.get(dest) ?? Infinity)) continue;
            earliest.set(dest, arrive);
            next.set(dest, { previous, service, j, arrive, depart: start + offsets[i] });
          }
        }
      }

      if (next.has(to)) {
        const legs = [];
        for (let step = next.get(to); step.previous; step = step.previous) {
          const { id, order, i } = step.service;
          legs.push({
            line: id, toward: order.at(-1), stops: order.slice(i, step.j + 1),
            depart: step.depart, arrive: step.arrive
          });
        }
        journeys.push({ arrive: next.get(to).arrive, legs: legs.reverse() });
      }
      frontier = next;
    }
    return journeys.reverse();
  };
}

if (typeof module !== "undefined") module.exports = buildRouter;
