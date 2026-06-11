# Wallbox API Mapping

## Purpose

This document describes how the Wallbox Cloud API is mapped to Homey capabilities.

The goal is to isolate the Homey application from changes in the Wallbox API by documenting every field that is used and how it is interpreted.

---

# API Endpoint

Current implementation:

```text
GET /v3/chargers/groups
```

---

# Example response

```json
{
  "id": 1305701,
  "uid": "01K4F35QZ8BVAYWQ2GWWN9S6ZT",
  "access": true,
  "name": "Pulsar Pro Socket SN 1305701",
  "status": 194,
  "locked": 0,
  "maxChargingCurrent": 16,
  "addedEnergy": 0,
  "chargingPower": 3.427,
  "chargingTime": 0,
  "energyUnit": "kWh",
  "powerUnit": "kW",
  "wifiSignal": 41,
  "remoteAction": 0,
  "software": {
    "updateAvailable": false,
    "currentVersion": "6.13.2",
    "latestVersion": "6.13.2"
  }
}
```

---

# Homey Capability Mapping

| Wallbox field        | Example | Homey capability           | Conversion              | Status |
| -------------------- | ------- | -------------------------- | ----------------------- | ------ |
| `status`             | `194`   | `status`                   | Status mapping          | ✅      |
| `status`             | `194`   | `evcharger_charging_state` | Charging → `plugged_in` | ✅      |
| `locked`             | `0`     | `locked`                   | `0=false`, `1=true`     | ✅      |
| `maxChargingCurrent` | `16`    | `measure_current`          | Direct                  | ✅      |
| `chargingPower`      | `3.427` | `measure_power`            | `kW × 1000 → W`         | ✅      |
| `addedEnergy`        | `0`     | `meter_power`              | Direct                  | ✅      |

---

# Known Status Codes

| Code | Meaning      |
| ---- | ------------ |
| 161  | Ready        |
| 162  | Ready        |
| 163  | Disconnected |
| 178  | Paused       |
| 180  | Waiting      |
| 181  | Waiting      |
| 182  | Paused       |
| 183  | Waiting      |
| 184  | Waiting      |
| 185  | Waiting      |
| 186  | Waiting      |
| 187  | Waiting      |
| 188  | Waiting      |
| 189  | Waiting      |
| 193  | Charging     |
| 194  | Charging     |
| 195  | Charging     |
| 196  | Discharging  |
| 209  | Locked       |
| 210  | Locked       |

---

# Currently Unused API Fields

| Field                      | Possible future use          |
| -------------------------- | ---------------------------- |
| `uid`                      | Diagnostics                  |
| `access`                   | Availability                 |
| `ocppReady`                | Diagnostics                  |
| `ocppConnectionStatus`     | Diagnostics                  |
| `connectionType`           | Diagnostics                  |
| `chargingTime`             | Session duration             |
| `wifiSignal`               | Signal strength              |
| `chargerLoadType`          | Diagnostics                  |
| `energyPrice`              | Cost calculation             |
| `energyCost`               | Cost calculation             |
| `remoteAction`             | Diagnostics                  |
| `software.currentVersion`  | Firmware information         |
| `software.latestVersion`   | Firmware information         |
| `software.updateAvailable` | Firmware update notification |
| `midStatus`                | Diagnostics                  |
| `midEnabled`               | Diagnostics                  |
| `country`                  | Diagnostics                  |
| `operationMode`            | Diagnostics                  |

---

# Notes

* `chargingPower` is returned by the Wallbox API in **kW**.
* Homey `measure_power` expects **W**.

Example:

```text
3.427 kW → 3427 W
```

* `addedEnergy` appears to represent the energy charged during the current session in **kWh**.
* On the tested Homey version, `evcharger_charging_state` does not accept the enum value `charging`. Therefore the current implementation maps a charging vehicle to `plugged_in`, while the custom `status` capability provides the detailed state.

---

# Future Work

Potential future capabilities:

* Firmware version
* WiFi signal strength
* Charging time
* Energy costs
* OCPP status
* MID status
* Diagnostics page

This document should be updated whenever the Wallbox API or the Homey implementation changes.
