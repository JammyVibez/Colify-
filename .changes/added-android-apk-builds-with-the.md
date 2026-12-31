---
type: added
---
Added Android APK builds with the Android SDK and build-tools

- Android projects build a debug APK and unit-test report, then serve both from the deployment URL
- Installs Android SDK 36, NDK, and CMake, and caches Gradle dependencies between builds
- Builds the APK before the unit tests, so a failing test does not hide the APK
- Serves an installable APK: the build is not marked `testOnly`, and only the final signed APK is published
- Serves a responsive download page with the APK and the unit-test report
- Available on Pro and Enterprise plans
