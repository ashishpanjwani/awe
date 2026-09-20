# Known issues (parked)

## Atlas globe: pins drift / detach during fast rotation

**Symptom:** On the Atlas screen ([lib/screens/wonder_map_screen.dart](lib/screens/wonder_map_screen.dart)), spinning the globe quickly (and sometimes not so quickly) causes the pins to drift away from their real lat/lon positions. While the globe is actively rotating, pins can appear to rotate separately from the globe surface instead of staying stuck to their location.

**Where it's NOT the bug:** `_loadPoints` in `wonder_map_screen.dart` just calls `_globeController.addPoint(...)` with `GlobeCoordinates(wonder.place.lat, wonder.place.lon)` per wonder — this is straightforward and correct.

**Where it likely is:** third-party package `flutter_earth_globe` (pinned `^2.2.1` in [pubspec.yaml](pubspec.yaml), and 2.2.1 is currently the latest published version — no upgrade available).

In [rotating_globe.dart](https://github.com/Pana-g/flutter_earth_globe) (installed at `~/.pub-cache/hosted/pub.dev/flutter_earth_globe-2.2.1/lib/rotating_globe.dart`):
- The globe surface is drawn by a GPU fragment shader (`SphereShaderPainter`, via `_buildGpuSphere`), fed `rotationX`/`rotationZ`.
- The pins are drawn by a separate `CustomPainter` (`GpuForegroundPainter`, via `_calculateForegroundPositions`), fed `rotationY`/`rotationZ`. (`rotationY` is maintained as the negative of `rotationX` throughout the pan/fling handlers, so they're mathematically consistent at rest.)
- Both are computed synchronously from the same state within one `build()`, so in principle they should never disagree. The practical suspicion is a small, otherwise-invisible per-frame rendering lag between the shader-painted sphere layer and the canvas-painted pin layer, which only becomes visually obvious when the rotation delta between two frames is large — i.e. during a fast/furious drag or fling.
- The package's 2.2.1 changelog already claims one fix in this area ("Fixed coordinate mapping issue where points on the globe were incorrectly placed or disappeared at certain rotations (Fixes #27)"), but that reads as a static/geometric fix at certain angles, not this dynamic desync during fast rotation — so this looks like a distinct, still-open issue.

**Fix options considered (not yet applied):**
1. **Mitigate in-app (low risk):** reduce `panSensitivity` (and effectively fling velocity, since it's reused for inertial deceleration in `onInteractionEnd`) on `FlutterEarthGlobeController` in `wonder_map_screen.dart`, so per-frame rotation deltas stay small enough that any latent lag isn't visible even on a furious flick. Trade-off: fast flicks feel slightly less snappy.
2. **Fix at the source (higher effort):** fork `flutter_earth_globe`, pin down the exact shader/canvas sync bug, patch it, and point `pubspec.yaml` at the fork via a git dependency override. Preserves full spin speed; requires maintaining a fork.
3. **Investigate further first:** reproduce on a real device/simulator with frame-by-frame capture to confirm the exact mechanism before committing to a fix.

**Status:** parked, not yet fixed. Revisit with the options above.
