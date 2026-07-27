import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'

type ApprovalDecisionEmailProps = {
  rfpTitle: string
  vendorName: string
  decision: 'approved' | 'rejected'
  comment: string
  rejectionReason?: string
  approvalUrl: string
}

export default function ApprovalDecisionEmail({
  rfpTitle,
  vendorName,
  decision,
  comment,
  rejectionReason,
  approvalUrl,
}: ApprovalDecisionEmailProps) {
  const isApproved = decision === 'approved'
  return (
    <Html>
      <Head />
      <Preview>{`Your approval request was ${decision}`}</Preview>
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
          <Heading style={{ fontSize: '20px', color: isApproved ? '#166534' : '#991B1B' }}>
            {isApproved ? 'Vendor selection approved' : 'Vendor selection rejected'}
          </Heading>
          <Text style={{ fontSize: '14px', color: '#334155' }}>
            Your submission for <strong>{rfpTitle}</strong> ({vendorName}) has been {decision}.
          </Text>
          {rejectionReason && (
            <Text style={{ fontSize: '14px', color: '#334155' }}>
              Reason: <strong>{rejectionReason.replace(/_/g, ' ')}</strong>
            </Text>
          )}
          <Text style={{ fontSize: '14px', color: '#334155', fontStyle: 'italic' }}>&quot;{comment}&quot;</Text>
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
            View Decision
          </Button>
        </Container>
      </Body>
    </Html>
  )
}
