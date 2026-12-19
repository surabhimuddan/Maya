import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@xyflow/react/dist/style.css";
import "./styles/index.css";
import { AppRoutes } from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { ApiProvider } from "./services/ApiContext";
import { createApi } from "./services";

const api = createApi();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ApiProvider api={api}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ApiProvider>
  </StrictMode>,
);
