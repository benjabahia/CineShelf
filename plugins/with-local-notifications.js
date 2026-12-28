const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * O expo-notifications declara push (aps-environment) mesmo quando só há avisos locais.
 * Um Apple ID gratuito não pode assinar esse direito, então ele é retirado.
 */
module.exports = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });
