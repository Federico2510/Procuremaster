import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type VendorInviteEmailProps = {
  orgName: string
  rfpTitle: string
  personalMessage?: string
  inviteUrl: string
}

export default function VendorInviteEmail({
  orgName,
  rfpTitle,
  personalMessage,
  inviteUrl,
}: VendorInviteEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{orgName} has invited you to submit a proposal</Preview>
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
          <Heading style={{ fontSize: '20px', color: '#0F172A' }}>
            You&apos;ve been invited to submit a proposal
          </Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            <strong>{orgName}</strong> has invited your company to respond to the following
            request for proposal:
          </Text>
          <Text style={{ fontSize: '16px', fontWeight: 'bold', color: '#0F172A' }}>{rfpTitle}</Text>
          {personalMessage && (
            <Text style={{ fontSize: '14px', color: '#334155', fontStyle: 'italic' }}>
              &quot;{personalMessage}&quot;
            </Text>
          )}
          <Button
            href={inviteUrl}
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
            Accept Invite &amp; Continue
          </Button>
          <Text style={{ fontSize: '12px', color: '#64748B', marginTop: '24px' }}>
            This link expires in 72 hours.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
