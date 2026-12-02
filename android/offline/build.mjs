import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('.', import.meta.url))
const root = fileURLToPath(new URL('../..', import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const [major = 0, minor = 1, patch = 0] = String(pkg.version || '0.1.0').split('.').map(n => Number(n) || 0)
const versionTag = patch > 0 ? `${major}.${minor}.${patch}` : `${major}.${minor}`
const versionCode = String(Math.max(1, major * 10000 + minor * 100 + patch))
const dist = join(root, 'dist')
const scratch = join(root, 'node_modules', '.tmp', 'offline-apk')
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(process.env.LOCALAPPDATA, 'Android', 'Sdk')
const jdk = process.env.JAVA_HOME ?? join(process.env.LOCALAPPDATA, 'Android', 'jdk21')
const tools = join(sdk, 'build-tools', '35.0.0')
const platform = join(scratch, 'android.jar')
const fromJdk = name => join(jdk, 'bin', name + '.exe')
const run = (file, args, cwd = scratch) => execFileSync(file, args, { cwd, stdio: 'inherit' })

if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm.cmd run build before packaging.')
const work = join(scratch, String(Date.now()))
const classes = join(work, 'classes')
const assets = join(work, 'assets')
const signed = join(work, 'signed.apk')
const apkDir = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'offline')
const apk = join(apkDir, `上海滩股神-v${versionTag}.apk`)
const key = join(scratch, 'debug.keystore')
for (const folder of [classes, assets, apkDir]) mkdirSync(folder, { recursive: true })
cpSync(dist, join(assets, 'public'), { recursive: true })
cpSync(join(source, 'res'), join(work, 'res'), { recursive: true })
cpSync(join(source, 'AndroidManifest.xml'), join(work, 'AndroidManifest.xml'))
cpSync(join(sdk, 'platforms', 'android-35', 'android.jar'), platform)

const javac = spawnSync(fromJdk('javac'), ['-J-Duser.language=en', '--release', '17', '-encoding', 'UTF-8',
  '-cp', platform, '-d', classes, join(source, 'OfflineActivity.java')], { cwd: scratch, encoding: 'utf8' })
const bytecode = readdirSync(classes, { recursive: true }).filter(name => name.endsWith('.class')).map(name => join(classes, name))
// A restricted Windows sandbox can deny ZIP filesystem cleanup after javac has finished emitting bytecode.
const cleanupOnly = javac.status === 3 && bytecode.length === 2
  && javac.stderr.includes('Fatal Error: Cannot close compiler resources')
  && javac.stderr.includes('java.nio.file.AccessDeniedException')
if (javac.status !== 0 && !cleanupOnly) throw new Error(javac.stderr || String(javac.error))
run(fromJdk('java'), ['-cp', join(tools, 'lib', 'd8.jar'), 'com.android.tools.r8.D8', '--min-api', '26', '--lib', platform, '--output', work, ...bytecode])
// Keep AAPT arguments relative because the Windows native tools can misread Unicode absolute paths.
run(join(tools, 'aapt2.exe'), ['compile', '--dir', 'res', '-o', 'resources.zip'], work)
run(join(tools, 'aapt2.exe'), ['link', '-I', '../android.jar', '--manifest', 'AndroidManifest.xml', '--min-sdk-version', '26',
  '--target-sdk-version', '34', '--version-code', versionCode, '--version-name', pkg.version, '-o', 'unsigned.apk', 'resources.zip'], work)
run(fromJdk('jar'), ['--update', '--file', 'unsigned.apk', 'assets', 'classes.dex'], work)
run(join(tools, 'zipalign.exe'), ['-f', '4', 'unsigned.apk', 'aligned.apk'], work)
if (!existsSync(key)) {
  run(fromJdk('keytool'), ['-genkeypair', '-keystore', key, '-alias', 'androiddebugkey', '-storepass', 'android',
    '-keypass', 'android', '-dname', 'CN=Android Debug,O=Android,C=US', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000'])
}
const signer = join(tools, 'lib', 'apksigner.jar')
run(fromJdk('java'), ['-jar', signer, 'sign', '--ks', key, '--ks-pass', 'pass:android', '--out', 'signed.apk', 'aligned.apk'], work)
run(fromJdk('java'), ['-jar', signer, 'verify', '--verbose', 'signed.apk'], work)
run(join(tools, 'aapt.exe'), ['dump', 'badging', 'signed.apk'], work)
const entries = execFileSync(fromJdk('jar'), ['--list', '--file', 'signed.apk'], { cwd: work, encoding: 'utf8' }).split(/\r?\n/)
const art = readdirSync(join(root, 'public', 'art')).filter(name => name.endsWith('.png'))
if (!art.every(name => entries.includes('assets/public/art/' + name)) || !entries.includes('assets/public/studio.html')
  || !entries.includes('assets/public/index.html') || !entries.includes('classes.dex')
  || !entries.some(entry => entry.startsWith('assets/public/assets/') && entry.endsWith('.js'))
  || !entries.some(entry => entry.startsWith('assets/public/assets/') && entry.endsWith('.css'))) {
  throw new Error('APK is missing its offline web assets.')
}
cpSync(signed, apk)
console.log(apk)
