<?php

use App\Support\AndroidBuildpack;

it('builds an Android image with the SDK, NDK, CMake, and the default Gradle task', function () {
    $dockerfile = AndroidBuildpack::dockerfile();

    expect($dockerfile)
        ->toContain('FROM gradle:8.7-jdk17 AS build')
        ->toContain('ARG ANDROID_COMPILE_SDK=36')
        ->toContain('ARG ANDROID_BUILD_TOOLS=36.0.0')
        ->toContain('"ndk;${ANDROID_NDK_VERSION}"')
        ->toContain('"ndk;${ANDROID_MEDIA_NDK_VERSION}"')
        ->toContain('"cmake;${ANDROID_CMAKE_VERSION}"')
        ->toContain('assembleDebug')
        ->toContain('testDebugUnitTest')
        ->toContain('--no-parallel --max-workers=2')
        ->toContain('-Pandroid.injected.testOnly=false')
        ->toContain("find . -path '*/build/outputs/apk/*/*.apk'")
        ->toContain('--mount=type=cache,target=/home/gradle/.gradle')
        ->toContain('FROM nginx:1.27-alpine')
        ->toContain('application/vnd.android.package-archive');
});

it('uses a configured Gradle task instead of the default task', function () {
    $dockerfile = AndroidBuildpack::dockerfile('./gradlew --no-daemon assembleRelease');

    expect($dockerfile)
        ->toContain('assembleRelease')
        ->not->toContain('assembleDebug');
});

it('wraps a Gradle task with the wrapper fallback and memory limits', function () {
    $dockerfile = AndroidBuildpack::dockerfile('assembleRelease');

    expect($dockerfile)
        ->toContain('if [ -x ./gradlew ]; then ./gradlew --no-daemon --no-parallel --max-workers=2 -Pandroid.injected.testOnly=false')
        ->toContain('else gradle --no-daemon --no-parallel --max-workers=2')
        ->toContain('-Xmx2048m')
        ->toContain('-Xmx1536m');
});

it('does not allow a test-only APK build', function () {
    $dockerfile = AndroidBuildpack::dockerfile('assembleDebug -Pandroid.injected.testOnly=true');

    expect($dockerfile)
        ->not->toContain('-Pandroid.injected.testOnly=true')
        ->toContain('-Pandroid.injected.testOnly=false');
});

it('serves a polished artifact page with the APK and test report', function () {
    $dockerfile = AndroidBuildpack::dockerfile();

    preg_match("/printf '%s' '([^']+)' \| base64 -d/", $dockerfile, $match);
    $page = base64_decode($match[1] ?? '');

    expect($dockerfile)->not->toContain('__ARTIFACT_PAGE_BASE64__')
        ->and($page)->toContain('APK ready')
        ->toContain('Download APK')
        ->toContain('Open unit-test reports')
        ->toContain('SDK <strong>36</strong>')
        ->toContain('prefers-reduced-motion')
        ->toContain('Space builds');
});
