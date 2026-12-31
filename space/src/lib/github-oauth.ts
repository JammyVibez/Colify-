type OAuthResult = {
  status: "connected" | "error";
  reason?: string | null;
  returnTo?: string | null;
};

const MESSAGE_TYPE = "space:github";

/**
 * Opens GitHub's OAuth consent screen in a popup and waits for the callback page
 * to post the result back. Falls back to a full-page redirect if popups are blocked.
 */
export async function openGithubOAuth(returnTo: string): Promise<OAuthResult> {
  // Open the popup before the request so browsers treat it as part of the click.
  const popup = window.open(
    "about:blank",
    "space-github-oauth",
    "popup=yes,width=520,height=720,menubar=no,toolbar=no,location=yes,status=no",
  );

  let url: string;
  try {
    const res = await fetch("/api/coolify/space/github/oauth/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ return_to: returnTo }),
    });
    const body = (await res.json()) as { url?: string; message?: string; error?: string };
    if (!res.ok || !body.url) {
      throw new Error(body.message || body.error || "GitHub OAuth is not available.");
    }
    url = body.url;
  } catch (error) {
    popup?.close();
    throw error;
  }

  if (!popup || popup.closed) {
    window.location.href = url;
    return { status: "error", reason: "Popup blocked. Redirecting to GitHub." };
  }
  popup.location.href = url;

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      popup.close();
      reject(new Error("GitHub connection timed out. Try again."));
    }, 5 * 60 * 1000);

    const closedPoll = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("GitHub connection was cancelled."));
      }
    }, 800);

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; status?: string; reason?: string; returnTo?: string } | null;
      if (!data || data.type !== MESSAGE_TYPE) return;
      cleanup();
      resolve({
        status: data.status === "connected" ? "connected" : "error",
        reason: data.reason ?? null,
        returnTo: data.returnTo ?? null,
      });
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      window.clearInterval(closedPoll);
      window.removeEventListener("message", onMessage);
    };

    window.addEventListener("message", onMessage);
  });
}
