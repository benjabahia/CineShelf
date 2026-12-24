const { withXcodeProject } = require('expo/config-plugins');

/** Expõe o App Group como build setting, lido por targets/share/Info.plist. */
module.exports = (config, { appGroup }) =>
  withXcodeProject(config, (mod) => {
    for (const entry of Object.values(mod.modResults.pbxXCBuildConfigurationSection())) {
      if (entry.buildSettings) entry.buildSettings.CINESHELF_APP_GROUP = `"${appGroup}"`;
    }
    return mod;
  });
