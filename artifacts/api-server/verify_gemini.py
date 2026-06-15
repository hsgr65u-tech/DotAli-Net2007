"""
Verify Gemini cookies by attempting a simple API call.
Returns JSON: { "valid": bool, "message": str, "details": {...} }
"""
import asyncio, json, sys, os

async def verify(psid: str, psidts: str) -> dict:
    if not psid:
        return {"valid": False, "message": "لم يتم إدخال كوكيز __Secure-1PSID", "details": {}}
    try:
        from gemini_webapi import GeminiClient
        client = GeminiClient(psid, psidts if psidts else None)
        await client.init(timeout=20, auto_close=True, close_delay=5, auto_refresh=False)
        response = await client.generate_content("قل مرحباً في جملة واحدة باللغة العربية")
        if response and response.text:
            return {
                "valid": True,
                "message": "الكوكيز تعمل بشكل صحيح",
                "details": {"test_response": response.text[:120]}
            }
        return {"valid": False, "message": "لم يتم الحصول على رد من Gemini", "details": {}}
    except Exception as e:
        msg = str(e)
        if "cookie" in msg.lower() or "auth" in msg.lower() or "401" in msg or "403" in msg:
            return {"valid": False, "message": "الكوكيز منتهية الصلاحية أو غير صحيحة", "details": {"error": msg}}
        return {"valid": False, "message": f"خطأ في الاتصال: {msg[:200]}", "details": {"error": msg}}


def parse_netscape_cookies(raw: str) -> dict:
    """Extract important cookies from Netscape/curl format cookie text."""
    extracted = {}
    targets = {
        "__Secure-1PSID": "psid",
        "__Secure-3PSID": "psid3",
        "__Secure-1PSIDTS": "psidts",
        "__Secure-1PSIDCC": "psidcc",
        "SSID": "ssid",
        "SAPISID": "sapisid",
        "SID": "sid",
    }
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith("#"): continue
        parts = line.split("\t")
        if len(parts) >= 7:
            name = parts[5].strip()
            value = parts[6].strip()
            if name in targets:
                extracted[targets[name]] = value
                extracted[name] = value  # also store original name
    # Also try simple key=value or key: value format
    for line in raw.splitlines():
        for target in targets:
            if target in line:
                # Try to extract value after = or :
                import re
                m = re.search(rf"{re.escape(target)}\s*[=:]\s*([^\s;,\n]+)", line)
                if m and targets[target] not in extracted:
                    extracted[targets[target]] = m.group(1)
                    extracted[target] = m.group(1)
    return extracted


if __name__ == "__main__":
    try:
        data = json.loads(sys.stdin.read())
        action = data.get("action", "verify")
        if action == "verify":
            result = asyncio.run(verify(
                data.get("psid", os.environ.get("GEMINI_PSID", "")),
                data.get("psidts", os.environ.get("GEMINI_PSIDTS", ""))
            ))
            print(json.dumps(result))
        elif action == "parse":
            result = parse_netscape_cookies(data.get("raw", ""))
            print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"valid": False, "message": str(e), "details": {}}))
