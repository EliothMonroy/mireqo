const { withEntitlementsPlist } = require('expo/config-plugins');

// Mireqo only schedules notifications on the phone. expo-notifications also adds
// the iOS push capability, which a free Apple account cannot sign. List this
// before expo-notifications: a mod added earlier runs later.
module.exports = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });
