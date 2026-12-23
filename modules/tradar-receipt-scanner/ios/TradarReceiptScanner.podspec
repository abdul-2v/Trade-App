Pod::Spec.new do |s|
  s.name = 'TradarReceiptScanner'
  s.version = '1.0.0'
  s.summary = 'Private on-device receipt and invoice text recognition'
  s.description = s.summary
  s.license = { :type => 'UNLICENSED' }
  s.author = 'Tradar'
  s.homepage = 'https://github.com/abdul-2v/Trade-App'
  s.platforms = { :ios => '15.1' }
  s.source = { :git => 'https://github.com/abdul-2v/Trade-App.git' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'PDFKit', 'ImageIO', 'UIKit'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
