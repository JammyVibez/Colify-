<?php

use App\Support\AndroidBuildpack;

it('builds an Android image with the SDK, build-tools, and the default Gradle task', function () {
    $dockerfile = AndroidBuildpack::dockerfile();

    expect($dockerfile)
        ->toContain('FROM gradle:8.7-jdk17 AS build')
        ->toContain('sdkmanager "platform-tools" "platforms;android-${ANDROID_COMPILE_SDK}" "build-tools;${ANDROID_BUILD_TOOLS}"')
        ->toContain('./gradlew --no-daemon testDebugUnitTest assembleDebug')
        ->toContain('FROM nginx:1.27-alpine')
        ->toContain('application/vnd.android.package-archive');
});

it('uses a full Gradle command when one is configured', function () {
    $dockerfile = AndroidBuildpack::dockerfile('./gradlew --no-daemon assembleRelease');

    expect($dockerfile)
        ->toContain('RUN ./gradlew --no-daemon assembleRelease')
        ->not->toContain('RUN if [ -x ./gradlew ]');
});

it('wraps a Gradle task with the wrapper fallback', function () {
    $dockerfile = AndroidBuildpack::dockerfile('assembleRelease');

    expect($dockerfile)->toContain('./gradlew --no-daemon assembleRelease; else gradle --no-daemon assembleRelease; fi');
});
