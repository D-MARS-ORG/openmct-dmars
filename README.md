# openmct-dmars

Telemetry from a simulated Mars mission, seen from two control rooms: the **habitat on Mars**, live, and **Mission Support on Earth**, ten minutes later. Built on [Open MCT](https://github.com/nasa/openmct), NASA's mission control framework.

**[Open the live demo](https://d-mars-org.github.io/openmct-dmars/)**. It runs in your browser, with nothing to install.

![The habitat sees an eCO2 peak; ten minutes later it reaches Earth](docs/images/delay.gif)

The habitat sees the highest eCO2 reading of the mission as it happens. Earth sees it ten minutes later. The recording above plays at 60x speed.

**Both rooms at the same moment.** The habitat reads 37,430 ppm, while Earth still shows 1,983 ppm:

![Both control rooms, with the eCO2 peak visible only in the habitat](docs/images/side-by-side.png)

| Each room in the full Open MCT                                                    | A second mission: habitat power, 2019                                   |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Temperature, humidity and eCO2 in the full Open MCT](docs/images/full-view.png) | ![The battery level falling to its lowest point](docs/images/power.png) |

## What you are looking at

The data is real. It was recorded by sensors in the [D-MARS](https://www.d-mars.org) habitat during AMADEE-20, a simulated Mars mission in October 2021.

| Mission       | Data                                                                 | Period               |
| ------------- | -------------------------------------------------------------------- | -------------------- |
| AMADEE-20     | 67,738 samples from 32 sensors: four places, eight measurements each | 5 Oct to 11 Nov 2021 |
| Habitat power | 3,003 inverter readings, nine measurements each                      | 7 to 29 Mar 2019     |

These are two separate missions, so the demo never mixes them. Gaps in the recordings appear as gaps. See [the data notes](docs/data.md) for sources, units and known limits.

## Run it

You need [Node.js](https://nodejs.org) 24.14.1 or newer.

```sh
git clone https://github.com/D-MARS-ORG/openmct-dmars.git
cd openmct-dmars
npm ci
npm run dev
```

Open the address it prints. To see the delay, choose an event under **Jump to** and watch the line above each room. At 60x speed, ten minutes take ten seconds.

Each room also works alone: `room.html?room=habitat` and `room.html?room=earth`.

## How it works

```mermaid
flowchart LR
  R[Recording] --> S[Sample source]
  M[Habitat file] --> H & E
  S --> D0[Downlink<br/>no delay] --> H[Habitat room<br/>Open MCT]
  S --> D10[Downlink<br/>10 minutes] --> E[Earth room<br/>Open MCT]
  P[Side-by-side page<br/>play, speed, jump, measurement] -. mission time .-> H & E
```

- **Habitat file** (`public/missions/*.json`): places, sensors, units, delay and events. A new habitat needs a new file, not new code.
- **Sample source** (`src/core/source.ts`): where samples come from. Today it is a recording. A simulator or live sensors can take its place.
- **Downlink** (`src/core/downlink.ts`): the only way a room reads telemetry. A sample is visible once it is old enough, and it keeps its original time.
- **Rooms** (`src/room.ts`, `src/openmct/`): Open MCT with a clock that shows mission time.

[The design notes](docs/design.md) explain each part and the reasons behind it.

In this browser-only demo the delay is for show, because the whole recording is downloaded. In a real exercise a server must hold the data back. [Hosting](docs/hosting.md) describes how.

## Develop

| Command                             | What it does                                         |
| ----------------------------------- | ---------------------------------------------------- |
| `npm run dev`                       | Starts the demo and reloads on changes               |
| `npm test`                          | Tests the delay rule, gaps, playback and data files  |
| `npm run build && npm run test:e2e` | Tests the built demo in Chrome                       |
| `npm run lint`                      | Checks code style; `npm run format` fixes formatting |
| `npm run build`                     | Builds the static site into `dist/`                  |

| Folder    | Contents                                                           |
| --------- | ------------------------------------------------------------------ |
| `src/`    | The two pages and their code                                       |
| `public/` | Recordings and habitat files, served as they are                   |
| `tests/`  | `unit/` for the logic, `e2e/` for the built demo in a browser      |
| `tools/`  | Converters for the original recordings, and the Open MCT copy step |
| `docs/`   | Design, data notes, hosting and images                             |

Every pull request runs all of these. Dependabot proposes updates once a month, grouped.

**To add a mission**, write a converter like those in `tools/`, add a habitat file, and list the mission in `src/console.ts` and `tests/unit/missions.test.ts`.

## Roadmap

1. **Demo** (this version): recorded data, browser only.
2. **Classroom**: a teacher page, a simulator with ready-made scenarios, and delayed messages between the rooms.
3. **Mission**: live sensors, storage that survives restarts, and a separate server for Earth.

## History and lessons

The first version of this dashboard ran during AMADEE-20 in 2021, with live data. Its results and technology were presented at the AMADEE-20 science workshop in Vienna in April 2022. That code is kept under the tag [`amadee-20`](https://github.com/D-MARS-ORG/openmct-dmars/tree/amadee-20).

What this version does differently:

- **Cost.** At first, the server downloaded a sensor's full history from a cloud database at every update, so the cost grew with time. We found the cause and fixed it in autumn 2021 by reading only the newest records. This version needs no database at all.
- **Configuration.** Each control room had its own copy of the sensor list. Now there is one habitat file.
- **Deployment.** Releases were copied to one server by hand. Now they are built and tested automatically.

## Credits

- **Software:** Daniel Dahan and Roy Yosef. Roy wrote much of the 2021 dashboard server, including the first delay.
- **Sensor hardware and data analysis:** Matar Maoz
- **Experiment lead:** Dr. Hilel Rubinstein

## Licence

[Apache 2.0](LICENSE). Open MCT is copyright the United States Government, as represented by the Administrator of NASA; see [NOTICE](NOTICE).
