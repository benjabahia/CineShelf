Pod::Spec.new do |s|
  # Precisa ser diferente do nome da extensão (targets/share): os dois viram módulos Swift.
  s.name           = 'CineShelfInbox'
  s.version        = '1.0.0'
  s.summary        = 'Caixa de entrada das partilhas recebidas pela Share Extension.'
  s.author         = 'CineShelf'
  s.homepage       = 'https://github.com/expo/expo'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation', 'ImageIO', 'Vision'
  # Só existe a partir do iOS 26: sem 'weak', o app não abriria em aparelhos mais antigos.
  s.weak_frameworks = 'FoundationModels', 'Speech'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
