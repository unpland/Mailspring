// Prints the update feed that Electron's autoUpdater reads with `serverType: 'json'`:
// https://www.electronjs.org/docs/latest/tutorial/updates
const [version, url] = process.argv.slice(2);
if (!version || !url) {
  console.error('Usage: write-update-feed.js <version> <zip url>');
  process.exit(1);
}
const updateTo = { version, name: version, notes: '', pub_date: new Date().toISOString(), url };
console.log(
  JSON.stringify({ currentRelease: version, releases: [{ version, updateTo }] }, null, 2)
);
