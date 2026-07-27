import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type ApprovalRequestEmailProps = {
  rfpTitle: string
  vendorName: string
  submittedByName: string
  slaDueAt: string
  approvalUrl: string
}

export default function ApprovalRequestEmail({
  rfpTitle,
  vendorName,
  submittedByName,
  slaDueAt,
  approvalUrl,
}: ApprovalRequestEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>A vendor selection is awaiting your approval</Preview>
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
          <Heading style={{ fontSize: '20px', color: '#0F172A' }}>Approval requested</Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            <strong>{submittedByName}</strong> has submitted a vendor selection for your approval:
          </Text>
          <Text style={{ fontSize: '16px', fontWeight: 'bold', color: '#0F172A' }}>{rfpTitle}</Text>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            Recommended vendor: <strong>{vendorName}</strong>
          </Text>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            Decision due by: <strong>{slaDueAt}</strong>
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
