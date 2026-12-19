import { describe, expect, it, vi } from "vitest";
import { HttpIllusionApi } from "../src/services/api";
import { ApiRequestError } from "../src/services/errors";

function fakeFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  return vi.fn(async () => new Response(body === undefined ? "" : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } }));
}

const BASE = "http://api.test/api/v1";

describe("HTTP adapter (contract paths)", () => {
  it.each([
    ["health", (a: HttpIllusionApi) => a.health(), "GET", "/health"],
    ["topics", (a: HttpIllusionApi) => a.listTopics(), "GET", "/topics"],
    ["create", (a: HttpIllusionApi) => a.createAssessment({ topic_id: "t", mode: "diagnostic", difficulty: "beginner", question_count: 4 }), "POST", "/assessments"],
    ["get", (a: HttpIllusionApi) => a.getAssessment("a 1"), "GET", "/assessments/a%201"],
    ["answer", (a: HttpIllusionApi) => a.submitAnswer("a1", { question_id: "q", answer: "x", confidence: 40 }), "POST", "/assessments/a1/answers"],
    ["complete", (a: HttpIllusionApi) => a.completeAssessment("a1"), "POST", "/assessments/a1/complete"],
    ["results", (a: HttpIllusionApi) => a.getResults("a1"), "GET", "/assessments/a1/results"],
    ["dashboard", (a: HttpIllusionApi) => a.getDashboard(), "GET", "/dashboard"],
    ["map", (a: HttpIllusionApi) => a.getKnowledgeMap("dsa-stacks"), "GET", "/knowledge-map?topic_id=dsa-stacks"],
    ["history", (a: HttpIllusionApi) => a.listAssessments({ mode: "practice" }), "GET", "/assessments?mode=practice"],
    ["reassessments", (a: HttpIllusionApi) => a.listReassessments(), "GET", "/reassessments"],
    ["start", (a: HttpIllusionApi) => a.startReassessment("r1"), "POST", "/reassessments/r1/start"],
  ])("%s → %s %s", async (_n, call, method, path) => {
    const fetchImpl = fakeFetch(200, {});
    const api = new HttpIllusionApi({ baseUrl: BASE + "/", fetchImpl, getAccessToken: () => "tok" });
    await call(api);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(BASE + path);
    expect(init.method).toBe(method);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("sends the answer body unchanged as JSON", async () => {
    const fetchImpl = fakeFetch(200, {});
    const api = new HttpIllusionApi({ baseUrl: BASE, fetchImpl });
    await api.submitAnswer("a1", { question_id: "q1", answer: "b", confidence: 0 });
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(init.body as string)).toEqual({ question_id: "q1", answer: "b", confidence: 0 });
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("uploads material as multipart with file and topic_id", async () => {
    const fetchImpl = fakeFetch(200, { id: "m1", filename: "n.txt", status: "processing" });
    const api = new HttpIllusionApi({ baseUrl: BASE, fetchImpl });
    await api.uploadMaterial(new File(["hello"], "n.txt", { type: "text/plain" }), "dsa-stacks");
    const body = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get("file") as File).name).toBe("n.txt");
    expect(body.get("topic_id")).toBe("dsa-stacks");
  });

  it("maps contract errors to ApiRequestError without inventing success", async () => {
    const api = new HttpIllusionApi({ baseUrl: BASE, fetchImpl: fakeFetch(409, { error: { code: "answer_conflict", message: "Already answered" } }) });
    const err = (await api.submitAnswer("a", { question_id: "q", answer: "x", confidence: 1 }).catch((e) => e)) as ApiRequestError;
    expect(err).toBeInstanceOf(ApiRequestError);
    expect([err.status, err.code, err.message]).toEqual([409, "answer_conflict", "Already answered"]);
  });

  it("reads Retry-After on 429 and calls the unauthorized hook on 401", async () => {
    const rate = new HttpIllusionApi({ baseUrl: BASE, fetchImpl: fakeFetch(429, undefined, { "Retry-After": "12" }) });
    const e429 = (await rate.getDashboard().catch((e) => e)) as ApiRequestError;
    expect([e429.status, e429.retryAfterSeconds]).toEqual([429, 12]);

    const onUnauthorized = vi.fn();
    const unauth = new HttpIllusionApi({ baseUrl: BASE, fetchImpl: fakeFetch(401, { error: { code: "unauthorized", message: "No" } }), onUnauthorized });
    await unauth.getDashboard().catch(() => {});
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("reports network failure as status 0 (ambiguous outcome)", async () => {
    const api = new HttpIllusionApi({ baseUrl: BASE, fetchImpl: vi.fn(async () => { throw new TypeError("Failed to fetch"); }) });
    const err = (await api.getDashboard().catch((e) => e)) as ApiRequestError;
    expect(err.status).toBe(0);
    expect(err.isAmbiguous).toBe(true);
  });
});
