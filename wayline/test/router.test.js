"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const buildRouter = require("../router");
const network = require("../network");

const plan = buildRouter(network);
const morning = { from: "west", to: "airport", leave: 480 };
const summarize = trips => trips.map(trip => [trip.arrive, trip.legs.length]);

test("an earlier arrival and a direct ride are both useful", () => {
  const trips = plan(morning);
  assert.deepEqual(summarize(trips), [[504, 2], [512, 1]]);
  assert.deepEqual(trips[0].legs, [
    { line: "A", toward: "east", stops: ["west", "market", "central"], depart: 482, arrive: 490 },
    { line: "B", toward: "airport", stops: ["central", "port", "airport"], depart: 494, arrive: 504 }
  ]);
  assert.equal(trips[1].legs[0].line, "D");
});

test("a transfer exactly on the boundary is allowed, one minute later misses it", () => {
  assert.equal(plan({ ...morning, transfer: 4 })[0].arrive, 504);
  assert.deepEqual(summarize(plan({ ...morning, transfer: 5 })), [[512, 1]]);
});

test("closures reroute or disconnect, without changing later searches", () => {
  assert.deepEqual(summarize(plan({ ...morning, closed: ["B"] })), [[512, 1]]);
  assert.deepEqual(plan({ ...morning, closed: ["A", "D"] }), []);
  assert.equal(plan(morning)[0].arrive, 504);
});

test("the last train remains boardable downstream after leaving its terminus", () => {
  const trip = { from: "central", to: "east", leave: 1380, closed: ["B", "E"] };
  assert.deepEqual(summarize(plan(trip)), [[1388, 1]]);
  assert.deepEqual(plan({ ...trip, leave: 1381 }), []);
});

test("reverse travel uses the matching segment durations and first train", () => {
  const [result] = plan({ from: "airport", to: "central", leave: 0 });
  assert.equal(result.legs[0].depart, 365);
  assert.equal(result.arrive, 375);
  assert.deepEqual(result.legs[0].stops, ["airport", "port", "central"]);
});

test("same-station trips cost no time even after service ends", () => {
  assert.deepEqual(plan({ from: "hill", to: "hill", leave: 1439 }), [{ arrive: 1439, legs: [] }]);
  assert.deepEqual(plan({ ...morning, leave: 1439 }), []);
});

test("invalid input and impossible timetable definitions are rejected", () => {
  for (const patch of [{ from: "lost" }, { leave: 1440 }, { leave: -1 }, { leave: 8.5 },
                       { transfer: -2 }, { closed: ["unknown"] }]) {
    assert.throws(() => plan({ ...morning, ...patch }), RangeError);
  }
  for (const patch of [{ every: 0 }, { minutes: [1] }, { first: 1373 }, { last: 1439 }]) {
    assert.throws(() => buildRouter({
      stations: network.stations, lines: [{ ...network.lines[0], ...patch }]
    }), RangeError);
  }
});

test("an equal arrival time never justifies an extra transfer", () => {
  const line = (id, stops, first, duration) => ({
    id, stops, first, last: first, every: 10, minutes: [duration]
  });
  const route = buildRouter({
    stations: { a: {}, b: {}, c: {} },
    lines: [line("A", ["a", "b"], 0, 4), line("B", ["b", "c"], 7, 3), line("C", ["a", "c"], 0, 10)]
  });
  assert.deepEqual(summarize(route({ from: "a", to: "c", leave: 0 })), [[10, 1]]);
});

// Independent reference model. Step through a whole day one minute at a time.
// Track the fewest boardings on each physical train and at each platform.
// There is no next-departure formula and no search by transfer round here.
function simulate({ from, leave, transfer, closed }) {
  const day = Array.from({ length: 1440 }, () => ({ arrivals: [], ready: [], departures: [] }));
  for (const line of network.lines) {
    if (closed.includes(line.id)) continue;
    for (let start = line.first; start <= line.last; start += line.every) {
      for (const direction of [1, -1]) {
        const train = { boards: Infinity };
        let minute = start;
        let i = direction === 1 ? 0 : line.stops.length - 1;
        while (line.stops[i + direction]) {
          day[minute].departures.push({ stop: line.stops[i], train });
          minute += line.minutes[Math.min(i, i + direction)];
          i += direction;
          day[minute].arrivals.push({ stop: line.stops[i], train });
        }
      }
    }
  }
  const ready = new Map();
  day[leave].ready.push({ stop: from, boards: 0 });
  const results = new Map([[from, [[leave, 0]]]]);
  for (let t = leave; t < day.length; t++) {
    const { arrivals, departures } = day[t];
    for (const { stop, train } of arrivals) {
      if (!Number.isFinite(train.boards)) continue;
      const options = results.get(stop) ?? [];
      if (options.length && options.at(-1)[1] <= train.boards) continue;
      if (options.at(-1)?.[0] === t) options.pop();
      options.push([t, train.boards]);
      results.set(stop, options);
      day[t + transfer]?.ready.push({ stop, boards: train.boards });
    }
    for (const { stop, boards } of day[t].ready) {
      ready.set(stop, Math.min(boards, ready.get(stop) ?? Infinity));
    }
    for (const { stop, train } of departures) {
      if (ready.has(stop)) train.boards = Math.min(train.boards, ready.get(stop) + 1);
    }
  }
  return results;
}

test("every station pair agrees with a minute-by-minute simulation in eight scenarios", () => {
  const scenarios = [
    [0, 0, []], [360, 3, []], [480, 3, []], [481, 5, ["B"]],
    [723, 0, ["D"]], [930, 10, ["C", "E"]], [1365, 3, []], [1381, 0, ["A"]]
  ];
  for (const [leave, transfer, closed] of scenarios) {
    for (const from of Object.keys(network.stations)) {
      const query = { from, leave, transfer, closed };
      const expected = simulate(query);
      for (const to of Object.keys(network.stations)) {
        const trips = plan({ ...query, to });
        assert.deepEqual(summarize(trips), expected.get(to) ?? [], JSON.stringify({ ...query, to }));
        for (const trip of trips) {
          let station = from, time = leave;
          for (const [i, leg] of trip.legs.entries()) {
            assert.equal(leg.stops[0], station);
            assert.ok(!closed.includes(leg.line));
            assert.ok(leg.depart >= time + (i ? transfer : 0));
            assert.ok(leg.depart < leg.arrive);
            station = leg.stops.at(-1);
            time = leg.arrive;
          }
          assert.equal(time, trip.arrive);
          assert.equal(station, to);
        }
      }
    }
  }
});
