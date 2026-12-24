Pod::Spec.new do |s|
  s.name           = 'CineShelfShare'
  s.version        = '1.0.0'
  s.summary        = 'Caixa de entrada das partilhas recebidas pela Share Extension.'
  s.author         = 'CineShelf'
  s.homepage       = 'https://github.com/expo/expo'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
