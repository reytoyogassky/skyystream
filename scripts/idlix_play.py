#!/usr/bin/env python
"""
Resolve an IDLIX playback stream by running the full browser flow in one
patchright browser session.

Why a real browser: since the z3 domain, IDLIX gates guest playback behind a
Cloudflare Turnstile token. The token is bound to the browser that solved it
(including its egress IP), so the play-info -> claim -> redeem calls must come
from that same browser. This script does exactly that and prints JSON.

Usage:
  python idlix_play.py --base https://z3.idlixku.com \
      --play-info /api/watch/play-info/movie/<uuid> \
      --referer https://z3.idlixku.com/movie/<slug>

Output (stdout, single line JSON):
  {"ok": true, "url": "https://.../master.m3u8", "expiresAt": 123, "maxHeight": 720,
   "videoId": "...", "subtitles": [{"lang": "...", "label": "...", "url": "..."}]}
  or {"ok": false, "error": "...", "detail": ...}
"""
import argparse
import asyncio
import json
import sys
import time

from patchright.async_api import async_playwright

PAGE_HTML = """<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>.</title></head>
<body></body></html>"""


async def run(args):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            channel=args.browser,
            headless=args.headless,
            args=[
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--mute-audio",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
                "--disable-backgrounding-occluded-windows",
                "--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling",
                "--window-position=-32000,-32000",
                "--window-size=1280,800",
            ],
        )
        context = await browser.new_context()
        page = await context.new_page()
        if args.debug:
            page.on("console", lambda m: print("[console]", m.type, m.text, file=sys.stderr))
            page.on("requestfailed", lambda r: print("[reqfail]", r.url[:160], r.failure, file=sys.stderr))
            page.on("response", lambda r: print("[res]", r.status, r.url[:140], file=sys.stderr) if "challenges.cloudflare.com" in r.url else None)

        # Serve a minimal same-origin page so fetch()/cookies work on the IDLIX
        # origin without loading the ad-laden player UI.
        root = args.base.rstrip("/") + "/"
        await page.route(root, lambda route: route.fulfill(status=200, content_type="text/html", body=PAGE_HTML))
        await page.goto(root, wait_until="domcontentloaded", timeout=60000)
        if args.debug:
            print("[dbg] url", page.url, file=sys.stderr)

        result = await page.evaluate(
            """async ({ playInfoPath, referer, timeoutMs }) => {
                const log = (...a) => console.log("[e2e]", ...a.map(String));
                const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
                const post = async (url, body) => {
                    const r = await fetch(url, {
                        method: "POST",
                        credentials: "include",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(body),
                    });
                    const text = await r.text();
                    let data = null;
                    try { data = JSON.parse(text); } catch {}
                    return { status: r.status, data, text };
                };

                const piRes = await fetch(playInfoPath, { credentials: "include", cache: "no-store" });
                const piText = await piRes.text();
                let pi;
                try { pi = JSON.parse(piText); } catch { return { ok: false, error: "play-info not json", detail: piText.slice(0, 300) }; }
                log("play-info", piRes.status, pi.kind);
                if (piRes.status !== 200) return { ok: false, error: "play-info " + piRes.status, detail: pi };
                if (pi.kind !== "gate") return { ok: true, direct: pi };

                const host = document.createElement("div");
                host.className = "cf-turnstile";
                host.setAttribute("data-sitekey", pi.verification.siteKey);
                if (pi.verification.action) host.setAttribute("data-action", pi.verification.action);
                host.style.cssText = "position:fixed;top:0;left:0;width:320px;min-height:90px;z-index:2147483647;background:#fff";
                document.body.appendChild(host);

                await new Promise((resolve, reject) => {
                    const s = document.createElement("script");
                    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
                    s.async = true;
                    s.onload = () => resolve();
                    s.onerror = () => reject(new Error("turnstile api load failed"));
                    document.head.appendChild(s);
                });

                let token = null;
                for (let i = 0; i < Math.floor(timeoutMs / 500); i++) {
                    await sleep(500);
                    const input = document.querySelector("[name=cf-turnstile-response]");
                    if (input && input.value) { token = input.value; break; }
                    try { host.click({ bubbles: true }); } catch {}
                    try { host.querySelector("iframe")?.focus(); } catch {}
                }
                if (!token) return { ok: false, error: "turnstile solve timeout" };
                log("token len", token.length);

                // Claim right away instead of sleeping out the gate countdown.
                // The server answers {kind:"pending", remainingMs} until the gate
                // unlocks, so the Turnstile solve overlaps the wait for free.
                let claim = await post("/api/watch/session/claim", { gateToken: pi.gateToken, verificationToken: token });
                for (let i = 0; i < 30 && claim.data && claim.data.kind === "pending"; i++) {
                    const remaining = Number(claim.data.remainingMs || 0);
                    const ms = remaining > 0 ? Math.min(remaining + 60, 20000) : 500;
                    await sleep(ms);
                    claim = await post("/api/watch/session/claim", { gateToken: pi.gateToken, verificationToken: token });
                }
                log("claim", claim.status);
                if (!claim.data || !claim.data.claim) {
                    return { ok: false, error: "claim failed", status: claim.status, detail: claim.data || claim.text.slice(0, 300) };
                }

                let redeemUrl = String(claim.data.redeemUrl || "");
                if (!/^https?:\\/\\//.test(redeemUrl)) {
                    redeemUrl = "/api" + (redeemUrl.startsWith("/") ? redeemUrl : "/" + redeemUrl);
                }
                const play = await post(redeemUrl, { claim: claim.data.claim, mode: "browser" });
                log("redeem", play.status);
                if (!play.data) return { ok: false, error: "redeem not json", status: play.status, detail: play.text.slice(0, 300) };
                return { ok: true, play: play.data };
            }""",
            {"playInfoPath": args.play_info, "referer": args.referer, "timeoutMs": args.solve_timeout * 1000},
        )

        await context.close()
        await browser.close()
        return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://z3.idlixku.com")
    ap.add_argument("--play-info", required=True)
    ap.add_argument("--referer", default="")
    ap.add_argument("--browser", default="chrome")
    ap.add_argument("--headless", action="store_true")
    ap.add_argument("--solve-timeout", type=int, default=90)
    ap.add_argument("--debug", action="store_true")
    args = ap.parse_args()

    try:
        res = asyncio.run(run(args))
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"ok": False, "error": str(e)}))
        return 1

    if res.get("ok") and res.get("play"):
        p = res["play"]
        out = {
            "ok": p.get("code") == "ok" and bool(p.get("url")),
            "url": p.get("url"),
            "expiresAt": p.get("expiresAt") or int(time.time()) + 7200,
            "videoId": p.get("videoId"),
            "maxHeight": p.get("maxHeight"),
            "subtitles": [
                {"lang": str(s.get("lang", "")), "label": str(s.get("label", "")), "url": str(s.get("path") or s.get("url") or "")}
                for s in (p.get("subtitles") or [])
            ],
        }
        if not out["ok"]:
            out["error"] = "redeem rejected"
            out["detail"] = p
        print(json.dumps(out))
        return 0 if out["ok"] else 1

    if res.get("ok") and res.get("direct"):
        d = res["direct"]
        out = {
            "ok": bool(d.get("url")),
            "url": d.get("url"),
            "expiresAt": d.get("expiresAt") or int(time.time()) + 7200,
            "videoId": d.get("videoId"),
            "maxHeight": d.get("maxHeight"),
            "subtitles": [
                {"lang": str(s.get("lang", "")), "label": str(s.get("label", "")), "url": str(s.get("path") or s.get("url") or "")}
                for s in (d.get("subtitles") or [])
            ],
        }
        if not out["ok"]:
            out["error"] = "direct payload without url"
        print(json.dumps(out))
        return 0 if out["ok"] else 1

    print(json.dumps(res))
    return 1


if __name__ == "__main__":
    sys.exit(main())
