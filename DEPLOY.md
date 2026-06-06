# Share Or Deploy

This dashboard has a small Node backend. To share it outside your own browser, run `server.js` somewhere reachable.

## Option 1: Phone On The Same Wi-Fi

Use this when your phone and Mac are on the same network.

1. Start the server:

```bash
cd /Users/jiaminglyu/Documents/Codex/2026-06-06/new-chat/outputs/ai-macro-dashboard
HOST=0.0.0.0 PORT=4173 node server.js
```

2. Find your Mac's local IP:

```bash
ipconfig getifaddr en0
```

3. Open this on your phone:

```text
http://YOUR_MAC_IP:4173
```

This only works while your Mac is on, the server is running, and both devices are on the same Wi-Fi.

## Option 2: Temporary Public Link

Use this when you want to quickly send a link to a friend, but you do not need it to stay online forever.

You can use a tunnel service such as Cloudflare Tunnel or ngrok:

```bash
cloudflared tunnel --url http://localhost:4173
```

or:

```bash
ngrok http 4173
```

The tool will print a public URL. Send that URL to your friend. Your Mac must stay on and the local server must keep running.

## Option 3: Always-On Public Website

Use this when you want a stable website link that works from phone and for friends anytime.

Recommended deployment shape:

- Runtime: Node.js
- Start command: `node server.js`
- Port: use the platform-provided `PORT`
- Environment variables: copy values from `.env.example`

Suitable platforms include Render, Railway, Fly.io, or a small VPS. After deployment, the platform gives you a public HTTPS URL.

Important:

- Put API keys in the hosting platform's environment variables, not inside `index.html`.
- The frontend calls `/api/dashboard`, so the public site and backend must be deployed together.
- If you leave API keys blank, the site still works, but it shows fallback values and provider status warnings.
