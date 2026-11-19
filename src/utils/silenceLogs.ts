// Release builds: silence debug logging. The codebase has hundreds of
// console.log calls, some printing full payment / user payloads, which end up
// in device logs (readable via adb logcat or by other tooling on the phone).
// Imported first in App.tsx so it runs before any other module logs.
// console.error is kept so genuine errors still surface.
if (!__DEV__) {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
  console.warn = noop;
  console.trace = noop;
}

export {};
