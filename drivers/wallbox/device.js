'use strict';

console.log('=== WALLBOX DEVICE FILE LOADED ===');

const Homey = require('homey');
const status_util = require('../../lib/statuses');
const WallboxAPI = require('../../lib/wallbox_api');

const POLL_INTERVAL = 61;

const REQUIRED_CAPABILITIES = [
  'locked',
  'status',
  'onoff',
  'meter_power',
  'measure_current',
  'measure_power',
  'evcharger_charging_state',
];

class WallboxCharger extends Homey.Device {

  async onInit() {
    this.log('=== WALLBOX DEVICE INIT START ===');
    this.log('Device init:', this.getName());

    this._name = this.getName();
    this._id = this.getData().id;

    await this.ensureCapabilities();

    const user = this.getSetting('user');
    const pass = this.getSetting('pass');

    this._api = new WallboxAPI(user, pass, this.homey);

    if (!this.getSetting('polling')) {
      await this.setSettings({ polling: POLL_INTERVAL });
    }

    this.registerCapabilityListener('locked', this.turnLocked.bind(this));
    this.registerCapabilityListener('onoff', this.turnOnOff.bind(this));

    try {
      await this._api.authenticate();
      await this.setAvailable();
    } catch (error) {
      this.error('Authentication failed during init:', error);
      await this.setUnavailable(`Wallbox authentication failed: ${error.message}`);
    }

    try {
      await this.poll();
    } catch (error) {
      this.error('Initial poll failed:', error);
    }

    this.polling = this.homey.setInterval(
      this.poll.bind(this),
      1000 * POLL_INTERVAL
    );

    this.authentication = this.homey.setInterval(
      async () => {
        try {
          await this._api.authenticate();
        } catch (error) {
          this.error('Scheduled authentication failed:', error);
          await this.setUnavailable(`Wallbox authentication failed: ${error.message}`);
        }
      },
      1000 * 60 * 60 * 24 * 2
    );

    this.log('=== WALLBOX DEVICE INIT DONE ===');
  }

  async ensureCapabilities() {
    for (const capability of REQUIRED_CAPABILITIES) {
      if (!this.hasCapability(capability)) {
        this.log(`Adding missing capability: ${capability}`);
        await this.addCapability(capability);
      }
    }
  }

  onDeleted() {
    this.log('Deleting device...', this._name);

    if (this.polling) {
      this.homey.clearInterval(this.polling);
    }

    if (this.authentication) {
      this.homey.clearInterval(this.authentication);
    }
  }

  async poll() {
    let stats;

    try {
      stats = await this._api.getChargerStatus(this._id);
    } catch (error) {
      this.error(`Failed to get charger status: ${error.message}`);
      await this.setUnavailable(`Failed to get charger status: ${error.message}`);
      return;
    }

    const statusId = stats.status_id;
    const status = status_util.getStatus(statusId) || 'Disconnected';
    const previousStatus = this.getCapabilityValue('status');

    this.log(`Charger status id: ${statusId}, mapped status: ${status}`);

    if (status === 'Error') {
      await this.setUnavailable('Wallbox charger reports an error');
    } else {
      await this.setAvailable();
    }

    await this.updateCapabilityValue('status', status);
    const chargingStateMap = {
      Charging: 'plugged_in',
      Ready: 'plugged_in',
      Waiting: 'plugged_in',
      Paused: 'plugged_in',
      Locked: 'plugged_in',
      Disconnected: 'plugged_out',
      Error: 'error',
      Updating: 'unknown',
    };

    await this.updateCapabilityValue(
      'evcharger_charging_state',
      chargingStateMap[status] || 'unknown'
    );

    const isLocked = Boolean(stats.config_data && stats.config_data.locked);
    await this.updateCapabilityValue('locked', isLocked);

    const isOnOff = status !== 'Paused';
    await this.updateCapabilityValue('onoff', isOnOff);

    const amps = Number(stats.config_data?.max_charging_current || 0);
    const kw = Number(stats.charging_power || 0);
    const watts = kw * 1000;

    await this.updateCapabilityValue('measure_current', amps);
    await this.updateCapabilityValue('measure_power', watts);

    if (status === 'Charging') {
      const kwh = Number(stats.added_energy || 0);
      await this.updateCapabilityValue('meter_power', kwh);
    }

    if (previousStatus !== status) {
      this.triggerStatusChange(previousStatus, status);
    }
  }

  async updateCapabilityValue(capability, value) {
    if (!this.hasCapability(capability)) {
      this.log(`Skipping missing capability: ${capability}`);
      return;
    }

    const currentValue = this.getCapabilityValue(capability);

    if (currentValue !== value) {
      this.log(`Setting [${capability}]:`, value);
      await this.setCapabilityValue(capability, value);
    }
  }

  triggerStatusChange(previousStatus, newStatus) {
    const tokens = {
      status: newStatus,
    };

    this.driver.trigger('status_changed', this, tokens);

    if (newStatus === 'Error' || newStatus === 'Updating') {
      return;
    }

    if (previousStatus === 'Charging' && newStatus !== 'Charging') {
      this.driver.trigger('charging_ended', this);
    }

    if (previousStatus === 'Disconnected' && newStatus !== 'Disconnected') {
      this.driver.trigger('car_connected', this);
    }

    if (previousStatus !== 'Disconnected' && newStatus === 'Disconnected') {
      this.driver.trigger('car_unplugged', this);
    }

    if (newStatus === 'Charging') {
      this.driver.trigger('charging_started', this);
    }
  }

  async turnLocked(value) {
    if (value) {
      await this._api.lockCharger(this._id);
    } else {
      await this._api.unlockCharger(this._id);
    }

    await this.poll();
  }

  async turnOnOff(value) {
    if (value) {
      await this._api.resumeCharging(this._id);
    } else {
      await this._api.pauseCharging(this._id);
    }

    await this.poll();
  }

  async setAmpere(amperage) {
    await this._api.setMaxChargingCurrent(this._id, amperage);
    await this.poll();
  }

}

module.exports = WallboxCharger;