# Splitcast for Windows

Watch two, three or four sports broadcasts in one window. Use the guide to pick games, choose a screen for sound, and press F for theater mode. Read Start-Here.txt for shortcuts, scores, alerts and recovery options.

## Run

Use Windows x64 with .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. Run Splitcast.exe alongside the two WebView2 DLLs. The MSI creates shortcuts. This personal build is unsigned.

The app blocks pop-ups, downloads and website permission requests. It never needs a browser extension or an installer offered inside a stream. Some sources are offline, delayed, or only work in a browser. The optional Browser tabs grid requires explicit tab selection and can only display what the browser allows. Stop sharing when finished.

## Build and test

From this folder in PowerShell 7 on Windows, with Node.js 18 or later installed, run one of the following commands.

- `.\Build.ps1` runs the JavaScript checks and compiles the app.
- `.\Build.ps1 -Check` also runs the offline Windows integration suite. Results go to `verify\result.log`.
- `.\Build.ps1 -Check -Package` also creates a checked ZIP, MSI and standalone browser grid in `releases`. An existing release is preserved.

The tests use generated media in an isolated profile. Only the checks executable embeds test pages. The release app uses the live guide. No test captures or viewing profiles go in the ZIP.

## Verify a live lineup

Open **?** and choose **Test 4 live games**. An empty grid opens four guide entries muted. If an entry explicitly has no listed sources, automatic switching can try up to four other events during the first 35 seconds. A viewer-selected lineup keeps its chosen events.

The check requires 20 seconds of simultaneous advancing video. Watch all four pictures and match the teams to the guide. A moving advertisement or unrelated clip can still advance. Check again after a source changes. Never report a live pass from an offline run.

## Source map

- `Source\Splitcast.cs` hosts WebView2 and controls the native player windows.
- `Source\player.js` fits the player, filters overlays and reports playback.
- `Source\views.js` and `Source\studio.js` handle recovery, layouts and the four-game test.
- `Source\guide.js`, `Source\Scores.cs` and `Source\scores.js` drive the guide, scores and notifications.
- `Source\Browser.html` is the optional browser grid.
- `Source\regression.cjs`, `Source\Checks.cs` and `Source\StudioChecks.cs` contain the tests.
