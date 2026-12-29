# Wayline

What if a faster trip requires changing trains, but you need more time to reach the next platform? Wayline compares arrival times and transfers, then redraws the route when service changes. Port Alder is a fictional network of 17 stations and five bidirectional lines.

[![Wayline showing the 24-minute route from West Park to Airport and a 32-minute direct alternative](./docs/desktop.png)](./docs/desktop.png)

[Phone layout](./docs/mobile.png) · [Route search](./router.js) · [Independent simulation](./test/router.test.js) · [CI runs](https://github.com/Jonathan-Seyi/ai-projects/actions/workflows/wayline.yml)

## Try it in a minute

[Download the portfolio ZIP](https://github.com/Jonathan-Seyi/ai-projects/archive/refs/heads/main.zip), extract it and open `wayline/index.html` in a modern browser. The page runs offline, with no server, account, API token or build step.

1. Keep the initial 08:00 departure from West Park to Airport. Take Crosscity at 08:02 and change at Central. The Harbour train leaves at 08:14 and reaches Airport at **08:24**.
2. Select **Direct** to trace the 08:00 Bayside train. It arrives eight minutes later and avoids the transfer.
3. Set **Minimum transfer** to five minutes. The four-minute connection is too tight, so the direct train becomes the best option.
4. Reset and suspend Harbour to simulate a closure. Suspend Crosscity and Bayside too and check the disconnected state. The simulation never silently moves a trip to tomorrow.

## How the search works

[The router](./router.js) compiles each line into two ordered services with cumulative travel times. For each boarding point the next departure is computed from the first train, the interval and that station’s offset. This lets a passenger board the final train downstream even after it has left the terminus.

Each round adds one ride and considers every downstream stop. A later arrival with the same or more boardings can be discarded because an earlier passenger can wait for that train. A faster arrival with an extra transfer stays in contention. Predecessor links reconstruct the itinerary only for useful destination results. The returned options form a **Pareto frontier** ordered by arrival time, with every slower option requiring fewer rides.

The worst-case work per round is proportional to the sum of squared line lengths. Scanning downstream stops keeps the implementation small for this network. A city-scale version could scan each affected line once per round. The model assumes uniform headways, identical running times per service, no overtaking, a single service day and a transfer allowance independent of direction or platform. It does not use live transit data.

## Verification

With Node.js 22 or newer, run the following from `wayline`.

```sh
node --test test/router.test.js
```

The reference model in [router.test.js](./test/router.test.js) follows each individual train minute by minute and records the fewest boardings reaching each station. It checks the optimized search on **2,312 queries** across every ordered pair of stations and eight scenarios. Other tests cover exact connection times, missed departures, invalid schedules, ties, closures and reverse trips.

[GitHub Actions](../.github/workflows/wayline.yml) also runs [browser checks](./test/browser.cjs) with the network disabled at desktop and phone widths. To repeat these with Chrome installed, add the test driver locally.

```sh
npm install --no-save --no-package-lock --ignore-scripts playwright-core@1.62.1
```

```sh
node test/browser.cjs
```

The browser test writes screenshots to `wayline-1366.png` and `wayline-390.png`. The application itself has no external dependencies.
