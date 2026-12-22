# Data notes

## AMADEE-20 (`public/data/amadee-20.json`)

- **Source:** the raw export from the 2021 system: node ID, time and value for each sample.
- **Size:** 67,738 samples from 32 sensors. The converter stops if the counts differ.
- **Interval:** one sample every 10 minutes. Habitat 1, Habitat 2 and Outside have about 2,500 samples per measurement. The airlock has about 930.
- **Gaps:** the longest is about four days. The demo breaks the line there and never fills in values.

| Place     | Name in the original analysis |
| --------- | ----------------------------- |
| Outside   | Cluster 2                     |
| Habitat 1 | Cluster 3                     |
| Habitat 2 | Cluster 4                     |
| Airlock   | Cluster 5                     |

The sensor list of the 2021 dashboard gives these names.

### Read with care

- **H2 and ethanol are raw sensor signals, not concentrations.** The 2021 system labelled them "ppm", but the node firmware sends the raw output of the SGP30 sensor. Use them to see changes, not amounts.
- **eCO2 is an estimate.** The SGP30 calculates it from other gases and does not measure CO2.
- **Altitude is calculated from air pressure**, so it moves with the weather.
- **The very high eCO2 and TVOC peaks in Habitat 1** (eCO2 up to 37,430 ppm) are shown as recorded. Their cause is not known.

## Habitat power (`public/data/power-2019.json`)

- **Source:** inverter readings that a bot posted to the team chat during a mission in March 2019.
- **Size:** 3,003 readings, with nine measurements used from each.
- **Time:** the time of the chat message, not of the measurement.
- **Left out:** solar power in watts (`pv_watts`), which the inverter reported as 0 throughout.

## File format

Times are milliseconds since 1 January 1970, UTC. Each sensor has two lists of the same length:

```json
{ "mission": "amadee-20", "sensors": { "<node id>": { "times": [], "values": [] } } }
```

## Convert again

```sh
node tools/convert-amadee-20.mjs <folder with value.txt, timestamps.txt and node_ids.txt>
node tools/convert-power-2019.mjs <power-bot-messages.csv>
```
