// Minutes since midnight. Coordinates and bends describe the diagram only.
const network = {
  stations: {
    garden:    { name: "Botanic",   x: 92,  y: 66,  label: "top" },
    hill:      { name: "Hillcrest", x: 228, y: 66,  label: "top" },
    north:     { name: "Northgate", x: 332, y: 66,  label: "top" },
    heights:   { name: "Heights",   x: 514, y: 66,  label: "top" },
    west:      { name: "West Park", x: 92,  y: 216, label: "top" },
    market:    { name: "Market",    x: 240, y: 216, label: "upperRight" },
    central:   { name: "Central",   x: 400, y: 216, label: "upperRight" },
    library:   { name: "Library",   x: 558, y: 216, label: "top" },
    east:      { name: "East End",  x: 746, y: 216, label: "top" },
    old:       { name: "Old Town",  x: 92,  y: 323, label: "right" },
    canal:     { name: "Canal",     x: 240, y: 329, label: "right" },
    expo:      { name: "Expo",      x: 746, y: 295, label: "left" },
    port:      { name: "Portside",  x: 551, y: 376, label: "top" },
    airport:   { name: "Airport",   x: 746, y: 376, label: "bottom" },
    foundry:   { name: "Foundry",   x: 240, y: 440, label: "bottom" },
    bank:      { name: "Southbank", x: 400, y: 440, label: "bottom" },
    stadium:   { name: "Stadium",   x: 563, y: 440, label: "bottom" }
  },
  lines: [
    {
      id: "A", name: "Crosscity", color: "#2859d6",
      stops: ["west", "market", "central", "library", "east"],
      minutes: [4, 4, 4, 4], first: 362, every: 10, last: 1372
    },
    {
      id: "B", name: "Harbour", color: "#00856e",
      stops: ["hill", "north", "central", "port", "airport"],
      minutes: [4, 5, 6, 4], first: 365, every: 12, last: 1373,
      bends: { north: [[400, 134]], central: [[400, 300], [476, 376]] }
    },
    {
      id: "C", name: "Garden", color: "#8345bd",
      stops: ["garden", "market", "canal", "foundry"],
      minutes: [5, 4, 5], first: 360, every: 8, last: 1376,
      bends: { garden: [[160, 66], [240, 146]] }
    },
    {
      id: "D", name: "Bayside", color: "#ce5716",
      stops: ["west", "old", "foundry", "bank", "stadium", "airport"],
      minutes: [6, 7, 6, 7, 6], first: 360, every: 15, last: 1365,
      bends: { old: [[92, 370], [162, 440]], stadium: [[682, 440]] }
    },
    {
      id: "E", name: "Expo", color: "#c52e68",
      stops: ["north", "heights", "east", "expo", "airport"],
      minutes: [5, 7, 4, 5], first: 363, every: 12, last: 1371,
      bends: { heights: [[596, 66]] }
    }
  ]
};

if (typeof module !== "undefined") module.exports = network;
