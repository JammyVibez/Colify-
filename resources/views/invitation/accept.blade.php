<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Team invitation</title>
    <style>
        :root { color-scheme: dark; }
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #09090b; color: #fafafa; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
        .card { width: 100%; max-width: 420px; border: 1px solid #27272a; border-radius: 12px; background: #111113; padding: 28px; }
        h1 { margin: 0 0 6px; font-size: 20px; letter-spacing: -0.01em; }
        p { margin: 0 0 20px; color: #a1a1aa; font-size: 14px; line-height: 1.5; }
        dl { margin: 0 0 20px; border: 1px solid #27272a; border-radius: 8px; overflow: hidden; }
        .row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; font-size: 14px; }
        .row + .row { border-top: 1px solid #27272a; }
        dt { color: #a1a1aa; }
        dd { margin: 0; font-weight: 500; overflow-wrap: anywhere; }
        .note { padding: 10px 12px; margin: 0 0 16px; border-radius: 8px; background: #27272a; color: #e4e4e7; font-size: 13px; }
        button { width: 100%; border: 0; border-radius: 8px; padding: 11px 16px; background: #fafafa; color: #09090b; font-size: 14px; font-weight: 600; cursor: pointer; }
        button:hover { background: #e4e4e7; }
        a { color: #a1a1aa; }
        .footer { margin-top: 16px; text-align: center; font-size: 12px; }
    </style>
</head>
<body>
    <main class="card">
        <h1>Team invitation</h1>
        <p>You have been invited to collaborate on {{ config('app.name') }}.</p>

        <dl>
            <div class="row">
                <dt>Team</dt>
                <dd>{{ $team->name }}</dd>
            </div>
            <div class="row">
                <dt>Role</dt>
                <dd>{{ ucfirst($invitation->role) }}</dd>
            </div>
        </dl>

        @if ($alreadyMember)
            <p class="note">You are already a member of this team. Dismiss the invitation to continue.</p>
        @endif

        <form method="POST" action="{{ $formAction }}">
            @csrf
            @isset($token)
                <input type="hidden" name="token" value="{{ $token }}">
            @endisset
            <button type="submit">{{ $alreadyMember ? 'Dismiss invitation' : 'Accept invitation' }}</button>
        </form>

        <p class="footer"><a href="{{ config('space.url') }}/login">Open Space</a></p>
    </main>
</body>
</html>
