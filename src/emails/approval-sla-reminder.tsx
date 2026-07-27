import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type ApprovalSlaReminderEmailProps = {
  rfpTitle: string
  vendorName: string
  slaDueAt: string
  approvalUrl: string
}

export default function ApprovalSlaReminderEmail({
  rfpTitle,
  vendorName,
  slaDueAt,
  approvalUrl,
}: ApprovalSlaReminderEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Approval decision due soon: {rfpTitle}</Preview>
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
          <Heading style={{ fontSize: '20px', color: '#92400E' }}>Approval decision due soon</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            Your decision on <strong>{rfpTitle}</strong> ({vendorName}) is due by <strong>{slaDueAt}</strong>.
          </Text>
          <Button
            href={approvalUrl}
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
            Review Approval Request
          </Button>
        </Container>
      </Body>
    </Html>
  )
}
