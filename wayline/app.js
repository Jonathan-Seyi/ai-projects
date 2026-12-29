"use strict";

const $ = id => document.getElementById(id);
const planTrip = buildRouter(network);
const { stations, lines } = network;
const lineById = new Map(lines.map(line => [line.id, line]));
const closed = new Set();
const pad = n => String(n).padStart(2, "0");
const clock = t => pad(Math.floor(t / 60)) + ":" + pad(t % 60);
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

function stopRow(id, time) {
  return `<div class="stop"><time>${clock(time)}</time><i></i>${stations[id].name}</div>`;
}

function itinerary(trip, leave) {
  if (!trip.legs.length) {
    return '<p class="arrival">You’re already there.</p><p class="note">Choose another station to plan a ride.</p>';
  }
  let ride = 0;
  let count = 0;
  let timeline = "";
  for (const [index, leg] of trip.legs.entries()) {
    const line = lineById.get(leg.line);
    const duration = leg.arrive - leg.depart;
    const stops = leg.stops.length - 1;
    ride += duration;
    count += stops;
    if (!index) {
      timeline += stopRow(leg.stops[0], leg.depart);
    } else {
      const wait = leg.depart - trip.legs[index - 1].arrive;
      timeline += `<div class="wait">Change trains · ${wait} min wait<br>Depart ${clock(leg.depart)}</div>`;
    }
    timeline += `<div class="leg" style="--line:${line.color}">
      <b>${line.id}</b>
      <div><strong>${line.name}</strong>
        <p class="travel">Toward ${stations[leg.toward].name}</p>
        <p class="travel">${plural(stops, "stop")} · ${duration} min</p>
      </div></div>`;
    timeline += stopRow(leg.stops.at(-1), leg.arrive);
  }
  const firstWait = trip.legs[0].depart - leave;
  return `<p class="arrival">Arrive at ${clock(trip.arrive)}</p>
    <p class="note">${firstWait ? "First train in " + firstWait + " min" : "Board at departure time"} · ${plural(count, "stop")}</p>
    <div class="journey">${timeline}</div>
    <div class="meta">${ride} min riding &nbsp;·&nbsp; ${trip.arrive - leave - ride} min waiting</div>`;
}

function point(id) {
  return [stations[id].x, stations[id].y];
}

function drawMap(trip) {
  const selected = new Set();
  const endpoints = new Set([$("from").value, $("to").value]);
  const usedEdges = new Set();
  for (const leg of trip?.legs ?? []) {
    leg.stops.forEach((stop, i) => {
      selected.add(stop);
      if (i) {
        const before = leg.stops[i - 1];
        usedEdges.add([leg.line, before, stop].join("/"));
        usedEdges.add([leg.line, stop, before].join("/"));
      }
    });
  }

  const backdrop = [];
  const highlight = [];
  for (const line of lines) {
    const suspended = closed.has(line.id);
    for (let i = 1; i < line.stops.length; i++) {
      const a = line.stops[i - 1], b = line.stops[i];
      const points = [point(a), ...(line.bends?.[a] ?? []), point(b)].join(" ");
      const path = `<polyline points="${points}" fill="none" stroke-linejoin="round" stroke-linecap="round"`;
      if (usedEdges.has([line.id, a, b].join("/"))) {
        highlight.push(path + ' stroke="white" stroke-width="16"/>',
          path + ` stroke="${line.color}" stroke-width="10"/>`);
      } else {
        const stroke = suspended ? '#8897a5' : line.color;
        const opacity = suspended ? 0.7 : selected.size ? 0.35 : 0.82;
        backdrop.push(path + ` stroke="${stroke}" stroke-width="${suspended ? 4 : 7}"
          opacity="${opacity}" stroke-dasharray="${suspended ? '6 9' : 'none'}"/>`);
      }
    }
  }
  $("tracks").innerHTML = [...backdrop, ...highlight].join("");

  const labels = {
    top: [0, -23, "middle"], upperRight: [16, -16, "start"],
    bottom: [0, 34, "middle"], left: [-18, 5, "end"], right: [18, 5, "start"]
  };
  $("stations").innerHTML = Object.entries(stations).map(([id, station]) => {
    const { name, x, y, label } = station;
    const [dx, dy, align] = labels[label];
    const active = selected.has(id) || endpoints.has(id);
    const junction = lines.filter(line => line.stops.includes(id)).length > 1;
    const radius = endpoints.has(id) ? 11 : junction ? 8 : 6;
    const center = endpoints.has(id) ? '<circle r="5" fill="#152840"/>' : "";
    return `<g transform="translate(${x},${y})">
      <circle r="${radius}" fill="#fff" stroke="${active ? '#152840' : '#758390'}" stroke-width="${active ? 4 : 2.5}"/>
      ${center}<text x="${dx}" y="${dy}" text-anchor="${align}" class="${active ? 'active' : ''}">${name}</text></g>`;
  }).join("");
}

