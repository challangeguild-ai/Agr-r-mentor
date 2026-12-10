"""Read-only, authenticated visual QA for one role. Screenshots are opt-in and private."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

ROUTES = {
    "farmer": ["/dashboard","/daily-work","/fields","/map","/operations","/operations/approvals","/tasks","/dispatch","/farms","/team","/machines","/timeline","/messages","/documents","/invoices","/profit","/notifications","/profile"],
    "advisor": ["/admin","/admin/daily-work","/admin/clients","/admin/contacts","/admin/workday","/admin/operations","/admin/tasks","/admin/plant-protection-import","/admin/profit","/admin/map","/admin/documents","/admin/inspections","/admin/visits","/admin/reports","/profile"],
    "system-admin": ["/system-admin","/system-admin/support","/system-admin/users","/system-admin/finance","/system-admin/security","/system-admin/weather","/system-admin/backup","/profile"],
}
VIEWPORTS = [(320,640),(360,800),(390,844),(430,932),(768,1024),(1024,600),(1280,720),(1440,900),(1920,1080)]
METRICS = """() => {
 const root=document.documentElement;
 const drawer=document.querySelector('[data-portal-drawer]');
 const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
 return {overflow:Math.max(0,root.scrollWidth-root.clientWidth),bodyOverflow:Math.max(0,document.body.scrollWidth-root.clientWidth),drawerVisible:visible(drawer),drawerRole:drawer?.dataset.portalDrawer??null,viewport:root.clientWidth,brokenImages:[...document.images].filter(e=>visible(e)&&e.complete&&e.naturalWidth===0).length};
}"""
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin",required=True,help="Local test server or approved preview origin, without path")
    parser.add_argument("--role",choices=ROUTES,required=True)
    parser.add_argument("--out",required=True,help="New private output directory, outside Git")
    parser.add_argument("--screenshots",action="store_true",help="May contain confidential customer data")
    parser.add_argument("--quick",action="store_true",help="Dashboard and profile only, all nine widths")
    args=parser.parse_args()
    parsed=urlsplit(args.origin)
    if parsed.scheme not in ("http","https") or not parsed.hostname or parsed.username or parsed.password or parsed.path not in ("","/") or parsed.query or parsed.fragment:
        parser.error("Provide a plain origin only.")
    if parsed.scheme=="http" and parsed.hostname not in ("localhost","127.0.0.1","::1"):
        parser.error("Non-local test servers require HTTPS.")
    origin=args.origin.rstrip("/")
    out=Path(args.out)
    out.mkdir(parents=True,exist_ok=False)
    results=[]
    routes=ROUTES[args.role] if not args.quick else [ROUTES[args.role][0],"/profile"]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False)
        context=browser.new_context(viewport={"width":1440,"height":900},accept_downloads=False)
        page=context.new_page()
        page.goto(origin+routes[0],wait_until="domcontentloaded")
        print("Sign in manually to the requested TEST role, finish MFA and dismiss the welcome tour. No credentials are recorded.")
        input("Press Enter after login: ")
        # Prevent subsequent form writes, uploads and RPC mutations during automated navigation.
        # All non-GET/HEAD/OPTIONS network calls are blocked, including read-only POST RPCs.
        # Any resulting UI errors are reported as requiring manual verification.
        blocked=[]
        def intercept(route):
            if route.request.method not in ("GET","HEAD","OPTIONS"):
                blocked.append(1)
                route.abort()
            else:
                route.continue_()
        context.route("**/*",intercept)
        drawer_selector='[data-portal-drawer="'+args.role+'"]'
        for width,height in VIEWPORTS:
            page.set_viewport_size({"width":width,"height":height})
            for index,path in enumerate(routes):
                row={"role":args.role,"route":path,"width":width,"height":height,"issues":[]}
                blocked.clear()
                errors=[]
                def on_error(_error):
                    errors.append(1) # Never log error contents or URL query parameters.
                page.on("pageerror",on_error)
                try:
                    response=page.goto(origin+path,wait_until="domcontentloaded",timeout=45000)
                    if not response or response.status>=400:
                        row["issues"].append("http_error")
                    page.locator(drawer_selector).wait_for(state="attached",timeout=15000)
                    if urlsplit(page.url).netloc!=parsed.netloc or urlsplit(page.url).path.rstrip("/")!=path.rstrip("/"):
                        row["issues"].append("unexpected_redirect")
                    else:
                        page.locator("body").wait_for(state="visible")
                        page.evaluate("document.fonts.ready")
                        page.wait_for_timeout(350)
                        row.update(page.evaluate(METRICS))
                        if row["overflow"]>2 or row["bodyOverflow"]>2:
                            row["issues"].append("horizontal_page_overflow")
                        if row["brokenImages"]:
                            row["issues"].append("broken_visible_image")
                        if page.locator('[data-portal-tour-welcome],[data-portal-tour-controls]').count():
                            row["issues"].append("tour_overlay_requires_manual_review")
                        elif width<1200:
                            launch=page.locator("[data-portal-launch]").first
                            launch.click(timeout=5000)
                            drawer=page.locator(drawer_selector)
                            drawer.wait_for(state="visible",timeout=5000)
                            if drawer.get_attribute("data-open")!="true":
                                row["issues"].append("drawer_not_open")
                            if page.evaluate("document.body.style.overflow")!="hidden":
                                row["issues"].append("drawer_scroll_lock_missing")
                            last=drawer.locator("[data-portal-nav] a").last
                            last.scroll_into_view_if_needed(timeout=5000)
                            if not last.evaluate("(e)=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1}"):
                                row["issues"].append("last_nav_item_unreachable")
                            page.keyboard.press("Escape")
                            drawer.wait_for(state="hidden",timeout=5000)
                            if page.evaluate("document.body.style.overflow")=="hidden":
                                row["issues"].append("drawer_scroll_lock_not_released")
                        elif not row["drawerVisible"]:
                            row["issues"].append("desktop_drawer_hidden")
                        if args.screenshots:
                            page.screenshot(path=str(out/f"{args.role}-{width}-{index:02}.png"),full_page=False,animations="disabled")
                except PlaywrightTimeout:
                    row["issues"].append("timeout_or_role_missing")
                except Exception:
                    row["issues"].append("browser_check_failed")
                finally:
                    page.remove_listener("pageerror",on_error)
                    row["pageErrorCount"]=len(errors)
                    row["blockedNonReadRequests"]=len(blocked)
                    if errors:
                        row["issues"].append("page_error")
                    if blocked:
                        row["issues"].append("blocked_requests_manual_review")
                    results.append(row)
                    print(f"{width} x {height} {path}: "+(", ".join(row["issues"]) or "PASS"))
                    (out/"report.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
        context.close()
        browser.close()
    print(f"{sum(not r['issues'] for r in results)}/{len(results)} checks passed; see report.json")
    return 1 if any(r["issues"] for r in results) else 0
if __name__=="__main__":
    raise SystemExit(main())
