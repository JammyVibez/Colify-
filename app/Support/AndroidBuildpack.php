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
    public const DEFAULT_TASK = 'testDebugUnitTest assembleDebug';

    public const DEFAULT_COMPILE_SDK = '35';

    public const DEFAULT_BUILD_TOOLS = '35.0.0';

    public const CMDLINE_TOOLS_VERSION = '11076708';

    public static function dockerfile(?string $buildCommand = null): string
    {
        $run = self::gradleRunCommand($buildCommand);

        return str_replace('__ANDROID_GRADLE_RUN__', $run, <<<'DOCKERFILE'
# syntax=docker/dockerfile:1
FROM gradle:8.7-jdk17 AS build

ARG ANDROID_COMPILE_SDK=35
ARG ANDROID_BUILD_TOOLS=35.0.0
ARG ANDROID_CMDLINE_TOOLS=11076708

ENV ANDROID_SDK_ROOT=/opt/android-sdk \
    ANDROID_HOME=/opt/android-sdk \
    GRADLE_OPTS="-Dorg.gradle.jvmargs=-Xmx2048m -Dorg.gradle.daemon=false"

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
    && sdkmanager "platform-tools" "platforms;android-${ANDROID_COMPILE_SDK}" "build-tools;${ANDROID_BUILD_TOOLS}"

WORKDIR /workspace
COPY . .

RUN chmod +x ./gradlew 2>/dev/null || true
RUN __ANDROID_GRADLE_RUN__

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
    }

    /**
     * A task such as "assembleRelease" uses the Gradle wrapper when the repository
     * has one, and falls back to the Gradle in the build image when it does not.
     */
    private static function gradleRunCommand(?string $buildCommand): string
    {
        $command = trim((string) $buildCommand);
        if ($command === '') {
            $command = self::DEFAULT_TASK;
        }

        $command = str_replace(["\r", "\n"], ' ', $command);

        if (preg_match('/^(?:\.\/)?gradlew?\b/', $command) === 1) {
            return $command;
        }

        return 'if [ -x ./gradlew ]; then ./gradlew --no-daemon '.$command.'; else gradle --no-daemon '.$command.'; fi';
    }
}
