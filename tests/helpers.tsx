import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import type { ReactElement } from "react";
import { AuthProvider } from "../src/auth/AuthContext";
import { memoryStorage } from "../src/mocks/mockStore";
import { ApiProvider } from "../src/services/ApiContext";
import { MockIllusionApi, type MockOptions } from "../src/services/mockApi";
import type { IllusionApi } from "../src/services/types";

export function makeMockApi(options: MockOptions = {}) {
  return new MockIllusionApi({ storage: memoryStorage(), latencyMs: 0, simulateFailures: () => false, ...options });
}

/** Render one page at a route, with a probe route for navigation targets. */
export function renderAt(api: IllusionApi, path: string, routePattern: string, element: ReactElement) {
  return render(
    <ApiProvider api={api}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePattern} element={element} />
            <Route path="*" element={<div data-testid="navigated" />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ApiProvider>,
  );
}
