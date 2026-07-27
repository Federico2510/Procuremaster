import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type TeamInviteEmailProps = {
  orgName: string
  inviterName: string
  role: string
  inviteUrl: string
}

export default function TeamInviteEmail({ orgName, inviterName, role, inviteUrl }: TeamInviteEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{`${inviterName} invited you to join ${orgName} on ProcureMaster`}</Preview>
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
          <Heading style={{ fontSize: '20px', color: '#0F172A' }}>You&apos;ve been invited to ProcureMaster</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            <strong>{inviterName}</strong> invited you to join <strong>{orgName}</strong> as a{' '}
            <strong>{role.replace(/_/g, ' ')}</strong>.
          </Text>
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
            Accept Invite
          </Button>
        </Container>
      </Body>
    </Html>
  )
}
