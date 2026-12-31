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

    private const ARTIFACT_PAGE = <<<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#09090b">
<title>Android build artifacts</title>
<style>
  :root {
    color-scheme: dark;
    --bg: #09090b;
    --panel: rgba(24, 24, 27, .72);
    --border: rgba(255, 255, 255, .09);
    --text: #fafafa;
    --muted: #a1a1aa;
    --accent: #34d399;
    --accent-2: #22d3ee;
  }
  * { box-sizing: border-box; }
  html, body { min-height: 100%; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 24px;
    background:
      radial-gradient(1200px 600px at 15% -10%, rgba(52, 211, 153, .16), transparent 60%),
      radial-gradient(900px 500px at 90% 110%, rgba(34, 211, 238, .14), transparent 60%),
      var(--bg);
    color: var(--text);
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    overflow-x: hidden;
  }
  body::before {
    content: "";
    position: fixed;
    inset: 0;
    pointer-events: none;
    background-image:
      linear-gradient(rgba(255, 255, 255, .035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, .035) 1px, transparent 1px);
    background-size: 56px 56px;
    mask-image: radial-gradient(circle at 50% 40%, black, transparent 72%);
  }
  .orb {
    position: fixed;
    width: 420px;
    height: 420px;
    border-radius: 999px;
    filter: blur(80px);
    opacity: .22;
    pointer-events: none;
    animation: float 14s ease-in-out infinite;
  }
  .orb-a { top: -140px; left: -120px; background: #10b981; }
  .orb-b { right: -160px; bottom: -180px; background: #06b6d4; animation-delay: -7s; }
  main {
    position: relative;
    width: min(760px, 100%);
    padding: clamp(24px, 5vw, 48px);
    border: 1px solid var(--border);
    border-radius: 28px;
    background: var(--panel);
    box-shadow: 0 30px 80px rgba(0, 0, 0, .5), inset 0 1px 0 rgba(255, 255, 255, .06);
    backdrop-filter: blur(20px);
    animation: rise .7s cubic-bezier(.2, .8, .2, 1) both;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--muted);
    font-size: 13px;
    letter-spacing: .14em;
    text-transform: uppercase;
  }
  .brand-mark {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    color: #04120d;
    font-weight: 800;
    letter-spacing: 0;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 22px;
    padding: 7px 12px;
    border: 1px solid rgba(52, 211, 153, .28);
    border-radius: 999px;
    background: rgba(52, 211, 153, .08);
    color: #a7f3d0;
    font-size: 12px;
    font-weight: 600;
  }
  .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: var(--accent);
    box-shadow: 0 0 0 0 rgba(52, 211, 153, .6);
    animation: pulse 2.2s ease-out infinite;
  }
  h1 {
    margin: 16px 0 10px;
    font-size: clamp(30px, 5vw, 44px);
    line-height: 1.05;
    letter-spacing: -.04em;
  }
  .lede {
    margin: 0;
    max-width: 56ch;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.7;
  }
  .actions {
    display: grid;
    gap: 10px;
    margin-top: 28px;
  }
  .action {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 18px;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: rgba(39, 39, 42, .55);
    color: var(--text);
    text-decoration: none;
    transition: transform .18s ease, border-color .18s ease, background .18s ease, box-shadow .18s ease;
  }
  .action:hover {
    transform: translateY(-2px);
    border-color: rgba(255, 255, 255, .22);
    background: rgba(39, 39, 42, .8);
    box-shadow: 0 12px 30px rgba(0, 0, 0, .25);
  }
  .action:focus-visible {
    outline: 2px solid var(--accent-2);
    outline-offset: 3px;
  }
  .action-primary {
    border-color: transparent;
    background: linear-gradient(135deg, #34d399, #22d3ee);
    color: #04120d;
    font-weight: 700;
  }
  .action-primary:hover {
    background: linear-gradient(135deg, #6ee7b7, #67e8f9);
  }
  .action-title { display: block; font-size: 15px; }
  .action-sub { display: block; margin-top: 3px; font-size: 12px; opacity: .72; font-weight: 400; }
  .action-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: rgba(0, 0, 0, .12);
  }
  .action-primary .action-icon { background: rgba(4, 18, 13, .12); }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 26px;
    padding-top: 20px;
    border-top: 1px solid var(--border);
  }
  .chip {
    padding: 6px 10px;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--muted);
    font-size: 12px;
  }
  .chip strong { color: var(--text); font-weight: 600; }
  footer {
    margin-top: 18px;
    color: #71717a;
    font-size: 12px;
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(14px) scale(.985); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes float {
    0%, 100% { transform: translate3d(0, 0, 0); }
    50% { transform: translate3d(18px, 26px, 0); }
  }
  @keyframes pulse {
    0% { box-shadow: 0 0 0 0 rgba(52, 211, 153, .55); }
    70% { box-shadow: 0 0 0 8px rgba(52, 211, 153, 0); }
    100% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0); }
  }
  @media (max-width: 520px) {
    body { padding: 14px; }
    main { border-radius: 22px; }
    .action { padding: 14px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
</style>
</head>
<body>
<div class="orb orb-a"></div>
<div class="orb orb-b"></div>
<main>
  <div class="brand"><span class="brand-mark">S</span> Space builds</div>
  <div class="status"><span class="status-dot"></span> APK ready</div>
  <h1>Your Android build is live.</h1>
  <p class="lede">Install the debug APK on a device or emulator, or open the Gradle unit-test report to inspect the build.</p>
  <div class="actions">
    <a class="action action-primary" href="/apk/" download>
      <span><span class="action-title">Download APK</span><span class="action-sub">Signed debug package, ready to install</span></span>
      <span class="action-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>
      </span>
    </a>
    <a class="action" href="/tests/">
      <span><span class="action-title">Open unit-test reports</span><span class="action-sub">Gradle HTML report</span></span>
      <span class="action-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>
      </span>
    </a>
  </div>
  <div class="meta">
    <span class="chip">SDK <strong>__SDK__</strong></span>
    <span class="chip">Build tools <strong>__BUILD_TOOLS__</strong></span>
    <span class="chip">NDK <strong>__NDK__</strong></span>
  </div>
  <footer>Built by Space with the Android SDK and build-tools.</footer>
</main>
</body>
</html>
HTML;

    public static function dockerfile(?string $buildCommand = null): string
    {
        $run = self::gradleRunCommand($buildCommand);
        $test = self::gradleTestCommand();
        $page = str_replace(
            ['__SDK__', '__BUILD_TOOLS__', '__NDK__'],
            [self::DEFAULT_COMPILE_SDK, self::DEFAULT_BUILD_TOOLS, self::DEFAULT_NDK],
            self::ARTIFACT_PAGE,
        );

        $dockerfile = str_replace(['__ANDROID_GRADLE_RUN__', '__ANDROID_GRADLE_TEST__', '__ARTIFACT_PAGE_BASE64__'], [$run, $test, base64_encode($page)], <<<'DOCKERFILE'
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
    && find . -path '*/build/outputs/apk/*/*.apk' -type f -exec cp {} /out/apk/ \; \
    && if [ -z "$(ls -A /out/apk)" ]; then find . -type f -name '*.apk' -exec cp {} /out/apk/ \;; fi \
    && find . -path '*/build/reports/tests/*' -type f -exec cp --parents {} /out/tests/ \;

RUN APK="$(find /out/apk -type f -name '*.apk' | head -n 1)" \
    && if [ -n "$APK" ] && "$ANDROID_SDK_ROOT/build-tools/${ANDROID_BUILD_TOOLS}/aapt2" dump xmltree --file AndroidManifest.xml "$APK" | grep -q 'testOnly.*true'; then \
        echo 'APK is marked testOnly and cannot be installed from a browser'; exit 1; \
    fi

RUN printf '%s' '__ARTIFACT_PAGE_BASE64__' | base64 -d > /out/index.html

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
        $command = preg_replace('/\s*-Pandroid\.injected\.testOnly(?:=\S+)?/', '', $command) ?? $command;

        $flags = '--no-daemon --no-parallel --max-workers=2 -Pandroid.injected.testOnly=false -Dorg.gradle.jvmargs="-Xmx2048m -XX:MaxMetaspaceSize=512m" -Dkotlin.daemon.jvmargs="-Xmx1536m"';

        return 'if [ -x ./gradlew ]; then ./gradlew '.$flags.' '.$command.'; else gradle '.$flags.' '.$command.'; fi';
    }
}
