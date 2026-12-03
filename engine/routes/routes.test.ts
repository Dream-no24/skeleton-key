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

  describe("Nebraska (NE)", () => {
    it("returns exactly 6 verified routes", () => {
      const routes = getRoutes("NE");
      expect(routes).toHaveLength(6);
    });

    it("has the correct method values", () => {
      const routes = getRoutes("NE");
      const methods = routes.map((r) => r.method);
      expect(methods).toContain("online");
      expect(methods).toContain("mail");
      expect(methods).toContain("phone");
      expect(methods).toContain("in-person");
    });

    it("online route mentions iServe", () => {
      const routes = getRoutes("NE");
      const online = routes.find((r) => r.method === "online");
      expect(online?.detail?.toLowerCase()).toContain("iserve");
    });

    it("mail route includes Nebraska DHHS address", () => {
      const routes = getRoutes("NE");
      const mail = routes.find((r) => r.method === "mail");
      expect(mail?.detail).toContain("Nebraska");
    });

    it("phone route includes a phone number", () => {
      const routes = getRoutes("NE");
      const phone = routes.find((r) => r.method === "phone");
      expect(phone?.detail).toMatch(/\d{3}/);
    });

    it("every route has a non-empty label and icon", () => {
      const routes = getRoutes("NE");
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

describe("NE routes are the verified DHHS contacts", () => {
  it("uses the official Medicaid phone, fax and imaging center address", () => {
    const text = getRoutes("NE").map((r) => r.detail).join(" | ");
    expect(text).toContain("(855) 632-7633");
    expect(text).toContain("(402) 742-2351");
    expect(text).toContain("P.O. Box 2992, Omaha, NE 68103-2992");
  });
});

describe("getSnapRoutes()", () => {
  it("returns generic routes with no digits and no URLs", async () => {
    const { getSnapRoutes } = await import("./index.js");
    const routes = getSnapRoutes();
    expect(routes.length).toBeGreaterThan(0);
    expect(routes[0]?.label).toBe("Contact your state SNAP office");
    for (const r of routes) {
      expect(r.url).toBeUndefined();
      expect(`${r.label} ${r.detail ?? ""}`).not.toMatch(/\d|https?:|@/);
    }
  });
});
