<?php

namespace App\Support;

/**
 * Generates the Dockerfile that builds an Android APK and its unit-test report.
 *
 * The build image contains the Android SDK and build-tools. The runtime image
 * serves the APK and the Gradle test reports so a tester can install the app
 * from the deployment URL.
 */
final class AndroidBuildpack
{
    public const DEFAULT_TASK = 'assembleDebug';

    public const DEFAULT_COMPILE_SDK = '36';

    public const DEFAULT_BUILD_TOOLS = '36.0.0';

    public const DEFAULT_NDK = '27.2.12479018';

    public const MEDIA_NDK = '28.2.13676358';

    public const CMAKE_VERSION = '3.22.1';

    public const CMDLINE_TOOLS_VERSION = '11076708';

    public static function dockerfile(?string $buildCommand = null): string
    {
        $run = self::gradleRunCommand($buildCommand);
        $test = self::gradleTestCommand();

        $dockerfile = str_replace(['__ANDROID_GRADLE_RUN__', '__ANDROID_GRADLE_TEST__'], [$run, $test], <<<'DOCKERFILE'
# syntax=docker/dockerfile:1
FROM gradle:8.7-jdk17 AS build

ARG ANDROID_COMPILE_SDK=36
ARG ANDROID_BUILD_TOOLS=36.0.0
ARG ANDROID_NDK_VERSION=27.2.12479018
ARG ANDROID_MEDIA_NDK_VERSION=28.2.13676358
ARG ANDROID_CMAKE_VERSION=3.22.1
ARG ANDROID_CMDLINE_TOOLS=11076708

ENV ANDROID_SDK_ROOT=/opt/android-sdk \
    ANDROID_HOME=/opt/android-sdk \
    GRADLE_OPTS="-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m -Dorg.gradle.workers.max=2 -Dorg.gradle.daemon=false -Dkotlin.daemon.jvmargs=-Xmx1536m"

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl unzip ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p "$ANDROID_SDK_ROOT/cmdline-tools" \
    && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-${ANDROID_CMDLINE_TOOLS}_latest.zip" -o /tmp/cmdline-tools.zip \
    && unzip -q /tmp/cmdline-tools.zip -d "$ANDROID_SDK_ROOT/cmdline-tools" \
    && mv "$ANDROID_SDK_ROOT/cmdline-tools/cmdline-tools" "$ANDROID_SDK_ROOT/cmdline-tools/latest" \
    && rm /tmp/cmdline-tools.zip

ENV PATH="$PATH:$ANDROID_SDK_ROOT/cmdline-tools/latest/bin:$ANDROID_SDK_ROOT/platform-tools"

RUN yes | sdkmanager --licenses > /dev/null \
    && sdkmanager "platform-tools" \
        "platforms;android-34" "platforms;android-35" "platforms;android-${ANDROID_COMPILE_SDK}" \
        "build-tools;34.0.0" "build-tools;35.0.0" "build-tools;${ANDROID_BUILD_TOOLS}" \
        "ndk;${ANDROID_NDK_VERSION}" "ndk;${ANDROID_MEDIA_NDK_VERSION}" "cmake;${ANDROID_CMAKE_VERSION}"

WORKDIR /workspace
COPY . .

RUN chmod +x ./gradlew 2>/dev/null || true
RUN --mount=type=cache,target=/home/gradle/.gradle,sharing=locked __ANDROID_GRADLE_RUN__
RUN --mount=type=cache,target=/home/gradle/.gradle,sharing=locked __ANDROID_GRADLE_TEST__ || true

RUN mkdir -p /out/apk /out/tests \
    && find . -type f -name '*.apk' -exec cp {} /out/apk/ \; \
    && find . -path '*/build/reports/tests/*' -type f -exec cp --parents {} /out/tests/ \;

RUN printf '%s\n' \
    '<!doctype html>' \
    '<html lang="en">' \
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' \
    '<title>Android build artifacts</title>' \
    '<style>body{font-family:system-ui,sans-serif;margin:0;background:#0a0a0a;color:#fafafa;display:grid;place-items:center;min-height:100vh}main{width:min(680px,90vw);padding:32px;border:1px solid #27272a;border-radius:24px;background:#111113}h1{font-size:26px;margin:0 0 8px}p{color:#a1a1aa;line-height:1.6}a{display:block;padding:14px 16px;margin-top:12px;border:1px solid #3f3f46;border-radius:14px;color:#fafafa;text-decoration:none;background:#18181b}a:hover{border-color:#71717a}code{color:#d4d4d8}</style></head>' \
    '<body><main><h1>Android build artifacts</h1>' \
    '<p>Download the APK to install it on a device or emulator. Open the test report to inspect the Gradle unit-test results.</p>' \
    '<a href="/apk/">Download APK</a>' \
    '<a href="/tests/">Open unit-test reports</a>' \
    '<p style="margin-top:24px;font-size:13px">Built by <code>Space</code> with the Android SDK and build-tools.</p>' \
    '</main></body></html>' > /out/index.html

FROM nginx:1.27-alpine

COPY --from=build /out/ /usr/share/nginx/html/

RUN printf '%s\n' \
    'server {' \
    '    listen 80;' \
    '    root /usr/share/nginx/html;' \
    '    index index.html;' \
    '    autoindex on;' \
    '    autoindex_exact_size off;' \
    '    autoindex_localtime on;' \
    '    location / { try_files $uri $uri/ =404; }' \
    '    location ~* \.apk$ { default_type application/vnd.android.package-archive; }' \
    '}' > /etc/nginx/conf.d/default.conf

EXPOSE 80
DOCKERFILE);

        return $dockerfile;
    }

    /**
     * A task such as "assembleRelease" uses the Gradle wrapper when the repository
     * has one, and falls back to the Gradle in the build image when it does not.
     */
    private static function gradleRunCommand(?string $buildCommand): string
    {
        return self::gradleCommand($buildCommand, self::DEFAULT_TASK);
    }

    private static function gradleTestCommand(): string
    {
        return self::gradleCommand(null, 'testDebugUnitTest');
    }

    private static function gradleCommand(?string $buildCommand, string $defaultTask): string
    {
        $command = trim((string) $buildCommand);
        if ($command === '') {
            $command = $defaultTask;
        }

        $command = str_replace(["\r", "\n"], ' ', $command);
        $command = preg_replace('/^(?:\.\/)?gradlew?\s*/', '', $command) ?? $command;

        $flags = '--no-daemon --no-parallel --max-workers=2 -Dorg.gradle.jvmargs="-Xmx2048m -XX:MaxMetaspaceSize=512m" -Dkotlin.daemon.jvmargs="-Xmx1536m"';

        return 'if [ -x ./gradlew ]; then ./gradlew '.$flags.' '.$command.'; else gradle '.$flags.' '.$command.'; fi';
    }
}
