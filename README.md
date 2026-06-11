# Wallbox Charger for Homey

## Overview

This app adds support for Wallbox EV chargers to Homey.

The app has been updated to work with the current Wallbox Cloud API while preserving existing Homey devices and flows whenever possible.

## Features

* Start charging
* Pause charging
* Change maximum charging current
* Read current charging power
* Read configured charging current
* Read charging status
* Repair existing devices by updating credentials
* Existing Homey flows continue to work

## Supported API

The app uses the current Wallbox Cloud API.

Implemented:

* Authentication
* Charger status
* Remote actions
* Maximum charging current

## Installation

1. Install the app.
2. Add your Wallbox charger.
3. Enter your Wallbox credentials.
4. Homey will communicate with your charger through the Wallbox Cloud API.

## Current Status

### Working

* Authentication
* Status polling
* Start charging
* Pause charging
* Change charging current
* Existing devices
* Existing flows
* Repair credentials

### Planned improvements

* Improved capability mapping
* Better diagnostics
* API documentation
* Code cleanup and refactoring

## Development

This project is actively maintained and improvements are welcome through issues and pull requests.
