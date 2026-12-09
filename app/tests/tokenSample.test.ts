import { describe, expect, it } from "vitest";
import { toTokenDetail } from "../functions/lib/contract";
import { getMockTokenDetail } from "../functions/lib/mockData";
import { onRequest as token } from "../functions/api/radar/token";

// QA regression test (Build 1, 9 Dec 2026): the no-key /api/radar/token
// response served labelled sample data but carried NO `sample` flag — only
// `ohlcvGated: true`. Gate 3 requires the sample flag on token detail so
// the UI (and any consumer) can tell sample from live. OHLCV and top
// already set sample: true; token did not.
describe("token detail sample flag", () => {
  it("toTokenDetail marks sample data when asked, and omits the flag for live data", () => {
    const detail = getMockTokenDetail("h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump")!;
    expect(toTokenDetail(detail, null, true, true).sample).toBe(true);
    expect(toTokenDetail(detail, null, true).sample).toBeUndefined();
    expect(toTokenDetail(detail, null, false).sample).toBeUndefined();
  });

  it("GET /api/radar/token without a key returns sample: true with ohlcvGated: true", async () => {
    const res = await token({
      request: new Request(
        "http://127.0.0.1/api/radar/token?mint=h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump",
      ),
      env: {},
      waitUntil: () => undefined,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { symbol: string; sample?: boolean; ohlcvGated: boolean; ohlcv: unknown };
    expect(body.symbol).toBe("LIANG");
    expect(body.sample).toBe(true);
    expect(body.ohlcvGated).toBe(true);
    expect(body.ohlcv).toBeNull();
  });
});
