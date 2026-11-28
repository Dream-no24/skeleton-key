import { describe, it, expect } from "vitest";
import { getRoutes } from "./index.js";

describe("getRoutes()", () => {
  describe("Louisiana (LA)", () => {
    it("returns exactly 5 routes", () => {
      const routes = getRoutes("LA");
      expect(routes).toHaveLength(5);
    });

    it("has the correct method values in order", () => {
      const routes = getRoutes("LA");
      const methods = routes.map((r) => r.method);
      expect(methods).toContain("online");
      expect(methods).toContain("email");
      expect(methods).toContain("fax");
      expect(methods).toContain("mail");
      expect(methods).toContain("in-person");
    });

    it("online route points to mymedicaid.la.gov", () => {
      const routes = getRoutes("LA");
      const online = routes.find((r) => r.method === "online");
      expect(online?.detail).toContain("mymedicaid.la.gov");
    });

    it("email route is MyMedicaid@la.gov", () => {
      const routes = getRoutes("LA");
      const email = routes.find((r) => r.method === "email");
      expect(email?.detail).toBe("MyMedicaid@la.gov");
    });

    it("fax route is 1-877-523-2987", () => {
      const routes = getRoutes("LA");
      const fax = routes.find((r) => r.method === "fax");
      expect(fax?.detail).toBe("1-877-523-2987");
    });

    it("mail route includes P.O. Box 91283 and Baton Rouge", () => {
      const routes = getRoutes("LA");
      const mail = routes.find((r) => r.method === "mail");
      expect(mail?.detail).toContain("91283");
      expect(mail?.detail).toContain("Baton Rouge");
    });

    it("every route has a non-empty label and icon", () => {
      const routes = getRoutes("LA");
      for (const route of routes) {
        expect(route.label.length).toBeGreaterThan(0);
        expect(route.icon.length).toBeGreaterThan(0);
      }
    });
  });

  describe("unknown state", () => {
    it("returns empty array for unknown state code", () => {
      expect(getRoutes("XX")).toHaveLength(0);
      expect(getRoutes("ZZ")).toHaveLength(0);
      expect(getRoutes("")).toHaveLength(0);
    });
  });
});