function refresh() {
  const leave = $("leave").valueAsNumber / 60000;
  const transfer = Number($("transfer").value);
  const valid = Number.isInteger(leave);
  const options = valid ? planTrip({
    from: $("from").value, to: $("to").value, leave, transfer, closed: [...closed]
  }) : [];
  const choices = $("choices");
  choices.replaceChildren();

  function choose(index) {
    [...choices.children].forEach((button, i) => button.setAttribute("aria-pressed", i === index));
    const trip = options[index];
    drawMap(trip);
    if (trip) {
      $("details").innerHTML = itinerary(trip, leave);
    } else {
      const explanation = closed.size ? "Restore a suspended line or try leaving earlier." :
        "Try leaving earlier. The planner does not roll over to the next day.";
      $("details").innerHTML = valid
        ? `<p class="arrival">No connection today</p><p class="note">${explanation}</p>`
        : '<p class="arrival">Enter a departure time.</p>';
    }
  }

  options.forEach((trip, index) => {
    if (!trip.legs.length) return;
    const changes = trip.legs.length - 1;
    const button = document.createElement("button");
    const title = index === 0 ? "Fastest" : changes ? "Fewer changes" : "Direct";
    button.innerHTML = `<span>${title}</span><strong>${trip.arrive - leave} min</strong>
      <small>${changes ? plural(changes, "transfer") : "No transfers"}</small>`;
    button.onclick = () => choose(index);
    choices.append(button);
  });
  choose(0);
  $("status").textContent = closed.size ? closed.size + " suspended" : "All lines open";
  $("status").classList.toggle("warning", closed.size > 0);
  for (const button of $("lines").children) {
    button.setAttribute("aria-pressed", !closed.has(button.dataset.line));
  }
}

for (const id of ["from", "to"]) {
  const entries = Object.entries(stations).sort((a, b) => a[1].name.localeCompare(b[1].name));
  for (const [key, station] of entries) $(id).add(new Option(station.name, key));
}
for (const line of lines) {
  const button = document.createElement("button");
  button.dataset.line = line.id;
  button.innerHTML = `<b style="--line:${line.color}">${line.id}</b><span>${line.name}</span>`;
  button.onclick = () => {
    if (closed.has(line.id)) closed.delete(line.id);
    else closed.add(line.id);
    refresh();
  };
  $("lines").append(button);
  $("timetable").insertAdjacentHTML("beforeend",
    `<tr><td>${line.name}</td><td>${clock(line.first)}</td><td>${clock(line.last)}</td><td>${line.every} min</td></tr>`);
}
for (const field of ["from", "to", "leave", "transfer"]) $(field).oninput = refresh;
$("swap").onclick = () => {
  [$("from").value, $("to").value] = [$("to").value, $("from").value];
  refresh();
};
$("guide").onclick = () => $("help").showModal();

function scaleMap(enlarged) {
  document.querySelector(".viewport").classList.toggle("enlarged", enlarged);
  $("zoom").setAttribute("aria-pressed", enlarged);
  $("zoom").textContent = enlarged ? "Fit map" : "Enlarge";
}
$("zoom").onclick = () => scaleMap($("zoom").getAttribute("aria-pressed") !== "true");

function reset() {
  $("from").value = "west";
  $("to").value = "airport";
  $("leave").value = "08:00";
  $("transfer").value = "3";
  closed.clear();
  scaleMap(false);
  refresh();
}
$("reset").onclick = reset;
reset();
