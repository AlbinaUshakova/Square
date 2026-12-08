import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));
const plist = (path) => JSON.parse(execFileSync("/usr/bin/plutil", ["-convert", "json", "-o", "-", path], { encoding: "utf8" }));
const hash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const config = json("capacitor.config.json");
assert.equal(config.appId, "com.albinaushakova.square", "Keep the stable bundle identifier");
assert.equal(config.appName, "3² Day");
assert.equal(config.webDir, "dist");
assert.ok(!config.server?.url, "Release must use bundled files, not a development server");
assert.ok(!config.server?.cleartext, "Release must not enable cleartext network access");
assert.ok(!config.server?.allowNavigation?.length, "Release must not allow arbitrary navigation");

const info = plist("ios/App/App/Info.plist");
assert.equal(info.CFBundleDisplayName, config.appName);
assert.equal(info.ITSAppUsesNonExemptEncryption, false);
assert.ok(!Object.keys(info).some((key) => key.endsWith("UsageDescription")), "Review any newly requested permission");
const privacy = plist("ios/App/App/PrivacyInfo.xcprivacy");
assert.equal(privacy.NSPrivacyTracking, false);
assert.deepEqual(privacy.NSPrivacyCollectedDataTypes, []);
assert.deepEqual(privacy.NSPrivacyTrackingDomains, []);
assert.deepEqual(privacy.NSPrivacyAccessedAPITypes, []);
const project = read("ios/App/App.xcodeproj/project.pbxproj");
assert.ok(project.includes("PrivacyInfo.xcprivacy in Resources"));
assert.ok(project.includes("MARKETING_VERSION = 1.0.0;"));
assert.ok(project.includes("CURRENT_PROJECT_VERSION = 1;"));
assert.ok(existsSync("ios/App/App.xcodeproj/xcshareddata/xcschemes/Square.xcscheme"));

const iconDir = "ios/App/App/Assets.xcassets/AppIcon.appiconset";
const iconName = json(join(iconDir, "Contents.json")).images[0].filename;
const icon = readFileSync(join(iconDir, iconName));
assert.equal(icon.subarray(1, 4).toString(), "PNG");
assert.equal(icon.readUInt32BE(16), 1024, "App Store icon width");
assert.equal(icon.readUInt32BE(20), 1024, "App Store icon height");
assert.equal(icon[25], 2, "App Store icon must be RGB with no alpha channel");

function filesAt(dir, prefix = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(prefix, item.name);
    return item.isDirectory() ? filesAt(join(dir, item.name), path) : [path];
  });
}
const publicDir = "ios/App/App/public";
assert.ok(existsSync(publicDir), "Run npm run ios:sync first");
for (const path of filesAt("dist")) {
  assert.equal(hash(path), hash(join("dist", path)), `${path}: rebuild the web bundle`);
  assert.equal(hash(path), hash(join(publicDir, path)), `${path}: sync the native bundle`);
}
const nativeConfig = json("ios/App/App/capacitor.config.json");
assert.ok(!nativeConfig.server?.url, "Native generated config contains a development server");
for (const page of ["support.html", "privacy.html"]) {
  assert.ok(read(page).includes('href="./index.html#home"'), `${page} needs a way back`);
  assert.ok(read(page).includes("madebyalbi@gmail.com"));
}
const xcode = execFileSync("xcodebuild", ["-version"], { encoding: "utf8" });
assert.ok(Number(xcode.match(/Xcode (\d+)/)?.[1]) >= 26, "Apple requires Xcode 26 or later for this release");
console.log("iOS source preflight passed: bundled assets match, icon is opaque 1024px, privacy and release configuration are present.");
console.log("This does not verify signing, native behavior, App Store name availability, screenshots, or review acceptance.");
