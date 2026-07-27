import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type PasswordResetEmailProps = {
  resetUrl: string
}

export default function PasswordResetEmail({ resetUrl }: PasswordResetEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Reset your ProcureMaster password</Preview>
      <Body style={{ fontFamily: 'Arial, sans-serif', backgroundColor: '#F8FAFC' }}>
        <Container
          style={{
            backgroundColor: '#FFFFFF',
            padding: '32px',
            borderRadius: '4px',
            maxWidth: '480px',
            margin: '40px auto',
          }}
        >
          <Heading style={{ fontSize: '20px', color: '#0F172A' }}>Reset your password</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            We received a request to reset your ProcureMaster password. If you didn&apos;t make this request, you
            can safely ignore this email.
          </Text>
          <Button
            href={resetUrl}
            style={{
              backgroundColor: '#1D4ED8',
              color: '#FFFFFF',
              padding: '12px 24px',
              borderRadius: '4px',
              fontSize: '14px',
              textDecoration: 'none',
              display: 'inline-block',
              marginTop: '16px',
            }}
          >
            Reset Password
          </Button>
          <Text style={{ fontSize: '12px', color: '#64748B', marginTop: '24px' }}>
            This link expires in 1 hour.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
