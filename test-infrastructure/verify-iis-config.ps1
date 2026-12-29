$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testDirectory = Join-Path $root '.tmp/p0-iis-config'
New-Item -ItemType Directory -Force -Path $testDirectory | Out-Null
$template = 'C:\Program Files\IIS Express\config\templates\PersonalWebServer\applicationhost.config'
$doc = New-Object System.Xml.XmlDocument
$doc.Load($template)
$sites = $doc.SelectSingleNode('/configuration/system.applicationHost/sites')
foreach ($site in @($sites.SelectNodes('site'))) { $sites.RemoveChild($site) | Out-Null }
$site = $doc.CreateElement('site'); $site.SetAttribute('name','P0'); $site.SetAttribute('id','1')
$app = $doc.CreateElement('application'); $app.SetAttribute('path','/')
$virtual = $doc.CreateElement('virtualDirectory'); $virtual.SetAttribute('path','/'); $virtual.SetAttribute('physicalPath',(Join-Path $root 'public'))
$app.AppendChild($virtual) | Out-Null; $site.AppendChild($app) | Out-Null
$bindings = $doc.CreateElement('bindings'); $binding = $doc.CreateElement('binding')
$binding.SetAttribute('protocol','http'); $binding.SetAttribute('bindingInformation','127.0.0.1:51999:localhost')
$bindings.AppendChild($binding) | Out-Null; $site.AppendChild($bindings) | Out-Null; $sites.AppendChild($site) | Out-Null
$config = Join-Path $testDirectory 'applicationhost.config'; $doc.Save($config)
$env:IIS_USER_HOME = $testDirectory
& 'C:\Program Files\IIS Express\appcmd.exe' list config 'P0/' '/section:system.webServer/rewrite/outboundRules' ('/apphostconfig:'+$config)
exit $LASTEXITCODE
