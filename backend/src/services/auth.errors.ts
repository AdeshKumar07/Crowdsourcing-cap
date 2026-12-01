export class DuplicateEmailError extends Error {
  constructor() {
    super("An account with this email already exists.");
    this.name = "DuplicateEmailError";
  }
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password.");
    this.name = "InvalidCredentialsError";
  }
}

export class RoleMismatchError extends Error {
  constructor() {
    super("This account is not registered with the selected role. Please select the correct role or contact support.");
    this.name = "RoleMismatchError";
  }
}

export class AccountInactiveError extends Error {
  constructor() {
    super("This account is pending administrator approval or is inactive.");
    this.name = "AccountInactiveError";
  }
}

export class EmailNotVerifiedError extends Error {
  constructor() {
    super("Please verify your email address with the OTP sent to your inbox before signing in.");
    this.name = "EmailNotVerifiedError";
  }
}

export class InvalidOtpError extends Error {
  constructor(message = "Invalid or expired verification OTP.") {
    super(message);
    this.name = "InvalidOtpError";
  }
}
