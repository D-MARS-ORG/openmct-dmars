# Design

How the demo works, and why it is built this way. Start here if you want to change it or explain it to someone.

## The idea in one example

A sensor in Habitat 1 measured 37,430 ppm of eCO2 on 17 October 2021 at 14:52:45 UTC. At 14:55, the two rooms know different things:

| Room            | May see samples up to | Newest reading it has | Value      |
| --------------- | --------------------- | --------------------- | ---------- |
| Habitat (Mars)  | 14:55                 | 14:52:45              | 37,430 ppm |
| Mission Support | 14:45                 | 14:42:43              | 1,983 ppm  |

The peak reaches Earth at 15:02:45. Earth's plot then shows it at **14:52:45**, the time it was measured, not the time it arrived.

Everything else in the project exists to make this one difference correct and easy to see.

## The parts

```mermaid
flowchart TB
  F[Recording and habitat file] --> C[Side-by-side page]
  C -->|playback state| H & E
  subgraph H[Habitat room]
    direction LR
    S1[Source] --> D1[Downlink: 0 min] --> O1[Open MCT]
  end
  subgraph E[Earth room]
    direction LR
    S2[Source] --> D2[Downlink: 10 min] --> O2[Open MCT]
  end
  F --> H & E
```

| Part              | Its one job                                                   | Code                                                              |
| ----------------- | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Habitat file      | Describes a mission: places, sensors, units, delay and events | [`public/missions/`](../public/missions)                          |
| Source            | Answers "which samples lie between these two times?"          | [`src/core/source.ts`](../src/core/source.ts)                     |
| Downlink          | Decides which samples a room may see                          | [`src/core/downlink.ts`](../src/core/downlink.ts)                 |
| Playback          | Works out the mission time                                    | [`src/core/playback.ts`](../src/core/playback.ts)                 |
| Room              | Connects those parts to Open MCT                              | [`src/room.ts`](../src/room.ts), [`src/openmct/`](../src/openmct) |
| Side-by-side page | Shows both rooms and controls their time                      | [`src/console.ts`](../src/console.ts)                             |

Both rooms run the same code. The only differences are the room's name and its delay.

## How does Earth see a sample late, but with its original time?

A room never reads the recording directly. It asks its downlink, which applies one rule:

> A sample is visible when its time is at or before **mission time minus the delay**.

The delay changes **when** a sample may be seen. It never changes the sample.

Data can reach Open MCT in more than one way, and the rule has to hold for each:

- **History:** a plot asks for a time range. The downlink cuts off the end of the range.
- **Live updates:** four times a second, the downlink hands over the samples that have just become visible.
- **Gaps:** when a sensor has been silent for more than 25 minutes, the line breaks. The break appears only when the next sample is visible. Otherwise Earth would learn too early that the sensor is back.

One test steps through time in half-minute steps and checks that Earth never gets a sample that is too young.

## How do both rooms stay at the same moment?

If the page kept sending the time, each room would only be as accurate as the last message it received. Instead, the page sends a short description only when something changes, such as a pause, a new speed or a jump:

> "At real time R, the mission time was M, and it runs at 60x."

From that, each room calculates the same mission time by itself:

```
mission time = M + (real time now - R) × speed
```

Open MCT accepts custom clocks, so each room gives it one that shows this mission time. Its plots then follow the replay as if it were happening now. At 60x, a ten-minute delay takes ten seconds.

Each room is a complete Open MCT in its own frame, because Open MCT expects to have a page to itself. It also means a room can be opened alone, on a separate screen.

## Why is the delay only "for show" here, and what would a real exercise need?

The demo has no server. The browser downloads the whole recording, including samples that Earth should not have yet. The page does not show them, but anyone can open the browser's developer tools and read them.

That is fine for a demo. In a real exercise, the people on Earth must not be able to look ahead, so the data must not reach their browser early. That needs a server for Earth that:

1. receives samples from the habitat,
2. holds each one until it is ten minutes old, and
3. only then lets Earth's rooms ask for it.

The rule stays the same and moves to the server. [Hosting](hosting.md#mission-two-sites) describes that setup.

## Why did the database cost grow in 2021, and how was it fixed?

The dashboard read its data from Firebase, a cloud database that charges for the amount of data downloaded. At first, to get one new value, the server downloaded **everything** that sensor had ever recorded, and it did so again at each update.

Take a sensor that reports every ten minutes, read at the same pace. After 30 days it has 4,320 samples. Reading them all 144 times a day downloads about 622,000 samples, to learn 144 new ones. The next day it is more. And that is one sensor of more than 30.

**The fix:** in September and October 2021 we changed the server to read only the newest 50 records, and to update less often. The size of a read no longer depended on how much history there was, so the cost stopped growing.

This version has no database, and each visitor downloads one file of fixed size. For a future live version, the lesson is to ask only for what is new.

### What else changed since 2021

| 2021                                                        | Now                                                         |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| Values were stamped with the time the server passed them on | Samples keep the time they were measured                    |
| A delayed value that was missing became 0                   | Missing data is shown as a gap, because 0 is also a reading |
| Each room had its own copy of the sensor list               | One habitat file, and the room is a setting                 |

The 2021 code is kept under the tag [`amadee-20`](https://github.com/D-MARS-ORG/openmct-dmars/tree/amadee-20).

## Why are AMADEE-20 and the 2019 power readings separate missions?

They were recorded two and a half years apart: the power readings in March 2019, the air readings in October and November 2021. On one screen they would look as if they happened together, and someone could conclude that a full battery and a warm airlock had something to do with each other.

As separate missions, each has its own file, sensors, events and timeline. It also keeps the code simple: a mission is a set of files plus one line in the list of missions, and the rooms and the delay work the same for all of them.

The recordings are shown as they are, even where they look odd. The cause of the 37,430 ppm peak, for example, is unknown. [The data notes](data.md) list what to be careful with.

## Read the code in this order

1. [`public/missions/amadee-20.json`](../public/missions/amadee-20.json): what a mission is.
2. [`src/core/downlink.ts`](../src/core/downlink.ts): the delay rule, and the heart of the project.
3. [`tests/unit/downlink.test.ts`](../tests/unit/downlink.test.ts): the same rule as examples.
4. [`src/core/playback.ts`](../src/core/playback.ts): mission time.
5. [`src/room.ts`](../src/room.ts): how the parts become a room.
6. [`src/openmct/telemetry.ts`](../src/openmct/telemetry.ts): where Open MCT asks for data.

**To see the rule at work,** set `earthDelaySeconds` in the habitat file to `1200`, run `npm run dev`, and jump to the eCO2 peak. Earth now sees it twenty minutes late, and no code has changed.
