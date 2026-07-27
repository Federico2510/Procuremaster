import { loginSchema, requestResetSchema, setPasswordSchema, signupSchema } from '../auth'

describe('loginSchema', () => {
  it('accepts a valid email and non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
  })
  it('rejects an invalid email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false)
  })
  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false)
  })
})

describe('requestResetSchema', () => {
  it('rejects an invalid email', () => {
    expect(requestResetSchema.safeParse({ email: 'nope' }).success).toBe(false)
  })
})

describe('setPasswordSchema', () => {
  it('rejects a password under 6 characters', () => {
    expect(
      setPasswordSchema.safeParse({ password: 'abc', confirmPassword: 'abc' }).success
    ).toBe(false)
  })
  it('rejects mismatched passwords', () => {
    const result = setPasswordSchema.safeParse({
      password: 'abcdef',
      confirmPassword: 'abcdeg',
    })
    expect(result.success).toBe(false)
  })
  it('accepts matching passwords of at least 6 characters', () => {
    expect(
      setPasswordSchema.safeParse({ password: 'abcdef', confirmPassword: 'abcdef' }).success
    ).toBe(true)
  })
})

describe('signupSchema', () => {
  it('requires orgName, fullName, a valid email, and a 6+ char password', () => {
    expect(
      signupSchema.safeParse({
        orgName: 'Acme',
        fullName: 'Jane Doe',
        email: 'jane@acme.com',
        password: 'abcdef',
      }).success
    ).toBe(true)
  })
  it('rejects a missing orgName', () => {
    expect(
      signupSchema.safeParse({
        orgName: '',
        fullName: 'Jane Doe',
        email: 'jane@acme.com',
        password: 'abcdef',
      }).success
    ).toBe(false)
  })
})
