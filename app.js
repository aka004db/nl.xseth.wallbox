'use strict';

const Homey = require('homey');

class WallboxApp extends Homey.App {

  async onInit() {
    this.log('Wallbox app is running');

    this.homey.flow.getActionCard('resume_charging')
      .registerRunListener(args => args.device.turnOnOff(true));

    this.homey.flow.getActionCard('pause_charging')
      .registerRunListener(args => args.device.turnOnOff(false));

    this.homey.flow.getActionCard('change_ampere')
      .registerRunListener(args => args.device.setAmpere(args.ampere));
  }

}

module.exports = WallboxApp;