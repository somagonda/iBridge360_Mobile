export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateSignIn(email: string, password: string): string | null {
  if (!email.trim() || !password.trim()) return 'Username/Email and password are required.';
  if (email.trim().length < 3) return 'Enter a valid username or email.';
  if (password.length < 6) return 'Password must be at least 6 characters.';
  return null;
}

export function validateSignUp(input: {
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  phoneNumber: string;
  password: string;
  education: string;
  city: string;
}): string | null {
  const { firstName, lastName, userName, email, phoneNumber, password, education, city } = input;
  if (!firstName.trim()) return 'First name is required.';
  if (!lastName.trim()) return 'Last name is required.';
  if (!userName.trim()) return 'Username is required.';
  if (!isValidEmail(email)) return 'Enter a valid email address.';
  if (!/^\+?\d{7,15}$/.test(phoneNumber.trim())) return 'Enter a valid phone number.';
  if (!education.trim()) return 'Education is required.';
  if (!city.trim()) return 'City is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number.';
  if (!/[!@#$%^&*]/.test(password)) return 'Password must contain at least one special character (!@#$%^&*).';
  return null;
}

export function validateForgotPassword(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (!isValidEmail(email)) return 'Enter a valid email address.';
  return null;
}
