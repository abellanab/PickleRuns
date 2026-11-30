import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, resetPasswordSchema } from "@/validators/auth.validator";

describe("forgotPasswordSchema", () => {
  it("trims and lowercases the email", () => {
    expect(forgotPasswordSchema.parse({ email: "  Sam@Example.COM " })).toEqual({
      email: "sam@example.com",
    });
  });

  it.each(["", "not-an-email", "sam@", "@example.com"])("rejects email %j", (email) => {
    expect(forgotPasswordSchema.safeParse({ email }).success).toBe(false);
  });

  it("rejects emails longer than 254 characters", () => {
    const tooLong = `${"a".repeat(250)}@example.com`;
    expect(forgotPasswordSchema.safeParse({ email: tooLong }).success).toBe(false);
  });

  it("rejects a missing email", () => {
    expect(forgotPasswordSchema.safeParse({}).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("accepts a matching password of at least 8 characters", () => {
    expect(
      resetPasswordSchema.safeParse({ password: "12345678", confirmPassword: "12345678" }).success,
    ).toBe(true);
  });

  it("rejects a password shorter than 8 characters", () => {
    expect(
      resetPasswordSchema.safeParse({ password: "1234567", confirmPassword: "1234567" }).success,
    ).toBe(false);
  });

  it("rejects mismatched passwords with the error on confirmPassword", () => {
    const result = resetPasswordSchema.safeParse({
      password: "correct-horse",
      confirmPassword: "correct-horsf",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toHaveLength(1);
      expect(result.error.issues[0].path).toEqual(["confirmPassword"]);
      expect(result.error.issues[0].message).toBe("Passwords do not match");
    }
  });

  it("treats the confirmation as case-sensitive", () => {
    expect(
      resetPasswordSchema.safeParse({ password: "Password1", confirmPassword: "password1" }).success,
    ).toBe(false);
  });

  it("rejects a missing confirmation", () => {
    expect(resetPasswordSchema.safeParse({ password: "12345678" }).success).toBe(false);
  });
});
