import { describe, expect, it } from "vitest";
import { authErrorMessage, isOperatorAuthError } from "@/lib/auth-errors";

describe("authErrorMessage", () => {
  it("points Google users at the Google button on a wrong password", () => {
    expect(authErrorMessage({ code: "invalid_credentials", status: 400 })).toContain("Google");
  });

  it("offers another way in when the mail allowance is used up", () => {
    expect(authErrorMessage({ code: "over_email_send_rate_limit", status: 429 })).toContain("Google");
  });

  it("treats an unknown 429 as a busy moment", () => {
    expect(authErrorMessage({ status: 429 })).toContain("Wait a minute");
  });

  it("never passes an unknown code through", () => {
    expect(authErrorMessage({ code: "unexpected_failure", status: 500 })).toBe(
      "Something went wrong on our side. Please try again.",
    );
  });
});

describe("isOperatorAuthError", () => {
  it("flags quota, delivery and server failures", () => {
    expect(isOperatorAuthError({ code: "email_address_not_authorized", status: 400 })).toBe(true);
    expect(isOperatorAuthError({ status: 429 })).toBe(true);
    expect(isOperatorAuthError({ status: 500 })).toBe(true);
  });

  it("does not flag a visitor's own mistake", () => {
    expect(isOperatorAuthError({ code: "invalid_credentials", status: 400 })).toBe(false);
  });
});
