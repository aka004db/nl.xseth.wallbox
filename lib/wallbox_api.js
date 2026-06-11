const util = require('./util.js');
const Homey = require('homey');

module.exports = class WallboxAPI {

  constructor(user, pass, homey) {
    this._user = user;
    this._pass = pass;
    this.homey = homey;
    this._version = this.homey.app.manifest.version;

    this._baseUrl = "https://api.wall-box.com/";
    this._authUrl = "https://user-api.wall-box.com/users/signin";

    this._headers = {
      "Accept": "application/json",
      "Content-Type": "application/json;charset=UTF-8",
      "User-Agent": `Homey-WallBox (nl.xseth.wallbox/${this._version})`
    };
  }

  async authenticate() {
    const authHeaders = {
      "Accept": "application/json",
      "Content-Type": "application/json;charset=UTF-8",
      "User-Agent": `Homey-WallBox (nl.xseth.wallbox/${this._version})`,
      "Authorization": "Basic " + Buffer.from(`${this._user}:${this._pass}`).toString('base64'),
      "Partner": "wallbox"
    };

    const res = await fetch(this._authUrl, {
      method: 'GET',
      headers: authHeaders
    });

    const bodyText = await res.text();

    if (!res.ok) {
      throw new Error(`Auth failed HTTP ${res.status}: ${bodyText}`);
    }

    let result;
    try {
      result = JSON.parse(bodyText);
    } catch (err) {
      throw new Error(`Auth failed: invalid JSON response: ${bodyText}`);
    }

    this._jwt =
      result?.data?.attributes?.token ||
      result?.attributes?.token ||
      result?.token ||
      result?.jwt;

    if (!this._jwt) {
      throw new Error(`Auth failed: token not found in response: ${bodyText}`);
    }

    this._headers['Authorization'] = 'Bearer ' + this._jwt;

    this.homey.log('Succesfully authenticated with user: ', this._user);
  }

  async getChargers() {
    const url = this._baseUrl + 'v3/chargers/groups';
    const res = await fetch(url, { headers: this._headers });

    if (!res.ok) {
      const bodyText = await res.text();
      throw new Error(`getChargers failed HTTP ${res.status}: ${bodyText}`);
    }

    this.homey.log('Succesfully got charger list');
    return await res.json();
  }

  async getChargerStatus(chargerId) {
  const url = this._baseUrl + 'v3/chargers/groups';
  const res = await fetch(url, { headers: this._headers });

  const bodyText = await res.text();

  if (!res.ok) {
    throw new Error(`getChargerStatus failed HTTP ${res.status}: ${bodyText}`);
  }

  let data;
  try {
      data = JSON.parse(bodyText);
  }
  catch(err) {
      throw new Error(
          `Invalid JSON from Wallbox API: ${bodyText}`
      );
  }
  const groups = data?.result?.groups || [];

  for (const group of groups) {
    const chargers = group.chargers || [];
    for (const charger of chargers) {
      if (Number(charger.id) === Number(chargerId)) {
        this.homey.log('Succesfully got charger status via groups');

        return {
          status_id: charger.status || 0,
          charging_power: charger.chargingPower || 0,
          added_energy: charger.addedEnergy || 0,
          config_data: {
            locked: charger.locked === 1 || charger.locked === true ? 1 : 0,
            max_charging_current: charger.maxChargingCurrent || 0,
            max_available_current: 32
          }
        };
      }
    }
  }

  throw new Error(`Charger ${chargerId} not found in groups`);
}

  async _setChargerProperties(chargerId, data) {
    const url = `${this._baseUrl}v2/charger/${chargerId}`;
    data = JSON.stringify(data);

    const res = await fetch(url, {
      method: 'PUT',
      body: data,
      headers: this._headers
    });

    util.checkStatus(res);

    this.homey.log('Succesfully set properties: ', data);

    return await res.json();
  }

  async _setCharging(chargerId, data) {
    const url = `${this._baseUrl}v3/chargers/${chargerId}/remote-action`;
    data = JSON.stringify(data);

    const res = await fetch(url, {
      method: 'POST',
      body: data,
      headers: this._headers
    });

    util.checkStatus(res);

    this.homey.log('Pause/Resumed charging', data);

    return await res.json();
  }

  async unlockCharger(chargerId) {
    await this._setChargerProperties(chargerId, { locked: 0 });
  }

  async lockCharger(chargerId) {
    await this._setChargerProperties(chargerId, { locked: 1 });
  }

  async pauseCharging(chargerId) {
    await this._setCharging(chargerId, { action: 2 });
  }

  async resumeCharging(chargerId) {
    await this._setCharging(chargerId, { action: 1 });
  }

  async setMaxChargingCurrent(chargerId, maxChargingCurrent) {
    const MIN_CURRENT = 1;
    const stats = await this.getChargerStatus(chargerId);
    const MAX_CURRENT = stats['config_data']['max_available_current'];

    if (MIN_CURRENT > maxChargingCurrent || MAX_CURRENT < maxChargingCurrent) {
      throw Error(this.homey.__("errors.max_amperage", {
        MIN_CURRENT: MIN_CURRENT,
        MAX_CURRENT: MAX_CURRENT,
        maxChargingCurrent: maxChargingCurrent
      }));
    }

    await this._setChargerProperties(chargerId, {
      maxChargingCurrent: maxChargingCurrent
    });
  }
}