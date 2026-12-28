/** Share Extension: faz o CineShelf aparecer na folha de compartilhamento do iOS. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'share',
  name: 'CineShelfShare',
  displayName: 'CineShelf',
  bundleIdentifier: '.share',
  deploymentTarget: '16.4',
  frameworks: ['AVFoundation', 'ImageIO', 'UIKit', 'UniformTypeIdentifiers', 'Vision'],
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
